# HAGATY E-Commerce Platform & BI Dashboard — SRS v2.0

**Version:** 2.0  
**Date:** 21 December 2026  
**Status:** Master Specification (Supersedes v1.0 while retaining 100% of v1.0 requirements)  
**Project:** HAGATY — Curated Egyptian Online Store + Business Intelligence & Management Dashboard  

---

## 1. Executive Summary & What Changed in v2.0

HAGATY evolves from a standalone online store (SRS v1.0) into a **two-system E-Commerce & Business Intelligence Platform**:

1. **Customer Website (`apps/storefront`)**: Fast, mobile-first, Arabic-first RTL, SEO-optimized storefront where customers discover curated products and bundles, search, check out as guests (COD), track orders, and chat with support.
2. **Owner Admin & BI Dashboard (`apps/admin`)**: Independent, RBAC-protected management and analytics web application where the store owner (and future team) manages products, orders, inventory, customers, live chat, and tracks live visitors, product/search demand, conversion funnels, UTM campaigns, inventory intelligence, and true unit-economics profit.

### Core Additions in v2.0 (Retaining All v1.0 Specs)
- Separate **Customer Website** and **Owner Admin Dashboard** applications.
- **Live Visitors & Visitor Sessions** tracking.
- **Product & Category Analytics** (views, add-to-cart rate, conversion rate, high-interest/low-conversion detection).
- **Most Viewed Products** & **Most Searched Products** (including zero-result search tracking).
- **Conversion Funnel & Cart Abandonment** analytics.
- **Traffic Sources & UTM Campaign Tracking** attributed to sessions and delivered orders.
- **Sales, Revenue & True Profit (Unit Economics) Reports** aligned with HAGATY's EGP 20,000 capital model.
- **Customer Management & Order History** (unified across guest and registered buyers, with COD delivery/refusal reliability tracking).
- **Inventory Intelligence** (capital tied in stock, velocity, days of cover, fast/slow movers, lost demand on out-of-stock items).
- **Admin Roles & Permissions (RBAC)** with granular backend enforcement.
- **Privacy-Conscious First-Party Tracking** — no sensitive PII in analytics, no covert fingerprinting, and never claiming to identify anonymous visitors.

---

## 2. Business Context, Capital & Unit Economics

### 2.1 Market & Operations
- **Country:** Egypt.
- **Initial Delivery Coverage:** Canal cities — Ismailia, Suez, and Port Said (configurable districts & fees).
- **Initial Payment Method:** Cash on Delivery (COD). Online payments deferred to Phase 5+.
- **Sales Channels:** Online store supported by Instagram, Facebook, TikTok, and WhatsApp Business.
- **Launch Catalog Strategy:** Curated selection (~21 products/bundles, 3–5 units per SKU initially) rather than an unstructured 100-item catalog.

### 2.2 Initial Capital Allocation (EGP 20,000)
| Allocation Category | Budget (EGP) | Software / Operational Implication |
|---|---:|---|
| Initial Product Inventory | 8,000 | Inventory Intelligence tracks live stock value against this cap |
| Marketing & Ad Experiments | 2,500 | UTM tracking + Ad Spend entry measures real ROAS & CAC per delivered order |
| Shipping, Returns & Working Liquidity | 2,500 | Track courier subsidies & refused COD shipment losses |
| Photography & Packaging | 1,000 | Packaging cost per order (e.g., 15 EGP) factored into contribution margin |
| Samples & Supplier Visits | 1,000 | Tracked as operating/setup expense |
| Store & Operational Tools | 500 | **Infrastructure MUST stay near-free/ultra-low-cost during MVP** |
| Untouched Cash Reserve | 4,500 | Protected buffer |
| **Total Capital** | **20,000** | |

### 2.3 Initial Inventory Split (EGP 8,000 Cap) & Launch Priority
1. **Beauty & Hair Accessories** — 2,300 EGP (~6 SKUs) *(Primary acquisition category)*
2. **Home & Kitchen** — 2,200 EGP (~5 SKUs) *(Practical household demand)*
3. **Fashion Accessories** — 1,500 EGP (~4 SKUs) *(Repeat purchases & variety)*
4. **Gifts & Bundles** — 1,000 EGP packaging/assembly + existing stock (~3 curated bundles) *(AOV booster)*
5. **Mobile & Tech Accessories** — 1,000 EGP (~3 SKUs) *(Small experimental category)*

### 2.4 Unit Economics Model (Mandatory for Profit Reports)
The BI dashboard must **never** confuse gross sales with profit. It must model real unit economics:
- **Example Order Value (AOV):** 350 EGP
- **(-) Product COGS (`costPrice`):** -175 EGP
- **(-) Packaging & Prep Cost:** -15 EGP
- **(-) Merchant Shipping Subsidy:** -10 EGP *(actual courier cost minus customer-paid shipping fee)*
- **(-) Ad Cost per Delivered Order:** -45 EGP *(total ad spend / delivered orders)*
- **(=) Order Contribution Margin:** 105 EGP *(before fixed expenses, taxes, and refused/returned shipment losses)*
- **First Milestone Target:** 30–50 successfully delivered orders/month (3,150–5,250 EGP contribution before fixed costs).

---

## 3. Stakeholders & User Roles (Expanded RBAC)

### 3.1 Storefront Roles
- **Guest Visitor:** Browse, search, view products/bundles, manage cart, place COD guest order, track own order (with verification), start support chat. Cannot access admin or other customers' data.
- **Registered Customer (P1):** All Guest capabilities + login/register, manage profile & saved addresses, view own order history and chats. Registration is never required to checkout.

### 3.2 Admin Dashboard Roles (Granular RBAC)
| Role | Capabilities | Restrictions |
|---|---|---|
| `super_admin` (Owner) | Full access: catalog, orders, inventory, customers, chat, all BI/profit reports, ad spend, settings, admin user & role management, audit logs | None |
| `operations_manager` | Manage products, categories, bundles, inventory adjustments, orders, shipping statuses, view customer profiles & operational reports | Cannot manage admin roles, delete audit logs, or view sensitive owner-only profit/expense settings unless explicitly granted |
| `support_agent` | View assigned/open support conversations, reply to customers, view related order summary | Cannot edit prices, stock, store settings, or view financial/profit reports |
| `analyst` | Read-only access to analytics, funnels, traffic, search intelligence, and permitted sales reports | Cannot mutate orders, products, stock, settings, or chat |

Every admin permission is enforced on the **backend API** via permission guards, never by frontend UI hiding alone.

---

## 4. Functional Requirements

### 4.1 Retained v1.0 Requirements (FR-001 to FR-048)
All 48 functional requirements from SRS v1.0 remain in full force:
- **Storefront & Navigation (FR-001 – FR-010):** Homepage, responsive mobile-first RTL layout, configurable category navigation, Arabic/English search, filters & sorting (P1), product cards, product detail pages (no fabricated reviews/scarcity), product variants, stock availability rules, editable content/policy pages.
- **Cart & Checkout (FR-011 – FR-019):** Server-validated cart, guest COD checkout, Canal cities delivery coverage (Ismailia, Suez, Port Said), backend shipping calculation, COD payment & status separation, order review, idempotent order submission with immutable price/cost snapshots, secure verified order tracking with strict status state machine, order confirmation.
- **Customer Accounts (FR-020 – FR-023, P1):** Optional registration, secure cookie-based auth, profile & saved addresses, own order history.
- **Core Admin Dashboard (FR-024 – FR-032):** Protected admin auth, dashboard overview, product/category/bundle CRUD, inventory ledger (`InventoryMovement`), order management with internal notes, coupons/promotions (P1), content/SEO management (P1), immutable admin audit log.
- **Notifications (FR-033 – FR-037):** Real-time + persisted admin new-order notifications, customer order status updates, chat message notifications, notification center (P1), reliable persistence before delivery.
- **Live Chat / Support (FR-038 – FR-045):** Guest & authenticated chat widget, secure conversation identity/privacy, real-time Socket.IO messaging with REST fallback & reconnect recovery, admin inbox, product/order context (P1), abuse & rate-limit controls, offline message capture.
- **Search & Discovery (FR-046 – FR-048):** Clean SEO URLs (`/ar/category/...`, `/ar/products/...`, `/ar/gifts/...`, `/ar/pages/...`), related products (P1), local recently viewed (P2).

### 4.2 New v2.0 Requirements (FR-049 to FR-058)

#### FR-049 — Independent Customer Website & Owner Admin Dashboard (P0)
- `apps/storefront` and `apps/admin` shall be separate Next.js applications with independent builds, routing, authentication cookies, and deployment targets (e.g., `hagaty.shop` and `admin.hagaty.shop`).
- Admin routes shall never be bundled into the storefront JS bundle and shall enforce `X-Robots-Tag: noindex, nofollow`.

#### FR-050 — Privacy-Conscious First-Party Event Tracking (P0)
- Track browsing and commerce events via a lightweight first-party API (`POST /api/v1/analytics/events`) and WebSocket presence heartbeat.
- Supported events: `page_view`, `view_category`, `view_item`, `search`, `add_to_cart`, `remove_from_cart`, `begin_checkout`, `purchase`, `chat_started`, `coupon_applied`.
- **Privacy Rules (Mandatory):**
  - Identify sessions using a random anonymous `visitorSessionId` (UUID v4) stored in a first-party cookie/storage with a bounded TTL.
  - Never include names, phone numbers, emails, street addresses, or full IP addresses in analytics event payloads.
  - Do not use invasive browser fingerprinting or third-party spy trackers.
  - Dashboard UI must explicitly label anonymous sessions as anonymous visitors and never claim to know a visitor's personal identity unless they voluntarily logged in or placed an order.

#### FR-051 — Live Visitors & Visitor Sessions (P0)
- Owner Dashboard displays:
  - Current active visitors count (updated in real time via Socket.IO `/presence` or 30s heartbeat window).
  - Active pages currently being viewed (e.g., 3 visitors on `/ar/products/satin-bonnet`).
  - Device breakdown (mobile vs. desktop) and traffic source of active sessions.
  - Historical session metrics: total sessions, unique anonymous sessions, average session duration, pages per session, bounce rate.

#### FR-052 — Product & Category Analytics (P0)
- Per-product metrics over any date range:
  - Product Views, Unique Viewers, Add-to-Cart count, Add-to-Cart Rate (`ATC / Views`), Units Ordered, Units Delivered, Conversion Rate (`Delivered / Views`), Gross Revenue, and Gross Profit.
- Highlight:
  - **Most Viewed Products**.
  - **High Interest / Low Conversion Products** (high views, low ATC or purchase — signals price, photo, or stock issue).
  - **Out-of-Stock Demand** (views on unavailable products).
- Per-category rollups showing views, orders, revenue, and share of total sales.

#### FR-053 — Search Intelligence / Most Searched Products (P0)
- Log normalized Arabic/English search queries alongside `resultsCount`.
- Owner Dashboard reports:
  - **Top Searched Terms** (by frequency).
  - **Zero-Result Searches** (terms customers searched for that returned 0 products — directly guides sourcing of new products).
  - Search-to-product-view click-through rate.

#### FR-054 — Conversion Funnel & Cart Abandonment (P1)
- Step-by-step funnel for any selected period and optional UTM campaign filter:
  1. Storefront Session
  2. Product Detail View (`view_item`)
  3. Add to Cart (`add_to_cart`)
  4. Begin Checkout (`begin_checkout`)
  5. Order Created (`purchase`)
  6. Order Delivered (verified from Orders collection)
- Show conversion % and drop-off % between each step.
- **Cart Abandonment Report:** Sessions that triggered `add_to_cart` or `begin_checkout` without creating an order within 2 hours, plus most-abandoned products and estimated abandoned cart value.

#### FR-055 — Traffic Sources & UTM Campaign Tracking (P0)
- Automatically capture `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, and sanitized `referrer` domain on landing.
- Persist UTM attribution on the visitor session and copy it onto the `Order` document at checkout.
- Dashboard breaks down Sessions, Conversion Rate, Created Orders, Delivered Orders, Refusal Rate, Revenue, Ad Spend, and ROAS/CAC by source and campaign.

#### FR-056 — Sales, Revenue & True Profit (Unit Economics) Reports (P0)
- Separate and clearly label:
  1. **Gross Order Value** (all created orders, excluding cancelled if toggled).
  2. **Delivered Revenue** (actually collected COD).
  3. **Cancelled & Refused/Returned Orders** (count, value, and refusal rate %).
  4. **COGS** (calculated from immutable `unitCostSnapshot` recorded on each order item at purchase time).
  5. **Packaging & Fulfillment Costs** (per-order configurable cost).
  6. **Shipping P&L** (customer shipping fees collected minus actual courier fees & refused-delivery shipping losses).
  7. **Marketing / Ad Spend** (owner-logged daily/campaign spend).
  8. **Contribution Margin** = `Delivered Revenue - COGS - Packaging - Net Shipping Loss - Ad Spend`.
  9. **Net Profit** = `Contribution Margin - Fixed Operating Expenses`.
- Support CSV export for accounting/review.

#### FR-057 — Customer Management & Order History (P0)
- Unified customer directory keyed by normalized Egyptian phone number (linking guest orders and registered accounts).
- Show per customer: Name, Phone, Governorate/Area, Total Orders, Delivered Orders, Cancelled/Refused Orders, **COD Refusal Rate %** (with warning badge if high), Total Delivered Spend (LTV), Last Order Date, Order History, and Admin Internal Notes.

#### FR-058 — Inventory Intelligence (P0)
- Live stock valuation: `Sum(stockQuantity × costPrice)` total and per category (comparable against the EGP 8,000 initial budget).
- Low-stock and out-of-stock alerts.
- Sales velocity (units sold per day over last 7/14/30 days) and **Estimated Days of Stock Remaining**.
- Fast-moving vs. Slow-moving (dead stock) product classification.
- Bundle availability automatically derived from component SKU stock when `stockPolicy = derived`.

---

## 5. Non-Functional Requirements Summary (Retained & Extended)

- **SEO (Storefront Only):** SSR/ISR public pages, unique Arabic metadata, canonical tags, `sitemap.xml`, `robots.txt`, Schema.org JSON-LD (`OnlineStore`, `Product`, `Offer`, `BreadcrumbList`), 301 slug redirects, no fabricated ratings/reviews. Admin app strictly `noindex`.
- **Performance:** Mobile-first Core Web Vitals targets — LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1. Analytics tracking must be non-blocking (`sendBeacon` / async fire-and-forget) and add < 5 KB gzipped to storefront JS.
- **Security & Privacy:** Argon2id password hashing, HttpOnly/SameSite/Secure cookies, rotating refresh tokens, backend RBAC on all admin routes, strict Zod/class-validator input validation, NoSQL injection prevention, rate limiting, CSRF protection, idempotent checkout, atomic stock reservation, no PII in analytics or logs.
- **Reliability:** Checkout, order tracking, and storefront must work normally even if Socket.IO or analytics ingestion is temporarily unavailable.

---

## 6. MVP Acceptance Criteria (v2.0)

In addition to all 20 P0 criteria from SRS v1.0, v2.0 MVP launch requires:
21. Customer Website and Owner Admin Dashboard run as separate apps with isolated auth sessions.
22. Admin RBAC prevents unauthorized roles from viewing `costPrice`, profit reports, or mutating restricted resources.
23. First-party event tracking records `page_view`, `view_item`, `search`, `add_to_cart`, `begin_checkout`, and `purchase` without storing PII.
24. Owner Dashboard displays live active visitors, most viewed products, most searched terms (including zero-result searches), and UTM traffic breakdown.
25. Order items store immutable `unitCostSnapshot`, enabling accurate COGS, Contribution Margin, and Net Profit reports.
26. Customer directory accurately aggregates guest & registered orders by normalized phone number and displays COD refusal rates.
27. Inventory Intelligence displays live stock capital value, low-stock alerts, and sales velocity.
