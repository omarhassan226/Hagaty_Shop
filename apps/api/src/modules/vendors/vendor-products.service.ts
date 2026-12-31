import { HttpStatus, Injectable, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomBytes } from 'crypto';
import { Model, Types } from 'mongoose';
import type { AuthAdminProfile, PricingTierDto } from '@hagaty/shared-types';
import { AppException } from '../../common/filters/http-exception.filter';
import { Product, ProductDocument } from '../../schemas/product.schema';
import { Vendor, VendorDocument } from '../../schemas/vendor.schema';
import {
  VendorSubscription,
  VendorSubscriptionDocument,
} from '../../schemas/vendor-subscription.schema';
import { AuditLog, AuditLogDocument } from '../../schemas/audit-log.schema';
import { RealtimeService } from '../realtime/realtime.service';

const SENSITIVE_PRODUCT_FIELDS = [
  'name',
  'categoryIds',
  'shortDescription',
  'description',
  'benefitsAr',
  'benefitsEn',
  'specifications',
  'images',
  'basePrice',
  'compareAtPrice',
  'pricingTiers',
  'wholesaleScope',
  'tags',
] as const;

function normalizeTiers(tiers: PricingTierDto[] = []): PricingTierDto[] {
  const map = new Map<number, number>();
  for (const t of tiers) {
    if (t.minQty >= 2 && t.unitPrice >= 0) {
      map.set(Math.floor(t.minQty), Number(t.unitPrice));
    }
  }
  return Array.from(map.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([minQty, unitPrice]) => ({ minQty, unitPrice }));
}

function generateVendorSlug(name: string): string {
  const ascii = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const suffix = randomBytes(3).toString('hex');
  return ascii.length >= 3 ? `${ascii}-${suffix}` : `item-${suffix}`;
}

@Injectable()
export class VendorProductsService {
  constructor(
    @InjectModel(Product.name) private readonly productModel: Model<ProductDocument>,
    @InjectModel(Vendor.name) private readonly vendorModel: Model<VendorDocument>,
    @InjectModel(VendorSubscription.name)
    private readonly subscriptionModel: Model<VendorSubscriptionDocument>,
    @InjectModel(AuditLog.name) private readonly auditModel: Model<AuditLogDocument>,
    @Optional() private readonly realtimeService?: RealtimeService,
  ) {}

  async listVendorProducts(vendorId: string) {
    const docs = await this.productModel
      .find({ ownerType: 'vendor', vendorId: new Types.ObjectId(vendorId) })
      .sort({ createdAt: -1 })
      .limit(200)
      .exec();

    return docs.map((p) => this.toVendorProductView(p));
  }

  async createVendorProduct(
    vendorId: string,
    actorUserId: string,
    input: {
      name: { ar: string; en?: string };
      sku?: string;
      categoryIds: string[];
      shortDescription?: { ar?: string; en?: string };
      description?: { ar?: string; en?: string };
      benefitsAr: string[];
      benefitsEn: string[];
      specifications: Array<{ key: { ar: string; en?: string }; value: { ar: string; en?: string } }>;
      images: Array<{ url: string; altAr?: string; altEn?: string }>;
      basePrice: number;
      compareAtPrice?: number;
      pricingTiers: PricingTierDto[];
      wholesaleScope: 'product' | 'variant';
      stockQuantity: number;
      tags: string[];
    },
  ) {
    const vendorObjId = new Types.ObjectId(vendorId);

    // Enforce active subscription product quota
    const [activeSub, currentCount] = await Promise.all([
      this.subscriptionModel
        .findOne({ vendorId: vendorObjId, status: 'active' })
        .sort({ endDate: -1 })
        .exec(),
      this.productModel
        .countDocuments({
          ownerType: 'vendor',
          vendorId: vendorObjId,
          status: { $ne: 'archived' },
        })
        .exec(),
    ]);

    const maxAllowed = activeSub?.maxProductsSnapshot ?? 10;
    if (currentCount >= maxAllowed) {
      throw new AppException(
        'FORBIDDEN',
        `لقد وصلت للحد الأقصى للمنتجات في باقتك الحالية (${maxAllowed} منتج). يرجى ترقية الباقة لإضافة المزيد.`,
        HttpStatus.FORBIDDEN,
      );
    }

    const tiers = normalizeTiers(input.pricingTiers);
    for (const t of tiers) {
      if (t.unitPrice >= input.basePrice) {
        throw new AppException(
          'VALIDATION_ERROR',
          `سعر شريحة الجملة (${t.unitPrice} ج.م للكمية ${t.minQty}+) يجب أن يكون أقل من سعر القطاعي (${input.basePrice} ج.م)`,
          HttpStatus.BAD_REQUEST,
        );
      }
    }

    const slug = generateVendorSlug(input.name.en || input.name.ar);
    const sku =
      input.sku?.trim().toUpperCase() ||
      `VND-${randomBytes(3).toString('hex').toUpperCase()}`;

    const created = await this.productModel.create({
      name: input.name,
      slug,
      sku,
      ownerType: 'vendor',
      vendorId: vendorObjId,
      categoryIds: input.categoryIds
        .filter((id) => Types.ObjectId.isValid(id))
        .map((id) => new Types.ObjectId(id)),
      shortDescription: input.shortDescription,
      description: input.description,
      benefitsAr: input.benefitsAr,
      benefitsEn: input.benefitsEn,
      specifications: input.specifications,
      images: input.images.map((img, idx) => ({
        url: img.url,
        publicId: '',
        altAr: img.altAr || input.name.ar,
        altEn: img.altEn || input.name.en || input.name.ar,
        sortOrder: idx,
      })),
      hasVariants: false,
      variants: [],
      costPrice: 0,
      basePrice: input.basePrice,
      compareAtPrice: input.compareAtPrice,
      pricingTiers: tiers,
      wholesaleScope: input.wholesaleScope,
      stockQuantity: input.stockQuantity,
      tags: input.tags,
      status: 'draft',
      approvalStatus: 'pending_review',
      hasPendingRevision: false,
      isFeatured: false,
    });

    await this.auditModel.create({
      actorId: new Types.ObjectId(actorUserId),
      actorRole: 'vendor',
      action: 'vendor.product_created',
      entityType: 'product',
      entityId: created._id.toString(),
      after: {
        name: created.name,
        basePrice: created.basePrice,
        pricingTiers: created.pricingTiers,
        approvalStatus: created.approvalStatus,
      },
    });

    if (this.realtimeService) {
      try {
        await this.realtimeService.createAdminNotification({
          type: 'system',
          title: `منتج تاجر جديد بانتظار المراجعة: ${created.name.ar}`,
          body: `السعر: ${created.basePrice} ج.م — راجع المنتج لاعتماده`,
          data: { productId: created._id.toString(), route: '/product-approvals' },
        });
      } catch {
        // non-blocking
      }
    }

    return this.toVendorProductView(created);
  }

  /**
   * Implements the strict Zero-Downtime Product Approval Policy:
   * - Stock-only updates apply IMMEDIATELY.
   * - Sensitive updates (name, price, tiers, images, description, specs) on a PUBLISHED product
   *   are stored in `pendingRevision` so the live approved version stays online untouched.
   */
  async updateVendorProduct(
    vendorId: string,
    actorUserId: string,
    productId: string,
    input: Record<string, unknown>,
  ) {
    if (!Types.ObjectId.isValid(productId)) {
      throw new AppException('NOT_FOUND', 'المنتج غير موجود', HttpStatus.NOT_FOUND);
    }

    // Strict Tenant Isolation: vendor can ONLY touch their own vendor product
    const product = await this.productModel
      .findOne({
        _id: new Types.ObjectId(productId),
        ownerType: 'vendor',
        vendorId: new Types.ObjectId(vendorId),
      })
      .exec();

    if (!product) {
      throw new AppException(
        'FORBIDDEN',
        'المنتج غير موجود أو غير مصرح لك بتعديله',
        HttpStatus.FORBIDDEN,
      );
    }

    const sensitivePatch: Record<string, unknown> = {};
    for (const key of SENSITIVE_PRODUCT_FIELDS) {
      if (input[key] !== undefined) {
        sensitivePatch[key] = input[key];
      }
    }

    if (Array.isArray(sensitivePatch.pricingTiers)) {
      const tiers = normalizeTiers(sensitivePatch.pricingTiers as PricingTierDto[]);
      const refPrice =
        typeof sensitivePatch.basePrice === 'number'
          ? sensitivePatch.basePrice
          : product.basePrice;
      for (const t of tiers) {
        if (t.unitPrice >= refPrice) {
          throw new AppException(
            'VALIDATION_ERROR',
            `سعر شريحة الجملة (${t.unitPrice} ج.م) يجب أن يكون أقل من سعر القطاعي (${refPrice} ج.م)`,
            HttpStatus.BAD_REQUEST,
          );
        }
      }
      sensitivePatch.pricingTiers = tiers;
    }

    const before = {
      stockQuantity: product.stockQuantity,
      basePrice: product.basePrice,
      approvalStatus: product.approvalStatus,
      hasPendingRevision: product.hasPendingRevision,
    };

    // Stock update ALWAYS applies immediately
    if (typeof input.stockQuantity === 'number') {
      product.stockQuantity = input.stockQuantity;
    }

    const hasSensitiveChanges = Object.keys(sensitivePatch).length > 0;

    if (hasSensitiveChanges) {
      const isLiveApproved =
        product.status === 'published' && product.approvalStatus === 'approved';

      if (isLiveApproved) {
        // Keep live approved version visible; queue revision for admin review
        product.hasPendingRevision = true;
        product.pendingRevision = {
          data: sensitivePatch,
          submittedAt: new Date(),
        };
      } else {
        // Not live yet — apply directly and submit for review
        this.applyPatchToProduct(product, sensitivePatch);
        product.approvalStatus = 'pending_review';
        product.rejectionReason = undefined;
      }
    }

    await product.save();

    await this.auditModel.create({
      actorId: new Types.ObjectId(actorUserId),
      actorRole: 'vendor',
      action: hasSensitiveChanges
        ? 'vendor.product_revision_submitted'
        : 'vendor.product_stock_updated',
      entityType: 'product',
      entityId: product._id.toString(),
      before,
      after: {
        stockQuantity: product.stockQuantity,
        hasPendingRevision: product.hasPendingRevision,
        approvalStatus: product.approvalStatus,
      },
    });

    return this.toVendorProductView(product);
  }

  async deleteVendorProduct(vendorId: string, actorUserId: string, productId: string) {
    if (!Types.ObjectId.isValid(productId)) {
      throw new AppException('NOT_FOUND', 'المنتج غير موجود', HttpStatus.NOT_FOUND);
    }

    const deleted = await this.productModel
      .findOneAndUpdate(
        {
          _id: new Types.ObjectId(productId),
          ownerType: 'vendor',
          vendorId: new Types.ObjectId(vendorId),
        },
        { $set: { status: 'archived', hasPendingRevision: false } },
        { new: true },
      )
      .exec();

    if (!deleted) {
      throw new AppException(
        'FORBIDDEN',
        'المنتج غير موجود أو غير مصرح لك بحذفه',
        HttpStatus.FORBIDDEN,
      );
    }

    await this.auditModel.create({
      actorId: new Types.ObjectId(actorUserId),
      actorRole: 'vendor',
      action: 'vendor.product_archived',
      entityType: 'product',
      entityId: deleted._id.toString(),
    });

    return { archived: true, id: deleted._id.toString() };
  }

  // ==================== ADMIN PRODUCT APPROVAL QUEUE ====================

  async listAdminProductApprovals() {
    const docs = await this.productModel
      .find({
        ownerType: 'vendor',
        $or: [{ approvalStatus: 'pending_review' }, { hasPendingRevision: true }],
      })
      .sort({ updatedAt: -1 })
      .limit(100)
      .exec();

    const vendorIds = Array.from(
      new Set(docs.map((d) => d.vendorId?.toString()).filter(Boolean) as string[]),
    );
    const vendors = await this.vendorModel
      .find({ _id: { $in: vendorIds.map((id) => new Types.ObjectId(id)) } })
      .exec();
    const vendorMap = new Map(vendors.map((v) => [v._id.toString(), v]));

    return docs.map((p) => {
      const v = p.vendorId ? vendorMap.get(p.vendorId.toString()) : undefined;
      return {
        ...this.toVendorProductView(p),
        vendorStoreName: v?.storeName.ar ?? 'تاجر',
        vendorSlug: v?.slug ?? '',
      };
    });
  }

  async decideAdminProduct(
    productId: string,
    admin: AuthAdminProfile,
    input: { action: 'approve' | 'reject'; reason?: string },
  ) {
    if (!Types.ObjectId.isValid(productId)) {
      throw new AppException('NOT_FOUND', 'المنتج غير موجود', HttpStatus.NOT_FOUND);
    }

    const product = await this.productModel
      .findOne({ _id: new Types.ObjectId(productId), ownerType: 'vendor' })
      .exec();
    if (!product) {
      throw new AppException('NOT_FOUND', 'منتج التاجر غير موجود', HttpStatus.NOT_FOUND);
    }

    if (input.action === 'reject' && !input.reason?.trim()) {
      throw new AppException(
        'VALIDATION_ERROR',
        'يرجى كتابة سبب الرفض لإبلاغ التاجر',
        HttpStatus.BAD_REQUEST,
      );
    }

    const before = {
      status: product.status,
      approvalStatus: product.approvalStatus,
      basePrice: product.basePrice,
      hasPendingRevision: product.hasPendingRevision,
    };

    if (product.hasPendingRevision && product.pendingRevision?.data) {
      // Reviewing an edit to an ALREADY-PUBLISHED product
      if (input.action === 'approve') {
        this.applyPatchToProduct(product, product.pendingRevision.data);
        product.hasPendingRevision = false;
        product.pendingRevision = undefined;
        product.rejectionReason = undefined;
        product.approvedBy = new Types.ObjectId(admin.id);
        product.approvedAt = new Date();
      } else {
        // Rejecting revision: keep live approved version 100% untouched!
        product.hasPendingRevision = false;
        product.pendingRevision = undefined;
        product.rejectionReason = input.reason?.trim();
      }
    } else {
      // Reviewing a brand-new or previously rejected product
      if (input.action === 'approve') {
        product.approvalStatus = 'approved';
        product.status = 'published';
        product.publishedAt = product.publishedAt ?? new Date();
        product.rejectionReason = undefined;
        product.approvedBy = new Types.ObjectId(admin.id);
        product.approvedAt = new Date();

        // Automatically activate vendor store when their first product is approved
        if (product.vendorId) {
          await this.vendorModel.updateOne(
            { _id: product.vendorId, approvalStatus: 'approved', storeStatus: 'draft' },
            { $set: { storeStatus: 'active' } },
          );
        }
      } else {
        product.approvalStatus = 'rejected';
        product.status = 'draft';
        product.rejectionReason = input.reason?.trim();
      }
    }

    await product.save();

    await this.auditModel.create({
      actorId: new Types.ObjectId(admin.id),
      actorRole: admin.role,
      action: `admin.product_${input.action}`,
      entityType: 'product',
      entityId: product._id.toString(),
      before,
      after: {
        status: product.status,
        approvalStatus: product.approvalStatus,
        basePrice: product.basePrice,
        hasPendingRevision: product.hasPendingRevision,
        reason: input.reason?.trim(),
      },
    });

    return this.toVendorProductView(product);
  }

  private applyPatchToProduct(product: ProductDocument, patch: Record<string, unknown>) {
    if (patch.name) product.name = patch.name as Product['name'];
    if (Array.isArray(patch.categoryIds)) {
      product.categoryIds = (patch.categoryIds as string[])
        .filter((id) => Types.ObjectId.isValid(id))
        .map((id) => new Types.ObjectId(id));
    }
    if (patch.shortDescription !== undefined) {
      product.shortDescription = patch.shortDescription as Product['shortDescription'];
    }
    if (patch.description !== undefined) {
      product.description = patch.description as Product['description'];
    }
    if (Array.isArray(patch.benefitsAr)) product.benefitsAr = patch.benefitsAr as string[];
    if (Array.isArray(patch.benefitsEn)) product.benefitsEn = patch.benefitsEn as string[];
    if (Array.isArray(patch.specifications)) {
      product.specifications = patch.specifications as Product['specifications'];
    }
    if (Array.isArray(patch.images)) {
      product.images = (patch.images as Array<{ url: string; altAr?: string; altEn?: string }>).map(
        (img, idx) => ({
          url: img.url,
          publicId: '',
          altAr: img.altAr || product.name.ar,
          altEn: img.altEn || product.name.en || product.name.ar,
          width: 800,
          height: 800,
          sortOrder: idx,
        }),
      );
    }
    if (typeof patch.basePrice === 'number') product.basePrice = patch.basePrice;
    if (patch.compareAtPrice !== undefined) {
      product.compareAtPrice = patch.compareAtPrice as number | undefined;
    }
    if (Array.isArray(patch.pricingTiers)) {
      product.pricingTiers = patch.pricingTiers as Product['pricingTiers'];
    }
    if (patch.wholesaleScope === 'product' || patch.wholesaleScope === 'variant') {
      product.wholesaleScope = patch.wholesaleScope;
    }
    if (Array.isArray(patch.tags)) product.tags = patch.tags as string[];
  }

  private toVendorProductView(p: ProductDocument) {
    const ts = p as unknown as { createdAt?: Date; updatedAt?: Date };
    return {
      id: p._id.toString(),
      name: p.name,
      slug: p.slug,
      sku: p.sku,
      ownerType: p.ownerType ?? 'platform',
      vendorId: p.vendorId?.toString(),
      categoryIds: p.categoryIds.map((c) => c.toString()),
      shortDescription: p.shortDescription,
      description: p.description,
      images: p.images,
      basePrice: p.basePrice,
      compareAtPrice: p.compareAtPrice,
      pricingTiers: p.pricingTiers ?? [],
      wholesaleScope: p.wholesaleScope ?? 'product',
      stockQuantity: p.stockQuantity,
      status: p.status,
      approvalStatus: p.approvalStatus ?? 'approved',
      hasPendingRevision: Boolean(p.hasPendingRevision),
      pendingRevision: p.pendingRevision,
      rejectionReason: p.rejectionReason,
      viewCount: p.viewCount ?? 0,
      salesCount: p.salesCount ?? 0,
      createdAt: (ts.createdAt ?? new Date()).toISOString(),
      updatedAt: (ts.updatedAt ?? new Date()).toISOString(),
    };
  }
}
