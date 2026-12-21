# HAGATY — System Architecture, Security & Deployment Plan

**Version:** 2.0  
**Scope:** E-Commerce Storefront + Owner Admin & BI Dashboard + Modular API & Real-Time Gateway

---

## 1. High-Level Architecture & Topology

HAGATY is architected as a **pnpm + Turborepo Monorepo** containing three deployable applications and four internal shared packages:

```text
hagaty/
├── apps/
│   ├── storefront/         # Next.js (App Router) — Customer Website (hagaty.shop)
│   ├── admin/              # Next.js (App Router) — Owner Admin & BI Dashboard (admin.hagaty.shop)
│   └── api/                # NestJS + TypeScript — REST API (/api/v1) + Socket.IO + Cron Rollups
├── packages/
│   ├── shared-types/       # Pure TypeScript DTOs, enums, API response envelopes (browser-safe)
│   ├── validation/         # Shared Zod validation schemas (phone, address, checkout, events)
│   ├── ui/                 # Shared accessible RTL-ready UI primitives (Tailwind + Radix)
│   └── config/             # Shared ESLint, Prettier, TypeScript configs
├── docs/
│   ├── SRS-v2.0.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── API.md
│   └── ROADMAP.md
├── .env.example
└── turbo.json
```

### Logical Data Flow

```mermaid
flowchart LR
    Customer["Customer Browser\n(Mobile/Desktop)"] -->|HTTPS SSR/ISR| Storefront["apps/storefront\nNext.js (hagaty.shop)"]
    Owner["Owner / Staff Browser"] -->|HTTPS noindex| Admin["apps/admin\nNext.js (admin.hagaty.shop)"]

    Storefront -->|REST /api/v1| API["apps/api\nNestJS + Socket.IO"]
    Admin -->|REST /api/v1| API
    Customer -.->|WSS /chat & /presence| API
    Owner -.->|WSS /admin & /chat| API

    API -->|Mongoose| Mongo[("MongoDB Atlas\n(M0 Free -> M10)")]
    API -->|Signed Uploads| Media["Cloudinary / Cloudflare R2\n(Product Images)"]
    API -->|Transactional| Email["Resend / Brevo\n(Order & Admin Emails)"]
```

### Key Architectural Boundaries
- **Strict Frontend/Backend Separation:** Neither `apps/storefront` nor `apps/admin` connects directly to MongoDB. All business logic, pricing, shipping, inventory checks, RBAC, and analytics rollups live exclusively in `apps/api`.
- **Two Separate Frontend Apps:**
  - `apps/storefront` stays ultra-lightweight for Core Web Vitals & SEO (zero admin charts, zero admin table libraries, zero admin routes in its JS bundle).
  - `apps/admin` uses rich charting/BI components (e.g., Recharts/TanStack Table), enforces `noindex, nofollow`, and uses separate cookie names/origins from the storefront.
- **Graceful Degradation:** If Socket.IO or analytics ingestion is temporarily unavailable, browsing, cart, checkout, and order tracking continue working via REST with zero disruption.

---

## 2. Backend Framework Choice: NestJS vs. Express

**Recommendation: NestJS (with Fastify or Express adapter, TypeScript strict mode).**

| Criterion | NestJS (Recommended) | Plain Express |
|---|---|---|
| **Domain Complexity** | HAGATY v2.0 has **14+ distinct modules** (Catalog, Cart, Orders, Inventory, Customers, Chat, Notifications, Analytics Ingestion, BI Rollups, Expenses, RBAC, Audit, Content, Settings). NestJS enforces clean modular boundaries out of the box. | Requires manually inventing folder conventions, DI, and module isolation. |
| **RBAC & Security** | First-class `@UseGuards()`, custom `@RequirePermissions('finance:read')` decorators, global validation pipes, and interceptors. | Easy to accidentally miss middleware on a new admin endpoint. |
| **Real-Time (Socket.IO)** | Built-in `@WebSocketGateway()` shares the exact same Auth services, Mongoose models, and DTOs as REST controllers. | Requires manual glue code between Express and Socket.IO. |
| **Background Jobs / Rollups** | Built-in `@nestjs/schedule` for daily analytics rollups, abandoned cart aggregation, and cleanup without needing Redis/BullMQ on Day 1. | Requires separate cron libraries and lifecycle wiring. |
| **Maintainability** | High predictability for phased AI + human development. | Prone to drift as features grow. |

---

## 3. Real-Time Strategy: Embedded Socket.IO vs. Managed Service

**Recommendation: Embedded Socket.IO inside `apps/api` on a persistent Node host.**

### Why Not a Managed Service (Pusher / Ably) in MVP?
- Managed real-time services charge per concurrent connection / message volume. With v2.0 adding **Live Visitors (`/presence`)** alongside **Live Chat** and **Admin Notifications**, every visitor opens a lightweight presence connection. On a paid SaaS tier, this creates unpredictable bills that conflict with the **EGP 500/month tools budget**.
- Hosting `apps/api` on a single persistent Node instance (VPS or Railway/Render) handles thousands of concurrent Socket.IO connections for **0 EGP extra**.

### Three Isolated Socket.IO Namespaces
1. `/presence` (Public Storefront): Anonymous visitor heartbeat (`visitorSessionId`, current `path`, `deviceType`, `utm_source`). Emits throttled live count updates to `/admin` room. Zero PII.
2. `/chat` (Authenticated Customer / Verified Guest Token + Admin): Strict room membership check (`conversation:<id>`) before `join` and `send`. Messages are always persisted to MongoDB *before* broadcasting.
3. `/admin` (Authenticated Admin/Support only): Receives `notification:new`, `order:created`, `chat:message:new`, and throttled `visitors:live_update`.

### Future Horizontal Scaling Path
If traffic outgrows a single Node instance later, attach `@socket.io/redis-adapter` without changing any client or event contracts.

---

## 4. Cost-Conscious Hosting & Deployment Topology

Designed to stay within **0–300 EGP/month** during MVP (well under the 500 EGP budget):

| Component | Recommended MVP Host | Est. Monthly Cost | Alternative |
|---|---|---|---|
| `apps/storefront` | Vercel (Hobby) or Cloudflare Pages | **0 EGP** | Docker on same VPS |
| `apps/admin` | Vercel (Hobby) or Cloudflare Pages | **0 EGP** | Docker on same VPS |
| `apps/api` (NestJS + Socket.IO) | Hetzner Cloud CX22 (~€4.5/mo) or Railway Starter ($5/mo) | **~230–250 EGP** | Render Starter ($7/mo) |
| Database | **MongoDB Atlas M0 Free Tier** (512 MB) | **0 EGP** | Atlas M10 when scaling |
| Image Storage / CDN | **Cloudflare R2** (10 GB free, 0 egress) or **Cloudinary Free** | **0 EGP** | S3 + CloudFront later |
| Transactional Email | **Resend** (3,000 emails/mo free) or Brevo | **0 EGP** | SMTP provider |
| Domain | `hagaty.shop` (confirm renewal price before purchase) | ~40–100 EGP/mo amortized | `.com` / `.store` |
| Error Monitoring | Sentry Free Tier (5,000 errors/mo) | **0 EGP** | Structured JSON logs |

> **Important Deployment Note:** Do **not** deploy `apps/api` on cPanel shared hosting or serverless functions (Vercel Functions), because Socket.IO persistent connections and scheduled rollup jobs require a continuously running Node.js process.

---

## 5. Authentication & Session Strategy

### 5.1 Cookie-Based Sessions (No `localStorage` Tokens)
- **Password Hashing:** `argon2` (`argon2id`).
- **Tokens:** Short-lived JWT Access Token (15 min) + opaque Rotating Refresh Token (14 days, SHA-256 hashed in `refresh_sessions` collection).
- **Cookie Isolation:**
  - Storefront cookies: `hagaty_cust_at`, `hagaty_cust_rt` (`HttpOnly`, `Secure`, `SameSite=Lax`).
  - Admin cookies: `hagaty_admin_at`, `hagaty_admin_rt` (`HttpOnly`, `Secure`, `SameSite=Strict`, scoped to `admin.hagaty.shop`).
- **Revocation:** Logout deletes the `refresh_sessions` record; reuse of a rotated token revokes the entire session family.

### 5.2 Guest Checkout & Order Tracking Verification
- Guest orders require **no account**.
- Order numbers are non-sequential (e.g., `HGT-2612-8K4P9`) to prevent enumeration.
- **Tracking Verification (MVP):** Customer provides `orderNumber` + last 4 digits (or full) checkout `phone` → API validates both and returns a sanitized order status view (never exposing full street address or internal notes). Optionally, order confirmation returns a signed tracking URL (`?t=<hmac_token>`) for one-click tracking.

### 5.3 Guest Chat Identity
- Starting a guest chat issues a signed `HttpOnly` cookie (`hagaty_chat_token`) containing `{ conversationId, guestSessionId }`.
- Every REST and Socket.IO chat call verifies that the token matches the requested `conversationId`.

---

## 6. SEO & Performance Implementation Plan

### 6.1 Storefront SEO (`apps/storefront`)
- **Server Components by Default:** Homepage, Category pages, Product pages, Bundle pages, and Policy pages render full Arabic HTML on the server using Next.js App Router with ISR (`revalidate: 60`–`300`s + on-demand revalidation webhook when admin updates a product).
- **URL Structure:**
  - `/ar` (Homepage)
  - `/ar/category/[slug]`
  - `/ar/products/[slug]`
  - `/ar/gifts/[slug]`
  - `/ar/pages/[slug]`
- **Metadata & Structured Data:**
  - Dynamic `generateMetadata()` per page with unique Arabic `<title>`, `<meta name="description">`, canonical URL, and Open Graph tags.
  - JSON-LD scripts: `OnlineStore` + `WebSite` (`SearchAction`) on homepage; `BreadcrumbList` + `Product` + `Offer` (real price, `EGP`, real `InStock`/`OutOfStock` availability — **never fake ratings**) on product pages.
- **Technical SEO:**
  - Dynamic `sitemap.xml` (only `status: 'published'` products & active non-empty categories) and `robots.txt`.
  - `noindex` on `/ar/cart`, `/ar/checkout`, `/ar/track`, `/ar/search`, `/ar/account`.
  - `slug_redirects` collection checked in Next.js middleware/route to serve **301 Permanent Redirects** when a product/category slug changes.

### 6.2 Performance & Core Web Vitals
- **Targets (Mobile 75th percentile):** LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1.
- **Images:** `next/image` with explicit `width`/`height`, WebP/AVIF, `priority` only on hero/primary product image, lazy-load below the fold.
- **Fonts:** `next/font/google` (`Cairo` or `IBM Plex Sans Arabic`) with `display: 'swap'` and only weights `400, 600, 700`.
- **Non-Blocking Analytics:** First-party tracker uses `navigator.sendBeacon` (fallback `fetch` with `keepalive: true`) and never blocks rendering or interaction.

---

## 7. Security Threat Checklist

| Threat | Mitigation |
|---|---|
| **Price / Shipping / Discount Tampering** | Backend ignores all client prices; recalculates subtotal, coupon discount, and Canal-city shipping fee from MongoDB on every quote and order creation. |
| **Duplicate Orders (Double-Click / Retry)** | Mandatory `Idempotency-Key` header on `POST /api/v1/orders`, backed by a unique index in `orders`. |
| **Overselling / Stock Race Condition** | Atomic MongoDB conditional update: `findOneAndUpdate({ _id, stockQuantity: { $gte: qty } }, { $inc: { stockQuantity: -qty } })`. Rollback compensating increment if a later line item fails (or MongoDB transaction on Atlas replica set). |
| **IDOR (Viewing Other Customers' Orders/Chats)** | Non-sequential IDs + strict ownership verification (`userId` or verified `phone` / signed token) on every read/write. |
| **Privilege Escalation / Exposed `costPrice`** | Separate Admin DTOs vs. Public DTOs; `costPrice` and `internalNotes` excluded via Mongoose `select: false` and response serialization. Backend `@RequirePermissions()` guard on every admin route. |
| **NoSQL Injection** | Strict DTO validation (`whitelist: true, forbidNonWhitelisted: true`) + strip `$` / `.` operators from query inputs. |
| **Brute Force / Spam (Login, Checkout, Chat, Tracking)** | `@nestjs/throttler` with strict per-IP & per-account rate limits (e.g., 5/min login, 5/min checkout, 10/min tracking, 20/min chat messages). |
| **XSS / CSRF** | React auto-escaping, Helmet CSP headers, `SameSite` cookies + custom `X-Requested-With` / CSRF token validation on state-changing cookie endpoints. |
| **Malicious File Uploads** | Validate MIME + actual magic bytes (`file-type`), max 5MB, allow only `jpeg/png/webp`, strip EXIF, upload to Cloudinary/R2 with randomized names. |
| **Analytics Privacy Violation** | Strict schema allowlist on `POST /api/v1/analytics/events` rejecting any email/phone/PII fields; anonymous UUID session IDs; IP never stored raw. |
| **Credential Exposure** | Never commit `.env`. **Action Required:** Rotate the MongoDB Atlas password shared during chat before staging/production deployment. |

---

## 8. Gaps, Risks & Resolved Assumptions from SRS Analysis

1. **MongoDB Atlas M0 Storage Limit (512 MB) vs. Raw Analytics Events:**
   - *Risk:* Storing every `page_view` forever could fill 512 MB within months.
   - *Solution:* Apply a **90-day TTL index** on raw `analytics_events` and `visitor_sessions`, while aggregating permanent historical metrics into `daily_analytics_rollups` via a nightly NestJS cron job.
2. **Inventory Policy on COD Orders:**
   - *Gap:* SRS v1.0 mentions "reserve or decrement inventory according to selected policy" without picking one.
   - *Proposed Default:* **Decrement stock immediately on Order Creation** (prevents overselling when you only have 3–5 units per SKU!) and **automatically restore stock** (with an `InventoryMovement` entry) if the order transitions to `cancelled` or `returned`.
3. **Order Tracking Verification (OTP vs. Phone + Order Number):**
   - *Gap:* Sending SMS OTP in Egypt costs ~1–2 EGP per SMS and requires a paid SMS gateway.
   - *Proposed Default for MVP:* Verify using `orderNumber` + full checkout `phone` number (rate-limited) + signed tracking link on order confirmation. Add SMS/WhatsApp OTP in Phase 5 once a provider is selected.
4. **Shipping Cost vs. Customer Shipping Fee:**
   - *Gap:* To compute real Contribution Margin (EGP 105 example), the system needs both `shippingFee` (what the customer pays) AND `actualShippingCost` (what the courier charges, so `merchantShippingSubsidy = actualShippingCost - shippingFee`).
   - *Solution:* Store configurable `customerFee` and `estimatedCourierCost` per delivery zone in `store_settings`, snapshotted onto each `Order` (editable by admin if actual courier cost differs).
5. **Ad Spend Attribution for Profit Reports:**
   - *Gap:* Meta/TikTok Ads APIs add complexity for MVP.
   - *Solution:* Provide a simple **Marketing & Operating Expenses** form in the Admin Dashboard where the owner logs daily/campaign ad spend (linked to `utm_campaign`) and monthly fixed costs. The BI engine automatically computes CAC per delivered order and Net Profit.
