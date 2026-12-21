# HAGATY — Milestone-by-Milestone Development Roadmap

**Execution Rule:** Each phase must build cleanly (`typecheck`, `lint`, `build`) and pass its automated tests before starting the next phase.

---

## Phase 0 — Monorepo & Technical Foundation
**Goal:** Establish a rock-solid, strictly typed workspace with database connectivity, RBAC auth foundation, and RTL design tokens.
- Initialize `pnpm` + `Turborepo` monorepo (`apps/storefront`, `apps/admin`, `apps/api`, `packages/shared-types`, `packages/validation`, `packages/ui`, `packages/config`).
- Configure NestJS `apps/api` with environment validation (Zod), Helmet, CORS allowlists, global exception filter (standard envelope), structured logging with `requestId`, and `/api/v1/health`.
- Connect MongoDB Atlas via Mongoose; create index synchronization script & development-only seed script (`super_admin` account + initial 5 categories + Canal cities `store_settings`, clearly labeled as dev seed).
- Implement Admin Auth & RBAC (`argon2id`, HttpOnly cookies, rotating refresh tokens, `@RequirePermissions()` guard).
- Set up Tailwind CSS + Arabic RTL (`dir="rtl"`, `Cairo` / `IBM Plex Sans Arabic` font) base layouts for both `apps/storefront` and `apps/admin`.
- **Exit Gate:** All 3 apps build; `/api/v1/health` returns 200 with MongoDB connected; Admin login + RBAC unit/integration tests pass.

---

## Phase 1 — Storefront Catalog, Admin Product Management & SEO (P0)
**Goal:** Customers can browse, search, and view SEO-rendered Arabic product/bundle pages; Admin can manage the entire catalog.
- **API:** Categories CRUD, Products CRUD (variants, `costPrice` hidden from public DTOs, `slug_redirects`), Bundles CRUD (derived stock), Image upload endpoint (Cloudinary/R2), Public Catalog & Arabic/English Search APIs, Content Pages API.
- **Admin Dashboard (`apps/admin`):** Categories manager, Products manager (with variants, stock, cost/selling price, SEO fields), Bundles manager, Content/Policies editor, Store Settings (Canal cities delivery zones & packaging cost).
- **Storefront (`apps/storefront`):** Mobile-first Arabic RTL Homepage, Category pages, Product Detail pages (gallery, variant selector, stock state, delivery/return summary, related products), Bundle pages, Search page, Policy pages.
- **SEO:** Server Components (SSR/ISR), dynamic `generateMetadata()`, JSON-LD (`OnlineStore`, `Product`, `Offer`, `BreadcrumbList`), dynamic `sitemap.xml`, `robots.txt`, 301 slug redirects.
- **Exit Gate:** Unpublished products never appear in public APIs/sitemap; `costPrice` never leaks; SSR HTML verified; Catalog & SEO tests pass.

---

## Phase 2 — Cart, Guest COD Checkout, Orders, Inventory & Customer CRM (P0)
**Goal:** Complete, tamper-proof COD purchasing flow, inventory ledger, and unified customer management.
- **API:**
  - `POST /cart/validate`, `POST /checkout/quote`, `POST /orders` (idempotent, atomic stock decrement, immutable `unitPriceSnapshot` & `unitCostSnapshot`, UTM attribution capture).
  - Order state machine (`pending_confirmation` → `confirmed` → `preparing` → `ready_for_dispatch` → `out_for_delivery` → `delivered` | `cancelled` | `returned`) with automatic stock restoration on cancel/return.
  - Verified Guest Order Tracking (`POST /orders/track`).
  - `InventoryMovement` ledger & manual stock adjustments.
  - `CustomerProfile` automatic aggregation by normalized phone number + COD refusal rate calculation.
  - `AuditLog` recording for price, stock, and order status mutations.
- **Storefront:** Persistent Cart drawer/page, streamlined Mobile-first Guest COD Checkout (Canal cities selector), Order Confirmation page with signed tracking link, Order Tracking page.
- **Admin Dashboard:** Orders table & detail view (status transitions, COD payment status, courier/packaging cost edits, internal notes, printable order slip), Inventory ledger & adjustments UI, Customer CRM directory & order history view.
- **Exit Gate:** Unit & integration tests pass for price/shipping recalculation, duplicate-order idempotency, concurrent stock race conditions, valid/invalid status transitions, and IDOR protection.

---

## Phase 3 — First-Party Analytics, Live Visitors & BI Dashboard (v2.0 P0/P1)
**Goal:** Turn HAGATY into a real Business Intelligence platform with privacy-conscious tracking and true unit-economics profit reporting.
- **API:**
  - `POST /analytics/events` (strict no-PII validation) & Socket.IO `/presence` namespace.
  - Nightly + on-demand `daily_analytics_rollups` aggregation job.
  - Expenses CRUD (`ads` per `utm_campaign`, fixed costs).
  - All BI endpoints: Overview, Live Visitors, Product & Category Analytics, Search Intelligence (Top + Zero-Result Searches), 6-Step Conversion Funnel, Cart Abandonment, Traffic/UTM Attribution, Unit Economics Profit & Loss (CSV export), Inventory Intelligence (capital tied in stock, velocity, days remaining).
- **Storefront:** Lightweight (<5 KB) privacy-conscious tracker hook (`page_view`, `view_item`, `view_category`, `search`, `add_to_cart`, `begin_checkout`, UTM persistence, `/presence` socket).
- **Admin Dashboard:**
  - Executive Overview with real-time Live Visitors widget.
  - Profit & Unit Economics report (Gross Value vs. Delivered Revenue vs. COGS vs. Contribution Margin vs. Net Profit).
  - Product & Search Intelligence views (Most Viewed, High Interest/Low Conversion, Zero-Result Searches).
  - Conversion Funnel, Abandoned Carts & UTM Campaign ROAS/CAC dashboard.
  - Inventory Intelligence dashboard (budget tracker vs. EGP 8,000 cap, fast/slow movers).
  - Expenses entry screen.
- **Exit Gate:** Zero PII verified in `analytics_events`; Profit & Contribution Margin math matches unit tests to the piaster; RBAC blocks `support_agent` from `/analytics/profit-loss`.

---

## Phase 4 — Real-Time Notifications & Live Support Chat (P0)
**Goal:** Instant order alerts for the owner and reliable customer support chat.
- **API:** Socket.IO `/chat` & `/admin` namespaces with cookie authentication and strict room membership verification; REST fallback endpoints; persistent `notifications` & `conversations`/`messages`; rate limiting & abuse blocking.
- **Storefront:** Floating Arabic RTL Chat Widget (guest name + phone, product/order context, reconnect & missed-message recovery, offline fallback notice).
- **Admin Dashboard:** Live Notification Center (new orders, low stock, new messages with sound/badge), Admin Support Inbox (filter open/pending/closed, unread counts, live replies, block/close).
- **Exit Gate:** Cross-customer chat room isolation test passes; messages persist and recover after Socket.IO disconnect; checkout still works if WebSocket server is stopped.

---

## Phase 5 — Launch Readiness, QA & Soft Launch
**Goal:** Production hardening and controlled Canal-cities soft launch.
- Full E2E test suite (Playwright): browse → search → cart → COD checkout → admin confirm → deliver → tracking + live chat.
- Security audit (headers, CORS, rate limits, upload validation, secret rotation, RBAC audit).
- Core Web Vitals & Lighthouse mobile audit on storefront; SEO validation (Rich Results Test, sitemap, canonicals).
- MongoDB Atlas backup & restore drill.
- Deploy `apps/storefront`, `apps/admin`, and `apps/api` to production; verify health checks & Sentry monitoring.
- Soft launch with initial ~21 curated products across Ismailia, Suez, and Port Said.

---

## Phase 6 — Post-MVP Growth (P1/P2)
- Optional Customer Accounts & Saved Addresses.
- Coupons & Promotions engine.
- English language (`/en/...`) with `hreflang`.
- Courier API & Online Payment Gateway integration.
- Verified-buyer Reviews & Ratings.
- Consent-based Abandoned Cart recovery (WhatsApp/Email).
