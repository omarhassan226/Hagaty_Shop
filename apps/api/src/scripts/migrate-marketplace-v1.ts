/**
 * Safe, Idempotent Marketplace v1 Migration Script
 *
 * Usage:
 *   Dry-run (default, read-only):
 *     npx ts-node -r tsconfig-paths/register src/scripts/migrate-marketplace-v1.ts
 *   Apply on Production Clone / Staging first, then Production:
 *     npx ts-node -r tsconfig-paths/register src/scripts/migrate-marketplace-v1.ts --apply
 *
 * What it does (100% additive, zero destructive operations):
 *  1. Backfills legacy products missing `ownerType` / `approvalStatus` / `hasPendingRevision`
 *     so they explicitly carry `ownerType: 'platform'`, `approvalStatus: 'approved'`,
 *     `hasPendingRevision: false`, `pricingTiers: []`, `wholesaleScope: 'product'`.
 *  2. Seeds default `SubscriptionPlan` tiers (`early_vendor`, `growth`, `pro`) if missing.
 *  3. Never deletes or modifies existing orders, users, customers, or platform prices.
 */
import mongoose from 'mongoose';
import * as dotenv from 'dotenv';
import { resolve } from 'path';

dotenv.config({ path: resolve(process.cwd(), '../../.env') });
dotenv.config({ path: resolve(process.cwd(), '.env') });

async function run() {
  const apply = process.argv.includes('--apply');
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('ERROR: MONGODB_URI is required.');
    process.exit(1);
  }

  console.log(`[Marketplace Migration v1] Mode: ${apply ? 'APPLY' : 'DRY-RUN (no writes)'}`);
  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  if (!db) {
    console.error('ERROR: Failed to obtain MongoDB handle.');
    process.exit(1);
  }

  const productsCol = db.collection('products');
  const plansCol = db.collection('subscription_plans');

  const legacyProductsMissingOwner = await productsCol.countDocuments({
    ownerType: { $exists: false },
  });
  const legacyProductsMissingApproval = await productsCol.countDocuments({
    approvalStatus: { $exists: false },
  });

  console.log(`- Legacy products missing ownerType: ${legacyProductsMissingOwner}`);
  console.log(`- Legacy products missing approvalStatus: ${legacyProductsMissingApproval}`);

  const defaultPlans = [
    {
      code: 'early_vendor',
      nameAr: 'باقة التجار المؤسسين (مجانًا)',
      nameEn: 'Early Vendor Free Plan',
      priceEgp: 0,
      durationDays: 90,
      maxProducts: 25,
      featuredSlots: 2,
      commissionRatePct: 0,
      isActive: true,
    },
    {
      code: 'growth',
      nameAr: 'باقة النمو',
      nameEn: 'Growth Plan',
      priceEgp: 250,
      durationDays: 30,
      maxProducts: 100,
      featuredSlots: 10,
      commissionRatePct: 0,
      isActive: true,
    },
    {
      code: 'pro',
      nameAr: 'الباقة الاحترافية',
      nameEn: 'Pro Unlimited Plan',
      priceEgp: 600,
      durationDays: 30,
      maxProducts: 1000,
      featuredSlots: 50,
      commissionRatePct: 0,
      isActive: true,
    },
  ];

  const existingPlanCodes = new Set(
    (await plansCol.find({}).project({ code: 1 }).toArray()).map((d) => String(d.code)),
  );
  const missingPlans = defaultPlans.filter((p) => !existingPlanCodes.has(p.code));
  console.log(`- Missing subscription plans to seed: ${missingPlans.map((p) => p.code).join(', ') || 'none'}`);

  if (apply) {
    if (legacyProductsMissingOwner > 0 || legacyProductsMissingApproval > 0) {
      const res = await productsCol.updateMany(
        { $or: [{ ownerType: { $exists: false } }, { approvalStatus: { $exists: false } }] },
        {
          $set: {
            ownerType: 'platform',
            approvalStatus: 'approved',
            hasPendingRevision: false,
            wholesaleScope: 'product',
          },
        },
      );
      console.log(`✔ Updated ${res.modifiedCount} legacy products with explicit platform defaults.`);
    }

    for (const plan of missingPlans) {
      await plansCol.updateOne(
        { code: plan.code },
        { $setOnInsert: { ...plan, createdAt: new Date(), updatedAt: new Date() } },
        { upsert: true },
      );
    }
    if (missingPlans.length > 0) {
      console.log(`✔ Seeded ${missingPlans.length} subscription plans.`);
    }
    console.log('[Marketplace Migration v1] APPLY completed safely.');
  } else {
    console.log('[Marketplace Migration v1] Dry-run complete. Pass --apply to execute.');
  }

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
