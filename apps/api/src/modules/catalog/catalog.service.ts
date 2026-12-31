import { HttpStatus, Injectable, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import { AppException } from '../../common/filters/http-exception.filter';
import { EmailService } from '../email/email.service';
import { Category, CategoryDocument } from '../../schemas/category.schema';
import { Product, ProductDocument } from '../../schemas/product.schema';
import { Bundle, BundleDocument } from '../../schemas/bundle.schema';
import { ContentPage, ContentPageDocument } from '../../schemas/content-page.schema';
import { SlugRedirect, SlugRedirectDocument } from '../../schemas/slug-redirect.schema';
import { StoreSettings, StoreSettingsDocument } from '../../schemas/store-settings.schema';
import { StockAlert, StockAlertDocument } from '../../schemas/stock-alert.schema';
import { ProductReview, ProductReviewDocument } from '../../schemas/product-review.schema';
import { ContactMessage, ContactMessageDocument } from '../../schemas/contact-message.schema';
import {
  NewsletterSubscriber,
  NewsletterSubscriberDocument,
} from '../../schemas/newsletter-subscriber.schema';
import { Order, OrderDocument } from '../../schemas/order.schema';
import { Vendor, VendorDocument } from '../../schemas/vendor.schema';
import type {
  ContactMessageDto,
  ProductReviewDto,
  ProductReviewsSummaryDto,
  ProductSortOption,
  PublicProductVendorSummaryDto,
  StockAlertSummaryItemDto,
  StockFilterOption,
} from '@hagaty/shared-types';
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
  availability?: StockFilterOption;
  featured?: boolean;
  sort?: ProductSortOption;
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
    @InjectModel(ProductReview.name) private readonly reviewModel: Model<ProductReviewDocument>,
    @InjectModel(ContactMessage.name) private readonly contactModel: Model<ContactMessageDocument>,
    @InjectModel(NewsletterSubscriber.name)
    private readonly newsletterModel: Model<NewsletterSubscriberDocument>,
    @InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>,
    @Optional() private readonly emailService?: EmailService,
    @Optional() @InjectModel(Vendor.name) private readonly vendorModel?: Model<VendorDocument>,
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
    const filter: FilterQuery<ProductDocument> = {
      status: 'published',
      approvalStatus: { $nin: ['pending_review', 'rejected'] },
    };

    // Hide products belonging to suspended/rejected vendors automatically
    if (this.vendorModel) {
      const inactiveVendors = await this.vendorModel
        .find({
          $or: [
            { approvalStatus: { $ne: 'approved' } },
            { storeStatus: { $ne: 'active' } },
          ],
        })
        .select('_id')
        .exec();
      if (inactiveVendors.length > 0) {
        filter.vendorId = { $nin: inactiveVendors.map((v) => v._id) };
      }
    }

    if (query.categorySlug) {
      const cat = await this.categoryModel
        .findOne({ slug: query.categorySlug.toLowerCase(), isActive: true })
        .exec();
      if (!cat) {
        return {
          items: [],
          counts: { all: 0, inStock: 0, soldOut: 0 },
          pagination: { page, limit, total: 0, totalPages: 0 },
        };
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

    if (query.sort === 'offers') {
      filter.$and = [
        ...(Array.isArray(filter.$and) ? filter.$and : []),
        { compareAtPrice: { $gt: 0 } },
        { $expr: { $gt: ['$compareAtPrice', '$basePrice'] } },
      ];
    }

    const inStockClause: FilterQuery<ProductDocument> = {
      $or: [
        { hasVariants: false, stockQuantity: { $gt: 0 } },
        { hasVariants: true, variants: { $elemMatch: { isActive: true, stockQuantity: { $gt: 0 } } } },
      ],
    };

    const soldOutClause: FilterQuery<ProductDocument> = {
      $or: [
        { hasVariants: false, stockQuantity: { $lte: 0 } },
        {
          hasVariants: true,
          variants: { $not: { $elemMatch: { isActive: true, stockQuantity: { $gt: 0 } } } },
        },
      ],
    };

    // Compute live availability counts on the base filter (category/search/price/offers)
    const [allCount, inStockCount] = await Promise.all([
      this.productModel.countDocuments(filter).exec(),
      this.productModel.countDocuments({ $and: [filter, inStockClause] }).exec(),
    ]);
    const soldOutCount = Math.max(0, allCount - inStockCount);

    const availability: StockFilterOption =
      query.availability || (query.inStock ? 'in_stock' : 'all');
    const finalFilter: FilterQuery<ProductDocument> =
      availability === 'in_stock'
        ? { $and: [filter, inStockClause] }
        : availability === 'sold_out'
          ? { $and: [filter, soldOutClause] }
          : filter;

    let sortObj: Record<string, 1 | -1> = { createdAt: -1 };
    if (query.sort === 'price_asc') sortObj = { basePrice: 1 };
    else if (query.sort === 'price_desc') sortObj = { basePrice: -1 };
    else if (query.sort === 'most_popular') {
      sortObj = { viewCount: -1, reviewCount: -1, isFeatured: -1, createdAt: -1 };
    } else if (query.sort === 'best_selling') {
      sortObj = { salesCount: -1, isFeatured: -1, createdAt: -1 };
    } else if (query.sort === 'offers') {
      sortObj = { compareAtPrice: -1, basePrice: 1 };
    } else if (query.sort === 'featured') {
      sortObj = { isFeatured: -1, createdAt: -1 };
    }

    const [docs, total] = await Promise.all([
      this.productModel
        .find(finalFilter)
        .sort(sortObj)
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.productModel.countDocuments(finalFilter).exec(),
    ]);

    return {
      items: docs.map((doc) => toPublicProduct(doc)),
      counts: {
        all: allCount,
        inStock: inStockCount,
        soldOut: soldOutCount,
      },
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
      .findOne({
        slug: normalized,
        status: 'published',
        approvalStatus: { $nin: ['pending_review', 'rejected'] },
      })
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

    let vendorSummary: PublicProductVendorSummaryDto | null = null;
    if (doc.ownerType === 'vendor' && doc.vendorId && this.vendorModel) {
      const vendor = await this.vendorModel.findById(doc.vendorId).exec();
      if (!vendor || vendor.approvalStatus !== 'approved' || vendor.storeStatus !== 'active') {
        throw new AppException('NOT_FOUND', 'المنتج غير متاح حاليًا', HttpStatus.NOT_FOUND);
      }
      vendorSummary = {
        id: vendor._id.toString(),
        storeName: vendor.storeName,
        slug: vendor.slug,
        governorate: vendor.governorate,
        logoUrl: vendor.logoUrl,
        whatsappNumber: vendor.whatsappNumber,
        shippingFee: vendor.shippingPolicy?.customShippingFee ?? 55,
        estimatedDeliveryTextAr:
          vendor.shippingPolicy?.estimatedDeliveryTextAr ?? 'خلال 1 إلى 3 أيام عمل',
        returnPolicyAr: vendor.shippingPolicy?.returnPolicyAr,
        averageRating: vendor.averageRating ?? 0,
        reviewCount: vendor.reviewCount ?? 0,
      };
    }

    // Increment real popularity view counter without blocking response
    void this.productModel.updateOne({ _id: doc._id }, { $inc: { viewCount: 1 } }).exec();

    const relatedDocs = await this.productModel
      .find({
        _id: { $ne: doc._id },
        status: 'published',
        approvalStatus: { $nin: ['pending_review', 'rejected'] },
        categoryIds: { $in: doc.categoryIds },
      })
      .sort({ isFeatured: -1, createdAt: -1 })
      .limit(4)
      .exec();

    return {
      product: toPublicProduct(doc, vendorSummary),
      relatedProducts: relatedDocs.map((p) => toPublicProduct(p)),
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
        paymentConfig: {
          vodafoneCashNumber: '01066035716',
          instapayNumber: '01066035716',
          instapayHandle: '',
          instapayPaymentLink: '',
          instapayQrImageUrl: '',
        },
        deliveryZones: [],
      };
    }
    return {
      storeName: doc.storeName,
      defaultLanguage: doc.defaultLanguage,
      currency: doc.currency,
      freeShippingThresholdEgp: doc.freeShippingThresholdEgp ?? 450,
      supportHoursAr: doc.supportHoursAr,
      paymentConfig: {
        vodafoneCashNumber: doc.vodafoneCashNumber || '01066035716',
        instapayNumber: doc.instapayNumber || '01066035716',
        instapayHandle: doc.instapayHandle || '',
        instapayPaymentLink: doc.instapayPaymentLink || '',
        instapayQrImageUrl: doc.instapayQrImageUrl || '',
      },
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
      if (created.status === 'published' && this.emailService) {
        void this.emailService.notifySubscribersNewProduct({
          id: created._id.toString(),
          nameAr: created.name.ar,
          shortDescriptionAr: created.shortDescription?.ar,
          slug: created.slug,
          basePrice: created.basePrice,
          compareAtPrice: created.compareAtPrice,
          imageUrl: created.images?.[0]?.url,
          badgeAr: created.badge?.ar,
        });
      }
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

    const wasPublished = existing.status === 'published';
    if (Array.isArray(data.categoryIds)) {
      data.categoryIds = data.categoryIds.map((c) => new Types.ObjectId(String(c)));
    }
    if (data.status === 'published' && !existing.publishedAt) {
      data.publishedAt = new Date();
    }

    Object.assign(existing, data);
    await existing.save();

    if (!wasPublished && existing.status === 'published' && this.emailService) {
      void this.emailService.notifySubscribersNewProduct({
        id: existing._id.toString(),
        nameAr: existing.name.ar,
        shortDescriptionAr: existing.shortDescription?.ar,
        slug: existing.slug,
        basePrice: existing.basePrice,
        compareAtPrice: existing.compareAtPrice,
        imageUrl: existing.images?.[0]?.url,
        badgeAr: existing.badge?.ar,
      });
    }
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
    if (created.status === 'published' && this.emailService) {
      void this.emailService.notifySubscribersNewBundle({
        id: created._id.toString(),
        nameAr: created.name.ar,
        descriptionAr: created.description?.ar,
        slug: created.slug,
        bundlePrice: created.bundlePrice,
        compareAtPrice: created.compareAtPrice,
        imageUrl: created.image?.url,
      });
    }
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
    const wasPublished = existing.status === 'published';
    if (Array.isArray(data.items)) {
      data.items = data.items.map((i: { productId: string; quantity: number }) => ({
        productId: new Types.ObjectId(i.productId),
        quantity: i.quantity,
      }));
    }
    Object.assign(existing, data);
    await existing.save();
    if (!wasPublished && existing.status === 'published' && this.emailService) {
      void this.emailService.notifySubscribersNewBundle({
        id: existing._id.toString(),
        nameAr: existing.name.ar,
        descriptionAr: existing.description?.ar,
        slug: existing.slug,
        bundlePrice: existing.bundlePrice,
        compareAtPrice: existing.compareAtPrice,
        imageUrl: existing.image?.url,
      });
    }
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

  private serializeAdminStoreSettings(doc: StoreSettingsDocument | null) {
    if (!doc) {
      return {
        storeName: 'HAGATY',
        defaultLanguage: 'ar',
        currency: 'EGP',
        defaultPackagingCost: 15,
        inventoryBudgetCapEgp: 8000,
        freeShippingThresholdEgp: 450,
        supportHoursAr: 'يوميًا من 10 صباحًا حتى 10 مساءً',
        vodafoneCashNumber: '01066035716',
        instapayNumber: '01066035716',
        instapayHandle: '',
        instapayPaymentLink: '',
        instapayQrImageUrl: '',
        deliveryZones: [],
      };
    }
    const obj = doc.toObject();
    return {
      ...obj,
      vodafoneCashNumber: obj.vodafoneCashNumber ?? '01066035716',
      instapayNumber: obj.instapayNumber ?? '01066035716',
      instapayHandle: obj.instapayHandle ?? '',
      instapayPaymentLink: obj.instapayPaymentLink ?? '',
      instapayQrImageUrl: obj.instapayQrImageUrl ?? '',
    };
  }

  async getAdminStoreSettings() {
    const doc = await this.settingsModel.findOne({ singletonKey: 'default' }).exec();
    return this.serializeAdminStoreSettings(doc);
  }

  async updateStoreSettings(data: Record<string, unknown>) {
    const cleanSet: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined) {
        cleanSet[key] = value;
      }
    }
    const doc = await this.settingsModel
      .findOneAndUpdate(
        { singletonKey: 'default' },
        { $set: cleanSet },
        { new: true, upsert: true },
      )
      .exec();
    return this.serializeAdminStoreSettings(doc);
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

  // ==================== REAL CUSTOMER REVIEWS & RATINGS ====================

  async listProductReviews(productId: string): Promise<ProductReviewsSummaryDto> {
    if (!Types.ObjectId.isValid(productId)) {
      throw new AppException('NOT_FOUND', 'المنتج غير موجود', HttpStatus.NOT_FOUND);
    }
    const docs = await this.reviewModel
      .find({ productId: new Types.ObjectId(productId), status: 'approved' })
      .sort({ createdAt: -1 })
      .limit(50)
      .exec();

    const breakdown: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let sum = 0;
    const items: ProductReviewDto[] = docs.map((d) => {
      const r = Math.min(5, Math.max(1, Math.round(d.rating))) as 1 | 2 | 3 | 4 | 5;
      breakdown[r] += 1;
      sum += r;
      const ts = d as unknown as { createdAt?: Date };
      return {
        id: d._id.toString(),
        productId: d.productId.toString(),
        customerName: d.customerName,
        rating: r,
        comment: d.comment,
        verifiedPurchase: Boolean(d.verifiedPurchase),
        createdAt: (ts.createdAt ?? new Date()).toISOString(),
      };
    });

    const reviewCount = items.length;
    const averageRating =
      reviewCount > 0 ? Math.round((sum / reviewCount) * 10) / 10 : 0;

    return { averageRating, reviewCount, breakdown, items };
  }

  async createProductReview(
    productId: string,
    input: {
      customerName: string;
      customerEmail?: string;
      customerPhone?: string;
      rating: number;
      comment: string;
    },
  ) {
    if (!Types.ObjectId.isValid(productId)) {
      throw new AppException('NOT_FOUND', 'المنتج غير موجود', HttpStatus.NOT_FOUND);
    }
    const prod = await this.productModel
      .findOne({ _id: productId, status: 'published' })
      .exec();
    if (!prod) {
      throw new AppException('NOT_FOUND', 'المنتج غير موجود', HttpStatus.NOT_FOUND);
    }

    // Check if customer has a real delivered order containing this product
    let verifiedPurchase = false;
    if (input.customerPhone || input.customerEmail) {
      const orClauses: Array<Record<string, unknown>> = [];
      if (input.customerEmail) orClauses.push({ 'customer.email': input.customerEmail });
      if (input.customerPhone) {
        const digits = input.customerPhone.replace(/\D/g, '');
        if (digits.length >= 10) {
          orClauses.push({ 'customer.phone': new RegExp(`${digits.slice(-10)}$`) });
        }
      }
      if (orClauses.length > 0) {
        const delivered = await this.orderModel
          .findOne({
            orderStatus: 'delivered',
            'items.productId': prod._id,
            $or: orClauses,
          })
          .exec();
        verifiedPurchase = Boolean(delivered);
      }
    }

    const created = await this.reviewModel.create({
      productId: prod._id,
      customerName: input.customerName.trim(),
      customerEmail: input.customerEmail || undefined,
      rating: input.rating,
      comment: input.comment.trim(),
      verifiedPurchase,
      status: 'approved',
    });

    await this.recalculateProductRating(prod._id);
    const summary = await this.listProductReviews(productId);
    return {
      reviewId: created._id.toString(),
      summary,
    };
  }

  private async recalculateProductRating(productId: Types.ObjectId) {
    const agg = await this.reviewModel
      .aggregate<{ _id: Types.ObjectId; avg: number; count: number }>([
        { $match: { productId, status: 'approved' } },
        { $group: { _id: '$productId', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
      ])
      .exec();
    const row = agg[0];
    await this.productModel.updateOne(
      { _id: productId },
      {
        $set: {
          averageRating: row ? Math.round(row.avg * 10) / 10 : 0,
          reviewCount: row ? row.count : 0,
        },
      },
    );
  }

  async listAdminReviews() {
    const docs = await this.reviewModel.find().sort({ createdAt: -1 }).limit(100).exec();
    return docs.map((d) => {
      const ts = d as unknown as { createdAt?: Date };
      return {
        id: d._id.toString(),
        productId: d.productId.toString(),
        customerName: d.customerName,
        rating: d.rating,
        comment: d.comment,
        verifiedPurchase: Boolean(d.verifiedPurchase),
        createdAt: (ts.createdAt ?? new Date()).toISOString(),
      };
    });
  }

  async deleteAdminReview(id: string) {
    const doc = await this.reviewModel.findByIdAndDelete(id).exec();
    if (!doc) {
      throw new AppException('NOT_FOUND', 'التقييم غير موجود', HttpStatus.NOT_FOUND);
    }
    await this.recalculateProductRating(doc.productId);
    return { deleted: true, id };
  }

  // ==================== CONTACT US & GMAIL UPDATES ====================

  async subscribeNewsletter(email: string, source = 'footer') {
    const normalized = email.toLowerCase().trim();
    const existing = await this.newsletterModel.findOne({ email: normalized }).exec();
    const doc = await this.newsletterModel
      .findOneAndUpdate(
        { email: normalized },
        { $set: { source, isActive: true } },
        { upsert: true, new: true },
      )
      .exec();

    const shouldSendWelcome =
      !existing || !existing.isActive || (existing.emailsReceivedCount ?? 0) === 0;
    if (shouldSendWelcome && this.emailService && doc) {
      void this.emailService.sendWelcomeEmail(doc.email, doc.unsubscribeToken);
    }
    return { subscribed: true, email: normalized };
  }

  async createContactMessage(input: {
    name: string;
    phone?: string;
    email?: string;
    subject: string;
    message: string;
    emailUpdatesOptIn: boolean;
  }): Promise<ContactMessageDto> {
    const doc = await this.contactModel.create({
      name: input.name.trim(),
      phone: input.phone?.trim() || undefined,
      email: input.email?.trim().toLowerCase() || undefined,
      subject: input.subject.trim(),
      message: input.message.trim(),
      emailUpdatesOptIn: Boolean(input.emailUpdatesOptIn),
    });

    if (input.emailUpdatesOptIn && input.email) {
      await this.subscribeNewsletter(input.email, 'contact_form');
    }

    const ts = doc as unknown as { createdAt?: Date };
    return {
      id: doc._id.toString(),
      name: doc.name,
      phone: doc.phone,
      email: doc.email,
      subject: doc.subject,
      message: doc.message,
      emailUpdatesOptIn: doc.emailUpdatesOptIn,
      createdAt: (ts.createdAt ?? new Date()).toISOString(),
    };
  }

  async listAdminContactMessages(): Promise<ContactMessageDto[]> {
    const docs = await this.contactModel.find().sort({ createdAt: -1 }).limit(100).exec();
    return docs.map((doc) => {
      const ts = doc as unknown as { createdAt?: Date };
      return {
        id: doc._id.toString(),
        name: doc.name,
        phone: doc.phone,
        email: doc.email,
        subject: doc.subject,
        message: doc.message,
        emailUpdatesOptIn: doc.emailUpdatesOptIn,
        createdAt: (ts.createdAt ?? new Date()).toISOString(),
      };
    });
  }
}
