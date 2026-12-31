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
  imageUrl: z.string().trim().url().optional().or(z.literal('')),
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
  freeShippingThresholdEgp: z.coerce.number().min(0).optional(),
  supportHoursAr: z
    .string()
    .trim()
    .nullish()
    .transform((v) => (v == null ? undefined : v)),
  vodafoneCashNumber: z
    .string()
    .trim()
    .max(30)
    .nullish()
    .transform((v) => (v == null ? undefined : v)),
  instapayNumber: z
    .string()
    .trim()
    .max(30)
    .nullish()
    .transform((v) => (v == null ? undefined : v)),
  instapayHandle: z
    .string()
    .trim()
    .max(120)
    .nullish()
    .transform((v) => (v == null ? undefined : v)),
  instapayPaymentLink: z
    .string()
    .trim()
    .max(1000)
    .nullish()
    .transform((v) => (v == null ? undefined : v)),
  instapayQrImageUrl: z
    .string()
    .trim()
    .max(1000)
    .nullish()
    .transform((v) => (v == null ? undefined : v)),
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

// --- Phase 2: Cart, Checkout, Order Tracking & Inventory Validation ---

export const cartItemInputSchema = z.object({
  itemType: z.enum(['product', 'bundle']).default('product'),
  productId: z.string().trim().optional(),
  variantId: z.string().trim().optional(),
  bundleId: z.string().trim().optional(),
  quantity: z.coerce.number().int().min(1).max(50),
});

export const validateCartSchema = z.object({
  items: z.array(cartItemInputSchema).min(1, 'السلة فارغة'),
});

export const checkoutQuoteSchema = z.object({
  items: z.array(cartItemInputSchema).min(1, 'السلة فارغة'),
  governorate: canalGovernorateSchema,
  couponCode: z.string().trim().max(40).optional(),
  referralCode: z.string().trim().max(24).optional(),
  isGiftBox: z.boolean().optional(),
});

export const createOrderSchema = z.object({
  items: z.array(cartItemInputSchema).min(1, 'السلة فارغة'),
  customer: z.object({
    name: z.string().trim().min(2, 'يرجى إدخال الاسم بالكامل').max(100),
    phone: egyptianPhoneSchema,
    email: z.string().trim().email().optional().or(z.literal('')),
  }),
  deliveryAddress: z.object({
    governorate: canalGovernorateSchema,
    area: z.string().trim().min(2, 'يرجى تحديد المنطقة أو الحي').max(80),
    street: z.string().trim().min(4, 'يرجى كتابة العنوان بالتفصيل').max(200),
    building: z.string().trim().max(40).optional(),
    floor: z.string().trim().max(20).optional(),
    apartment: z.string().trim().max(20).optional(),
    landmark: z.string().trim().max(120).optional(),
    deliveryNotes: z.string().trim().max(250).optional(),
  }),
  customerNotes: z.string().trim().max(300).optional(),
  customerAttachmentUrl: z.string().trim().url().optional().or(z.literal('')),
  paymentMethod: z.enum(['cod', 'vodafone_cash', 'instapay']).default('cod'),
  paymentProofUrl: z.string().trim().url().optional().or(z.literal('')),
  paymentReference: z.string().trim().max(80).optional(),
  couponCode: z.string().trim().max(40).optional(),
  referralCode: z.string().trim().max(24).optional(),
  isGiftBox: z.boolean().optional(),
  giftWrap: z.boolean().optional(),
  giftRecipientName: z.string().trim().max(80).optional(),
  giftCardMessage: z.string().trim().max(280).optional(),
  giftCardTheme: z.enum(['rose_gold', 'emerald', 'midnight']).optional(),
  emailUpdatesOptIn: z.boolean().optional(),
  acceptedPolicies: z.literal(true, {
    errorMap: () => ({ message: 'يرجى الموافقة على تفاصيل الطلب وسياسة الاستبدال والشحن' }),
  }),
  visitorSessionId: z.string().uuid().optional(),
  attribution: z
    .object({
      utmSource: z.string().max(100).optional(),
      utmMedium: z.string().max(100).optional(),
      utmCampaign: z.string().max(150).optional(),
      utmContent: z.string().max(150).optional(),
      utmTerm: z.string().max(150).optional(),
      referrerDomain: z.string().max(150).optional(),
      landingPage: z.string().max(300).optional(),
    })
    .optional(),
});

export const trackOrderSchema = z
  .object({
    orderNumber: z.string().trim().min(4).max(40),
    phone: egyptianPhoneSchema.optional(),
    token: z.string().trim().min(16).max(128).optional(),
  })
  .refine((d) => Boolean(d.phone || d.token), {
    message: 'يرجى إدخال رقم الموبايل المستخدم في الطلب للتحقق',
  });

export const updateOrderStatusSchema = z.object({
  status: z.enum([
    'pending_confirmation',
    'confirmed',
    'preparing',
    'ready_for_dispatch',
    'out_for_delivery',
    'delivered',
    'cancelled',
    'returned',
  ]),
  note: z.string().trim().max(300).optional(),
  reason: z.string().trim().max(300).optional(),
});

export const updateOrderPaymentSchema = z.object({
  paymentStatus: z.enum(['pending', 'paid', 'failed', 'refunded']),
});

export const updateOrderCostsSchema = z.object({
  actualCourierCost: z.coerce.number().min(0).optional(),
  packagingCost: z.coerce.number().min(0).optional(),
});

export const inventoryAdjustmentSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().optional(),
  quantityChange: z.coerce.number().int().refine((v) => v !== 0, 'الكمية يجب ألا تكون صفرًا'),
  reason: z.enum(['manual_restock', 'manual_adjustment', 'damaged']),
  note: z.string().trim().max(250).optional(),
});

// --- Phase 3: Analytics Ingestion & Expenses Validation ---

export const analyticsIngestSchema = z
  .object({
    sessionId: z.string().uuid(),
    eventType: z.enum(ANALYTICS_EVENT_TYPES),
    path: z.string().trim().max(300),
    deviceType: z.enum(['mobile', 'tablet', 'desktop']).optional(),
    referrerDomain: z.string().trim().max(150).optional(),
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
    utmContent: z.string().trim().max(150).optional(),
    utmTerm: z.string().trim().max(150).optional(),
  })
  .strict();

export const createExpenseSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'التاريخ يجب أن يكون بصيغة YYYY-MM-DD'),
  category: z.enum([
    'ads',
    'packaging_bulk',
    'samples',
    'tools_hosting',
    'shipping_loss',
    'other_fixed',
  ]),
  amount: z.coerce.number().min(0.01, 'المبلغ يجب أن يكون أكبر من صفر'),
  utmSource: z.string().trim().max(100).optional(),
  utmCampaign: z.string().trim().max(150).optional(),
  note: z.string().trim().max(300).default(''),
});

// --- Phase 4: Live Chat Validation ---

export const startConversationSchema = z.object({
  customerName: z.string().trim().min(2, 'يرجى إدخال اسمك').max(80),
  customerPhone: egyptianPhoneSchema,
  initialMessage: z.string().trim().min(1, 'يرجى كتابة رسالتك').max(1200),
  relatedOrderNumber: z.string().trim().max(40).optional(),
  relatedProductSlug: z.string().trim().max(120).optional(),
});

export const sendChatMessageSchema = z.object({
  text: z.string().trim().min(1, 'الرسالة فارغة').max(1200, 'الرسالة طويلة جدًا (الحد الأقصى 1200 حرف)'),
  replyTo: z
    .object({
      messageId: z.string().trim().min(1).max(64),
      text: z.string().trim().min(1).max(300),
      senderType: z.enum(['customer', 'admin', 'support']),
    })
    .optional(),
});

export const updateConversationStatusSchema = z.object({
  status: z.enum(['open', 'pending', 'closed']).optional(),
  isBlocked: z.boolean().optional(),
});

// --- Customer Optional Auth & Address Validation ---

export const customerRegisterSchema = z.object({
  name: z.string().trim().min(2, 'يرجى إدخال الاسم بالكامل').max(80),
  phone: egyptianPhoneSchema,
  email: z.string().trim().toLowerCase().email('البريد الإلكتروني غير صحيح').optional().or(z.literal('')),
  avatarUrl: z.string().trim().url().optional().or(z.literal('')),
  emailUpdatesOptIn: z.boolean().optional(),
  password: z.string().min(6, 'كلمة المرور يجب أن لا تقل عن 6 أحرف').max(100),
});

export const customerLoginSchema = z.object({
  identifier: z.string().trim().min(4, 'أدخل رقم الموبايل أو البريد الإلكتروني'),
  password: z.string().min(6, 'كلمة المرور مطلوبة'),
});

export const updateCustomerProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().toLowerCase().email().optional().or(z.literal('')),
  avatarUrl: z.string().trim().url().optional().or(z.literal('')),
});

export const upsertCustomerAddressSchema = z.object({
  recipientName: z.string().trim().min(2).max(80),
  phone: egyptianPhoneSchema,
  governorate: canalGovernorateSchema,
  area: z.string().trim().min(2).max(80),
  street: z.string().trim().min(4).max(200),
  building: z.string().trim().max(40).optional(),
  floor: z.string().trim().max(20).optional(),
  apartment: z.string().trim().max(20).optional(),
  deliveryNotes: z.string().trim().max(250).optional(),
  isDefault: z.boolean().default(false),
});

export const upsertCouponSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(3, 'كود الخصم 3 أحرف على الأقل')
    .max(30)
    .regex(/^[A-Z0-9_-]+$/, 'أحرف إنجليزية وأرقام فقط'),
  discountType: z.enum(['fixed', 'percentage']),
  discountValue: z.coerce.number().min(1, 'قيمة الخصم يجب أن تكون أكبر من 0'),
  minimumOrderValue: z.coerce.number().min(0).default(0),
  usageLimit: z.coerce.number().int().min(0).default(0),
  expiresAt: z.string().optional(),
  isActive: z.boolean().default(true),
  requiresShareUnlock: z.boolean().default(true),
});

export const createStockAlertSchema = z.object({
  productId: z.string().trim().min(1, 'معرف المنتج مطلوب'),
  phone: egyptianPhoneSchema,
  customerName: z.string().trim().max(80).optional(),
});

export const aiConciergeChatSchema = z.object({
  message: z.string().trim().max(800, 'الرسالة طويلة جدًا (الحد الأقصى 800 حرف)').default(''),
  locale: z.enum(['ar', 'en']).default('ar'),
  budgetEgp: z.coerce.number().min(50).max(50000).optional(),
  imageBase64: z
    .string()
    .max(5_500_000, 'حجم الصورة كبير جدًا')
    .optional(),
  imageMimeType: z
    .enum(['image/jpeg', 'image/png', 'image/webp'])
    .optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().trim().min(1).max(600),
      }),
    )
    .max(8)
    .default([]),
}).refine((val) => val.message.length > 0 || Boolean(val.imageBase64), {
  message: 'يرجى كتابة سؤالك أو إرفاق صورة للتحليل',
});

export const adminAiAutofillSchema = z.object({
  entityType: z.enum(['product', 'category', 'bundle', 'coupon', 'content']),
  prompt: z.string().trim().max(600).default(''),
  locale: z.enum(['ar', 'en']).default('ar'),
  imageUrl: z.string().trim().max(500).optional(),
  imageBase64: z.string().max(5_500_000).optional(),
  imageMimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']).optional(),
  context: z.record(z.unknown()).optional(),
});

export const adminAiAdvisorSchema = z.object({
  question: z.string().trim().max(600).default(''),
  locale: z.enum(['ar', 'en']).default('ar'),
});

export const createProductReviewSchema = z.object({
  customerName: z.string().trim().min(2, 'يرجى إدخال اسمك').max(80),
  customerEmail: z.string().trim().toLowerCase().email('البريد الإلكتروني غير صحيح').optional().or(z.literal('')),
  customerPhone: z.string().trim().max(20).optional(),
  rating: z.coerce.number().int().min(1, 'التقييم من 1 إلى 5 نجوم').max(5),
  comment: z.string().trim().min(4, 'يرجى كتابة رأيك في المنتج (4 أحرف على الأقل)').max(1000),
});

export const createContactMessageSchema = z.object({
  name: z.string().trim().min(2, 'يرجى إدخال اسمك').max(80),
  phone: z.string().trim().max(20).optional(),
  email: z.string().trim().toLowerCase().email('البريد الإلكتروني غير صحيح').optional().or(z.literal('')),
  subject: z.string().trim().min(2, 'يرجى كتابة عنوان الرسالة').max(120),
  message: z.string().trim().min(5, 'يرجى كتابة رسالتك بالتفصيل').max(2000),
  emailUpdatesOptIn: z.boolean().default(false),
});

export const newsletterSubscribeSchema = z.object({
  email: z.string().trim().toLowerCase().email('يرجى إدخال بريد إلكتروني صحيح (مثل Gmail)'),
  source: z.string().trim().max(40).default('footer'),
});

// --- Phase 6 (Hybrid Multi-Vendor Marketplace — Phase 1: Vendor Onboarding & Auth) ---

export const vendorDocumentSchema = z.object({
  label: z.string().trim().min(2, 'اسم المستند مطلوب').max(120),
  url: z.string().trim().url('رابط المستند غير صالح').max(1000),
});

export const vendorRegisterSchema = z.object({
  name: z.string().trim().min(2, 'يرجى إدخال اسم صاحب المتجر').max(100),
  email: z.string().trim().toLowerCase().email('يرجى إدخال بريد إلكتروني صحيح'),
  phone: egyptianPhoneSchema,
  password: z.string().min(8, 'كلمة المرور يجب أن لا تقل عن 8 أحرف').max(72),
  storeName: localizedTextSchema,
  slug: slugSchema.optional(),
  whatsappNumber: egyptianPhoneSchema,
  governorate: canalGovernorateSchema,
  address: z.string().trim().min(4, 'يرجى كتابة عنوان المتجر أو النشاط').max(240),
  description: optionalLocalizedTextSchema,
  logoUrl: z.string().trim().url('رابط الشعار غير صالح').max(1000).optional().or(z.literal('')),
  customShippingFee: z.coerce.number().min(0, 'سعر الشحن لا يمكن أن يكون سالبًا').max(2000).default(55),
  estimatedDeliveryTextAr: z.string().trim().min(2).max(120).default('خلال 1 إلى 3 أيام عمل'),
  returnPolicyAr: z.string().trim().max(500).optional(),
  requestedPlanCode: z.string().trim().max(40).default('early_vendor'),
  planPaymentMethod: z.enum(['vodafone_cash', 'instapay']).optional(),
  planPaymentReference: z.string().trim().max(120).optional(),
  planPaymentProofUrl: z
    .string()
    .trim()
    .url('رابط إيصال التحويل غير صالح')
    .max(1000)
    .optional()
    .or(z.literal('')),
  businessDocuments: z.array(vendorDocumentSchema).max(5).default([]),
  acceptedTerms: z.literal(true, {
    errorMap: () => ({ message: 'يجب الموافقة على شروط الاستخدام وسياسة البيع على منصة حاجاتي' }),
  }),
});

export const vendorLoginSchema = z.object({
  identifier: z.string().trim().min(3, 'يرجى إدخال البريد الإلكتروني أو رقم الموبايل'),
  password: z.string().min(6, 'يرجى إدخال كلمة المرور'),
});

/**
 * Strictly whitelisted fields a vendor can update on their own store profile.
 * NEVER accepts approvalStatus, userId, vendorId, or commissionRateOverride.
 */
export const updateVendorStoreSchema = z
  .object({
    storeName: localizedTextSchema.optional(),
    whatsappNumber: egyptianPhoneSchema.optional(),
    phone: egyptianPhoneSchema.optional(),
    governorate: canalGovernorateSchema.optional(),
    address: z.string().trim().min(4).max(240).optional(),
    description: optionalLocalizedTextSchema,
    logoUrl: z.string().trim().url().max(1000).optional().or(z.literal('')),
    bannerUrl: z.string().trim().url().max(1000).optional().or(z.literal('')),
    businessDocuments: z.array(vendorDocumentSchema).max(5).optional(),
    shippingPolicy: z
      .object({
        customShippingFee: z.coerce.number().min(0).max(2000),
        estimatedDeliveryTextAr: z.string().trim().min(2).max(120),
        returnPolicyAr: z.string().trim().max(500).optional(),
      })
      .optional(),
    storeStatus: z.enum(['draft', 'active', 'hidden']).optional(),
  })
  .strict();

export const adminVendorDecisionSchema = z.object({
  action: z.enum(['approve', 'reject', 'suspend', 'reactivate']),
  reason: z.string().trim().max(500).optional(),
  activateStore: z.boolean().optional(),
});

// --- Phase 6 (Phase 2: Vendor Products, Tiered Wholesale Pricing & Approval Queue) ---

export const pricingTierSchema = z.object({
  minQty: z.coerce.number().int().min(2, 'أقل كمية للجملة يجب أن تكون 2 فأكثر').max(10000),
  unitPrice: z.coerce.number().min(1, 'سعر الوحدة يجب أن يكون أكبر من 0'),
});

export const vendorCreateProductSchema = z
  .object({
    name: localizedTextSchema,
    sku: z.string().trim().min(2).max(40).toUpperCase().optional(),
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
          altAr: z.string().optional(),
          altEn: z.string().optional(),
        }),
      )
      .min(1, 'يجب إضافة صورة واحدة على الأقل للمنتج')
      .max(8),
    basePrice: z.coerce.number().min(1, 'سعر القطاعي مطلوب'),
    compareAtPrice: z.coerce.number().min(0).optional(),
    pricingTiers: z.array(pricingTierSchema).max(6).default([]),
    wholesaleScope: z.enum(['product', 'variant']).default('product'),
    stockQuantity: z.coerce.number().int().min(0).default(0),
    tags: z.array(z.string().trim().min(1)).default([]),
  })
  .strict();

export const vendorUpdateProductSchema = z
  .object({
    name: localizedTextSchema.optional(),
    categoryIds: z.array(z.string().min(1)).optional(),
    shortDescription: optionalLocalizedTextSchema,
    description: optionalLocalizedTextSchema,
    benefitsAr: z.array(z.string().trim().min(1)).optional(),
    benefitsEn: z.array(z.string().trim().min(1)).optional(),
    specifications: z
      .array(
        z.object({
          key: localizedTextSchema,
          value: localizedTextSchema,
        }),
      )
      .optional(),
    images: z
      .array(
        z.object({
          url: z.string().trim().url('رابط الصورة غير صالح'),
          altAr: z.string().optional(),
          altEn: z.string().optional(),
        }),
      )
      .min(1)
      .max(8)
      .optional(),
    basePrice: z.coerce.number().min(1).optional(),
    compareAtPrice: z.coerce.number().min(0).optional(),
    pricingTiers: z.array(pricingTierSchema).max(6).optional(),
    wholesaleScope: z.enum(['product', 'variant']).optional(),
    stockQuantity: z.coerce.number().int().min(0).optional(),
    tags: z.array(z.string().trim().min(1)).optional(),
  })
  .strict();

export const adminProductDecisionSchema = z.object({
  action: z.enum(['approve', 'reject']),
  reason: z.string().trim().max(500).optional(),
});

export const vendorUpdateOrderStatusSchema = z
  .object({
    status: z.enum([
      'confirmed',
      'preparing',
      'ready_for_dispatch',
      'out_for_delivery',
      'delivered',
      'cancelled',
      'returned',
    ]),
    note: z.string().trim().max(500).optional(),
    reason: z.string().trim().max(500).optional(),
  })
  .strict();

export const createVendorReviewSchema = z
  .object({
    reviewerName: z.string().trim().min(2, 'اكتب اسمك').max(80),
    reviewerPhone: egyptianPhoneSchema,
    rating: z.coerce.number().int().min(1).max(5),
    comment: z.string().trim().min(5, 'اكتب تقييمًا لا يقل عن 5 أحرف').max(800),
  })
  .strict();

export const reportVendorReviewSchema = z
  .object({
    reason: z.string().trim().min(5, 'اكتب سبب الإبلاغ').max(300),
  })
  .strict();

export const adminCreateLedgerEntrySchema = z
  .object({
    vendorId: z.string().trim().min(1),
    entryType: z.enum([
      'subscription_fee',
      'order_commission',
      'payout_settlement',
      'refund_adjustment',
    ]),
    status: z.enum(['pending', 'paid', 'settled', 'refunded']).default('paid'),
    amountEgp: z.coerce.number(),
    descriptionAr: z.string().trim().min(3).max(300),
    paymentReference: z.string().trim().max(120).optional(),
  })
  .strict();

export const adminModerateReviewSchema = z
  .object({
    action: z.enum(['approve', 'hide']),
  })
  .strict();
