import { describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
import {
  adminCreateLedgerEntrySchema,
  createVendorReviewSchema,
} from '@hagaty/validation';
import { VendorFinanceService } from './vendor-finance.service';

describe('Phase 4 Accounting Ledger, Subscriptions Separation & Trusted Vendor Reviews', () => {
  it('blocks tampered fields in Phase 4 strict Zod schemas', () => {
    const badReview = createVendorReviewSchema.safeParse({
      reviewerName: 'أحمد',
      reviewerPhone: '01012345678',
      rating: 5,
      comment: 'ممتاز جدًا',
      verifiedPurchase: true,
    });
    expect(badReview.success).toBe(false);

    const badLedger = adminCreateLedgerEntrySchema.safeParse({
      vendorId: new Types.ObjectId().toString(),
      entryType: 'subscription_fee',
      amountEgp: 250,
      descriptionAr: 'اشتراك شهري',
      invoiceNumber: 'FORGED-123',
    });
    expect(badLedger.success).toBe(false);
  });

  it('blocks vendor self-reviews by userId or phone and marks Verified Purchase accurately', async () => {
    const vendorId = new Types.ObjectId();
    const vendorUserId = new Types.ObjectId();
    const vendorDoc = {
      _id: vendorId,
      userId: vendorUserId,
      slug: 'trusted-store',
      phone: '+201011112222',
      whatsappNumber: '+201011113333',
      approvalStatus: 'approved',
      storeStatus: 'active',
    };

    const reviewCreate = vi.fn(async (doc: Record<string, unknown>) => ({
      _id: new Types.ObjectId(),
      ...doc,
      createdAt: new Date(),
    }));

    const service = new VendorFinanceService(
      {
        findOne: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(vendorDoc) }),
        updateOne: vi.fn().mockResolvedValue({}),
      } as never,
      {} as never,
      {
        findOne: vi.fn((q: Record<string, unknown>) => ({
          exec: vi.fn().mockResolvedValue(
            q['customerSnapshot.phone'] === '+201099998888'
              ? { _id: new Types.ObjectId(), status: 'delivered' }
              : null,
          ),
        })),
      } as never,
      {} as never,
      {
        create: reviewCreate,
        find: vi.fn().mockReturnValue({
          select: () => ({ lean: () => ({ exec: vi.fn().mockResolvedValue([{ rating: 5 }]) }) }),
        }),
      } as never,
      {} as never,
    );

    // 1. Self-review by owner userId -> 403
    await expect(
      service.createVendorReview(
        'trusted-store',
        {
          reviewerName: 'صاحب المتجر',
          reviewerPhone: '+201055554444',
          rating: 5,
          comment: 'أفضل متجر في الكون',
        },
        vendorUserId.toString(),
      ),
    ).rejects.toMatchObject({ status: 403 });

    // 2. Self-review by vendor's own phone -> 403
    await expect(
      service.createVendorReview('trusted-store', {
        reviewerName: 'حساب آخر',
        reviewerPhone: '+201011112222',
        rating: 5,
        comment: 'تقييم وهمي لنفسي',
      }),
    ).rejects.toMatchObject({ status: 403 });

    // 3. Real buyer with delivered VendorOrder -> verifiedPurchase = true
    const verified = await service.createVendorReview('trusted-store', {
      reviewerName: 'سارة',
      reviewerPhone: '+201099998888',
      rating: 5,
      comment: 'تعامل ممتاز وتوصيل سريع جدًا',
    });
    expect(verified.verifiedPurchase).toBe(true);

    // 4. Visitor without delivered order -> verifiedPurchase = false
    const unverified = await service.createVendorReview('trusted-store', {
      reviewerName: 'زائر',
      reviewerPhone: '+201077776666',
      rating: 4,
      comment: 'منتجات جميلة جدًا',
    });
    expect(unverified.verifiedPurchase).toBe(false);
  });

  it('flags reported reviews and keeps subscriptions & commissions separated in finance summary', async () => {
    const vendorId = new Types.ObjectId();
    const reviewId = new Types.ObjectId();
    const reviewDoc = {
      _id: reviewId,
      vendorId,
      status: 'published',
      flagReports: [] as Array<Record<string, unknown>>,
      save: vi.fn().mockResolvedValue(true),
    };

    const ledgerDocs = [
      {
        _id: new Types.ObjectId(),
        vendorId,
        entryType: 'subscription_fee',
        status: 'paid',
        amountEgp: 250,
        currency: 'EGP',
        invoiceNumber: 'INV-2026-AAA111',
        descriptionAr: 'اشتراك باقة النمو',
      },
      {
        _id: new Types.ObjectId(),
        vendorId,
        entryType: 'order_commission',
        status: 'pending',
        amountEgp: 45,
        currency: 'EGP',
        descriptionAr: 'عمولة طلب رقم 1',
      },
      {
        _id: new Types.ObjectId(),
        vendorId,
        entryType: 'payout_settlement',
        status: 'settled',
        amountEgp: -500,
        currency: 'EGP',
        descriptionAr: 'تحويل مستحقات',
      },
    ];

    const service = new VendorFinanceService(
      { updateOne: vi.fn().mockResolvedValue({}) } as never,
      {} as never,
      {} as never,
      {
        find: vi.fn().mockReturnValue({
          sort: () => ({ limit: () => ({ exec: vi.fn().mockResolvedValue(ledgerDocs) }) }),
        }),
      } as never,
      {
        findById: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(reviewDoc) }),
        find: vi.fn().mockReturnValue({
          select: () => ({ lean: () => ({ exec: vi.fn().mockResolvedValue([]) }) }),
        }),
      } as never,
      {} as never,
    );

    const flagged = await service.reportVendorReview(reviewId.toString(), 'تقييم مسيء وغير حقيقي');
    expect(flagged.status).toBe('flagged');
    expect(reviewDoc.flagReports).toHaveLength(1);

    const summary = await service.getVendorFinanceSummary(vendorId.toString());
    expect(summary.subscriptionTotalPaidEgp).toBe(250);
    expect(summary.commissionTotalEgp).toBe(45);
    expect(summary.commissionPendingEgp).toBe(45);
    expect(summary.payoutsSettledEgp).toBe(500);
    expect(summary.entries).toHaveLength(3);
  });
});
