# HAGATY Multi-Vendor Marketplace — Migration & Rollback Runbook

> **CRITICAL RULE:** NEVER run the migration or deploy `feat/phase-6-multi-vendor-marketplace` directly to live production without first testing the exact steps on a **clone of the Production MongoDB database**!

---

## 1. Required Production Environment Variables (Before Deploy)

Because Vendor Auth strictly isolates JWT secrets and **refuses to fall back** to Admin/Customer secrets in production, add these two unique 64-char random secrets to `~/hagaty/.env` before starting the API:

```bash
# Generate two strong secrets on the server:
openssl rand -hex 32
openssl rand -hex 32

# Add to ~/hagaty/.env:
JWT_VENDOR_ACCESS_SECRET="<paste-first-64-char-hex>"
JWT_VENDOR_REFRESH_SECRET="<paste-second-64-char-hex>"
```

---

## 2. Pre-Deployment Backup & Clone Verification

1. **Snapshot MongoDB Atlas (`hagaty_prod`)** via Atlas Backup / `mongodump`:
   ```bash
   mongodump --uri="$MONGODB_URI" --out="/home/omar/backups/hagaty_pre_marketplace_$(date +%F_%H%M)"
   ```
2. **Restore into a temporary clone DB (`hagaty_staging_clone`)** and run the migration in dry-run then apply mode:
   ```bash
   cd ~/hagaty/apps/api
   MONGODB_URI="<staging-clone-uri>" npx ts-node -r tsconfig-paths/register src/scripts/migrate-marketplace-v1.ts
   MONGODB_URI="<staging-clone-uri>" npx ts-node -r tsconfig-paths/register src/scripts/migrate-marketplace-v1.ts --apply
   ```
3. Verify on the clone DB:
   - All existing `products` have `ownerType: "platform"` and `approvalStatus: "approved"`.
   - Zero existing `orders`, `users`, or `customer_profiles` were modified or deleted.
   - `subscription_plans` contains `early_vendor`, `growth`, `pro`.

---

## 3. Full Production Rollback Procedure (Code + Env + Data)

If any issue occurs after deploying `feat/phase-6-multi-vendor-marketplace`:

### Step A — Roll back Application Release
```bash
cd ~/hagaty
git checkout feat/phase-4-realtime-chat-notifications
git pull origin feat/phase-4-realtime-chat-notifications
bash deploy/deploy.sh
```

### Step B — Verify Health & Live Storefront
```bash
curl -s http://127.0.0.1:4000/api/v1/health
pm2 status
```
Check `https://hagaty.shop/ar` and `https://admin.hagaty.shop/login`.

### Step C — Database Safety Guarantee
All Marketplace schema changes are **100% additive**:
- Existing `orders`, `products`, `users`, and `store_settings` remain 100% readable by the previous release (`feat/phase-4-realtime-chat-notifications`) without needing a destructive DB restore.
- New collections (`vendors`, `vendor_orders`, `vendor_subscriptions`, `subscription_plans`, `vendor_ledger_entries`, `vendor_reviews`) are ignored by the previous release and remain safely preserved for diagnosis.
- If a full point-in-time DB restore is ever required, restore from the pre-deploy `mongodump` taken in Section 2:
  ```bash
  mongorestore --uri="$MONGODB_URI" --drop "/home/omar/backups/hagaty_pre_marketplace_<timestamp>"
  ```
