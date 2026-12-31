// ============================================================================
// HAGATY Shared Types (Browser-Safe — Never import backend modules here)
// ============================================================================

export type Locale = 'ar' | 'en';
export const SUPPORTED_LOCALES: readonly Locale[] = ['ar', 'en'] as const;
export const DEFAULT_LOCALE: Locale = 'ar';

export type LocalizedText = {
  ar: string;
  en?: string;
};

export function pickLocalized(
  field: LocalizedText | undefined | null,
  locale: Locale = 'ar',
): string {
  if (!field) return '';
  if (locale === 'en' && field.en && field.en.trim().length > 0) {
    return field.en;
  }
  return field.ar;
}

export type CatalogStatus = 'draft' | 'published' | 'archived';

export interface ProductImageDto {
  url: string;
  publicId?: string;
  altAr?: string;
  altEn?: string;
  width?: number;
  height?: number;
  sortOrder?: number;
}

export interface PublicCategoryDto {
  id: string;
  name: LocalizedText;
  slug: string;
  description?: LocalizedText;
  imageUrl?: string;
  sortOrder: number;
  isActive: boolean;
  seoTitle?: LocalizedText;
  seoDescription?: LocalizedText;
}

export interface PricingTierDto {
  minQty: number;
  unitPrice: number;
}

/**
 * Deterministic server & client tiered wholesale unit-price resolver.
 * Variant-level tiers override product-level tiers when provided; otherwise inherit product tiers.
 */
export function computeTieredUnitPrice(
  baseUnitPrice: number,
  quantity: number,
  productTiers: readonly PricingTierDto[] = [],
  variantTiers?: readonly PricingTierDto[],
): { unitPrice: number; appliedTierMinQty?: number } {
  const activeTiers =
    variantTiers && variantTiers.length > 0 ? variantTiers : productTiers;
  if (!activeTiers || activeTiers.length === 0 || quantity <= 0) {
    return { unitPrice: baseUnitPrice };
  }

  let best: PricingTierDto | null = null;
  for (const tier of activeTiers) {
    if (quantity >= tier.minQty && (!best || tier.minQty > best.minQty)) {
      best = tier;
    }
  }

  if (best && best.unitPrice >= 0 && best.unitPrice < baseUnitPrice) {
    return { unitPrice: best.unitPrice, appliedTierMinQty: best.minQty };
  }
  return { unitPrice: baseUnitPrice };
}

export interface PublicProductVariantDto {
  id: string;
  sku: string;
  labelAr: string;
  labelEn?: string;
  attributes: Record<string, string>;
  priceOverride?: number;
  pricingTiers?: PricingTierDto[];
  stockQuantity: number;
  inStock: boolean;
  imageUrl?: string;
  isActive: boolean;
}

export interface PublicProductVendorSummaryDto {
  id: string;
  storeName: LocalizedText;
  slug: string;
  governorate: EgyptGovernorate;
  logoUrl?: string;
  whatsappNumber: string;
  shippingFee: number;
  estimatedDeliveryTextAr: string;
  returnPolicyAr?: string;
  averageRating: number;
  reviewCount: number;
}

export interface PublicProductDto {
  id: string;
  name: LocalizedText;
  slug: string;
  sku: string;
  ownerType?: 'platform' | 'vendor';
  vendorId?: string;
  vendor?: PublicProductVendorSummaryDto | null;
  categoryIds: string[];
  shortDescription?: LocalizedText;
  description?: LocalizedText;
  benefitsAr: string[];
  benefitsEn: string[];
  specifications: Array<{ key: LocalizedText; value: LocalizedText }>;
  images: ProductImageDto[];
  hasVariants: boolean;
  variants: PublicProductVariantDto[];
  basePrice: number;
  compareAtPrice?: number;
  pricingTiers?: PricingTierDto[];
  wholesaleScope?: 'product' | 'variant';
  currency: string;
  stockQuantity: number;
  inStock: boolean;
  tags: string[];
  status: CatalogStatus;
  approvalStatus?: 'approved' | 'pending_review' | 'rejected';
  hasPendingRevision?: boolean;
  rejectionReason?: string;
  isFeatured: boolean;
  averageRating?: number;
  reviewCount?: number;
  badge?: LocalizedText;
  seoTitle?: LocalizedText;
  seoDescription?: LocalizedText;
}

export interface AdminProductDto extends PublicProductDto {
  costPrice: number;
  lowStockThreshold: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface PublicBundleDto {
  id: string;
  name: LocalizedText;
  slug: string;
  description?: LocalizedText;
  items: Array<{
    productId: string;
    productName?: LocalizedText;
    productSlug?: string;
    productImage?: string;
    quantity: number;
  }>;
  bundlePrice: number;
  compareAtPrice?: number;
  image?: ProductImageDto;
  status: CatalogStatus;
  availableStock: number;
  inStock: boolean;
  seoTitle?: LocalizedText;
  seoDescription?: LocalizedText;
}

export interface ContentPageDto {
  id: string;
  slug: string;
  title: LocalizedText;
  body: LocalizedText;
  seoTitle?: LocalizedText;
  seoDescription?: LocalizedText;
  isPublished: boolean;
}

// --- API Response Envelopes ---

export interface ApiMeta {
  page?: number;
  limit?: number;
  total?: number;
  requestId?: string;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: ApiMeta;
}

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'OUT_OF_STOCK'
  | 'OUTSIDE_DELIVERY_AREA'
  | 'INVALID_STATUS_TRANSITION'
  | 'DUPLICATE_REQUEST'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: ApiErrorCode;
    message: string;
    details?: ApiErrorDetail[];
    requestId?: string;
  };
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

// --- Roles & Granular RBAC Permissions ---

export type UserRole =
  | 'customer'
  | 'vendor'
  | 'super_admin'
  | 'operations_manager'
  | 'support_agent'
  | 'analyst';

export type AdminRole = Exclude<UserRole, 'customer' | 'vendor'>;

export const ADMIN_ROLES: readonly AdminRole[] = [
  'super_admin',
  'operations_manager',
  'support_agent',
  'analyst',
] as const;

export type Permission =
  | 'dashboard:read'
  | 'catalog:read'
  | 'catalog:write'
  | 'inventory:read'
  | 'inventory:write'
  | 'orders:read'
  | 'orders:write'
  | 'customers:read'
  | 'customers:write'
  | 'chat:read'
  | 'chat:write'
  | 'analytics:read'
  | 'finance:read'
  | 'finance:write'
  | 'content:write'
  | 'settings:write'
  | 'users:manage'
  | 'audit:read'
  | 'vendors:read'
  | 'vendors:write'
  | 'vendors:approve'
  | 'subscriptions:manage';

export const ROLE_PERMISSIONS: Record<AdminRole, readonly Permission[]> = {
  super_admin: [
    'dashboard:read',
    'catalog:read',
    'catalog:write',
    'inventory:read',
    'inventory:write',
    'orders:read',
    'orders:write',
    'customers:read',
    'customers:write',
    'chat:read',
    'chat:write',
    'analytics:read',
    'finance:read',
    'finance:write',
    'content:write',
    'settings:write',
    'users:manage',
    'audit:read',
    'vendors:read',
    'vendors:write',
    'vendors:approve',
    'subscriptions:manage',
  ],
  operations_manager: [
    'dashboard:read',
    'catalog:read',
    'catalog:write',
    'inventory:read',
    'inventory:write',
    'orders:read',
    'orders:write',
    'customers:read',
    'customers:write',
    'chat:read',
    'chat:write',
    'analytics:read',
    'content:write',
    'vendors:read',
  ],
  support_agent: [
    'dashboard:read',
    'orders:read',
    'customers:read',
    'chat:read',
    'chat:write',
  ],
  analyst: [
    'dashboard:read',
    'catalog:read',
    'inventory:read',
    'orders:read',
    'customers:read',
    'analytics:read',
    'finance:read',
    'vendors:read',
  ],
};

// --- Geography (All 27 Egyptian Governorates) ---

export const EGYPT_GOVERNORATES = [
  'Cairo',
  'Giza',
  'Alexandria',
  'Ismailia',
  'Suez',
  'Port Said',
  'Dakahlia',
  'Sharqia',
  'Qalyubia',
  'Gharbia',
  'Monufia',
  'Beheira',
  'Kafr El Sheikh',
  'Damietta',
  'Fayoum',
  'Beni Suef',
  'Minya',
  'Assiut',
  'Sohag',
  'Qena',
  'Luxor',
  'Aswan',
  'Red Sea',
  'Matrouh',
  'New Valley',
  'North Sinai',
  'South Sinai',
] as const;

export type EgyptGovernorate = (typeof EGYPT_GOVERNORATES)[number];

export const EGYPT_GOVERNORATE_LABELS_AR: Record<EgyptGovernorate, string> = {
  Cairo: 'القاهرة',
  Giza: 'الجيزة',
  Alexandria: 'الإسكندرية',
  Ismailia: 'الإسماعيلية',
  Suez: 'السويس',
  'Port Said': 'بورسعيد',
  Dakahlia: 'الدقهلية',
  Sharqia: 'الشرقية',
  Qalyubia: 'القليوبية',
  Gharbia: 'الغربية',
  Monufia: 'المنوفية',
  Beheira: 'البحيرة',
  'Kafr El Sheikh': 'كفر الشيخ',
  Damietta: 'دمياط',
  Fayoum: 'الفيوم',
  'Beni Suef': 'بني سويف',
  Minya: 'المنيا',
  Assiut: 'أسيوط',
  Sohag: 'سوهاج',
  Qena: 'قنا',
  Luxor: 'الأقصر',
  Aswan: 'أسوان',
  'Red Sea': 'البحر الأحمر',
  Matrouh: 'مطروح',
  'New Valley': 'الوادي الجديد',
  'North Sinai': 'شمال سيناء',
  'South Sinai': 'جنوب سيناء',
};

// Backwards-compatible aliases so existing imports seamlessly support all 27 Egyptian governorates
export const CANAL_GOVERNORATES = EGYPT_GOVERNORATES;
export type CanalGovernorate = EgyptGovernorate;
export const CANAL_GOVERNORATE_LABELS_AR = EGYPT_GOVERNORATE_LABELS_AR;

// --- Orders & Payment ---

export type OrderStatus =
  | 'pending_confirmation'
  | 'confirmed'
  | 'preparing'
  | 'ready_for_dispatch'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled'
  | 'returned';

export type PaymentMethod = 'cod' | 'vodafone_cash' | 'instapay';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export const VALID_ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending_confirmation: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['ready_for_dispatch', 'cancelled'],
  ready_for_dispatch: ['out_for_delivery', 'cancelled'],
  out_for_delivery: ['delivered', 'returned'],
  delivered: ['returned'],
  cancelled: [],
  returned: [],
};

// --- Privacy-Conscious Analytics Events ---

export const ANALYTICS_EVENT_TYPES = [
  'page_view',
  'view_category',
  'view_item',
  'search',
  'add_to_cart',
  'remove_from_cart',
  'begin_checkout',
  'purchase',
  'chat_started',
  'coupon_applied',
] as const;

export type AnalyticsEventType = (typeof ANALYTICS_EVENT_TYPES)[number];

export interface AuthAdminProfile {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  permissions: Permission[];
}

// --- Phase 2: Cart, Orders, Inventory & CRM DTOs ---

export interface CartItemInput {
  itemType: 'product' | 'bundle';
  productId?: string;
  variantId?: string;
  bundleId?: string;
  quantity: number;
}

export interface VendorShippingBreakdownDto {
  ownerType: 'platform' | 'vendor';
  vendorId?: string;
  vendorStoreName: string;
  vendorSlug?: string;
  itemsCount: number;
  subtotal: number;
  shippingFee: number;
  estimatedDeliveryTextAr: string;
  shippingResponsibility: 'platform' | 'vendor';
}

export interface ValidatedCartLineDto {
  itemType: 'product' | 'bundle';
  productId?: string;
  variantId?: string;
  bundleId?: string;
  sku: string;
  name: LocalizedText;
  variantLabel?: string;
  imageUrl?: string;
  unitPrice: number;
  appliedTierMinQty?: number;
  quantity: number;
  lineTotal: number;
  availableStock: number;
  isAvailable: boolean;
  ownerType?: 'platform' | 'vendor';
  vendorId?: string;
  vendorStoreName?: string;
  vendorSlug?: string;
}

export type GiftCardTheme = 'rose_gold' | 'emerald' | 'midnight';

export interface CheckoutQuoteDto {
  items: ValidatedCartLineDto[];
  subtotal: number;
  bundleDiscount: number;
  bundleDiscountTierPct: number;
  discountTotal: number;
  appliedCouponCode?: string;
  couponError?: string;
  shippingFee: number;
  shippingBreakdown?: VendorShippingBreakdownDto[];
  freeShippingThresholdEgp: number;
  freeShippingUnlocked: boolean;
  grandTotal: number;
  currency: string;
  estimatedDeliveryTextAr?: string;
}

export interface AdminCouponDto {
  id: string;
  code: string;
  discountType: 'fixed' | 'percentage';
  discountValue: number;
  minimumOrderValue: number;
  usageLimit: number;
  usageCount: number;
  expiresAt?: string;
  isActive: boolean;
  requiresShareUnlock?: boolean;
}

export interface PublicVendorSubOrderDto {
  subOrderNumber: string;
  vendorStoreName: string;
  status: OrderStatus;
  subtotal: number;
  shippingFee: number;
  totalAmount: number;
  estimatedDeliveryTextAr: string;
  itemsCount: number;
}

export interface VendorOrderDto {
  id: string;
  parentOrderId: string;
  parentOrderNumber: string;
  subOrderNumber: string;
  vendorId: string;
  vendorStoreName: string;
  customer: {
    name: string;
    phone: string;
  };
  deliveryAddress: {
    governorate: CanalGovernorate;
    area: string;
    street: string;
    building?: string;
    floor?: string;
    apartment?: string;
    landmark?: string;
    deliveryNotes?: string;
  };
  items: Array<{
    sku: string;
    nameSnapshotAr: string;
    nameSnapshotEn?: string;
    variantLabelSnapshot?: string;
    imageSnapshot?: string;
    unitPriceSnapshot: number;
    appliedTierMinQty?: number;
    quantity: number;
    lineTotal: number;
  }>;
  subtotal: number;
  shippingFee: number;
  shippingResponsibility: 'vendor' | 'platform';
  estimatedDeliveryTextAr: string;
  totalAmount: number;
  status: OrderStatus;
  statusHistory: Array<{
    status: OrderStatus;
    note?: string;
    reason?: string;
    changedAt: string;
  }>;
  cancellationOrReturnReason?: string;
  deliveredAt?: string;
  createdAt: string;
}

export interface PublicOrderTrackDto {
  orderNumber: string;
  orderStatus: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  customerName: string;
  governorate: CanalGovernorate;
  area: string;
  items: Array<{
    sku: string;
    nameAr: string;
    nameEn?: string;
    variantLabel?: string;
    imageSnapshot?: string;
    quantity: number;
    unitPrice: number;
    appliedTierMinQty?: number;
    lineTotal: number;
    vendorStoreName?: string;
  }>;
  vendorOrders?: PublicVendorSubOrderDto[];
  customerAttachmentUrl?: string;
  subtotal: number;
  discountTotal: number;
  shippingFee: number;
  grandTotal: number;
  currency: string;
  statusHistory: Array<{
    status: OrderStatus;
    note?: string;
    changedAt: string;
  }>;
  createdAt: string;
}

export interface AdminOrderDto {
  id: string;
  orderNumber: string;
  customer: { name: string; phone: string; email?: string };
  deliveryAddress: {
    governorate: CanalGovernorate;
    area: string;
    street: string;
    building?: string;
    floor?: string;
    apartment?: string;
    landmark?: string;
    deliveryNotes?: string;
  };
  items: Array<{
    itemType: 'product' | 'bundle';
    productId?: string;
    variantId?: string;
    bundleId?: string;
    sku: string;
    nameSnapshotAr: string;
    nameSnapshotEn?: string;
    variantLabelSnapshot?: string;
    imageSnapshot?: string;
    unitPriceSnapshot: number;
    unitCostSnapshot: number;
    quantity: number;
    lineTotal: number;
    lineCostTotal: number;
  }>;
  subtotal: number;
  bundleDiscount?: number;
  discountTotal: number;
  shippingFee: number;
  actualCourierCost: number;
  packagingCost: number;
  grandTotal: number;
  totalCogs: number;
  giftWrap?: boolean;
  giftRecipientName?: string;
  giftCardMessage?: string;
  giftCardTheme?: GiftCardTheme;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentProofUrl?: string;
  paymentReference?: string;
  orderStatus: OrderStatus;
  statusHistory: Array<{
    status: OrderStatus;
    note?: string;
    reason?: string;
    changedAt: string;
  }>;
  cancellationOrReturnReason?: string;
  customerNotes?: string;
  customerAttachmentUrl?: string;
  internalNotes: string;
  source: string;
  deliveredAt?: string;
  createdAt: string;
}

export interface AdminCustomerProfileDto {
  id: string;
  phone: string;
  name: string;
  email?: string;
  lastGovernorate?: string;
  lastArea?: string;
  stats: {
    totalOrders: number;
    deliveredOrders: number;
    cancelledOrders: number;
    returnedOrders: number;
    totalDeliveredSpend: number;
    lastOrderAt?: string;
  };
  codRiskLevel: 'normal' | 'watch' | 'high_risk';
  refusalRatePct: number;
  internalNotes: string;
}

// --- Phase 3: BI, Analytics, Unit Economics & Inventory Intelligence ---

export interface LiveVisitorsDto {
  activeCount: number;
  windowMinutes: number;
  byPage: Array<{ path: string; count: number }>;
  byDevice: { mobile: number; tablet: number; desktop: number };
  bySource: Array<{ source: string; count: number }>;
  privacyNotice: string;
}

export interface ProductAnalyticsRowDto {
  productId: string;
  nameAr: string;
  nameEn?: string;
  slug: string;
  sku: string;
  stockQuantity: number;
  views: number;
  addToCarts: number;
  unitsOrdered: number;
  unitsDelivered: number;
  deliveredRevenue: number;
  atcRatePct: number;
  conversionRatePct: number;
  highInterestLowConversion: boolean;
}

export interface SearchAnalyticsDto {
  topSearches: Array<{ query: string; count: number; avgResults: number }>;
  zeroResultSearches: Array<{ query: string; count: number }>;
}

export interface ConversionFunnelDto {
  steps: Array<{
    key: string;
    labelAr: string;
    labelEn: string;
    count: number;
    conversionFromPrevPct: number;
  }>;
  abandonedCarts: {
    sessionsCount: number;
    estimatedValueEgp: number;
    abandonmentRatePct: number;
  };
}

export interface TrafficSourceRowDto {
  source: string;
  campaign: string;
  sessions: number;
  ordersCreated: number;
  ordersDelivered: number;
  deliveredRevenue: number;
  adSpend: number;
  roas: number | null;
  cacPerDelivered: number | null;
}

export interface ProfitLossReportDto {
  period: { from: string; to: string };
  ordersCreatedCount: number;
  ordersDeliveredCount: number;
  ordersCancelledCount: number;
  ordersReturnedCount: number;
  refusalRatePct: number;
  grossOrderValue: number;
  deliveredRevenue: number;
  aovDelivered: number;
  totalCogs: number;
  totalPackagingCost: number;
  customerShippingCollected: number;
  actualCourierCostDelivered: number;
  merchantShippingSubsidy: number;
  returnedShippingLoss: number;
  adSpend: number;
  adCostPerDeliveredOrder: number;
  grossProductMargin: number;
  contributionMargin: number;
  contributionPerDeliveredOrder: number;
  fixedOperatingExpenses: number;
  netProfit: number;
}

export interface InventoryIntelligenceDto {
  totalStockCapitalEgp: number;
  inventoryBudgetCapEgp: number;
  budgetUtilizationPct: number;
  lowStockCount: number;
  outOfStockCount: number;
  byCategory: Array<{
    categoryId: string;
    nameAr: string;
    nameEn?: string;
    skuCount: number;
    totalUnits: number;
    capitalEgp: number;
  }>;
  items: Array<{
    productId: string;
    nameAr: string;
    nameEn?: string;
    sku: string;
    stockQuantity: number;
    lowStockThreshold: number;
    costPrice: number;
    stockValueEgp: number;
    unitsSold30d: number;
    dailyVelocity: number;
    daysOfStockRemaining: number | null;
    views30d: number;
    classification: 'fast_mover' | 'steady' | 'slow_mover' | 'out_of_stock';
  }>;
}

export interface ExpenseDto {
  id: string;
  date: string;
  category:
    | 'ads'
    | 'packaging_bulk'
    | 'samples'
    | 'tools_hosting'
    | 'shipping_loss'
    | 'other_fixed';
  amount: number;
  utmSource?: string;
  utmCampaign?: string;
  note: string;
}

// --- Phase 4: Real-Time Support Chat & Notifications ---

export type ConversationStatus = 'open' | 'pending' | 'closed';

export interface ConversationDto {
  id: string;
  customerName: string;
  customerPhone: string;
  relatedOrderNumber?: string;
  relatedProductSlug?: string;
  status: ConversationStatus;
  isBlocked: boolean;
  lastMessageAt: string;
  lastMessagePreview: string;
  unreadCountCustomer: number;
  unreadCountAdmin: number;
}

export interface ChatMessageReplyDto {
  messageId: string;
  text: string;
  senderType: 'customer' | 'admin' | 'support';
}

export interface ChatMessageDto {
  id: string;
  conversationId: string;
  senderType: 'customer' | 'admin' | 'support';
  text: string;
  replyTo?: ChatMessageReplyDto;
  readAt?: string;
  createdAt: string;
}

export interface AdminNotificationDto {
  id: string;
  type:
    | 'new_order'
    | 'order_status'
    | 'new_message'
    | 'low_stock'
    | 'vendor_application'
    | 'vendor_approved'
    | 'vendor_rejected'
    | 'vendor_suspended'
    | 'system';
  title: string;
  body: string;
  data: Record<string, string>;
  isRead: boolean;
  createdAt: string;
}

// --- Customer Optional Auth & Notifications ---

export interface CustomerProfileAuthDto {
  id: string;
  name: string;
  phone: string;
  email?: string;
  avatarUrl?: string;
}

export interface CustomerAddressDto {
  id: string;
  recipientName: string;
  phone: string;
  governorate: CanalGovernorate;
  area: string;
  street: string;
  building?: string;
  floor?: string;
  apartment?: string;
  deliveryNotes?: string;
  isDefault: boolean;
}

export interface CustomerNotificationDto {
  id: string;
  type: 'order_status' | 'new_message' | 'system';
  title: string;
  body: string;
  route: string;
  data: Record<string, string>;
  isRead: boolean;
  createdAt: string;
}

export interface StockAlertSummaryItemDto {
  productId: string;
  sku: string;
  nameAr: string;
  nameEn?: string;
  slug: string;
  imageUrl?: string;
  currentStock: number;
  waitingCount: number;
  latestRequestedAt: string;
}

// --- AI Shopping Concierge & Visual Stylist ---

export interface AiStatusDto {
  geminiEnabled: boolean;
  visionSupported: boolean;
  model: string;
  engineLabelAr: string;
  engineLabelEn: string;
}

export interface AiProductMatchDto {
  product: PublicProductDto;
  matchScore: number;
  reason: string;
}

export interface AiCuratedBoxDto {
  title: string;
  subtitle: string;
  items: PublicProductDto[];
  rawSubtotal: number;
  bundleDiscountTierPct: number;
  bundleDiscount: number;
  finalTotal: number;
  freeShippingUnlocked: boolean;
  suggestedGiftCardMessage?: string;
  suggestedGiftTheme?: GiftCardTheme;
}

export interface AiConciergeResponseDto {
  reply: string;
  engine: 'gemini' | 'smart_catalog';
  detectedBudgetEgp?: number;
  detectedOccasion?: string;
  visualAnalysis?: string;
  recommendations: AiProductMatchDto[];
  curatedBox?: AiCuratedBoxDto;
  followUpSuggestions: string[];
}

export type AdminAiEntityType = 'product' | 'category' | 'bundle' | 'coupon' | 'content';

export interface AdminAiAutofillResponseDto {
  entityType: AdminAiEntityType;
  engine: 'gemini' | 'smart_catalog';
  fields: Record<string, unknown>;
  notes?: string;
}

export interface AdminAiAdvisorResponseDto {
  engine: 'gemini' | 'smart_catalog';
  answer: string;
  profitAlerts: string[];
  restockActions: string[];
  growthIdeas: string[];
  metricsSnapshot: {
    orders30d: number;
    deliveredOrders30d: number;
    returnedOrders30d: number;
    revenue30d: number;
    estimatedNetProfit30d: number;
    stockCapitalEgp: number;
    inventoryBudgetCapEgp: number;
    outOfStockCount: number;
    lowStockCount: number;
    waitlistCustomersCount: number;
  };
}

// --- Storefront Sort/Filter, Real Reviews, Contact & Gmail Updates ---

export type ProductSortOption =
  | 'newest'
  | 'most_popular'
  | 'best_selling'
  | 'price_desc'
  | 'price_asc'
  | 'offers'
  | 'featured';

export type StockFilterOption = 'all' | 'in_stock' | 'sold_out';

export interface ProductReviewDto {
  id: string;
  productId: string;
  customerName: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface ProductReviewsSummaryDto {
  averageRating: number;
  reviewCount: number;
  breakdown: Record<1 | 2 | 3 | 4 | 5, number>;
  items: ProductReviewDto[];
}

export interface ContactMessageDto {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  subject: string;
  message: string;
  emailUpdatesOptIn: boolean;
  createdAt: string;
}

// --- Phase 6 (Hybrid Multi-Vendor Marketplace — Phase 1: Vendor Foundation) ---

export type VendorApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export type VendorStoreStatus = 'draft' | 'active' | 'hidden';
export type VendorShippingMode = 'vendor_managed' | 'platform_managed';

export interface VendorDocumentDto {
  label: string;
  url: string;
  uploadedAt: string;
}

export interface VendorShippingPolicyDto {
  mode: VendorShippingMode;
  customShippingFee: number;
  estimatedDeliveryTextAr: string;
  returnPolicyAr?: string;
}

export interface SubscriptionPlanDto {
  id: string;
  code: string;
  name: LocalizedText;
  description?: LocalizedText;
  monthlyPriceEgp: number;
  maxProducts: number;
  featuredSlots: number;
  defaultCommissionRate: number;
  isActive: boolean;
  sortOrder: number;
}

export interface VendorSubscriptionDto {
  id: string;
  vendorId: string;
  planId: string;
  planCode: string;
  planName: LocalizedText;
  priceEgpSnapshot: number;
  maxProductsSnapshot: number;
  status: 'active' | 'expired' | 'cancelled' | 'pending_payment';
  startDate: string;
  endDate: string;
  renewedAt?: string;
  paymentReference?: string;
  invoiceNumber?: string;
}

export interface VendorProfileDto {
  id: string;
  userId: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  storeName: LocalizedText;
  slug: string;
  phone: string;
  whatsappNumber: string;
  governorate: EgyptGovernorate;
  address: string;
  logoUrl?: string;
  bannerUrl?: string;
  description?: LocalizedText;
  businessDocuments: VendorDocumentDto[];
  shippingPolicy: VendorShippingPolicyDto;
  requestedPlanCode?: string;
  planPaymentMethod?: 'vodafone_cash' | 'instapay';
  planPaymentReference?: string;
  planPaymentProofUrl?: string;
  approvalStatus: VendorApprovalStatus;
  storeStatus: VendorStoreStatus;
  approvedAt?: string;
  approvedByName?: string;
  rejectionReason?: string;
  suspensionReason?: string;
  acceptedTermsAt: string;
  acceptedTermsVersion: string;
  averageRating: number;
  reviewCount: number;
  viewsCount: number;
  whatsappClicksCount: number;
  activeSubscription?: VendorSubscriptionDto | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthVendorProfile {
  userId: string;
  vendorId: string;
  name: string;
  email: string;
  phone: string;
  role: 'vendor';
  storeName: LocalizedText;
  slug: string;
  approvalStatus: VendorApprovalStatus;
  storeStatus: VendorStoreStatus;
}

export interface VendorLedgerEntryDto {
  id: string;
  vendorId: string;
  vendorStoreName?: string;
  entryType: 'subscription_fee' | 'order_commission' | 'payout_settlement' | 'refund_adjustment';
  status: 'pending' | 'paid' | 'settled' | 'refunded';
  amountEgp: number;
  currency: string;
  invoiceNumber?: string;
  vendorOrderId?: string;
  subscriptionId?: string;
  descriptionAr: string;
  paymentReference?: string;
  settledAt?: string;
  createdAt: string;
}

export interface VendorFinanceSummaryDto {
  subscriptionTotalPaidEgp: number;
  subscriptionPendingEgp: number;
  commissionTotalEgp: number;
  commissionPendingEgp: number;
  payoutsSettledEgp: number;
  refundAdjustmentsEgp: number;
  entries: VendorLedgerEntryDto[];
}

export interface VendorAnalyticsDto {
  viewsCount: number;
  whatsappClicksCount: number;
  productsCount: number;
  publishedProductsCount: number;
  ordersCount: number;
  deliveredOrdersCount: number;
  grossRevenueEgp: number;
  averageRating: number;
  reviewCount: number;
  topProducts: Array<{
    id: string;
    nameAr: string;
    slug: string;
    viewCount: number;
    salesCount: number;
    stockQuantity: number;
  }>;
}

export interface PublicVendorReviewDto {
  id: string;
  reviewerName: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  status: 'published' | 'flagged' | 'hidden';
  flagCount?: number;
  createdAt: string;
}
