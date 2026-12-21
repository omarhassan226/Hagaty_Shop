import { z } from 'zod';
import { ANALYTICS_EVENT_TYPES, CANAL_GOVERNORATES } from '@hagaty/shared-types';

/**
 * Normalizes an Egyptian mobile number to E.164 format (+201XXXXXXXXX).
 * Accepts 01XXXXXXXXX, 201XXXXXXXXX, or +201XXXXXXXXX (ignoring spaces/dashes).
 */
export function normalizeEgyptianPhone(input: string): string {
  const cleaned = input.replace(/[\s\-()]/g, '');
  if (/^01[0125]\d{8}$/.test(cleaned)) {
    return `+20${cleaned.slice(1)}`;
  }
  if (/^201[0125]\d{8}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  if (/^\+201[0125]\d{8}$/.test(cleaned)) {
    return cleaned;
  }
  return cleaned;
}

export const egyptianPhoneSchema = z
  .string()
  .trim()
  .transform(normalizeEgyptianPhone)
  .refine((val) => /^\+201[0125]\d{8}$/.test(val), {
    message: 'يرجى إدخال رقم موبايل مصري صحيح (مثال: 01012345678)',
  });

export const adminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email('يرجى إدخال بريد إلكتروني صحيح'),
  password: z.string().min(8, 'كلمة المرور يجب أن لا تقل عن 8 أحرف'),
});

export type AdminLoginInput = z.infer<typeof adminLoginSchema>;

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const canalGovernorateSchema = z.enum(CANAL_GOVERNORATES);

/**
 * Strict no-PII schema for first-party privacy-conscious analytics events.
 */
export const analyticsEventSchema = z
  .object({
    sessionId: z.string().uuid(),
    eventType: z.enum(ANALYTICS_EVENT_TYPES),
    path: z.string().trim().max(300),
    productId: z.string().trim().max(64).optional(),
    categoryId: z.string().trim().max(64).optional(),
    bundleId: z.string().trim().max(64).optional(),
    searchQuery: z.string().trim().max(120).optional(),
    searchResultsCount: z.number().int().min(0).max(10000).optional(),
    quantity: z.number().int().min(1).max(999).optional(),
    value: z.number().min(0).max(1000000).optional(),
    utmSource: z.string().trim().max(100).optional(),
    utmMedium: z.string().trim().max(100).optional(),
    utmCampaign: z.string().trim().max(150).optional(),
  })
  .strict();

export type AnalyticsEventInput = z.infer<typeof analyticsEventSchema>;

// --- Catalog Validation Schemas (Phase 1) ---

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'الرابط (slug) يجب أن يحتوي على حروف إنجليزية صغيرة وأرقام وشرطات فقط');

export const localizedTextSchema = z.object({
  ar: z.string().trim().min(1, 'النص العربي مطلوب'),
  en: z.string().trim().optional(),
});

export const optionalLocalizedTextSchema = z
  .object({
    ar: z.string().trim().optional(),
    en: z.string().trim().optional(),
  })
  .optional();

export const upsertCategorySchema = z.object({
  name: localizedTextSchema,
  slug: slugSchema,
  description: optionalLocalizedTextSchema,
  sortOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
  seoTitle: optionalLocalizedTextSchema,
  seoDescription: optionalLocalizedTextSchema,
});

export const productVariantInputSchema = z.object({
  sku: z.string().trim().min(2).max(40),
  labelAr: z.string().trim().min(1),
  labelEn: z.string().trim().optional(),
  attributes: z.record(z.string()).default({}),
  priceOverride: z.coerce.number().min(0).optional(),
  costPriceOverride: z.coerce.number().min(0).optional(),
  stockQuantity: z.coerce.number().int().min(0).default(0),
  imageUrl: z.string().trim().url().optional().or(z.literal('')),
  isActive: z.boolean().default(true),
});

export const upsertProductSchema = z.object({
  name: localizedTextSchema,
  slug: slugSchema,
  sku: z.string().trim().min(2).max(40).toUpperCase(),
  categoryIds: z.array(z.string().min(1)).default([]),
  shortDescription: optionalLocalizedTextSchema,
  description: optionalLocalizedTextSchema,
  benefitsAr: z.array(z.string().trim().min(1)).default([]),
  benefitsEn: z.array(z.string().trim().min(1)).default([]),
  specifications: z
    .array(
      z.object({
        key: localizedTextSchema,
        value: localizedTextSchema,
      }),
    )
    .default([]),
  images: z
    .array(
      z.object({
        url: z.string().trim().url('رابط الصورة غير صالح'),
        publicId: z.string().optional(),
        altAr: z.string().optional(),
        altEn: z.string().optional(),
        width: z.coerce.number().int().positive().optional(),
        height: z.coerce.number().int().positive().optional(),
        sortOrder: z.coerce.number().int().min(0).optional(),
      }),
    )
    .default([]),
  hasVariants: z.boolean().default(false),
  variants: z.array(productVariantInputSchema).default([]),
  costPrice: z.coerce.number().min(0, 'سعر التكلفة لا يمكن أن يكون سالبًا'),
  basePrice: z.coerce.number().min(1, 'سعر البيع مطلوب'),
  compareAtPrice: z.coerce.number().min(0).optional(),
  stockQuantity: z.coerce.number().int().min(0).default(0),
  lowStockThreshold: z.coerce.number().int().min(0).default(3),
  tags: z.array(z.string().trim().min(1)).default([]),
  status: z.enum(['draft', 'published', 'archived']).default('draft'),
  isFeatured: z.boolean().default(false),
  badge: optionalLocalizedTextSchema,
  seoTitle: optionalLocalizedTextSchema,
  seoDescription: optionalLocalizedTextSchema,
});

export const upsertBundleSchema = z.object({
  name: localizedTextSchema,
  slug: slugSchema,
  description: optionalLocalizedTextSchema,
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.coerce.number().int().min(1).default(1),
      }),
    )
    .min(1, 'يجب إضافة منتج واحد على الأقل للباقة'),
  bundlePrice: z.coerce.number().min(1),
  compareAtPrice: z.coerce.number().min(0).optional(),
  packagingCostOverride: z.coerce.number().min(0).optional(),
  image: z
    .object({
      url: z.string().trim().url(),
      altAr: z.string().optional(),
      altEn: z.string().optional(),
    })
    .optional(),
  status: z.enum(['draft', 'published', 'archived']).default('draft'),
  stockPolicy: z.enum(['derived', 'fixed']).default('derived'),
  fixedStockQuantity: z.coerce.number().int().min(0).default(0),
  seoTitle: optionalLocalizedTextSchema,
  seoDescription: optionalLocalizedTextSchema,
});

export const upsertContentPageSchema = z.object({
  slug: slugSchema,
  title: localizedTextSchema,
  body: localizedTextSchema,
  seoTitle: optionalLocalizedTextSchema,
  seoDescription: optionalLocalizedTextSchema,
  isPublished: z.boolean().default(true),
});

export const updateStoreSettingsSchema = z.object({
  storeName: z.string().trim().min(1).optional(),
  defaultPackagingCost: z.coerce.number().min(0).optional(),
  inventoryBudgetCapEgp: z.coerce.number().min(0).optional(),
  supportHoursAr: z.string().trim().optional(),
  deliveryZones: z
    .array(
      z.object({
        governorate: canalGovernorateSchema,
        areas: z.array(z.string().trim().min(1)),
        customerShippingFee: z.coerce.number().min(0),
        estimatedCourierCost: z.coerce.number().min(0),
        estimatedDeliveryTextAr: z.string().trim().min(1),
        isActive: z.boolean().default(true),
      }),
    )
    .optional(),
});
