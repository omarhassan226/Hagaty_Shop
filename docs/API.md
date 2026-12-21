# HAGATY — API Contracts & Real-Time Event Specification

**Base URL:** `/api/v1`  
**Format:** JSON (`application/json`)  
**Auth:** `HttpOnly` cookies (separate scopes for Storefront and Admin).

---

## 1. Standard Response Envelopes

### Success
```json
{
  "success": true,
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 42,
    "requestId": "req_01J..."
  }
}
```

### Error
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "يرجى التأكد من صحة البيانات المدخلة",
    "details": [{ "field": "phone", "message": "رقم الهاتف المصري غير صحيح" }],
    "requestId": "req_01J..."
  }
}
```

Standard error codes: `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `OUT_OF_STOCK`, `OUTSIDE_DELIVERY_AREA`, `INVALID_STATUS_TRANSITION`, `DUPLICATE_REQUEST`, `RATE_LIMITED`, `INTERNAL_ERROR`.

---

## 2. REST API Modules

### 2.1 System & Health
- `GET /api/v1/health` — Liveness + MongoDB connectivity check.

### 2.2 Public Catalog & Content (Storefront)
- `GET /api/v1/store-settings/public` — Store info, delivery zones (customer fees only, hides courier cost), support hours, homepage config.
- `GET /api/v1/categories` — Active categories tree sorted by `sortOrder`.
- `GET /api/v1/categories/:slug` — Category details + SEO metadata (returns 301 target if slug redirected).
- `GET /api/v1/products` — Published products with pagination, `category`, `minPrice`, `maxPrice`, `inStock`, `featured`, `sort` (`newest|price_asc|price_desc|featured`). *(Never returns `costPrice`.)*
- `GET /api/v1/products/:slug` — Product detail, active variants, related products, suggested bundles, SEO metadata.
- `GET /api/v1/search?q=&page=&limit=` — Arabic/English search across published products.
- `GET /api/v1/bundles` & `GET /api/v1/bundles/:slug` — Published bundles with dynamically derived stock availability.
- `GET /api/v1/pages/:slug` — Editable policy & info pages (`about`, `shipping`, `returns`, `privacy`, `terms`, `faq`, `contact`).
- `GET /api/v1/sitemap-data` — Lightweight list of published product/category/bundle/page slugs + `updatedAt` for Next.js `sitemap.xml`.

### 2.3 Cart, Checkout & Order Tracking
- `POST /api/v1/cart/validate` — Validates client cart items against current DB prices & stock; returns authoritative line items and availability warnings.
- `POST /api/v1/checkout/quote` — Calculates authoritative `subtotal`, `discountTotal` (if coupon provided), `shippingFee` (by `governorate`/`area`), and `grandTotal`. Rejects unsupported areas.
- `POST /api/v1/orders` — Creates COD order. Requires `Idempotency-Key` header. Accepts guest customer info, address, items, optional `couponCode`, optional `visitorSessionId` & `utm` attribution. Atomically decrements stock, creates `InventoryMovement`, upserts `customer_profiles`, emits admin notification, returns `orderNumber` + signed `trackingUrl`.
- `POST /api/v1/orders/track` — Rate-limited verification via `{ orderNumber, phone }` OR `{ orderNumber, token }`. Returns sanitized order summary & `statusHistory` (no internal notes).

### 2.4 First-Party Privacy-Conscious Analytics Ingestion
- `POST /api/v1/analytics/events` — Accepts single or batched events (`page_view`, `view_category`, `view_item`, `search`, `add_to_cart`, `remove_from_cart`, `begin_checkout`, `chat_started`). Strictly validates against PII; upserts `visitor_sessions` and inserts `analytics_events`. Returns `202 Accepted`.
- `POST /api/v1/analytics/heartbeat` — Fallback HTTP heartbeat if WebSocket `/presence` is unavailable.

### 2.5 Customer Accounts (P1)
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/logout`
- `POST /api/v1/auth/refresh`
- `GET /api/v1/me` & `PATCH /api/v1/me`
- `GET /api/v1/me/orders`
- `GET|POST /api/v1/me/addresses` & `PATCH|DELETE /api/v1/me/addresses/:id`

### 2.6 Customer Support Chat
- `POST /api/v1/conversations` — Start guest or authenticated conversation (name, phone, optional `relatedProductId`/`relatedOrderId`). Sets `HttpOnly` `hagaty_chat_token` cookie.
- `GET /api/v1/conversations/:id/messages` — Fetch paginated messages (authorized via customer session or `hagaty_chat_token`).
- `POST /api/v1/conversations/:id/messages` — REST fallback for sending messages when offline/disconnected.
- `PATCH /api/v1/conversations/:id/read` — Mark admin messages as read.

---

### 2.7 Admin Auth & RBAC (`apps/admin`)
- `POST /api/v1/admin/auth/login` — Admin login (sets `hagaty_admin_*` cookies).
- `POST /api/v1/admin/auth/logout`
- `POST /api/v1/admin/auth/refresh`
- `GET /api/v1/admin/auth/me` — Returns current admin user + effective permissions list.
- `GET|POST /api/v1/admin/users` & `PATCH /api/v1/admin/users/:id` — Manage staff accounts & roles (`super_admin` only).

### 2.8 Admin Catalog, Inventory & Media
- `GET|POST /api/v1/admin/products` & `GET|PATCH|DELETE /api/v1/admin/products/:id` — Full CRUD including `costPrice`, variants, status, SEO.
- `POST /api/v1/admin/uploads/image` — Validated image upload to Cloudinary/R2.
- `GET|POST /api/v1/admin/categories` & `PATCH|DELETE /api/v1/admin/categories/:id`
- `GET|POST /api/v1/admin/bundles` & `PATCH|DELETE /api/v1/admin/bundles/:id`
- `POST /api/v1/admin/inventory/adjustments` — Manual restock/adjustment with mandatory reason (`InventoryMovement` + `AuditLog`).
- `GET /api/v1/admin/inventory/movements` — Paginated stock ledger.

### 2.9 Admin Orders & Customer CRM
- `GET /api/v1/admin/orders` — Filter by `status`, `governorate`, `paymentStatus`, `utmCampaign`, date range, search by `orderNumber`/`phone`.
- `GET /api/v1/admin/orders/:id` — Full order detail including `unitCostSnapshot`, `actualCourierCost`, `packagingCost`, `internalNotes`, `statusHistory`.
- `PATCH /api/v1/admin/orders/:id/status` — Enforces valid state transitions; restores stock automatically on `cancelled`/`returned`; records reason.
- `PATCH /api/v1/admin/orders/:id/payment` — Mark COD as `paid` / `failed` / `refunded`.
- `PATCH /api/v1/admin/orders/:id/costs` — Adjust `actualCourierCost` or `packagingCost` if different from default.
- `PATCH /api/v1/admin/orders/:id/notes` — Update `internalNotes`.
- `GET /api/v1/admin/customers` — Unified customer directory with search & `codRiskLevel` filter.
- `GET /api/v1/admin/customers/:id` — Customer profile, stats, COD refusal rate, full order history, internal notes.
- `PATCH /api/v1/admin/customers/:id/notes`

### 2.10 Admin BI & Analytics Dashboard (v2.0)
All analytics endpoints accept `?from=YYYY-MM-DD&to=YYYY-MM-DD` (default last 30 days, Africa/Cairo timezone):
- `GET /api/v1/admin/analytics/overview` — KPI cards: Orders by status, Gross Order Value, Delivered Revenue, AOV, Conversion Rate, Live Visitors, Low-Stock Count, Open Chats.
- `GET /api/v1/admin/analytics/live-visitors` — Real-time active sessions (`lastSeenAt >= now - 2m`), active pages, device & source breakdown.
- `GET /api/v1/admin/analytics/products` — Most viewed products, ATC rate, conversion rate, high-interest/low-conversion list, out-of-stock demand.
- `GET /api/v1/admin/analytics/categories` — Views, orders, revenue, and share by category.
- `GET /api/v1/admin/analytics/search` — Top searched terms, **zero-result searches**, search volume trends.
- `GET /api/v1/admin/analytics/funnel` — 6-step conversion funnel (`Session → View → ATC → Checkout → Created → Delivered`) with optional `utmCampaign` filter.
- `GET /api/v1/admin/analytics/abandoned-carts` — Abandoned cart count, abandonment rate, estimated value, and top abandoned products.
- `GET /api/v1/admin/analytics/traffic` — Breakdown by `utm_source`, `utm_medium`, `utm_campaign`, `referrerDomain` with sessions, orders, delivered orders, revenue, ad spend, and ROAS/CAC.
- `GET /api/v1/admin/analytics/profit-loss` *(Requires `finance:read`)* — Full Unit Economics & P&L: Gross Value, Delivered Revenue, COGS, Packaging, Shipping P&L, Ad Spend, Contribution Margin, Fixed Expenses, Net Profit, Refusal Rate. Supports `?format=csv`.
- `GET /api/v1/admin/analytics/inventory-intelligence` — Total capital tied in stock (overall & per category), low/out-of-stock list, sales velocity (units/day), days of stock remaining, fast vs. slow movers.

### 2.11 Admin Expenses, Support, Notifications, Promotions, Content & Settings
- `GET|POST /api/v1/admin/expenses` & `PATCH|DELETE /api/v1/admin/expenses/:id` *(Log ad spend per campaign & operating costs)*
- `GET /api/v1/admin/conversations`, `GET|POST /api/v1/admin/conversations/:id/messages`, `PATCH /api/v1/admin/conversations/:id/status`
- `GET /api/v1/admin/notifications` & `PATCH /api/v1/admin/notifications/:id/read`
- `CRUD /api/v1/admin/coupons` (P1)
- `CRUD /api/v1/admin/content` (P1)
- `GET|PATCH /api/v1/admin/settings`
- `GET /api/v1/admin/audit-logs`

---

## 3. Socket.IO Real-Time Event Contract

### Namespace `/presence` (Public Storefront)
- **Auth:** Anonymous `visitorSessionId` (UUID) in handshake auth. No PII.
- **Client → Server:**
  - `presence:page_change` `{ path, deviceType, utmSource? }`
- **Server behavior:** Updates in-memory live visitor map + throttles `visitor_sessions.lastSeenAt` writes (max once per 30s) and broadcasts aggregated counts to `/admin` every 5s.

### Namespace `/chat` (Customer + Admin)
- **Auth:** Verified via `hagaty_chat_token` / `hagaty_cust_at` / `hagaty_admin_at` cookie on handshake.
- **Client → Server:**
  - `chat:join` `{ conversationId }` *(server verifies membership; returns ack `{ ok, error? }`)*
  - `chat:message:send` `{ conversationId, text, clientMessageId }` *(persists to MongoDB first, returns ack with saved message)*
  - `chat:typing` `{ conversationId, isTyping }`
  - `chat:read` `{ conversationId }`
- **Server → Client:**
  - `connection:ready` `{ serverTime }`
  - `chat:message:new` `{ message }`
  - `chat:message:read` `{ conversationId, readBy, readAt }`
  - `chat:typing` `{ conversationId, senderType, isTyping }`

### Namespace `/admin` (Admin Dashboard Only)
- **Auth:** Verified `hagaty_admin_at` cookie; joins `admin:global` and permission-scoped rooms.
- **Server → Client:**
  - `notification:new` `{ notification }`
  - `order:status:updated` `{ orderId, orderNumber, orderStatus }`
  - `visitors:live_update` `{ activeCount, byPage: Array<{ path, count }>, byDevice: { mobile, desktop } }`
