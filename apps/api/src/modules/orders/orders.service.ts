import { HttpStatus, Injectable, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import {
  computeTieredUnitPrice,
  type AdminCustomerProfileDto,
  type AdminOrderDto,
  type CanalGovernorate,
  type CartItemInput,
  type CheckoutQuoteDto,
  type OrderStatus,
  type PaymentStatus,
  type PublicOrderTrackDto,
  type ValidatedCartLineDto,
  type VendorShippingBreakdownDto,
} from '@hagaty/shared-types';
import { AppException } from '../../common/filters/http-exception.filter';
import { getEnv } from '../../config/env';
import { Product, ProductDocument } from '../../schemas/product.schema';
import { Bundle, BundleDocument } from '../../schemas/bundle.schema';
import { StoreSettings, StoreSettingsDocument } from '../../schemas/store-settings.schema';
import { Order, OrderDocument, OrderLineItemSubdoc } from '../../schemas/order.schema';
import { Vendor, VendorDocument } from '../../schemas/vendor.schema';
import { VendorOrder, VendorOrderDocument } from '../../schemas/vendor-order.schema';
import {
  CustomerProfile,
  CustomerProfileDocument,
} from '../../schemas/customer-profile.schema';
import {
  InventoryMovement,
  InventoryMovementDocument,
  InventoryMovementReason,
} from '../../schemas/inventory-movement.schema';
import { AuditLog, AuditLogDocument } from '../../schemas/audit-log.schema';
import { Coupon, CouponDocument } from '../../schemas/coupon.schema';
import {
  ReferralInvite,
  ReferralInviteDocument,
} from '../../schemas/referral-invite.schema';
import { computeProductTotalStock } from '../catalog/catalog.mapper';
import { RealtimeService } from '../realtime/realtime.service';
import { EmailService } from '../email/email.service';
import {
  computeCodRisk,
  computeCouponDiscount,
  computeEffectiveShipping,
  computeMixAndMatchDiscount,
  createTrackingToken,
  generateOrderNumber,
  hashTrackingToken,
  isValidOrderTransition,
} from './orders.utils';

interface StockDecrementOp {
  productId: Types.ObjectId;
  variantId?: string;
  sku: string;
  productNameAr: string;
  qty: number;
  stockAfter: number;
}

@Injectable()
export class OrdersService {
  constructor(
    @InjectModel(Product.name) private readonly productModel: Model<ProductDocument>,
    @InjectModel(Bundle.name) private readonly bundleModel: Model<BundleDocument>,
    @InjectModel(StoreSettings.name) private readonly settingsModel: Model<StoreSettingsDocument>,
    @InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>,
    @InjectModel(CustomerProfile.name) private readonly customerModel: Model<CustomerProfileDocument>,
    @InjectModel(InventoryMovement.name) private readonly movementModel: Model<InventoryMovementDocument>,
    @InjectModel(AuditLog.name) private readonly auditModel: Model<AuditLogDocument>,
    @InjectModel(Coupon.name) private readonly couponModel: Model<CouponDocument>,
    @InjectModel(ReferralInvite.name)
    private readonly referralModel: Model<ReferralInviteDocument>,
    private readonly realtimeService: RealtimeService,
    @Optional() private readonly emailService?: EmailService,
    @Optional() @InjectModel(Vendor.name) private readonly vendorModel?: Model<VendorDocument>,
    @Optional()
    @InjectModel(VendorOrder.name)
    private readonly vendorOrderModel?: Model<VendorOrderDocument>,
  ) {}

  // ==================== VERIFIED REFERRAL SHARE-TO-UNLOCK ====================

  async createReferralInvite(ownerVisitorHash: string) {
    const existing = await this.referralModel
      .findOne({ ownerVisitorHash })
      .sort({ createdAt: -1 })
      .exec();
    if (existing) {
      return {
        code: existing.code,
        uniqueClicks: existing.uniqueClicks,
        requiredClicks: 5,
        unlocked: existing.uniqueClicks >= 5,
      };
    }

    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 8; i += 1) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }

    const created = await this.referralModel.create({
      code,
      ownerVisitorHash,
      visitorHashes: [],
      uniqueClicks: 0,
    });
    return {
      code: created.code,
      uniqueClicks: 0,
      requiredClicks: 5,
      unlocked: false,
    };
  }

  async recordReferralVisit(code: string, visitorHash: string) {
    const normalized = code.trim().toUpperCase();
    const doc = await this.referralModel.findOne({ code: normalized }).exec();
    if (!doc) return { recorded: false, uniqueClicks: 0 };

    // Anti-cheat: creator opening their own link does NOT count
    if (doc.ownerVisitorHash === visitorHash) {
      return { recorded: false, selfClick: true, uniqueClicks: doc.uniqueClicks };
    }

    // Deduplicate: each distinct friend (IP+UA hash) only counts once
    if (doc.visitorHashes.includes(visitorHash)) {
      return { recorded: false, duplicate: true, uniqueClicks: doc.uniqueClicks };
    }

    const updated = await this.referralModel
      .findOneAndUpdate(
        { _id: doc._id, visitorHashes: { $ne: visitorHash } },
        { $addToSet: { visitorHashes: visitorHash }, $inc: { uniqueClicks: 1 } },
        { new: true },
      )
      .exec();

    return {
      recorded: true,
      uniqueClicks: updated?.uniqueClicks ?? doc.uniqueClicks,
    };
  }

  async getReferralStatus(code: string) {
    const normalized = code.trim().toUpperCase();
    const doc = await this.referralModel.findOne({ code: normalized }).exec();
    const uniqueClicks = doc?.uniqueClicks ?? 0;
    return {
      code: normalized,
      uniqueClicks,
      requiredClicks: 5,
      unlocked: uniqueClicks >= 5,
    };
  }

  private async resolveVerifiedReferralClicks(referralCode?: string): Promise<number> {
    if (!referralCode || !referralCode.trim()) return 0;
    const doc = await this.referralModel
      .findOne({ code: referralCode.trim().toUpperCase() })
      .select('uniqueClicks')
      .lean()
      .exec();
    return doc?.uniqueClicks ?? 0;
  }

  // ==================== CART & QUOTE ====================

  async validateCart(items: CartItemInput[]): Promise<{
    items: ValidatedCartLineDto[];
    subtotal: number;
    allAvailable: boolean;
  }> {
    const lines: ValidatedCartLineDto[] = [];
    let subtotal = 0;
    let allAvailable = true;

    for (const item of items) {
      if (item.itemType === 'bundle' && item.bundleId) {
        const bundle = await this.bundleModel
          .findOne({ _id: item.bundleId, status: 'published' })
          .exec();
        if (!bundle) {
          throw new AppException('NOT_FOUND', 'إحدى الباقات غير متاحة حاليًا', HttpStatus.BAD_REQUEST);
        }

        const compIds = bundle.items.map((i) => i.productId);
        const compProducts = await this.productModel.find({ _id: { $in: compIds } }).exec();
        const prodMap = new Map(compProducts.map((p) => [p._id.toString(), p]));

        let availableStock = bundle.fixedStockQuantity ?? 0;
        if (bundle.stockPolicy === 'derived') {
          let minSets = Number.MAX_SAFE_INTEGER;
          for (const bi of bundle.items) {
            const p = prodMap.get(bi.productId.toString());
            if (!p || p.status !== 'published') {
              minSets = 0;
              break;
            }
            minSets = Math.min(minSets, Math.floor(computeProductTotalStock(p) / bi.quantity));
          }
          availableStock = minSets === Number.MAX_SAFE_INTEGER ? 0 : minSets;
        }

        const isAvailable = availableStock >= item.quantity;
        if (!isAvailable) allAvailable = false;
        const lineTotal = bundle.bundlePrice * item.quantity;
        subtotal += lineTotal;

        lines.push({
          itemType: 'bundle',
          bundleId: bundle._id.toString(),
          sku: `BND-${bundle.slug.toUpperCase().slice(0, 12)}`,
          name: bundle.name,
          imageUrl: bundle.image?.url,
          unitPrice: bundle.bundlePrice,
          quantity: item.quantity,
          lineTotal,
          availableStock,
          isAvailable,
        });
      } else if (item.productId) {
        const product = await this.productModel
          .findOne({ _id: item.productId, status: 'published' })
          .exec();
        if (!product) {
          throw new AppException('NOT_FOUND', 'أحد المنتجات غير متاح حاليًا', HttpStatus.BAD_REQUEST);
        }

        const ownerType: 'platform' | 'vendor' =
          product.ownerType === 'vendor' ? 'vendor' : 'platform';
        let vendorStoreName: string | undefined;
        let vendorSlug: string | undefined;
        let resolvedVendorId: string | undefined;

        if (ownerType === 'vendor') {
          if (product.approvalStatus && product.approvalStatus !== 'approved') {
            throw new AppException('NOT_FOUND', 'أحد المنتجات غير متاح حاليًا', HttpStatus.BAD_REQUEST);
          }
          if (!product.vendorId || !this.vendorModel) {
            throw new AppException('NOT_FOUND', 'متجر هذا المنتج غير متاح حاليًا', HttpStatus.BAD_REQUEST);
          }
          const vendor = await this.vendorModel
            .findOne({
              _id: product.vendorId,
              approvalStatus: 'approved',
              storeStatus: 'active',
            })
            .exec();
          if (!vendor) {
            throw new AppException(
              'NOT_FOUND',
              `متجر المنتج (${product.name.ar}) غير متاح حاليًا`,
              HttpStatus.BAD_REQUEST,
            );
          }
          resolvedVendorId = vendor._id.toString();
          vendorStoreName = vendor.storeName.ar;
          vendorSlug = vendor.slug;
        }

        let baseUnitPrice = product.basePrice;
        let availableStock = product.stockQuantity;
        let sku = product.sku;
        let variantLabel: string | undefined;
        let resolvedVariantId: string | undefined;
        let variantTiers = undefined;

        if (product.hasVariants && product.variants.length > 0) {
          const variant = product.variants.find(
            (v) =>
              v.isActive &&
              (v._id?.toString() === item.variantId || v.sku === item.variantId),
          );
          if (!variant) {
            throw new AppException(
              'VALIDATION_ERROR',
              `يرجى اختيار النوع/اللون للمنتج: ${product.name.ar}`,
              HttpStatus.BAD_REQUEST,
            );
          }
          baseUnitPrice = variant.priceOverride ?? product.basePrice;
          availableStock = variant.stockQuantity;
          sku = variant.sku;
          variantLabel = variant.labelAr;
          resolvedVariantId = variant._id?.toString();
          variantTiers = variant.pricingTiers;
        }

        // Authoritative server-side tiered wholesale pricing
        const tiered = computeTieredUnitPrice(
          baseUnitPrice,
          item.quantity,
          product.pricingTiers,
          variantTiers,
        );
        const unitPrice = tiered.unitPrice;

        const isAvailable = availableStock >= item.quantity;
        if (!isAvailable) allAvailable = false;
        const lineTotal = unitPrice * item.quantity;
        subtotal += lineTotal;

        lines.push({
          itemType: 'product',
          productId: product._id.toString(),
          variantId: resolvedVariantId,
          sku,
          name: product.name,
          variantLabel,
          imageUrl: product.images?.[0]?.url,
          unitPrice,
          appliedTierMinQty: tiered.appliedTierMinQty,
          quantity: item.quantity,
          lineTotal,
          availableStock,
          isAvailable,
          ownerType,
          vendorId: resolvedVendorId,
          vendorStoreName,
          vendorSlug,
        });
      }
    }

    return { items: lines, subtotal, allAvailable };
  }

  private async computeSellerShippingBreakdown(
    lines: Array<{
      ownerType?: 'platform' | 'vendor';
      vendorId?: string;
      vendorStoreName?: string;
      vendorSlug?: string;
      quantity: number;
      lineTotal: number;
    }>,
    zone: { customerShippingFee: number; estimatedDeliveryTextAr: string },
    freeThreshold: number,
    discountTotal: number,
  ): Promise<{
    breakdown: VendorShippingBreakdownDto[];
    totalShippingFee: number;
    freeShippingUnlocked: boolean;
  }> {
    let platformSubtotal = 0;
    let platformUnits = 0;
    const vendorGroups = new Map<
      string,
      { vendorId: string; vendorStoreName: string; vendorSlug?: string; subtotal: number; itemsCount: number }
    >();

    for (const line of lines) {
      if (line.ownerType === 'vendor' && line.vendorId) {
        const existing = vendorGroups.get(line.vendorId);
        if (existing) {
          existing.subtotal += line.lineTotal;
          existing.itemsCount += line.quantity;
        } else {
          vendorGroups.set(line.vendorId, {
            vendorId: line.vendorId,
            vendorStoreName: line.vendorStoreName || 'متجر تاجر',
            vendorSlug: line.vendorSlug,
            subtotal: line.lineTotal,
            itemsCount: line.quantity,
          });
        }
      } else {
        platformSubtotal += line.lineTotal;
        platformUnits += line.quantity;
      }
    }

    const breakdown: VendorShippingBreakdownDto[] = [];
    let freeShippingUnlocked = false;

    if (platformUnits > 0) {
      const platformAfterDiscount = Math.max(0, platformSubtotal - discountTotal);
      const eff = computeEffectiveShipping(
        platformAfterDiscount,
        zone.customerShippingFee,
        freeThreshold,
      );
      freeShippingUnlocked = eff.freeShippingUnlocked;
      breakdown.push({
        ownerType: 'platform',
        vendorStoreName: 'حاجاتي HAGATY',
        itemsCount: platformUnits,
        subtotal: platformSubtotal,
        shippingFee: eff.shippingFee,
        estimatedDeliveryTextAr: zone.estimatedDeliveryTextAr,
        shippingResponsibility: 'platform',
      });
    }

    if (vendorGroups.size > 0 && this.vendorModel) {
      const vendorIds = Array.from(vendorGroups.keys()).map((id) => new Types.ObjectId(id));
      const vendors = await this.vendorModel.find({ _id: { $in: vendorIds } }).exec();
      const vendorMap = new Map(vendors.map((v) => [v._id.toString(), v]));

      for (const [vid, grp] of vendorGroups.entries()) {
        const v = vendorMap.get(vid);
        const fee = Math.max(0, v?.shippingPolicy?.customShippingFee ?? 50);
        const eta = v?.shippingPolicy?.estimatedDeliveryTextAr || 'خلال 1-3 أيام عمل';
        breakdown.push({
          ownerType: 'vendor',
          vendorId: vid,
          vendorStoreName: v?.storeName.ar || grp.vendorStoreName,
          vendorSlug: v?.slug || grp.vendorSlug,
          itemsCount: grp.itemsCount,
          subtotal: grp.subtotal,
          shippingFee: fee,
          estimatedDeliveryTextAr: eta,
          shippingResponsibility: 'vendor',
        });
      }
    }

    const totalShippingFee = breakdown.reduce((sum, b) => sum + b.shippingFee, 0);
    return { breakdown, totalShippingFee, freeShippingUnlocked };
  }

  async quoteCheckout(
    items: CartItemInput[],
    governorate: CanalGovernorate,
    couponCode?: string,
    referralCode?: string,
  ): Promise<CheckoutQuoteDto> {
    const validated = await this.validateCart(items);
    const settings = await this.settingsModel.findOne({ singletonKey: 'default' }).exec();
    const zone = await this.getDeliveryZoneOrThrow(governorate);
    const freeThreshold = settings?.freeShippingThresholdEgp ?? 450;

    const totalUnits = validated.items.reduce((sum, i) => sum + i.quantity, 0);
    const { bundleDiscount, bundleDiscountTierPct } = computeMixAndMatchDiscount(
      totalUnits,
      validated.subtotal,
    );

    let couponDiscount = 0;
    let appliedCouponCode: string | undefined;
    let couponError: string | undefined;

    if (couponCode && couponCode.trim().length > 0) {
      const [coupon, verifiedClicks] = await Promise.all([
        this.couponModel.findOne({ code: couponCode.trim().toUpperCase() }).exec(),
        this.resolveVerifiedReferralClicks(referralCode),
      ]);
      const evaluated = computeCouponDiscount(
        Math.max(0, validated.subtotal - bundleDiscount),
        coupon,
        new Date(),
        verifiedClicks,
      );
      couponDiscount = evaluated.discountTotal;
      appliedCouponCode = evaluated.appliedCode;
      couponError = evaluated.error;
    }

    const discountTotal = Math.min(validated.subtotal, bundleDiscount + couponDiscount);
    const subtotalAfterDiscount = Math.max(0, validated.subtotal - discountTotal);
    const { breakdown, totalShippingFee, freeShippingUnlocked } =
      await this.computeSellerShippingBreakdown(
        validated.items,
        zone,
        freeThreshold,
        discountTotal,
      );
    const grandTotal = subtotalAfterDiscount + totalShippingFee;

    return {
      items: validated.items,
      subtotal: validated.subtotal,
      bundleDiscount,
      bundleDiscountTierPct,
      discountTotal,
      appliedCouponCode,
      couponError,
      shippingFee: totalShippingFee,
      shippingBreakdown: breakdown,
      freeShippingThresholdEgp: freeThreshold,
      freeShippingUnlocked,
      grandTotal,
      currency: 'EGP',
      estimatedDeliveryTextAr: zone.estimatedDeliveryTextAr,
    };
  }

  // ==================== ORDER CREATION (IDEMPOTENT + ATOMIC STOCK) ====================

  async createOrder(
    input: {
      items: CartItemInput[];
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
      customerNotes?: string;
      customerAttachmentUrl?: string;
      paymentMethod?: 'cod' | 'vodafone_cash' | 'instapay';
      paymentProofUrl?: string;
      paymentReference?: string;
      couponCode?: string;
      referralCode?: string;
      isGiftBox?: boolean;
      giftWrap?: boolean;
      giftRecipientName?: string;
      giftCardMessage?: string;
      giftCardTheme?: 'rose_gold' | 'emerald' | 'midnight';
      emailUpdatesOptIn?: boolean;
      visitorSessionId?: string;
      attribution?: Record<string, string | undefined>;
    },
    idempotencyKey?: string,
  ) {
    // 1. Idempotency check
    if (idempotencyKey) {
      const existing = await this.orderModel.findOne({ idempotencyKey }).exec();
      if (existing) {
        return {
          orderNumber: existing.orderNumber,
          grandTotal: existing.grandTotal,
          currency: existing.currency,
          orderStatus: existing.orderStatus,
          idempotentReplay: true,
        };
      }
    }

    const settings = await this.settingsModel.findOne({ singletonKey: 'default' }).exec();
    const zone = await this.getDeliveryZoneOrThrow(input.deliveryAddress.governorate);
    const packagingCost = settings?.defaultPackagingCost ?? 15;

    // 2. Build authoritative line items & atomic stock operations
    const lineItems: OrderLineItemSubdoc[] = [];
    const decrementedOps: StockDecrementOp[] = [];
    let subtotal = 0;
    let totalCogs = 0;

    try {
      for (const item of input.items) {
        if (item.itemType === 'bundle' && item.bundleId) {
          const bundle = await this.bundleModel
            .findOne({ _id: item.bundleId, status: 'published' })
            .exec();
          if (!bundle) {
            throw new AppException('NOT_FOUND', 'إحدى الباقات غير متاحة', HttpStatus.BAD_REQUEST);
          }

          let bundleUnitCost = 0;
          for (const bi of bundle.items) {
            const compQty = bi.quantity * item.quantity;
            const updatedProd = await this.productModel
              .findOneAndUpdate(
                { _id: bi.productId, status: 'published', stockQuantity: { $gte: compQty } },
                { $inc: { stockQuantity: -compQty } },
                { new: true },
              )
              .select('+costPrice')
              .exec();

            if (!updatedProd) {
              throw new AppException(
                'OUT_OF_STOCK',
                `الكمية المطلوبة غير متوفرة للباقة: ${bundle.name.ar}`,
                HttpStatus.CONFLICT,
              );
            }

            bundleUnitCost += (updatedProd.costPrice ?? 0) * bi.quantity;
            decrementedOps.push({
              productId: updatedProd._id,
              sku: updatedProd.sku,
              productNameAr: updatedProd.name.ar,
              qty: compQty,
              stockAfter: updatedProd.stockQuantity,
            });
          }

          const lineTotal = bundle.bundlePrice * item.quantity;
          const lineCostTotal = bundleUnitCost * item.quantity;
          subtotal += lineTotal;
          totalCogs += lineCostTotal;

          lineItems.push({
            itemType: 'bundle',
            bundleId: bundle._id,
            sku: `BND-${bundle.slug.toUpperCase().slice(0, 12)}`,
            nameSnapshotAr: bundle.name.ar,
            nameSnapshotEn: bundle.name.en,
            imageSnapshot: bundle.image?.url,
            unitPriceSnapshot: bundle.bundlePrice,
            unitCostSnapshot: bundleUnitCost,
            quantity: item.quantity,
            lineTotal,
            lineCostTotal,
            ownerType: 'platform',
          });
        } else if (item.productId) {
          const prodCheck = await this.productModel
            .findOne({ _id: item.productId, status: 'published' })
            .select('+costPrice +variants.costPriceOverride')
            .exec();
          if (!prodCheck) {
            throw new AppException('NOT_FOUND', 'أحد المنتجات غير متاح', HttpStatus.BAD_REQUEST);
          }

          const ownerType: 'platform' | 'vendor' =
            prodCheck.ownerType === 'vendor' ? 'vendor' : 'platform';
          let resolvedVendorId: Types.ObjectId | undefined;
          let vendorStoreNameSnapshot: string | undefined;

          if (ownerType === 'vendor') {
            if (prodCheck.approvalStatus && prodCheck.approvalStatus !== 'approved') {
              throw new AppException('NOT_FOUND', 'أحد المنتجات غير متاح', HttpStatus.BAD_REQUEST);
            }
            if (!prodCheck.vendorId || !this.vendorModel) {
              throw new AppException('NOT_FOUND', 'متجر هذا المنتج غير متاح حاليًا', HttpStatus.BAD_REQUEST);
            }
            const vendorDoc = await this.vendorModel
              .findOne({
                _id: prodCheck.vendorId,
                approvalStatus: 'approved',
                storeStatus: 'active',
              })
              .exec();
            if (!vendorDoc) {
              throw new AppException(
                'NOT_FOUND',
                `متجر المنتج (${prodCheck.name.ar}) غير متاح حاليًا`,
                HttpStatus.BAD_REQUEST,
              );
            }
            resolvedVendorId = vendorDoc._id;
            vendorStoreNameSnapshot = vendorDoc.storeName.ar;
          }

          if (prodCheck.hasVariants && prodCheck.variants.length > 0) {
            const targetVariant = prodCheck.variants.find(
              (v) =>
                v.isActive &&
                (v._id?.toString() === item.variantId || v.sku === item.variantId),
            );
            if (!targetVariant || !targetVariant._id) {
              throw new AppException(
                'VALIDATION_ERROR',
                `يرجى اختيار النوع للمنتج: ${prodCheck.name.ar}`,
                HttpStatus.BAD_REQUEST,
              );
            }

            const updated = await this.productModel
              .findOneAndUpdate(
                {
                  _id: prodCheck._id,
                  status: 'published',
                  variants: {
                    $elemMatch: {
                      _id: targetVariant._id,
                      isActive: true,
                      stockQuantity: { $gte: item.quantity },
                    },
                  },
                },
                {
                  $inc: {
                    'variants.$.stockQuantity': -item.quantity,
                    stockQuantity: -item.quantity,
                  },
                },
                { new: true },
              )
              .exec();

            if (!updated) {
              throw new AppException(
                'OUT_OF_STOCK',
                `الكمية المطلوبة غير متوفرة للمنتج: ${prodCheck.name.ar}`,
                HttpStatus.CONFLICT,
              );
            }

            const updatedVar = updated.variants.find(
              (v) => v._id?.toString() === targetVariant._id?.toString(),
            );
            const baseUnitPrice = targetVariant.priceOverride ?? prodCheck.basePrice;
            const tiered = computeTieredUnitPrice(
              baseUnitPrice,
              item.quantity,
              prodCheck.pricingTiers,
              targetVariant.pricingTiers,
            );
            const unitPrice = tiered.unitPrice;
            const unitCost = targetVariant.costPriceOverride ?? prodCheck.costPrice ?? 0;
            const lineTotal = unitPrice * item.quantity;
            const lineCostTotal = unitCost * item.quantity;
            subtotal += lineTotal;
            totalCogs += lineCostTotal;

            decrementedOps.push({
              productId: prodCheck._id,
              variantId: targetVariant._id.toString(),
              sku: targetVariant.sku,
              productNameAr: prodCheck.name.ar,
              qty: item.quantity,
              stockAfter: updatedVar?.stockQuantity ?? 0,
            });

            lineItems.push({
              itemType: 'product',
              productId: prodCheck._id,
              variantId: targetVariant._id.toString(),
              sku: targetVariant.sku,
              nameSnapshotAr: prodCheck.name.ar,
              nameSnapshotEn: prodCheck.name.en,
              variantLabelSnapshot: targetVariant.labelAr,
              imageSnapshot: targetVariant.imageUrl || prodCheck.images?.[0]?.url,
              unitPriceSnapshot: unitPrice,
              unitCostSnapshot: unitCost,
              quantity: item.quantity,
              lineTotal,
              lineCostTotal,
              ownerType,
              vendorId: resolvedVendorId,
              vendorStoreNameSnapshot,
              appliedTierMinQty: tiered.appliedTierMinQty,
            });
          } else {
            const updated = await this.productModel
              .findOneAndUpdate(
                {
                  _id: prodCheck._id,
                  status: 'published',
                  stockQuantity: { $gte: item.quantity },
                },
                { $inc: { stockQuantity: -item.quantity } },
                { new: true },
              )
              .exec();

            if (!updated) {
              throw new AppException(
                'OUT_OF_STOCK',
                `الكمية المطلوبة غير متوفرة للمنتج: ${prodCheck.name.ar}`,
                HttpStatus.CONFLICT,
              );
            }

            const tiered = computeTieredUnitPrice(
              prodCheck.basePrice,
              item.quantity,
              prodCheck.pricingTiers,
            );
            const unitPrice = tiered.unitPrice;
            const unitCost = prodCheck.costPrice ?? 0;
            const lineTotal = unitPrice * item.quantity;
            const lineCostTotal = unitCost * item.quantity;
            subtotal += lineTotal;
            totalCogs += lineCostTotal;

            decrementedOps.push({
              productId: prodCheck._id,
              sku: prodCheck.sku,
              productNameAr: prodCheck.name.ar,
              qty: item.quantity,
              stockAfter: updated.stockQuantity,
            });

            lineItems.push({
              itemType: 'product',
              productId: prodCheck._id,
              sku: prodCheck.sku,
              nameSnapshotAr: prodCheck.name.ar,
              nameSnapshotEn: prodCheck.name.en,
              imageSnapshot: prodCheck.images?.[0]?.url,
              unitPriceSnapshot: unitPrice,
              unitCostSnapshot: unitCost,
              quantity: item.quantity,
              lineTotal,
              lineCostTotal,
              ownerType,
              vendorId: resolvedVendorId,
              vendorStoreNameSnapshot,
              appliedTierMinQty: tiered.appliedTierMinQty,
            });
          }
        }
      }
    } catch (err) {
      // Compensating rollback for any stock decremented before failure
      for (const op of decrementedOps) {
        if (op.variantId) {
          await this.productModel.updateOne(
            { _id: op.productId, 'variants._id': new Types.ObjectId(op.variantId) },
            { $inc: { 'variants.$.stockQuantity': op.qty, stockQuantity: op.qty } },
          );
        } else {
          await this.productModel.updateOne(
            { _id: op.productId },
            { $inc: { stockQuantity: op.qty } },
          );
        }
      }
      throw err;
    }

    // 3. Upsert Customer Profile (unified CRM by phone)
    const customerProfile = await this.customerModel
      .findOneAndUpdate(
        { phone: input.customer.phone },
        {
          $set: {
            name: input.customer.name,
            ...(input.customer.email ? { email: input.customer.email } : {}),
            lastGovernorate: input.deliveryAddress.governorate,
            lastArea: input.deliveryAddress.area,
            'stats.lastOrderAt': new Date(),
          },
          $inc: { 'stats.totalOrders': 1 },
        },
        { upsert: true, new: true },
      )
      .exec();

    // 4. Create Order
    const env = getEnv();
    const orderNumber = generateOrderNumber();
    const trackingToken = createTrackingToken(orderNumber, env.ORDER_TRACKING_HMAC_SECRET);
    const trackingTokenHash = hashTrackingToken(trackingToken);

    const totalUnits = lineItems.reduce((sum, i) => sum + i.quantity, 0);
    const { bundleDiscount } = computeMixAndMatchDiscount(totalUnits, subtotal);

    let couponDiscount = 0;
    let appliedCouponCode: string | undefined;
    if (input.couponCode && input.couponCode.trim().length > 0) {
      const [coupon, verifiedClicks] = await Promise.all([
        this.couponModel.findOne({ code: input.couponCode.trim().toUpperCase() }).exec(),
        this.resolveVerifiedReferralClicks(input.referralCode),
      ]);
      const evaluated = computeCouponDiscount(
        Math.max(0, subtotal - bundleDiscount),
        coupon,
        new Date(),
        verifiedClicks,
      );
      if (evaluated.appliedCode) {
        couponDiscount = evaluated.discountTotal;
        appliedCouponCode = evaluated.appliedCode;
        await this.couponModel.updateOne(
          { code: appliedCouponCode },
          { $inc: { usageCount: 1 } },
        );
      }
    }

    const discountTotal = Math.min(subtotal, bundleDiscount + couponDiscount);
    const freeThreshold = settings?.freeShippingThresholdEgp ?? 450;
    const subtotalAfterDiscount = Math.max(0, subtotal - discountTotal);

    const { breakdown: shippingBreakdown, totalShippingFee: shippingFee } =
      await this.computeSellerShippingBreakdown(
        lineItems.map((li) => ({
          ownerType: li.ownerType,
          vendorId: li.vendorId?.toString(),
          vendorStoreName: li.vendorStoreNameSnapshot,
          quantity: li.quantity,
          lineTotal: li.lineTotal,
        })),
        zone,
        freeThreshold,
        discountTotal,
      );

    const vendorItemGroups = new Map<string, OrderLineItemSubdoc[]>();
    for (const li of lineItems) {
      if (li.ownerType === 'vendor' && li.vendorId) {
        const key = li.vendorId.toString();
        const arr = vendorItemGroups.get(key) ?? [];
        arr.push(li);
        vendorItemGroups.set(key, arr);
      }
    }

    const isMultiVendor = vendorItemGroups.size > 0;
    const actualCourierCost = zone.estimatedCourierCost;
    const grandTotal = subtotalAfterDiscount + shippingFee;

    let order: OrderDocument;
    try {
      order = await this.orderModel.create({
        orderNumber,
        trackingTokenHash,
        customerProfileId: customerProfile._id,
        customer: {
          name: input.customer.name,
          phone: input.customer.phone,
          email: input.customer.email || undefined,
        },
        deliveryAddress: input.deliveryAddress,
        items: lineItems,
        subtotal,
        bundleDiscount,
        discountTotal,
        couponCode: appliedCouponCode,
        giftWrap: Boolean(input.giftWrap || input.giftCardMessage),
        giftRecipientName: input.giftRecipientName?.trim() || undefined,
        giftCardMessage: input.giftCardMessage?.trim() || undefined,
        giftCardTheme: input.giftCardTheme || (input.giftCardMessage ? 'rose_gold' : undefined),
        emailUpdatesOptIn: Boolean(input.emailUpdatesOptIn),
        shippingFee,
        shippingSnapshot: {
          mode: 'vendor_managed',
          totalShippingFee: shippingFee,
          breakdown: shippingBreakdown.map((b) => ({
            ownerType: b.ownerType,
            vendorId: b.vendorId,
            vendorStoreName: b.vendorStoreName,
            shippingFee: b.shippingFee,
            estimatedDeliveryTextAr: b.estimatedDeliveryTextAr,
            responsibility: b.shippingResponsibility,
          })),
        },
        isMultiVendor,
        vendorOrdersCount: vendorItemGroups.size,
        actualCourierCost,
        packagingCost,
        grandTotal,
        totalCogs,
        currency: 'EGP',
        paymentMethod: input.paymentMethod || 'cod',
        paymentStatus: 'pending',
        paymentProofUrl: input.paymentProofUrl || undefined,
        paymentReference: input.paymentReference?.trim() || undefined,
        orderStatus: 'pending_confirmation',
        statusHistory: [
          {
            status: 'pending_confirmation',
            note: 'تم استلام الطلب بنجاح وبانتظار التأكيد',
            changedAt: new Date(),
          },
        ],
        customerNotes: input.customerNotes,
        customerAttachmentUrl: input.customerAttachmentUrl || undefined,
        visitorSessionId: input.visitorSessionId,
        attribution: input.attribution,
        source: 'website',
        idempotencyKey: idempotencyKey || undefined,
      });

      // 4b. Create independent VendorOrder sub-orders (one per distinct vendor)
      if (isMultiVendor && this.vendorOrderModel) {
        let vendorIndex = 0;
        const subOrderDocs = Array.from(vendorItemGroups.entries()).map(([vid, vItems]) => {
          vendorIndex += 1;
          const bInfo = shippingBreakdown.find(
            (b) => b.ownerType === 'vendor' && b.vendorId === vid,
          );
          const vSubtotal = vItems.reduce((s, li) => s + li.lineTotal, 0);
          const vShipping = bInfo?.shippingFee ?? 50;
          return {
            parentOrderId: order._id,
            parentOrderNumber: order.orderNumber,
            subOrderNumber: `${order.orderNumber}-V${vendorIndex}`,
            vendorId: new Types.ObjectId(vid),
            vendorStoreNameSnapshot:
              bInfo?.vendorStoreName || vItems[0]?.vendorStoreNameSnapshot || 'متجر تاجر',
            customerSnapshot: {
              name: input.customer.name,
              phone: input.customer.phone,
            },
            deliveryAddressSnapshot: input.deliveryAddress,
            items: vItems,
            subtotal: vSubtotal,
            shippingFee: vShipping,
            shippingResponsibility: 'vendor' as const,
            estimatedDeliveryTextAr: bInfo?.estimatedDeliveryTextAr || 'خلال 1-3 أيام عمل',
            totalAmount: vSubtotal + vShipping,
            status: 'pending_confirmation' as OrderStatus,
            statusHistory: [
              {
                status: 'pending_confirmation' as OrderStatus,
                note: 'تم استلام طلب جديد لمتجرك وبانتظار التأكيد',
                changedAt: new Date(),
              },
            ],
            stockRestored: false,
          };
        });

        await this.vendorOrderModel.insertMany(subOrderDocs);
      }
    } catch (err) {
      // Compensating rollback: delete any partially created order/sub-orders & restore stock
      if (this.vendorOrderModel) {
        await this.vendorOrderModel.deleteMany({ parentOrderNumber: orderNumber }).exec().catch(() => {});
      }
      await this.orderModel.deleteOne({ orderNumber }).exec().catch(() => {});
      for (const op of decrementedOps) {
        if (op.variantId) {
          await this.productModel.updateOne(
            { _id: op.productId, 'variants._id': new Types.ObjectId(op.variantId) },
            { $inc: { 'variants.$.stockQuantity': op.qty, stockQuantity: op.qty } },
          );
        } else {
          await this.productModel.updateOne(
            { _id: op.productId },
            { $inc: { stockQuantity: op.qty } },
          );
        }
      }
      throw err;
    }

    // 5. Record Inventory Movements & Increment Real Best-Selling Counter
    if (decrementedOps.length > 0) {
      await Promise.all(
        decrementedOps.map((op) =>
          this.productModel
            .updateOne({ _id: op.productId }, { $inc: { salesCount: op.qty } })
            .exec(),
        ),
      );
      await this.movementModel.insertMany(
        decrementedOps.map((op) => ({
          productId: op.productId,
          variantId: op.variantId,
          sku: op.sku,
          productNameAr: op.productNameAr,
          quantityChange: -op.qty,
          stockAfter: op.stockAfter,
          reason: 'order_created' as InventoryMovementReason,
          referenceType: 'order',
          referenceId: order.orderNumber,
          note: `طلب رقم ${order.orderNumber}`,
        })),
      );
    }

    // 6. Persist & broadcast real-time new-order notification (non-blocking if socket is down)
    try {
      await this.realtimeService.createAdminNotification({
        type: 'new_order',
        title: `طلب جديد #${order.orderNumber}`,
        body: `${order.customer.name} (${order.deliveryAddress.governorate}) — ${order.grandTotal} ج.م`,
        data: { orderId: order._id.toString(), orderNumber: order.orderNumber },
      });
    } catch {
      // Never fail order creation if notification broadcast fails
    }

    // 7. Send luxury branded HTML Invoice Email if customer provided an email (non-blocking)
    if (order.customer.email && this.emailService) {
      void this.emailService.sendOrderInvoiceEmail(order.customer.email, {
        orderNumber: order.orderNumber,
        trackingToken,
        createdAt: new Date(),
        customerName: order.customer.name,
        customerPhone: order.customer.phone,
        governorate: order.deliveryAddress.governorate,
        area: order.deliveryAddress.area,
        street: order.deliveryAddress.street,
        paymentMethod: order.paymentMethod,
        estimatedDeliveryTextAr: zone.estimatedDeliveryTextAr,
        subtotal: order.subtotal,
        discountAmount: order.discountTotal ?? 0,
        shippingFee: order.shippingFee,
        grandTotal: order.grandTotal,
        couponCode: order.couponCode,
        giftCardMessage: order.giftCardMessage,
        items: order.items.map((i) => ({
          nameAr: i.nameSnapshotAr,
          variantLabel: i.variantLabelSnapshot,
          quantity: i.quantity,
          unitPrice: i.unitPriceSnapshot,
          lineTotal: i.lineTotal,
        })),
      });
    }

    return {
      orderNumber: order.orderNumber,
      trackingToken,
      grandTotal: order.grandTotal,
      shippingFee: order.shippingFee,
      subtotal: order.subtotal,
      currency: order.currency,
      orderStatus: order.orderStatus,
      estimatedDeliveryTextAr: zone.estimatedDeliveryTextAr,
    };
  }

  // ==================== VERIFIED ORDER TRACKING ====================

  async trackOrder(input: {
    orderNumber: string;
    phone?: string;
    token?: string;
  }): Promise<PublicOrderTrackDto> {
    const order = await this.orderModel
      .findOne({ orderNumber: input.orderNumber.toUpperCase() })
      .select('+trackingTokenHash')
      .exec();

    if (!order) {
      throw new AppException(
        'NOT_FOUND',
        'لم نتمكن من العثور على الطلب، تأكد من رقم الطلب ورقم الموبايل',
        HttpStatus.NOT_FOUND,
      );
    }

    const phoneOk = Boolean(input.phone && input.phone === order.customer.phone);
    const tokenOk = Boolean(
      input.token && hashTrackingToken(input.token) === order.trackingTokenHash,
    );

    if (!phoneOk && !tokenOk) {
      throw new AppException(
        'FORBIDDEN',
        'تعذر التحقق من ملكية الطلب، تأكد من رقم الموبايل المستخدم عند الشراء',
        HttpStatus.FORBIDDEN,
      );
    }

    const vendorSubOrders =
      this.vendorOrderModel && order.isMultiVendor
        ? await this.vendorOrderModel.find({ parentOrderId: order._id }).sort({ createdAt: 1 }).exec()
        : [];

    const timestamps = order as unknown as { createdAt?: Date };
    return {
      orderNumber: order.orderNumber,
      orderStatus: order.orderStatus,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      customerName: order.customer.name,
      governorate: order.deliveryAddress.governorate,
      area: order.deliveryAddress.area,
      items: order.items.map((i) => ({
        sku: i.sku,
        nameAr: i.nameSnapshotAr,
        nameEn: i.nameSnapshotEn,
        variantLabel: i.variantLabelSnapshot,
        imageSnapshot: i.imageSnapshot,
        quantity: i.quantity,
        unitPrice: i.unitPriceSnapshot,
        appliedTierMinQty: i.appliedTierMinQty,
        lineTotal: i.lineTotal,
        vendorStoreName: i.vendorStoreNameSnapshot,
      })),
      vendorOrders:
        vendorSubOrders.length > 0
          ? vendorSubOrders.map((vo) => ({
              subOrderNumber: vo.subOrderNumber,
              vendorStoreName: vo.vendorStoreNameSnapshot,
              status: vo.status,
              subtotal: vo.subtotal,
              shippingFee: vo.shippingFee,
              totalAmount: vo.totalAmount,
              estimatedDeliveryTextAr: vo.estimatedDeliveryTextAr,
              itemsCount: vo.items.reduce((s, li) => s + li.quantity, 0),
            }))
          : undefined,
      customerAttachmentUrl: order.customerAttachmentUrl,
      subtotal: order.subtotal,
      discountTotal: order.discountTotal,
      shippingFee: order.shippingFee,
      grandTotal: order.grandTotal,
      currency: order.currency,
      statusHistory: order.statusHistory.map((h) => ({
        status: h.status,
        note: h.note,
        changedAt: h.changedAt.toISOString(),
      })),
      createdAt: (timestamps.createdAt ?? new Date()).toISOString(),
    };
  }

  // ==================== ADMIN ORDERS, INVENTORY & CRM ====================

  async listAdminOrders(params: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
  }) {
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(50, Math.max(1, params.limit ?? 25));
    const filter: FilterQuery<OrderDocument> = {};

    if (params.status && params.status !== 'all') {
      filter.orderStatus = params.status;
    }
    if (params.search && params.search.trim().length > 0) {
      const rx = new RegExp(params.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { orderNumber: rx },
        { 'customer.phone': rx },
        { 'customer.name': rx },
      ];
    }

    const [docs, total] = await Promise.all([
      this.orderModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.orderModel.countDocuments(filter).exec(),
    ]);

    return {
      items: docs.map((d) => this.toAdminOrderDto(d)),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getAdminOrder(id: string): Promise<AdminOrderDto> {
    const doc = await this.orderModel.findById(id).exec();
    if (!doc) {
      throw new AppException('NOT_FOUND', 'الطلب غير موجود', HttpStatus.NOT_FOUND);
    }
    return this.toAdminOrderDto(doc);
  }

  async updateOrderStatus(
    id: string,
    nextStatus: OrderStatus,
    actor: { id: string; role: string },
    note?: string,
    reason?: string,
  ): Promise<AdminOrderDto> {
    const order = await this.orderModel.findById(id).exec();
    if (!order) {
      throw new AppException('NOT_FOUND', 'الطلب غير موجود', HttpStatus.NOT_FOUND);
    }

    const prevStatus = order.orderStatus;
    if (!isValidOrderTransition(prevStatus, nextStatus)) {
      throw new AppException(
        'INVALID_STATUS_TRANSITION',
        `لا يمكن تحويل حالة الطلب من ${prevStatus} إلى ${nextStatus}`,
        HttpStatus.BAD_REQUEST,
      );
    }

    order.orderStatus = nextStatus;
    if (reason) order.cancellationOrReturnReason = reason;
    if (nextStatus === 'delivered') {
      order.deliveredAt = new Date();
      order.paymentStatus = 'paid';
    }

    order.statusHistory.push({
      status: nextStatus,
      note,
      reason,
      changedBy: new Types.ObjectId(actor.id),
      changedAt: new Date(),
    });

    await order.save();

    // Restore inventory on cancel or return (respecting VendorOrder.stockRestored guard!)
    if (nextStatus === 'cancelled' || nextStatus === 'returned') {
      const moveReason: InventoryMovementReason =
        nextStatus === 'cancelled' ? 'order_cancelled' : 'order_returned';

      // Collect vendorIds whose sub-order already restored stock so we NEVER double-restore
      const alreadyRestoredVendorIds = new Set<string>();
      if (this.vendorOrderModel && order.isMultiVendor) {
        const subOrders = await this.vendorOrderModel.find({ parentOrderId: order._id }).exec();
        for (const sub of subOrders) {
          if (sub.stockRestored) {
            alreadyRestoredVendorIds.add(sub.vendorId.toString());
          } else {
            sub.status = nextStatus;
            sub.stockRestored = true;
            if (reason) sub.cancellationOrReturnReason = reason;
            sub.statusHistory.push({
              status: nextStatus,
              note: note || 'تم التحديث من إدارة المنصة',
              reason,
              changedBy: new Types.ObjectId(actor.id),
              changedAt: new Date(),
            });
            await sub.save();
          }
        }
      }

      for (const item of order.items) {
        if (
          item.ownerType === 'vendor' &&
          item.vendorId &&
          alreadyRestoredVendorIds.has(item.vendorId.toString())
        ) {
          continue; // Stock already restored when that vendor's sub-order was cancelled
        }
        if (item.itemType === 'product' && item.productId) {
          let stockAfter = 0;
          if (item.variantId) {
            const updated = await this.productModel
              .findOneAndUpdate(
                { _id: item.productId, 'variants._id': new Types.ObjectId(item.variantId) },
                { $inc: { 'variants.$.stockQuantity': item.quantity, stockQuantity: item.quantity } },
                { new: true },
              )
              .exec();
            stockAfter =
              updated?.variants.find((v) => v._id?.toString() === item.variantId)
                ?.stockQuantity ?? 0;
          } else {
            const updated = await this.productModel
              .findOneAndUpdate(
                { _id: item.productId },
                { $inc: { stockQuantity: item.quantity } },
                { new: true },
              )
              .exec();
            stockAfter = updated?.stockQuantity ?? 0;
          }

          await this.movementModel.create({
            productId: item.productId,
            variantId: item.variantId,
            sku: item.sku,
            productNameAr: item.nameSnapshotAr,
            quantityChange: item.quantity,
            stockAfter,
            reason: moveReason,
            referenceType: 'order',
            referenceId: order.orderNumber,
            note: reason || `استرجاع مخزون للطلب ${order.orderNumber}`,
            performedBy: new Types.ObjectId(actor.id),
          });
        }
      }
    }

    // Recompute customer profile stats
    await this.recomputeCustomerStats(order.customer.phone);

    // Record AuditLog
    await this.auditModel.create({
      actorId: new Types.ObjectId(actor.id),
      actorRole: actor.role,
      action: 'order.status_changed',
      entityType: 'order',
      entityId: order._id.toString(),
      before: { orderStatus: prevStatus },
      after: { orderStatus: nextStatus, reason },
    });

    // Notify customer in real time + persist in their notifications inbox
    const statusArMap: Record<OrderStatus, string> = {
      pending_confirmation: 'بانتظار التأكيد',
      confirmed: 'تم تأكيد الطلب',
      preparing: 'جاري تجهيز طلبك',
      ready_for_dispatch: 'طلبك جاهز للشحن',
      out_for_delivery: 'طلبك خرج مع المندوب للتوصيل',
      delivered: 'تم تسليم طلبك بنجاح',
      cancelled: 'تم إلغاء الطلب',
      returned: 'مرتجع / تعذر التسليم',
    };
    try {
      await this.realtimeService.notifyCustomerByUserOrPhone({
        userId: order.userId?.toString(),
        phone: order.customer.phone,
        type: 'order_status',
        title: `تحديث حالة الطلب #${order.orderNumber}`,
        body: statusArMap[nextStatus] || nextStatus,
        route: `/track?order=${encodeURIComponent(order.orderNumber)}`,
        data: { orderNumber: order.orderNumber, status: nextStatus },
      });
    } catch {
      // non-blocking
    }

    return this.toAdminOrderDto(order);
  }

  async updateOrderPayment(
    id: string,
    paymentStatus: PaymentStatus,
    actor: { id: string; role: string },
  ) {
    const order = await this.orderModel.findById(id).exec();
    if (!order) throw new AppException('NOT_FOUND', 'الطلب غير موجود', HttpStatus.NOT_FOUND);
    const before = order.paymentStatus;
    order.paymentStatus = paymentStatus;
    await order.save();
    await this.auditModel.create({
      actorId: new Types.ObjectId(actor.id),
      actorRole: actor.role,
      action: 'order.payment_updated',
      entityType: 'order',
      entityId: order._id.toString(),
      before: { paymentStatus: before },
      after: { paymentStatus },
    });

    const payArMap: Record<PaymentStatus, string> = {
      pending: 'الدفع قيد الانتظار (عند الاستلام)',
      paid: 'تم تأكيد استلام الدفع بنجاح',
      failed: 'تعذر إتمام الدفع',
      refunded: 'تم استرداد المبلغ بنجاح',
    };
    try {
      await this.realtimeService.notifyCustomerByUserOrPhone({
        userId: order.userId?.toString(),
        phone: order.customer.phone,
        type: 'order_status',
        title: `تحديث حالة الدفع للطلب #${order.orderNumber}`,
        body: payArMap[paymentStatus] || paymentStatus,
        route: `/track?order=${encodeURIComponent(order.orderNumber)}`,
        data: { orderNumber: order.orderNumber, paymentStatus },
      });
    } catch {
      // non-blocking
    }
    return this.toAdminOrderDto(order);
  }

  async updateOrderCosts(
    id: string,
    costs: { actualCourierCost?: number; packagingCost?: number },
    actor: { id: string; role: string },
  ) {
    const order = await this.orderModel.findById(id).exec();
    if (!order) throw new AppException('NOT_FOUND', 'الطلب غير موجود', HttpStatus.NOT_FOUND);
    const before = {
      actualCourierCost: order.actualCourierCost,
      packagingCost: order.packagingCost,
    };
    if (costs.actualCourierCost !== undefined) order.actualCourierCost = costs.actualCourierCost;
    if (costs.packagingCost !== undefined) order.packagingCost = costs.packagingCost;
    await order.save();
    await this.auditModel.create({
      actorId: new Types.ObjectId(actor.id),
      actorRole: actor.role,
      action: 'order.costs_updated',
      entityType: 'order',
      entityId: order._id.toString(),
      before,
      after: {
        actualCourierCost: order.actualCourierCost,
        packagingCost: order.packagingCost,
      },
    });
    return this.toAdminOrderDto(order);
  }

  async updateOrderNotes(id: string, internalNotes: string) {
    const order = await this.orderModel
      .findByIdAndUpdate(id, { $set: { internalNotes } }, { new: true })
      .exec();
    if (!order) throw new AppException('NOT_FOUND', 'الطلب غير موجود', HttpStatus.NOT_FOUND);
    return this.toAdminOrderDto(order);
  }

  // ==================== INVENTORY LEDGER ====================

  async adjustInventory(
    input: {
      productId: string;
      variantId?: string;
      quantityChange: number;
      reason: 'manual_restock' | 'manual_adjustment' | 'damaged';
      note?: string;
    },
    actor: { id: string; role: string },
  ) {
    const product = await this.productModel.findById(input.productId).exec();
    if (!product) {
      throw new AppException('NOT_FOUND', 'المنتج غير موجود', HttpStatus.NOT_FOUND);
    }

    const currentStock = product.stockQuantity;
    const nextStock = currentStock + input.quantityChange;
    if (nextStock < 0) {
      throw new AppException(
        'VALIDATION_ERROR',
        'لا يمكن أن يصبح المخزون أقل من صفر',
        HttpStatus.BAD_REQUEST,
      );
    }

    product.stockQuantity = nextStock;
    await product.save();

    const movement = await this.movementModel.create({
      productId: product._id,
      variantId: input.variantId,
      sku: product.sku,
      productNameAr: product.name.ar,
      quantityChange: input.quantityChange,
      stockAfter: nextStock,
      reason: input.reason,
      referenceType: 'manual',
      note: input.note,
      performedBy: new Types.ObjectId(actor.id),
    });

    await this.auditModel.create({
      actorId: new Types.ObjectId(actor.id),
      actorRole: actor.role,
      action: 'inventory.adjusted',
      entityType: 'product',
      entityId: product._id.toString(),
      before: { stockQuantity: currentStock },
      after: { stockQuantity: nextStock, reason: input.reason },
    });

    return movement;
  }

  async listInventoryMovements(limit = 50) {
    return this.movementModel
      .find()
      .sort({ createdAt: -1 })
      .limit(Math.min(100, limit))
      .lean()
      .exec();
  }

  // ==================== CUSTOMER CRM ====================

  async listCustomers(search?: string, risk?: string): Promise<AdminCustomerProfileDto[]> {
    const filter: FilterQuery<CustomerProfileDocument> = {};
    if (risk && ['normal', 'watch', 'high_risk'].includes(risk)) {
      filter.codRiskLevel = risk;
    }
    if (search && search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { phone: rx }];
    }

    const docs = await this.customerModel
      .find(filter)
      .sort({ 'stats.lastOrderAt': -1, createdAt: -1 })
      .limit(100)
      .exec();

    return docs.map((c) => {
      const { refusalRatePct } = computeCodRisk(
        c.stats.totalOrders,
        c.stats.returnedOrders,
        c.stats.cancelledOrders,
      );
      return {
        id: c._id.toString(),
        phone: c.phone,
        name: c.name,
        email: c.email,
        lastGovernorate: c.lastGovernorate,
        lastArea: c.lastArea,
        stats: {
          ...c.stats,
          lastOrderAt: c.stats.lastOrderAt?.toISOString(),
        },
        codRiskLevel: c.codRiskLevel,
        refusalRatePct,
        internalNotes: c.internalNotes,
      };
    });
  }

  async getCustomerDetail(id: string) {
    const customer = await this.customerModel.findById(id).exec();
    if (!customer) {
      throw new AppException('NOT_FOUND', 'العميل غير موجود', HttpStatus.NOT_FOUND);
    }
    const orders = await this.orderModel
      .find({ 'customer.phone': customer.phone })
      .sort({ createdAt: -1 })
      .limit(50)
      .exec();

    const { refusalRatePct } = computeCodRisk(
      customer.stats.totalOrders,
      customer.stats.returnedOrders,
      customer.stats.cancelledOrders,
    );

    return {
      customer: {
        id: customer._id.toString(),
        phone: customer.phone,
        name: customer.name,
        email: customer.email,
        lastGovernorate: customer.lastGovernorate,
        lastArea: customer.lastArea,
        stats: {
          ...customer.stats,
          lastOrderAt: customer.stats.lastOrderAt?.toISOString(),
        },
        codRiskLevel: customer.codRiskLevel,
        refusalRatePct,
        internalNotes: customer.internalNotes,
      },
      orders: orders.map((o) => this.toAdminOrderDto(o)),
    };
  }

  async updateCustomerNotes(id: string, internalNotes: string) {
    const doc = await this.customerModel
      .findByIdAndUpdate(id, { $set: { internalNotes } }, { new: true })
      .exec();
    if (!doc) throw new AppException('NOT_FOUND', 'العميل غير موجود', HttpStatus.NOT_FOUND);
    return { id: doc._id.toString(), internalNotes: doc.internalNotes };
  }

  async listAuditLogs(limit = 50) {
    return this.auditModel
      .find()
      .sort({ createdAt: -1 })
      .limit(Math.min(100, limit))
      .lean()
      .exec();
  }

  // ==================== ADMIN COUPONS CRUD ====================

  async listCoupons() {
    const docs = await this.couponModel.find().sort({ createdAt: -1 }).exec();
    return docs.map((c) => ({
      id: c._id.toString(),
      code: c.code,
      discountType: c.discountType,
      discountValue: c.discountValue,
      minimumOrderValue: c.minimumOrderValue,
      usageLimit: c.usageLimit,
      usageCount: c.usageCount,
      expiresAt: c.expiresAt?.toISOString(),
      isActive: c.isActive,
    }));
  }

  async createCoupon(data: {
    code: string;
    discountType: 'fixed' | 'percentage';
    discountValue: number;
    minimumOrderValue: number;
    usageLimit: number;
    expiresAt?: string;
    isActive: boolean;
  }) {
    try {
      const doc = await this.couponModel.create({
        ...data,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : undefined,
      });
      return {
        id: doc._id.toString(),
        code: doc.code,
        discountType: doc.discountType,
        discountValue: doc.discountValue,
        minimumOrderValue: doc.minimumOrderValue,
        usageLimit: doc.usageLimit,
        usageCount: doc.usageCount,
        expiresAt: doc.expiresAt?.toISOString(),
        isActive: doc.isActive,
      };
    } catch (err: unknown) {
      if ((err as { code?: number })?.code === 11000) {
        throw new AppException('VALIDATION_ERROR', 'كود الخصم موجود بالفعل', HttpStatus.CONFLICT);
      }
      throw err;
    }
  }

  async toggleCoupon(id: string, isActive: boolean) {
    const doc = await this.couponModel
      .findByIdAndUpdate(id, { $set: { isActive } }, { new: true })
      .exec();
    if (!doc) throw new AppException('NOT_FOUND', 'الكوبون غير موجود', HttpStatus.NOT_FOUND);
    return { id: doc._id.toString(), isActive: doc.isActive };
  }

  async deleteCoupon(id: string) {
    const deleted = await this.couponModel.findByIdAndDelete(id).exec();
    if (!deleted) throw new AppException('NOT_FOUND', 'الكوبون غير موجود', HttpStatus.NOT_FOUND);
    return { deleted: true, id };
  }

  // ==================== HELPERS ====================

  private async getDeliveryZoneOrThrow(governorate: CanalGovernorate) {
    const settings = await this.settingsModel.findOne({ singletonKey: 'default' }).exec();
    const configured = settings?.deliveryZones.find(
      (z) => z.governorate === governorate && z.isActive,
    );
    if (configured) {
      return configured;
    }

    // Smart nationwide Egypt shipping defaults for all 27 governorates
    const lowerEgyptFast = new Set<string>([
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
    ]);
    const isFastZone = lowerEgyptFast.has(governorate);
    return {
      governorate,
      areas: [],
      customerShippingFee: isFastZone ? 55 : 75,
      estimatedCourierCost: isFastZone ? 60 : 80,
      estimatedDeliveryTextAr: isFastZone
        ? 'خلال 1 إلى 3 أيام عمل'
        : 'خلال 2 إلى 4 أيام عمل',
      isActive: true,
    };
  }

  private async recomputeCustomerStats(phone: string) {
    const orders = await this.orderModel.find({ 'customer.phone': phone }).exec();
    const totalOrders = orders.length;
    let deliveredOrders = 0;
    let cancelledOrders = 0;
    let returnedOrders = 0;
    let totalDeliveredSpend = 0;

    for (const o of orders) {
      if (o.orderStatus === 'delivered') {
        deliveredOrders += 1;
        totalDeliveredSpend += o.grandTotal;
      } else if (o.orderStatus === 'cancelled') {
        cancelledOrders += 1;
      } else if (o.orderStatus === 'returned') {
        returnedOrders += 1;
      }
    }

    const { codRiskLevel } = computeCodRisk(
      totalOrders,
      returnedOrders,
      cancelledOrders,
    );

    await this.customerModel.updateOne(
      { phone },
      {
        $set: {
          'stats.totalOrders': totalOrders,
          'stats.deliveredOrders': deliveredOrders,
          'stats.cancelledOrders': cancelledOrders,
          'stats.returnedOrders': returnedOrders,
          'stats.totalDeliveredSpend': totalDeliveredSpend,
          codRiskLevel,
        },
      },
    );
  }

  private toAdminOrderDto(doc: OrderDocument): AdminOrderDto {
    const timestamps = doc as unknown as { createdAt?: Date };
    return {
      id: doc._id.toString(),
      orderNumber: doc.orderNumber,
      customer: doc.customer,
      deliveryAddress: doc.deliveryAddress,
      items: doc.items.map((i) => ({
        itemType: i.itemType,
        productId: i.productId?.toString(),
        variantId: i.variantId,
        bundleId: i.bundleId?.toString(),
        sku: i.sku,
        nameSnapshotAr: i.nameSnapshotAr,
        nameSnapshotEn: i.nameSnapshotEn,
        variantLabelSnapshot: i.variantLabelSnapshot,
        imageSnapshot: i.imageSnapshot,
        unitPriceSnapshot: i.unitPriceSnapshot,
        unitCostSnapshot: i.unitCostSnapshot,
        quantity: i.quantity,
        lineTotal: i.lineTotal,
        lineCostTotal: i.lineCostTotal,
      })),
      subtotal: doc.subtotal,
      bundleDiscount: doc.bundleDiscount ?? 0,
      discountTotal: doc.discountTotal,
      shippingFee: doc.shippingFee,
      actualCourierCost: doc.actualCourierCost,
      packagingCost: doc.packagingCost,
      grandTotal: doc.grandTotal,
      totalCogs: doc.totalCogs,
      giftWrap: doc.giftWrap ?? false,
      giftRecipientName: doc.giftRecipientName,
      giftCardMessage: doc.giftCardMessage,
      giftCardTheme: doc.giftCardTheme,
      paymentMethod: doc.paymentMethod,
      paymentStatus: doc.paymentStatus,
      paymentProofUrl: doc.paymentProofUrl,
      paymentReference: doc.paymentReference,
      orderStatus: doc.orderStatus,
      statusHistory: doc.statusHistory.map((h) => ({
        status: h.status,
        note: h.note,
        reason: h.reason,
        changedAt: h.changedAt.toISOString(),
      })),
      cancellationOrReturnReason: doc.cancellationOrReturnReason,
      customerNotes: doc.customerNotes,
      customerAttachmentUrl: doc.customerAttachmentUrl,
      internalNotes: doc.internalNotes,
      source: doc.source,
      deliveredAt: doc.deliveredAt?.toISOString(),
      createdAt: (timestamps.createdAt ?? new Date()).toISOString(),
    };
  }
}
