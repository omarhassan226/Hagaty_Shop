import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomBytes } from 'crypto';
import { Model, Types } from 'mongoose';
import type {
  AuthAdminProfile,
  PublicVendorReviewDto,
  VendorAnalyticsDto,
  VendorFinanceSummaryDto,
  VendorLedgerEntryDto,
} from '@hagaty/shared-types';
import { AppException } from '../../common/filters/http-exception.filter';
import { Vendor, VendorDocument } from '../../schemas/vendor.schema';
import { Product, ProductDocument } from '../../schemas/product.schema';
import { VendorOrder, VendorOrderDocument } from '../../schemas/vendor-order.schema';
import {
  VendorLedgerEntry,
  VendorLedgerEntryDocument,
  VendorLedgerEntryType,
  VendorLedgerStatus,
} from '../../schemas/vendor-ledger.schema';
import {
  VendorReview,
  VendorReviewDocument,
} from '../../schemas/vendor-review.schema';
import { AuditLog, AuditLogDocument } from '../../schemas/audit-log.schema';

@Injectable()
export class VendorFinanceService {
  constructor(
    @InjectModel(Vendor.name) private readonly vendorModel: Model<VendorDocument>,
    @InjectModel(Product.name) private readonly productModel: Model<ProductDocument>,
    @InjectModel(VendorOrder.name)
    private readonly vendorOrderModel: Model<VendorOrderDocument>,
    @InjectModel(VendorLedgerEntry.name)
    private readonly ledgerModel: Model<VendorLedgerEntryDocument>,
    @InjectModel(VendorReview.name)
    private readonly reviewModel: Model<VendorReviewDocument>,
    @InjectModel(AuditLog.name) private readonly auditModel: Model<AuditLogDocument>,
  ) {}

  // ==================== VENDOR ACCOUNTING LEDGER (SEPARATE SUBSCRIPTIONS VS COMMISSIONS) ====================

  async getVendorFinanceSummary(vendorId: string): Promise<VendorFinanceSummaryDto> {
    const vendorObjId = new Types.ObjectId(vendorId);
    const entries = await this.ledgerModel
      .find({ vendorId: vendorObjId })
      .sort({ createdAt: -1 })
      .limit(100)
      .exec();

    let subscriptionTotalPaidEgp = 0;
    let subscriptionPendingEgp = 0;
    let commissionTotalEgp = 0;
    let commissionPendingEgp = 0;
    let payoutsSettledEgp = 0;
    let refundAdjustmentsEgp = 0;

    for (const e of entries) {
      if (e.entryType === 'subscription_fee') {
        if (e.status === 'paid' || e.status === 'settled') {
          subscriptionTotalPaidEgp += e.amountEgp;
        } else if (e.status === 'pending') {
          subscriptionPendingEgp += e.amountEgp;
        }
      } else if (e.entryType === 'order_commission') {
        commissionTotalEgp += e.amountEgp;
        if (e.status === 'pending') commissionPendingEgp += e.amountEgp;
      } else if (e.entryType === 'payout_settlement') {
        payoutsSettledEgp += Math.abs(e.amountEgp);
      } else if (e.entryType === 'refund_adjustment') {
        refundAdjustmentsEgp += Math.abs(e.amountEgp);
      }
    }

    return {
      subscriptionTotalPaidEgp,
      subscriptionPendingEgp,
      commissionTotalEgp,
      commissionPendingEgp,
      payoutsSettledEgp,
      refundAdjustmentsEgp,
      entries: entries.map((e) => this.toLedgerDto(e)),
    };
  }

  async adminListLedgerEntries(vendorId?: string): Promise<VendorLedgerEntryDto[]> {
    const filter =
      vendorId && Types.ObjectId.isValid(vendorId)
        ? { vendorId: new Types.ObjectId(vendorId) }
        : {};
    const docs = await this.ledgerModel.find(filter).sort({ createdAt: -1 }).limit(150).exec();

    const vendorIds = Array.from(new Set(docs.map((d) => d.vendorId.toString())));
    const vendors = await this.vendorModel
      .find({ _id: { $in: vendorIds.map((id) => new Types.ObjectId(id)) } })
      .exec();
    const vendorMap = new Map(vendors.map((v) => [v._id.toString(), v.storeName.ar]));

    return docs.map((d) => this.toLedgerDto(d, vendorMap.get(d.vendorId.toString())));
  }

  async adminCreateLedgerEntry(
    admin: AuthAdminProfile,
    input: {
      vendorId: string;
      entryType: VendorLedgerEntryType;
      status: VendorLedgerStatus;
      amountEgp: number;
      descriptionAr: string;
      paymentReference?: string;
    },
  ): Promise<VendorLedgerEntryDto> {
    if (!Types.ObjectId.isValid(input.vendorId)) {
      throw new AppException('NOT_FOUND', 'التاجر غير موجود', HttpStatus.NOT_FOUND);
    }

    const vendor = await this.vendorModel.findById(input.vendorId).exec();
    if (!vendor) {
      throw new AppException('NOT_FOUND', 'التاجر غير موجود', HttpStatus.NOT_FOUND);
    }

    const invoiceNumber = `INV-${new Date().getFullYear()}-${randomBytes(3)
      .toString('hex')
      .toUpperCase()}`;

    const created = await this.ledgerModel.create({
      vendorId: vendor._id,
      entryType: input.entryType,
      status: input.status,
      amountEgp: input.amountEgp,
      currency: 'EGP',
      invoiceNumber,
      descriptionAr: input.descriptionAr,
      paymentReference: input.paymentReference,
      recordedBy: new Types.ObjectId(admin.id),
      settledAt: input.status === 'paid' || input.status === 'settled' ? new Date() : undefined,
    });

    await this.auditModel.create({
      actorId: new Types.ObjectId(admin.id),
      actorRole: admin.role,
      action: 'admin.vendor_ledger_entry_created',
      entityType: 'vendor_ledger',
      entityId: created._id.toString(),
      after: {
        vendorId: vendor._id.toString(),
        entryType: created.entryType,
        amountEgp: created.amountEgp,
        invoiceNumber,
      },
    });

    return this.toLedgerDto(created, vendor.storeName.ar);
  }

  // ==================== VENDOR ANALYTICS ====================

  async getVendorAnalytics(vendorId: string): Promise<VendorAnalyticsDto> {
    const vendorObjId = new Types.ObjectId(vendorId);
    const [vendor, products, orders] = await Promise.all([
      this.vendorModel.findById(vendorObjId).exec(),
      this.productModel
        .find({ ownerType: 'vendor', vendorId: vendorObjId, status: { $ne: 'archived' } })
        .sort({ salesCount: -1, viewCount: -1 })
        .limit(50)
        .exec(),
      this.vendorOrderModel.find({ vendorId: vendorObjId }).exec(),
    ]);

    const deliveredOrders = orders.filter((o) => o.status === 'delivered');
    const grossRevenueEgp = deliveredOrders.reduce((sum, o) => sum + o.subtotal, 0);

    return {
      viewsCount: vendor?.viewsCount ?? 0,
      whatsappClicksCount: vendor?.whatsappClicksCount ?? 0,
      productsCount: products.length,
      publishedProductsCount: products.filter(
        (p) => p.status === 'published' && p.approvalStatus === 'approved',
      ).length,
      ordersCount: orders.length,
      deliveredOrdersCount: deliveredOrders.length,
      grossRevenueEgp,
      averageRating: vendor?.averageRating ?? 0,
      reviewCount: vendor?.reviewCount ?? 0,
      topProducts: products.slice(0, 8).map((p) => ({
        id: p._id.toString(),
        nameAr: p.name.ar,
        slug: p.slug,
        viewCount: p.viewCount ?? 0,
        salesCount: p.salesCount ?? 0,
        stockQuantity: p.stockQuantity,
      })),
    };
  }

  async trackStoreWhatsappClick(slug: string) {
    await this.vendorModel
      .updateOne(
        { slug: slug.toLowerCase(), approvalStatus: 'approved', storeStatus: 'active' },
        { $inc: { whatsappClicksCount: 1 } },
      )
      .exec();
    return { tracked: true };
  }

  // ==================== TRUSTED VENDOR REVIEWS (VERIFIED PURCHASE + ANTI-SELF-REVIEW) ====================

  async listPublicVendorReviews(slug: string): Promise<PublicVendorReviewDto[]> {
    const vendor = await this.vendorModel
      .findOne({ slug: slug.toLowerCase(), approvalStatus: 'approved', storeStatus: 'active' })
      .exec();
    if (!vendor) return [];

    const docs = await this.reviewModel
      .find({ vendorId: vendor._id, status: 'published' })
      .sort({ createdAt: -1 })
      .limit(50)
      .exec();

    return docs.map((r) => this.toReviewDto(r));
  }

  async createVendorReview(
    slug: string,
    input: {
      reviewerName: string;
      reviewerPhone: string;
      rating: number;
      comment: string;
    },
    reviewerUserId?: string,
  ): Promise<PublicVendorReviewDto> {
    const vendor = await this.vendorModel
      .findOne({ slug: slug.toLowerCase(), approvalStatus: 'approved', storeStatus: 'active' })
      .exec();
    if (!vendor) {
      throw new AppException('NOT_FOUND', 'المتجر غير موجود', HttpStatus.NOT_FOUND);
    }

    // Anti-self-review guard: vendor CANNOT review their own store (by userId OR phone/whatsapp)
    const isSameUser = reviewerUserId && vendor.userId.toString() === reviewerUserId;
    const isSamePhone =
      input.reviewerPhone === vendor.phone || input.reviewerPhone === vendor.whatsappNumber;

    if (isSameUser || isSamePhone) {
      throw new AppException(
        'FORBIDDEN',
        'لا يُسمح للتاجر بتقييم متجره الخاص.',
        HttpStatus.FORBIDDEN,
      );
    }

    // Check Verified Purchase (completed/delivered VendorOrder for this phone + vendor)
    const deliveredOrder = await this.vendorOrderModel
      .findOne({
        vendorId: vendor._id,
        'customerSnapshot.phone': input.reviewerPhone,
        status: 'delivered',
      })
      .exec();

    const created = await this.reviewModel.create({
      vendorId: vendor._id,
      reviewerUserId:
        reviewerUserId && Types.ObjectId.isValid(reviewerUserId)
          ? new Types.ObjectId(reviewerUserId)
          : undefined,
      reviewerName: input.reviewerName,
      reviewerPhone: input.reviewerPhone,
      rating: input.rating,
      comment: input.comment,
      verifiedPurchase: Boolean(deliveredOrder),
      status: 'published',
      flagReports: [],
    });

    await this.recomputeVendorRating(vendor._id);
    return this.toReviewDto(created);
  }

  async reportVendorReview(reviewId: string, reason: string, reportedBy?: string) {
    if (!Types.ObjectId.isValid(reviewId)) {
      throw new AppException('NOT_FOUND', 'التقييم غير موجود', HttpStatus.NOT_FOUND);
    }
    const review = await this.reviewModel.findById(reviewId).exec();
    if (!review) {
      throw new AppException('NOT_FOUND', 'التقييم غير موجود', HttpStatus.NOT_FOUND);
    }

    review.flagReports.push({
      reason,
      reportedBy,
      reportedAt: new Date(),
    });
    review.status = 'flagged';
    await review.save();
    await this.recomputeVendorRating(review.vendorId);

    return { reported: true, status: review.status };
  }

  async adminListFlaggedReviews() {
    const docs = await this.reviewModel
      .find({ status: { $in: ['flagged', 'hidden'] } })
      .sort({ updatedAt: -1 })
      .limit(100)
      .exec();

    return docs.map((r) => ({
      ...this.toReviewDto(r),
      vendorId: r.vendorId.toString(),
      flagReports: r.flagReports,
    }));
  }

  async adminModerateReview(
    reviewId: string,
    admin: AuthAdminProfile,
    action: 'approve' | 'hide',
  ) {
    if (!Types.ObjectId.isValid(reviewId)) {
      throw new AppException('NOT_FOUND', 'التقييم غير موجود', HttpStatus.NOT_FOUND);
    }
    const review = await this.reviewModel.findById(reviewId).exec();
    if (!review) {
      throw new AppException('NOT_FOUND', 'التقييم غير موجود', HttpStatus.NOT_FOUND);
    }

    review.status = action === 'approve' ? 'published' : 'hidden';
    await review.save();
    await this.recomputeVendorRating(review.vendorId);

    await this.auditModel.create({
      actorId: new Types.ObjectId(admin.id),
      actorRole: admin.role,
      action: `admin.vendor_review_${action}`,
      entityType: 'vendor_review',
      entityId: review._id.toString(),
    });

    return this.toReviewDto(review);
  }

  private async recomputeVendorRating(vendorId: Types.ObjectId) {
    const published = await this.reviewModel
      .find({ vendorId, status: 'published' })
      .select('rating')
      .lean()
      .exec();
    const count = published.length;
    const avg =
      count > 0
        ? Math.round((published.reduce((s, r) => s + r.rating, 0) / count) * 10) / 10
        : 0;
    await this.vendorModel.updateOne(
      { _id: vendorId },
      { $set: { averageRating: avg, reviewCount: count } },
    );
  }

  private toLedgerDto(
    doc: VendorLedgerEntryDocument,
    vendorStoreName?: string,
  ): VendorLedgerEntryDto {
    const ts = doc as unknown as { createdAt?: Date };
    return {
      id: doc._id.toString(),
      vendorId: doc.vendorId.toString(),
      vendorStoreName,
      entryType: doc.entryType,
      status: doc.status,
      amountEgp: doc.amountEgp,
      currency: doc.currency,
      invoiceNumber: doc.invoiceNumber,
      vendorOrderId: doc.vendorOrderId?.toString(),
      subscriptionId: doc.subscriptionId?.toString(),
      descriptionAr: doc.descriptionAr,
      paymentReference: doc.paymentReference,
      settledAt: doc.settledAt?.toISOString(),
      createdAt: (ts.createdAt ?? new Date()).toISOString(),
    };
  }

  private toReviewDto(doc: VendorReviewDocument): PublicVendorReviewDto {
    const ts = doc as unknown as { createdAt?: Date };
    return {
      id: doc._id.toString(),
      reviewerName: doc.reviewerName,
      rating: doc.rating,
      comment: doc.comment,
      verifiedPurchase: doc.verifiedPurchase,
      status: doc.status,
      flagCount: doc.flagReports?.length ?? 0,
      createdAt: (ts.createdAt ?? new Date()).toISOString(),
    };
  }
}
