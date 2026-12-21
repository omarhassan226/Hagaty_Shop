# HAGATY — MongoDB Database Schema & Index Plan

**Database:** MongoDB (Mongoose with strict TypeScript schemas)  
**Storage Optimization:** Designed for MongoDB Atlas M0 Free Tier (512 MB) in MVP with TTL cleanup on raw telemetry and permanent daily BI rollups.

---

## 1. Collection Overview (22 Collections)

| Domain | Collections |
|---|---|
| **Identity & Access** | `users`, `refresh_sessions`, `addresses` |
| **Catalog & Content** | `categories`, `products`, `bundles`, `content_pages`, `slug_redirects`, `store_settings` |
| **Commerce & Fulfillment** | `carts`, `orders`, `inventory_movements`, `coupons`, `customer_profiles` |
| **Support & Operations** | `conversations`, `messages`, `notifications`, `audit_logs` |
| **BI, Analytics & Finance (v2.0)** | `visitor_sessions`, `analytics_events`, `daily_analytics_rollups`, `expenses` |

---

## 2. Detailed Schema Definitions

### 2.1 Identity & Access

#### `users`
- `_id`: ObjectId
- `name`: string (required)
- `email`: string (optional, lowercase, unique sparse)
- `phone`: string (normalized Egyptian format `+201XXXXXXXXX`, unique sparse)
- `passwordHash`: string (`select: false`)
- `role`: `'customer' | 'super_admin' | 'operations_manager' | 'support_agent' | 'analyst'`
- `permissions`: `string[]` *(optional granular overrides, e.g. `['finance:read', 'orders:write']`)*
- `isActive`: boolean (default `true`)
- `emailVerifiedAt` / `phoneVerifiedAt` / `lastLoginAt`: Date
- `timestamps`: `createdAt`, `updatedAt`
- **Indexes:** `{ email: 1 }` (unique, sparse), `{ phone: 1 }` (unique, sparse), `{ role: 1, isActive: 1 }`.

#### `refresh_sessions`
- `_id`: ObjectId
- `userId`: ObjectId (ref `users`)
- `appScope`: `'storefront' | 'admin'` *(strict session isolation)*
- `tokenHash`: string (SHA-256 of refresh token)
- `familyId`: string (UUID for rotation reuse detection)
- `userAgent`: string
- `expiresAt`: Date
- `revokedAt`: Date (nullable)
- **Indexes:** `{ tokenHash: 1 }` (unique), `{ userId: 1, appScope: 1 }`, `{ expiresAt: 1 }` (TTL `expireAfterSeconds: 0`).

#### `addresses`
- `_id`, `userId` (ref `users`), `recipientName`, `phone`, `governorate` (`'Ismailia' | 'Suez' | 'Port Said'`), `city`, `area`, `street`, `building`, `floor`, `apartment`, `landmark`, `deliveryNotes`, `isDefault`, timestamps.
- **Indexes:** `{ userId: 1, isDefault: -1 }`.

---

### 2.2 Catalog & Content

#### `categories`
- `_id`, `name: { ar, en? }`, `slug` (unique, lowercase), `description: { ar, en? }`, `image: { url, alt, width, height }`, `parentId` (nullable ref `categories`), `sortOrder` (number), `isActive` (boolean), `seoTitle: { ar, en? }`, `seoDescription: { ar, en? }`, timestamps.
- **Indexes:** `{ slug: 1 }` (unique), `{ isActive: 1, sortOrder: 1 }`, `{ parentId: 1 }`.

#### `products`
*(Variants are embedded for single-query storefront reads and atomic stock updates, since curated SKUs have small variant counts 1–10.)*
- `_id`: ObjectId
- `name`: `{ ar: string, en?: string }`
- `slug`: string (unique)
- `sku`: string (unique)
- `categoryIds`: ObjectId[] (ref `categories`)
- `shortDescription` / `description`: `{ ar: string, en?: string }`
- `benefits`: `{ ar: string[], en?: string[] }`
- `specifications`: `Array<{ key: { ar, en? }, value: { ar, en? } }>`
- `images`: `Array<{ url, publicId, alt, width, height, sortOrder }>`
- `hasVariants`: boolean
- `variants`: `Array<{ _id: ObjectId, sku: string, attributes: Record<string, string>, priceOverride?: number, costPriceOverride?: number, stockQuantity: number, imageUrl?: string, isActive: boolean }>`
- `costPrice`: number (`select: false` by default — **admin-only**)
- `basePrice`: number (EGP)
- `compareAtPrice`: number (optional; must be `> basePrice` if set)
- `currency`: `'EGP'`
- `stockQuantity`: number *(used when `hasVariants === false`)*
- `lowStockThreshold`: number (default `3`)
- `tags`: string[]
- `status`: `'draft' | 'published' | 'archived'`
- `isFeatured`: boolean
- `badge`: `string | null` (e.g., `'جديد'`, `'عرض'`)
- `seoTitle` / `seoDescription`: `{ ar?: string, en?: string }`
- `publishedAt`: Date
- `timestamps`
- **Indexes:**
  - `{ slug: 1 }` (unique)
  - `{ sku: 1 }` (unique)
  - `{ 'variants.sku': 1 }` (unique, sparse)
  - `{ status: 1, categoryIds: 1, isFeatured: -1, createdAt: -1 }`
  - `{ status: 1, basePrice: 1 }`
  - Text index: `{ 'name.ar': 'text', 'name.en': 'text', tags: 'text', sku: 'text' }` (with `default_language: 'none'` so Arabic & English tokenize cleanly without English stemmer mangling Arabic).

#### `bundles`
- `_id`, `name: { ar, en? }`, `slug` (unique), `description: { ar, en? }`, `items: Array<{ productId, variantId?, quantity }>`, `bundlePrice`, `compareAtPrice?`, `packagingCostOverride?`, `image`, `status: 'draft' | 'published' | 'archived'`, `stockPolicy: 'derived' | 'fixed'`, `fixedStockQuantity?`, `seoTitle`, `seoDescription`, timestamps.
- **Indexes:** `{ slug: 1 }` (unique), `{ status: 1 }`.

#### `content_pages`
- `_id`, `slug` (`about`, `contact`, `shipping`, `returns`, `privacy`, `terms`, `faq`), `title: { ar, en? }`, `body: { ar, en? }`, `seoTitle`, `seoDescription`, `isPublished`, timestamps.
- **Indexes:** `{ slug: 1 }` (unique).

#### `slug_redirects`
- `_id`, `entityType: 'product' | 'category' | 'bundle'`, `oldSlug`, `newSlug`, `createdAt`.
- **Indexes:** `{ entityType: 1, oldSlug: 1 }` (unique).

#### `store_settings` *(Singleton document)*
- `storeName`, `logoUrl`, `defaultLanguage: 'ar'`, `currency: 'EGP'`, `contactPhone`, `whatsappNumber`, `contactEmail`, `socialLinks`, `supportHours`
- `deliveryZones`: `Array<{ governorate, areas: string[], customerShippingFee: number, estimatedCourierCost: number, estimatedDeliveryText: { ar, en? }, isActive: boolean }>`
- `defaultPackagingCost`: number (e.g. `15` EGP)
- `homepageConfig`: `{ heroBanners: [...], featuredProductIds: [...], featuredBundleIds: [...] }`
- `seoDefaults`: `{ titleTemplate, defaultDescription, ogImageUrl, gscVerification?, bingVerification? }`

---

### 2.3 Commerce, Fulfillment & Customer Intelligence

#### `carts`
- `_id`, `userId?`, `guestSessionId` (UUID), `items: Array<{ itemType: 'product' | 'bundle', productId?, variantId?, bundleId?, quantity }>`, `couponCode?`, `updatedAt`.
- **Indexes:** `{ guestSessionId: 1 }` (unique, sparse), `{ userId: 1 }` (sparse), `{ updatedAt: 1 }` (TTL: 30 days).

#### `orders`
- `_id`: ObjectId
- `orderNumber`: string (unique, non-sequential e.g. `HGT-2612-8K4P9`)
- `trackingTokenHash`: string *(HMAC hash for secure tracking link)*
- `userId`: ObjectId (optional)
- `customerProfileId`: ObjectId (ref `customer_profiles`)
- `customer`: `{ name, phone, email? }`
- `deliveryAddress`: `{ governorate, city, area, street, building?, floor?, apartment?, landmark?, deliveryNotes? }`
- `items`: `Array<{ itemType: 'product' | 'bundle', productId?, variantId?, bundleId?, sku, nameSnapshot, variantSnapshot?, imageSnapshot?, unitPriceSnapshot, unitCostSnapshot, quantity, lineTotal, lineCostTotal }>`
- **Financial & Unit Economics Snapshot:**
  - `subtotal`: number
  - `discountTotal`: number
  - `couponCode`: string (optional)
  - `shippingFee`: number *(charged to customer)*
  - `actualCourierCost`: number *(estimated from zone, editable by admin)*
  - `packagingCost`: number *(from store settings default, editable by admin)*
  - `grandTotal`: number (`subtotal - discountTotal + shippingFee`)
  - `totalCogs`: number (`sum(lineCostTotal)`)
  - `currency`: `'EGP'`
- **Status & Payment:**
  - `paymentMethod`: `'cod'`
  - `paymentStatus`: `'pending' | 'paid' | 'failed' | 'refunded'`
  - `orderStatus`: `'pending_confirmation' | 'confirmed' | 'preparing' | 'ready_for_dispatch' | 'out_for_delivery' | 'delivered' | 'cancelled' | 'returned'`
  - `statusHistory`: `Array<{ status, note?, reason?, changedBy?, changedAt }>`
  - `cancellationOrReturnReason`: string (optional)
- **Attribution (v2.0):**
  - `visitorSessionId`: string (optional)
  - `attribution`: `{ utmSource?, utmMedium?, utmCampaign?, utmContent?, utmTerm?, referrerDomain?, landingPage? }`
- `customerNotes`: string
- `internalNotes`: string (`select: false` on public endpoints)
- `source`: `'website' | 'admin' | 'whatsapp'`
- `idempotencyKey`: string (unique, sparse)
- `deliveredAt`: Date (optional)
- `timestamps`
- **Indexes:**
  - `{ orderNumber: 1 }` (unique)
  - `{ idempotencyKey: 1 }` (unique, sparse)
  - `{ 'customer.phone': 1, createdAt: -1 }`
  - `{ orderStatus: 1, createdAt: -1 }`
  - `{ deliveredAt: -1 }`
  - `{ 'attribution.utmCampaign': 1, orderStatus: 1 }`

#### `customer_profiles` *(v2.0 — Unified Guest + Registered CRM)*
- `_id`, `phone` (normalized, unique), `userId?`, `name`, `email?`, `lastGovernorate`, `lastArea`
- `stats`: `{ totalOrders, deliveredOrders, cancelledOrders, returnedOrders, totalDeliveredSpend, lastOrderAt }`
- `codRiskLevel`: `'normal' | 'watch' | 'high_risk'` *(computed from refusal/return rate)*
- `internalNotes`: string
- `timestamps`
- **Indexes:** `{ phone: 1 }` (unique), `{ 'stats.totalDeliveredSpend': -1 }`, `{ codRiskLevel: 1 }`.

#### `inventory_movements`
- `_id`, `productId`, `variantId?`, `sku`, `quantityChange` (+/-), `stockAfter`, `reason: 'order_created' | 'order_cancelled' | 'order_returned' | 'manual_restock' | 'manual_adjustment' | 'damaged'`, `referenceType: 'order' | 'manual'`, `referenceId?`, `note?`, `performedBy?`, `createdAt`.
- **Indexes:** `{ productId: 1, createdAt: -1 }`, `{ referenceId: 1 }`.

#### `coupons` (P1)
- `_id`, `code` (uppercase, unique), `discountType: 'fixed' | 'percentage'`, `discountValue`, `minimumOrderValue`, `usageLimit`, `usageCount`, `startsAt`, `expiresAt`, `isActive`, `allowedCategoryIds?`, `allowedProductIds?`, timestamps.
- **Indexes:** `{ code: 1 }` (unique), `{ isActive: 1, startsAt: 1, expiresAt: 1 }`.

---

### 2.4 Support, Notifications & Audit

#### `conversations`
- `_id`, `customerId?`, `guestSessionId`, `customerName`, `customerPhone`, `relatedOrderId?`, `relatedProductId?`, `status: 'open' | 'pending' | 'closed'`, `isBlocked: boolean`, `assignedTo?`, `lastMessageAt`, `lastMessagePreview`, `unreadCountCustomer`, `unreadCountAdmin`, timestamps.
- **Indexes:** `{ status: 1, lastMessageAt: -1 }`, `{ guestSessionId: 1 }`, `{ customerId: 1 }`.

#### `messages`
- `_id`, `conversationId`, `senderType: 'customer' | 'admin' | 'support'`, `senderId?`, `messageType: 'text'`, `text`, `readAt?`, `createdAt`.
- **Indexes:** `{ conversationId: 1, createdAt: 1 }`.

#### `notifications`
- `_id`, `recipientType: 'admin' | 'customer'`, `recipientId?` (null = broadcast to all admins with permission), `type: 'new_order' | 'order_status' | 'new_message' | 'low_stock' | 'system'`, `title`, `body`, `data: Record<string, string>`, `readBy: ObjectId[]`, `createdAt`.
- **Indexes:** `{ recipientType: 1, createdAt: -1 }`, `{ recipientId: 1, createdAt: -1 }`.

#### `audit_logs`
- `_id`, `actorId`, `actorRole`, `action` (e.g. `product.price_updated`, `order.status_changed`, `inventory.adjusted`, `user.role_updated`), `entityType`, `entityId`, `before?`, `after?`, `createdAt`.
- **Indexes:** `{ createdAt: -1 }`, `{ entityType: 1, entityId: 1 }`, `{ actorId: 1, createdAt: -1 }`.

---

### 2.5 BI, Analytics & Finance (v2.0)

#### `visitor_sessions` *(Anonymous, Privacy-Conscious)*
- `_id`: ObjectId
- `sessionId`: string (UUID v4, unique)
- `deviceType`: `'mobile' | 'tablet' | 'desktop'`
- `landingPage`: string
- `lastPage`: string
- `referrerDomain`: string (nullable, domain only e.g. `instagram.com`)
- `utm`: `{ source?, medium?, campaign?, content?, term? }`
- `pageViewsCount`: number
- `hasViewedProduct`: boolean
- `hasAddedToCart`: boolean
- `hasBegunCheckout`: boolean
- `convertedOrderId`: ObjectId (optional)
- `cartSnapshotValue`: number *(for abandoned cart sizing)*
- `startedAt`: Date
- `lastSeenAt`: Date
- **Indexes:**
  - `{ sessionId: 1 }` (unique)
  - `{ lastSeenAt: -1 }` *(powers Live Visitors query)*
  - `{ startedAt: -1, 'utm.source': 1, 'utm.campaign': 1 }`
  - `{ hasAddedToCart: 1, convertedOrderId: 1, lastSeenAt: -1 }` *(powers Abandoned Cart report)*
  - TTL index on `{ startedAt: 1 }` (`expireAfterSeconds: 7776000` = 90 days).

#### `analytics_events` *(Raw Append-Only Telemetry — Zero PII)*
- `_id`: ObjectId
- `sessionId`: string (anonymous UUID)
- `eventType`: `'page_view' | 'view_category' | 'view_item' | 'search' | 'add_to_cart' | 'remove_from_cart' | 'begin_checkout' | 'purchase' | 'chat_started' | 'coupon_applied'`
- `path`: string
- `productId`: ObjectId (optional)
- `categoryId`: ObjectId (optional)
- `bundleId`: ObjectId (optional)
- `searchQuery`: string (optional, normalized lowercase/trimmed)
- `searchResultsCount`: number (optional)
- `quantity`: number (optional)
- `value`: number (optional, EGP)
- `utmSource` / `utmCampaign`: string (optional)
- `createdAt`: Date
- **Indexes:**
  - `{ eventType: 1, createdAt: -1 }`
  - `{ productId: 1, eventType: 1, createdAt: -1 }`
  - `{ categoryId: 1, eventType: 1, createdAt: -1 }`
  - `{ eventType: 1, searchQuery: 1, createdAt: -1 }`
  - `{ sessionId: 1, createdAt: 1 }`
  - TTL index on `{ createdAt: 1 }` (`expireAfterSeconds: 7776000` = 90 days).

#### `daily_analytics_rollups` *(Permanent Pre-Aggregated BI Tables)*
- `_id`: ObjectId
- `date`: string (`YYYY-MM-DD`, Africa/Cairo timezone)
- `dimensionType`: `'store' | 'product' | 'category' | 'campaign' | 'search_term'`
- `dimensionKey`: string (`'all'`, `productId`, `categoryId`, `utmSource::utmCampaign`, or normalized search query)
- `metrics`: `{ sessions, pageViews, productViews, addToCarts, beginCheckouts, ordersCreated, ordersDelivered, revenue, cogs, searches, zeroResultSearches }`
- **Indexes:** `{ dimensionType: 1, date: -1, dimensionKey: 1 }` (unique).

#### `expenses` *(v2.0 — Ad Spend & Operating Costs for Net Profit)*
- `_id`: ObjectId
- `date`: string (`YYYY-MM-DD`)
- `category`: `'ads' | 'packaging_bulk' | 'samples' | 'tools_hosting' | 'shipping_loss' | 'other_fixed'`
- `amount`: number (EGP)
- `utmSource`: string (optional, e.g. `facebook`, `instagram`, `tiktok`)
- `utmCampaign`: string (optional — enables exact campaign ROAS & CAC!)
- `note`: string
- `createdBy`: ObjectId (ref `users`)
- `timestamps`
- **Indexes:** `{ date: -1, category: 1 }`, `{ utmCampaign: 1, date: -1 }`.
