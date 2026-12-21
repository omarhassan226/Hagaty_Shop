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
  sortOrder: number;
  isActive: boolean;
  seoTitle?: LocalizedText;
  seoDescription?: LocalizedText;
}

export interface PublicProductVariantDto {
  id: string;
  sku: string;
  labelAr: string;
  labelEn?: string;
  attributes: Record<string, string>;
  priceOverride?: number;
  stockQuantity: number;
  inStock: boolean;
  imageUrl?: string;
  isActive: boolean;
}

export interface PublicProductDto {
  id: string;
  name: LocalizedText;
  slug: string;
  sku: string;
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
  currency: string;
  stockQuantity: number;
  inStock: boolean;
  tags: string[];
  status: CatalogStatus;
  isFeatured: boolean;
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
  | 'super_admin'
  | 'operations_manager'
  | 'support_agent'
  | 'analyst';

export type AdminRole = Exclude<UserRole, 'customer'>;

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
  | 'audit:read';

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
  ],
};

// --- Geography (Initial Canal Cities Coverage) ---

export const CANAL_GOVERNORATES = ['Ismailia', 'Suez', 'Port Said'] as const;
export type CanalGovernorate = (typeof CANAL_GOVERNORATES)[number];

export const CANAL_GOVERNORATE_LABELS_AR: Record<CanalGovernorate, string> = {
  Ismailia: 'الإسماعيلية',
  Suez: 'السويس',
  'Port Said': 'بورسعيد',
};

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

export type PaymentMethod = 'cod';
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
