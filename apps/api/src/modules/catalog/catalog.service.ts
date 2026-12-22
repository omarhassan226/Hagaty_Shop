import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import { AppException } from '../../common/filters/http-exception.filter';
import { Category, CategoryDocument } from '../../schemas/category.schema';
import { Product, ProductDocument } from '../../schemas/product.schema';
import { Bundle, BundleDocument } from '../../schemas/bundle.schema';
import { ContentPage, ContentPageDocument } from '../../schemas/content-page.schema';
import { SlugRedirect, SlugRedirectDocument } from '../../schemas/slug-redirect.schema';
import { StoreSettings, StoreSettingsDocument } from '../../schemas/store-settings.schema';
import { StockAlert, StockAlertDocument } from '../../schemas/stock-alert.schema';
import type { StockAlertSummaryItemDto } from '@hagaty/shared-types';
import {
  toAdminProduct,
  toContentPage,
  toPublicBundle,
  toPublicCategory,
  toPublicProduct,
} from './catalog.mapper';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface ProductListQuery {
  page?: number;
  limit?: number;
  categorySlug?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  featured?: boolean;
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'featured';
  search?: string;
}

@Injectable()
export class CatalogService {
  constructor(
    @InjectModel(Category.name) private readonly categoryModel: Model<CategoryDocument>,
    @InjectModel(Product.name) private readonly productModel: Model<ProductDocument>,
    @InjectModel(Bundle.name) private readonly bundleModel: Model<BundleDocument>,
    @InjectModel(ContentPage.name) private readonly contentPageModel: Model<ContentPageDocument>,
    @InjectModel(SlugRedirect.name) private readonly redirectModel: Model<SlugRedirectDocument>,
    @InjectModel(StoreSettings.name) private readonly settingsModel: Model<StoreSettingsDocument>,
    @InjectModel(StockAlert.name) private readonly stockAlertModel: Model<StockAlertDocument>,
  ) {}

  // ==================== PUBLIC STOREFRONT ====================

  async listPublicCategories() {
    const docs = await this.categoryModel
      .find({ isActive: true })
      .sort({ sortOrder: 1, createdAt: 1 })
      .exec();
    return docs.map(toPublicCategory);
  }

  async getPublicCategoryBySlug(slug: string) {
    const normalized = slug.toLowerCase();
    const doc = await this.categoryModel
      .findOne({ slug: normalized, isActive: true })
      .exec();

    if (!doc) {
      const redirect = await this.redirectModel
        .findOne({ entityType: 'category', oldSlug: normalized })
        .exec();
      if (redirect) {
        return { redirectToSlug: redirect.newSlug };
      }
      throw new AppException('NOT_FOUND', 'القسم غير موجود', HttpStatus.NOT_FOUND);
    }

    return { category: toPublicCategory(doc) };
  }

  async listPublicProducts(query: ProductListQuery) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(50, Math.max(1, query.limit ?? 20));
    const filter: FilterQuery<ProductDocument> = { status: 'published' };

    if (query.categorySlug) {
      const cat = await this.categoryModel
        .findOne({ slug: query.categorySlug.toLowerCase(), isActive: true })
        .exec();
      if (!cat) {
        return { items: [], pagination: { page, limit, total: 0, totalPages: 0 } };
      }
      filter.categoryIds = cat._id;
    }

    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      filter.basePrice = {};
      if (query.minPrice !== undefined) filter.basePrice.$gte = query.minPrice;
      if (query.maxPrice !== undefined) filter.basePrice.$lte = query.maxPrice;
    }

    if (query.featured) {
      filter.isFeatured = true;
    }

    if (query.inStock) {
      filter.$or = [
        { hasVariants: false, stockQuantity: { $gt: 0 } },
        { hasVariants: true, variants: { $elemMatch: { isActive: true, stockQuantity: { $gt: 0 } } } },
      ];
    }

    if (query.search && query.search.trim().length > 0) {
      const safe = escapeRegex(query.search.trim());
      const rx = new RegExp(safe, 'i');
      filter.$and = [
        ...(Array.isArray(filter.$and) ? filter.$and : []),
        {
          $or: [
            { 'name.ar': rx },
            { 'name.en': rx },
            { tags: rx },
            { sku: rx },
            { 'shortDescription.ar': rx },
            { 'shortDescription.en': rx },
          ],
        },
      ];
    }

    let sortObj: Record<string, 1 | -1> = { createdAt: -1 };
    if (query.sort === 'price_asc') sortObj = { basePrice: 1 };
    else if (query.sort === 'price_desc') sortObj = { basePrice: -1 };
    else if (query.sort === 'featured') sortObj = { isFeatured: -1, createdAt: -1 };

    const [docs, total] = await Promise.all([
      this.productModel
        .find(filter)
        .sort(sortObj)
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.productModel.countDocuments(filter).exec(),
    ]);

    return {
      items: docs.map(toPublicProduct),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getPublicProductBySlug(slug: string) {
    const normalized = slug.toLowerCase();
    const doc = await this.productModel
      .findOne({ slug: normalized, status: 'published' })
      .exec();

    if (!doc) {
      const redirect = await this.redirectModel
        .findOne({ entityType: 'product', oldSlug: normalized })
        .exec();
      if (redirect) {
        return { redirectToSlug: redirect.newSlug };
      }
      throw new AppException('NOT_FOUND', 'المنتج غير موجود', HttpStatus.NOT_FOUND);
    }

    const relatedDocs = await this.productModel
      .find({
        _id: { $ne: doc._id },
        status: 'published',
        categoryIds: { $in: doc.categoryIds },
      })
      .sort({ isFeatured: -1, createdAt: -1 })
      .limit(4)
      .exec();

    return {
      product: toPublicProduct(doc),
      relatedProducts: relatedDocs.map(toPublicProduct),
    };
  }

  async listPublicBundles() {
    const bundles = await this.bundleModel
      .find({ status: 'published' })
      .sort({ createdAt: -1 })
      .exec();

    const productIds = Array.from(
      new Set(
        bundles.flatMap((b) => b.items.map((i) => i.productId.toString())),
      ),
    );
    const products = await this.productModel
      .find({ _id: { $in: productIds } })
      .exec();
    const productMap = new Map(products.map((p) => [p._id.toString(), p]));

    return bundles.map((b) => toPublicBundle(b, productMap));
  }

  async getPublicBundleBySlug(slug: string) {
    const normalized = slug.toLowerCase();
    const bundle = await this.bundleModel
      .findOne({ slug: normalized, status: 'published' })
      .exec();

    if (!bundle) {
      const redirect = await this.redirectModel
        .findOne({ entityType: 'bundle', oldSlug: normalized })
        .exec();
      if (redirect) return { redirectToSlug: redirect.newSlug };
      throw new AppException('NOT_FOUND', 'الباقة غير موجودة', HttpStatus.NOT_FOUND);
    }

    const productIds = bundle.items.map((i) => i.productId);
    const products = await this.productModel
      .find({ _id: { $in: productIds } })
      .exec();
    const productMap = new Map(products.map((p) => [p._id.toString(), p]));

    return { bundle: toPublicBundle(bundle, productMap) };
  }

  async getPublicContentPage(slug: string) {
    const page = await this.contentPageModel
      .findOne({ slug: slug.toLowerCase(), isPublished: true })
      .exec();
    if (!page) {
      throw new AppException('NOT_FOUND', 'الصفحة غير موجودة', HttpStatus.NOT_FOUND);
    }
    return toContentPage(page);
  }

  async getPublicStoreSettings() {
    const doc = await this.settingsModel.findOne({ singletonKey: 'default' }).exec();
    if (!doc) {
      return {
        storeName: 'HAGATY | حاجاتي',
        defaultLanguage: 'ar',
        currency: 'EGP',
        supportHoursAr: 'يوميًا من 10 صباحًا حتى 10 مساءً',
        deliveryZones: [],
      };
    }
    return {
      storeName: doc.storeName,
      defaultLanguage: doc.defaultLanguage,
      currency: doc.currency,
      freeShippingThresholdEgp: doc.freeShippingThresholdEgp ?? 450,
      supportHoursAr: doc.supportHoursAr,
      deliveryZones: doc.deliveryZones
        .filter((z) => z.isActive)
        .map((z) => ({
          governorate: z.governorate,
          areas: z.areas,
          customerShippingFee: z.customerShippingFee,
          estimatedDeliveryTextAr: z.estimatedDeliveryTextAr,
        })),
    };
  }

  async getSitemapData() {
    const [products, categories, bundles, pages] = await Promise.all([
      this.productModel.find({ status: 'published' }).select('slug updatedAt').lean().exec(),
      this.categoryModel.find({ isActive: true }).select('slug updatedAt').lean().exec(),
      this.bundleModel.find({ status: 'published' }).select('slug updatedAt').lean().exec(),
      this.contentPageModel.find({ isPublished: true }).select('slug updatedAt').lean().exec(),
    ]);
    return { products, categories, bundles, pages };
  }

  // ==================== ADMIN CRUD ====================

  async listAdminCategories() {
    const docs = await this.categoryModel.find().sort({ sortOrder: 1, createdAt: 1 }).exec();
    return docs.map(toPublicCategory);
  }

  async createCategory(data: Record<string, unknown>) {
    try {
      const created = await this.categoryModel.create(data);
      return toPublicCategory(created);
    } catch (err: unknown) {
      if ((err as { code?: number })?.code === 11000) {
        throw new AppException('VALIDATION_ERROR', 'الرابط (slug) مستخدم بالفعل', HttpStatus.CONFLICT);
      }
      throw err;
    }
  }

  async updateCategory(id: string, data: Record<string, unknown>) {
    const existing = await this.categoryModel.findById(id).exec();
    if (!existing) {
      throw new AppException('NOT_FOUND', 'القسم غير موجود', HttpStatus.NOT_FOUND);
    }
    const newSlug = typeof data.slug === 'string' ? data.slug.toLowerCase() : undefined;
    if (newSlug && newSlug !== existing.slug) {
      await this.redirectModel.updateOne(
        { entityType: 'category', oldSlug: existing.slug },
        { $set: { newSlug } },
        { upsert: true },
      );
    }
    Object.assign(existing, data);
    await existing.save();
    return toPublicCategory(existing);
  }

  async deleteCategory(id: string) {
    const linkedProducts = await this.productModel.countDocuments({ categoryIds: id }).exec();
    if (linkedProducts > 0) {
      throw new AppException(
        'VALIDATION_ERROR',
        'لا يمكن حذف قسم مرتبط بمنتجات، يمكنك تعطيله بدلًا من حذفه',
        HttpStatus.BAD_REQUEST,
      );
    }
    const deleted = await this.categoryModel.findByIdAndDelete(id).exec();
    if (!deleted) {
      throw new AppException('NOT_FOUND', 'القسم غير موجود', HttpStatus.NOT_FOUND);
    }
    return { deleted: true, id };
  }

  async listAdminProducts(page = 1, limit = 30, search?: string, status?: string) {
    const filter: FilterQuery<ProductDocument> = {};
    if (status && ['draft', 'published', 'archived'].includes(status)) {
      filter.status = status;
    }
    if (search && search.trim().length > 0) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ 'name.ar': rx }, { 'name.en': rx }, { sku: rx }, { slug: rx }];
    }

    const [docs, total] = await Promise.all([
      this.productModel
        .find(filter)
        .select('+costPrice +variants.costPriceOverride')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.productModel.countDocuments(filter).exec(),
    ]);

    return {
      items: docs.map(toAdminProduct),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getAdminProduct(id: string) {
    const doc = await this.productModel
      .findById(id)
      .select('+costPrice +variants.costPriceOverride')
      .exec();
    if (!doc) {
      throw new AppException('NOT_FOUND', 'المنتج غير موجود', HttpStatus.NOT_FOUND);
    }
    return toAdminProduct(doc);
  }

  async createProduct(data: Record<string, unknown>) {
    try {
      const payload = {
        ...data,
        categoryIds: Array.isArray(data.categoryIds)
          ? data.categoryIds.map((c) => new Types.ObjectId(String(c)))
          : [],
        publishedAt: data.status === 'published' ? new Date() : undefined,
      };
      const created = await this.productModel.create(payload);
      return toAdminProduct(created);
    } catch (err: unknown) {
      if ((err as { code?: number })?.code === 11000) {
        throw new AppException(
          'VALIDATION_ERROR',
          'الرابط (slug) أو كود المنتج (SKU) مستخدم بالفعل',
          HttpStatus.CONFLICT,
        );
      }
      throw err;
    }
  }

  async updateProduct(id: string, data: Record<string, unknown>) {
    const existing = await this.productModel
      .findById(id)
      .select('+costPrice +variants.costPriceOverride')
      .exec();
    if (!existing) {
      throw new AppException('NOT_FOUND', 'المنتج غير موجود', HttpStatus.NOT_FOUND);
    }

    const newSlug = typeof data.slug === 'string' ? data.slug.toLowerCase() : undefined;
    if (newSlug && newSlug !== existing.slug) {
      await this.redirectModel.updateOne(
        { entityType: 'product', oldSlug: existing.slug },
        { $set: { newSlug } },
        { upsert: true },
      );
    }

    if (Array.isArray(data.categoryIds)) {
      data.categoryIds = data.categoryIds.map((c) => new Types.ObjectId(String(c)));
    }
    if (data.status === 'published' && !existing.publishedAt) {
      data.publishedAt = new Date();
    }

    Object.assign(existing, data);
    await existing.save();
    return toAdminProduct(existing);
  }

  async deleteProduct(id: string) {
    const deleted = await this.productModel.findByIdAndDelete(id).exec();
    if (!deleted) {
      throw new AppException('NOT_FOUND', 'المنتج غير موجود', HttpStatus.NOT_FOUND);
    }
    return { deleted: true, id };
  }

  async listAdminBundles() {
    const bundles = await this.bundleModel.find().sort({ createdAt: -1 }).exec();
    const productIds = Array.from(
      new Set(bundles.flatMap((b) => b.items.map((i) => i.productId.toString()))),
    );
    const products = await this.productModel.find({ _id: { $in: productIds } }).exec();
    const productMap = new Map(products.map((p) => [p._id.toString(), p]));
    return bundles.map((b) => toPublicBundle(b, productMap));
  }

  async createBundle(data: Record<string, unknown>) {
    const items = Array.isArray(data.items)
      ? data.items.map((i: { productId: string; quantity: number }) => ({
          productId: new Types.ObjectId(i.productId),
          quantity: i.quantity,
        }))
      : [];
    const created = await this.bundleModel.create({ ...data, items });
    const products = await this.productModel
      .find({ _id: { $in: items.map((i) => i.productId) } })
      .exec();
    return toPublicBundle(
      created,
      new Map(products.map((p) => [p._id.toString(), p])),
    );
  }

  async updateBundle(id: string, data: Record<string, unknown>) {
    const existing = await this.bundleModel.findById(id).exec();
    if (!existing) {
      throw new AppException('NOT_FOUND', 'الباقة غير موجودة', HttpStatus.NOT_FOUND);
    }
    if (Array.isArray(data.items)) {
      data.items = data.items.map((i: { productId: string; quantity: number }) => ({
        productId: new Types.ObjectId(i.productId),
        quantity: i.quantity,
      }));
    }
    Object.assign(existing, data);
    await existing.save();
    const products = await this.productModel
      .find({ _id: { $in: existing.items.map((i) => i.productId) } })
      .exec();
    return toPublicBundle(
      existing,
      new Map(products.map((p) => [p._id.toString(), p])),
    );
  }

  async deleteBundle(id: string) {
    const deleted = await this.bundleModel.findByIdAndDelete(id).exec();
    if (!deleted) {
      throw new AppException('NOT_FOUND', 'الباقة غير موجودة', HttpStatus.NOT_FOUND);
    }
    return { deleted: true, id };
  }

  async listAdminContentPages() {
    const docs = await this.contentPageModel.find().sort({ slug: 1 }).exec();
    return docs.map(toContentPage);
  }

  async upsertContentPage(data: { slug: string } & Record<string, unknown>) {
    const doc = await this.contentPageModel
      .findOneAndUpdate(
        { slug: data.slug.toLowerCase() },
        { $set: data },
        { new: true, upsert: true },
      )
      .exec();
    return toContentPage(doc);
  }

  async getAdminStoreSettings() {
    const doc = await this.settingsModel.findOne({ singletonKey: 'default' }).exec();
    return doc;
  }

  async updateStoreSettings(data: Record<string, unknown>) {
    const doc = await this.settingsModel
      .findOneAndUpdate(
        { singletonKey: 'default' },
        { $set: data },
        { new: true, upsert: true },
      )
      .exec();
    return doc;
  }

  // ==================== BACK-IN-STOCK ALERTS ====================

  async createStockAlert(input: {
    productId: string;
    phone: string;
    customerName?: string;
  }) {
    if (!Types.ObjectId.isValid(input.productId)) {
      throw new AppException('NOT_FOUND', 'المنتج غير موجود', HttpStatus.NOT_FOUND);
    }
    const product = await this.productModel
      .findOne({ _id: input.productId, status: 'published' })
      .exec();
    if (!product) {
      throw new AppException('NOT_FOUND', 'المنتج غير موجود', HttpStatus.NOT_FOUND);
    }

    await this.stockAlertModel
      .findOneAndUpdate(
        { productId: product._id, phone: input.phone },
        {
          $set: {
            customerName: input.customerName?.trim() || undefined,
            notified: false,
          },
        },
        { upsert: true, new: true },
      )
      .exec();

    const waitingCount = await this.stockAlertModel
      .countDocuments({ productId: product._id, notified: false })
      .exec();

    return {
      subscribed: true,
      productId: product._id.toString(),
      waitingCount,
    };
  }

  async getStockAlertsSummary(): Promise<StockAlertSummaryItemDto[]> {
    const agg = await this.stockAlertModel
      .aggregate<{
        _id: Types.ObjectId;
        waitingCount: number;
        latestRequestedAt: Date;
      }>([
        { $match: { notified: false } },
        {
          $group: {
            _id: '$productId',
            waitingCount: { $sum: 1 },
            latestRequestedAt: { $max: '$updatedAt' },
          },
        },
        { $sort: { waitingCount: -1, latestRequestedAt: -1 } },
        { $limit: 50 },
      ])
      .exec();

    if (agg.length === 0) return [];

    const products = await this.productModel
      .find({ _id: { $in: agg.map((a) => a._id) } })
      .exec();
    const prodMap = new Map(products.map((p) => [p._id.toString(), p]));

    const results: StockAlertSummaryItemDto[] = [];
    for (const row of agg) {
      const p = prodMap.get(row._id.toString());
      if (!p) continue;
      const totalStock = p.hasVariants
        ? p.variants.reduce((sum, v) => sum + (v.isActive ? v.stockQuantity : 0), 0)
        : p.stockQuantity;
      results.push({
        productId: p._id.toString(),
        sku: p.sku,
        nameAr: p.name.ar,
        nameEn: p.name.en,
        slug: p.slug,
        imageUrl: p.images?.[0]?.url,
        currentStock: totalStock,
        waitingCount: row.waitingCount,
        latestRequestedAt: (row.latestRequestedAt ?? new Date()).toISOString(),
      });
    }
    return results;
  }
}
