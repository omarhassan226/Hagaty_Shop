import { describe, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { pickLocalized } from '@hagaty/shared-types';
import {
  createContactMessageSchema,
  createProductReviewSchema,
  newsletterSubscribeSchema,
} from '@hagaty/validation';
import { toPublicBundle, toPublicProduct } from './catalog.mapper';
import type { ProductDocument } from '../../schemas/product.schema';
import type { BundleDocument } from '../../schemas/bundle.schema';

function makeMockProduct(overrides: Partial<ProductDocument> = {}): ProductDocument {
  return {
    _id: new Types.ObjectId(),
    name: { ar: 'بونيه ستان ناعم', en: 'Soft Satin Bonnet' },
    slug: 'soft-satin-bonnet',
    sku: 'HGT-BH-001',
    categoryIds: [new Types.ObjectId()],
    shortDescription: { ar: 'بونيه مريح لحماية الشعر', en: 'Comfortable hair bonnet' },
    description: { ar: 'وصف تفصيلي', en: 'Full description' },
    benefitsAr: ['يحمي الشعر من الهيشان'],
    benefitsEn: ['Reduces frizz'],
    specifications: [],
    images: [],
    hasVariants: false,
    variants: [],
    costPrice: 55,
    basePrice: 120,
    compareAtPrice: 150,
    currency: 'EGP',
    stockQuantity: 5,
    lowStockThreshold: 3,
    tags: ['شعر', 'بونيه'],
    status: 'published',
    isFeatured: true,
    ...overrides,
  } as unknown as ProductDocument;
}

describe('Catalog Mapper & Localization', () => {
  it('never leaks costPrice in public product DTO', () => {
    const prod = makeMockProduct({ costPrice: 55, basePrice: 120 });
    const pub = toPublicProduct(prod);
    expect('costPrice' in pub).toBe(false);
    expect(pub.basePrice).toBe(120);
    expect(pub.inStock).toBe(true);
  });

  it('drops invalid compareAtPrice when <= basePrice', () => {
    const prod = makeMockProduct({ basePrice: 120, compareAtPrice: 100 });
    const pub = toPublicProduct(prod);
    expect(pub.compareAtPrice).toBeUndefined();
  });

  it('derives bundle stock accurately from component products', () => {
    const p1 = makeMockProduct({ stockQuantity: 6 });
    const p2 = makeMockProduct({ stockQuantity: 3 });
    const map = new Map<string, ProductDocument>([
      [p1._id.toString(), p1],
      [p2._id.toString(), p2],
    ]);

    const bundle = {
      _id: new Types.ObjectId(),
      name: { ar: 'باقة العناية', en: 'Care Bundle' },
      slug: 'care-bundle',
      items: [
        { productId: p1._id, quantity: 2 }, // 6 / 2 = 3
        { productId: p2._id, quantity: 1 }, // 3 / 1 = 3
      ],
      bundlePrice: 280,
      compareAtPrice: 340,
      status: 'published',
      stockPolicy: 'derived',
      fixedStockQuantity: 0,
    } as unknown as BundleDocument;

    const pubBundle = toPublicBundle(bundle, map);
    expect(pubBundle.availableStock).toBe(3);
    expect(pubBundle.inStock).toBe(true);
  });

  it('marks bundle unavailable if a component product is unpublished', () => {
    const p1 = makeMockProduct({ stockQuantity: 5, status: 'draft' });
    const map = new Map<string, ProductDocument>([[p1._id.toString(), p1]]);
    const bundle = {
      _id: new Types.ObjectId(),
      name: { ar: 'باقة', en: 'Bundle' },
      slug: 'bundle',
      items: [{ productId: p1._id, quantity: 1 }],
      bundlePrice: 200,
      status: 'published',
      stockPolicy: 'derived',
      fixedStockQuantity: 0,
    } as unknown as BundleDocument;

    const pubBundle = toPublicBundle(bundle, map);
    expect(pubBundle.availableStock).toBe(0);
    expect(pubBundle.inStock).toBe(false);
  });

  it('defaults localization to Arabic and falls back when English is missing', () => {
    expect(pickLocalized({ ar: 'حاجاتي', en: 'HAGATY' }, 'ar')).toBe('حاجاتي');
    expect(pickLocalized({ ar: 'حاجاتي', en: 'HAGATY' }, 'en')).toBe('HAGATY');
    expect(pickLocalized({ ar: 'حاجاتي' }, 'en')).toBe('حاجاتي');
  });

  it('validates product reviews, contact messages, and Gmail newsletter subscriptions', () => {
    expect(
      createProductReviewSchema.safeParse({
        customerName: 'سارة أحمد',
        rating: 5,
        comment: 'الخامة تحفة والتوصيل سريع جدًا',
      }).success,
    ).toBe(true);
    expect(
      createProductReviewSchema.safeParse({
        customerName: 'سارة',
        rating: 7,
        comment: 'test review',
      }).success,
    ).toBe(false);
    expect(
      createContactMessageSchema.safeParse({
        name: 'عمر حسن',
        email: 'omar@gmail.com',
        subject: 'استفسار عن التوصيل',
        message: 'هل التوصيل متاح للإسماعيلية خلال 24 ساعة؟',
        emailUpdatesOptIn: true,
      }).success,
    ).toBe(true);
    expect(
      newsletterSubscribeSchema.safeParse({ email: 'customer@gmail.com' }).success,
    ).toBe(true);
    expect(
      newsletterSubscribeSchema.safeParse({ email: 'not-an-email' }).success,
    ).toBe(false);
  });
});
