import type {
  AdminProductDto,
  ContentPageDto,
  PublicBundleDto,
  PublicCategoryDto,
  PublicProductDto,
  PublicProductVendorSummaryDto,
} from '@hagaty/shared-types';
import type { CategoryDocument } from '../../schemas/category.schema';
import type { ProductDocument } from '../../schemas/product.schema';
import type { BundleDocument } from '../../schemas/bundle.schema';
import type { ContentPageDocument } from '../../schemas/content-page.schema';

export function toPublicCategory(doc: CategoryDocument): PublicCategoryDto {
  return {
    id: doc._id.toString(),
    name: doc.name,
    slug: doc.slug,
    description: doc.description,
    imageUrl: doc.imageUrl,
    sortOrder: doc.sortOrder,
    isActive: doc.isActive,
    seoTitle: doc.seoTitle,
    seoDescription: doc.seoDescription,
  };
}

export function computeProductTotalStock(doc: ProductDocument): number {
  if (doc.hasVariants && doc.variants.length > 0) {
    return doc.variants
      .filter((v) => v.isActive)
      .reduce((sum, v) => sum + Math.max(0, v.stockQuantity), 0);
  }
  return Math.max(0, doc.stockQuantity);
}

/**
 * Strictly strips costPrice and costPriceOverride for public storefront responses.
 */
export function toPublicProduct(
  doc: ProductDocument,
  vendor?: PublicProductVendorSummaryDto | null,
): PublicProductDto {
  const totalStock = computeProductTotalStock(doc);
  return {
    id: doc._id.toString(),
    name: doc.name,
    slug: doc.slug,
    sku: doc.sku,
    ownerType: doc.ownerType ?? 'platform',
    vendorId: doc.vendorId?.toString(),
    vendor: vendor ?? null,
    categoryIds: doc.categoryIds.map((id) => id.toString()),
    shortDescription: doc.shortDescription,
    description: doc.description,
    benefitsAr: doc.benefitsAr ?? [],
    benefitsEn: doc.benefitsEn ?? [],
    specifications: doc.specifications ?? [],
    images: (doc.images ?? []).map((img) => ({
      url: img.url,
      publicId: img.publicId,
      altAr: img.altAr,
      altEn: img.altEn,
      width: img.width,
      height: img.height,
      sortOrder: img.sortOrder,
    })),
    hasVariants: doc.hasVariants,
    variants: (doc.variants ?? [])
      .filter((v) => v.isActive)
      .map((v) => ({
        id: v._id ? v._id.toString() : v.sku,
        sku: v.sku,
        labelAr: v.labelAr,
        labelEn: v.labelEn,
        attributes: v.attributes ?? {},
        priceOverride: v.priceOverride,
        pricingTiers: v.pricingTiers ?? [],
        stockQuantity: v.stockQuantity,
        inStock: v.stockQuantity > 0,
        imageUrl: v.imageUrl,
        isActive: v.isActive,
      })),
    basePrice: doc.basePrice,
    compareAtPrice:
      doc.compareAtPrice && doc.compareAtPrice > doc.basePrice
        ? doc.compareAtPrice
        : undefined,
    pricingTiers: doc.pricingTiers ?? [],
    wholesaleScope: doc.wholesaleScope ?? 'product',
    currency: doc.currency || 'EGP',
    stockQuantity: totalStock,
    inStock: totalStock > 0,
    tags: doc.tags ?? [],
    status: doc.status,
    approvalStatus: doc.approvalStatus ?? 'approved',
    hasPendingRevision: Boolean(doc.hasPendingRevision),
    isFeatured: doc.isFeatured,
    averageRating: doc.averageRating ?? 0,
    reviewCount: doc.reviewCount ?? 0,
    badge: doc.badge,
    seoTitle: doc.seoTitle,
    seoDescription: doc.seoDescription,
  };
}

export function toAdminProduct(doc: ProductDocument): AdminProductDto {
  const pub = toPublicProduct(doc);
  const timestamps = doc as unknown as { createdAt?: Date; updatedAt?: Date };
  return {
    ...pub,
    costPrice: doc.costPrice ?? 0,
    lowStockThreshold: doc.lowStockThreshold ?? 3,
    createdAt: timestamps.createdAt?.toISOString(),
    updatedAt: timestamps.updatedAt?.toISOString(),
  };
}

export function toPublicBundle(
  doc: BundleDocument,
  productMap: Map<string, ProductDocument>,
): PublicBundleDto {
  let availableStock = doc.fixedStockQuantity ?? 0;

  if (doc.stockPolicy === 'derived') {
    if (doc.items.length === 0) {
      availableStock = 0;
    } else {
      let minSets = Number.MAX_SAFE_INTEGER;
      for (const item of doc.items) {
        const prod = productMap.get(item.productId.toString());
        if (!prod || prod.status !== 'published') {
          minSets = 0;
          break;
        }
        const prodStock = computeProductTotalStock(prod);
        const possibleSets = Math.floor(prodStock / Math.max(1, item.quantity));
        minSets = Math.min(minSets, possibleSets);
      }
      availableStock = minSets === Number.MAX_SAFE_INTEGER ? 0 : minSets;
    }
  }

  return {
    id: doc._id.toString(),
    name: doc.name,
    slug: doc.slug,
    description: doc.description,
    items: doc.items.map((item) => {
      const prod = productMap.get(item.productId.toString());
      return {
        productId: item.productId.toString(),
        productName: prod?.name,
        productSlug: prod?.slug,
        productImage: prod?.images?.[0]?.url,
        quantity: item.quantity,
      };
    }),
    bundlePrice: doc.bundlePrice,
    compareAtPrice:
      doc.compareAtPrice && doc.compareAtPrice > doc.bundlePrice
        ? doc.compareAtPrice
        : undefined,
    image: doc.image,
    status: doc.status,
    availableStock,
    inStock: availableStock > 0,
    seoTitle: doc.seoTitle,
    seoDescription: doc.seoDescription,
  };
}

export function toContentPage(doc: ContentPageDocument): ContentPageDto {
  return {
    id: doc._id.toString(),
    slug: doc.slug,
    title: doc.title,
    body: doc.body,
    seoTitle: doc.seoTitle,
    seoDescription: doc.seoDescription,
    isPublished: doc.isPublished,
  };
}
