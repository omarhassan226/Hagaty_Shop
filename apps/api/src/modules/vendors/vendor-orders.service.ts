import { HttpStatus, Injectable, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import type { OrderStatus, VendorOrderDto } from '@hagaty/shared-types';
import { AppException } from '../../common/filters/http-exception.filter';
import { VendorOrder, VendorOrderDocument } from '../../schemas/vendor-order.schema';
import { Order, OrderDocument } from '../../schemas/order.schema';
import { Product, ProductDocument } from '../../schemas/product.schema';
import {
  InventoryMovement,
  InventoryMovementDocument,
  InventoryMovementReason,
} from '../../schemas/inventory-movement.schema';
import { AuditLog, AuditLogDocument } from '../../schemas/audit-log.schema';
import { RealtimeService } from '../realtime/realtime.service';
import { isValidOrderTransition } from '../orders/orders.utils';

@Injectable()
export class VendorOrdersService {
  constructor(
    @InjectModel(VendorOrder.name)
    private readonly vendorOrderModel: Model<VendorOrderDocument>,
    @InjectModel(Order.name)
    private readonly orderModel: Model<OrderDocument>,
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    @InjectModel(InventoryMovement.name)
    private readonly movementModel: Model<InventoryMovementDocument>,
    @InjectModel(AuditLog.name)
    private readonly auditModel: Model<AuditLogDocument>,
    @Optional() private readonly realtimeService?: RealtimeService,
  ) {}

  async listVendorOrders(vendorId: string, status?: string): Promise<VendorOrderDto[]> {
    const filter: FilterQuery<VendorOrderDocument> = {
      vendorId: new Types.ObjectId(vendorId),
    };
    if (status && status !== 'all') {
      filter.status = status;
    }

    const docs = await this.vendorOrderModel
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(150)
      .exec();

    return docs.map((d) => this.toVendorOrderDto(d));
  }

  async updateVendorOrderStatus(
    vendorId: string,
    actorUserId: string,
    vendorOrderId: string,
    input: { status: OrderStatus; note?: string; reason?: string },
  ): Promise<VendorOrderDto> {
    if (!Types.ObjectId.isValid(vendorOrderId)) {
      throw new AppException('NOT_FOUND', 'الطلب غير موجود', HttpStatus.NOT_FOUND);
    }

    // Strict Tenant Isolation: vendor can ONLY update their own sub-order
    const subOrder = await this.vendorOrderModel
      .findOne({
        _id: new Types.ObjectId(vendorOrderId),
        vendorId: new Types.ObjectId(vendorId),
      })
      .exec();

    if (!subOrder) {
      throw new AppException(
        'FORBIDDEN',
        'الطلب غير موجود أو غير مصرح لك بتحديثه',
        HttpStatus.FORBIDDEN,
      );
    }

    const prevStatus = subOrder.status;
    if (!isValidOrderTransition(prevStatus, input.status)) {
      throw new AppException(
        'INVALID_STATUS_TRANSITION',
        `لا يمكن تحويل حالة الطلب من ${prevStatus} إلى ${input.status}`,
        HttpStatus.BAD_REQUEST,
      );
    }

    subOrder.status = input.status;
    if (input.reason) subOrder.cancellationOrReturnReason = input.reason;
    if (input.status === 'delivered') {
      subOrder.deliveredAt = new Date();
    }

    subOrder.statusHistory.push({
      status: input.status,
      note: input.note,
      reason: input.reason,
      changedBy: new Types.ObjectId(actorUserId),
      changedAt: new Date(),
    });

    // Partial cancellation / return stock restore with idempotent guard (stockRestored)
    const shouldRestoreStock =
      (input.status === 'cancelled' || input.status === 'returned') && !subOrder.stockRestored;

    if (shouldRestoreStock) {
      subOrder.stockRestored = true;
    }

    await subOrder.save();

    if (shouldRestoreStock) {
      const moveReason: InventoryMovementReason =
        input.status === 'cancelled' ? 'order_cancelled' : 'order_returned';
      for (const item of subOrder.items) {
        if (item.itemType === 'product' && item.productId) {
          let stockAfter = 0;
          if (item.variantId) {
            const updated = await this.productModel
              .findOneAndUpdate(
                { _id: item.productId, 'variants._id': new Types.ObjectId(item.variantId) },
                {
                  $inc: {
                    'variants.$.stockQuantity': item.quantity,
                    stockQuantity: item.quantity,
                  },
                },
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
            referenceId: subOrder.subOrderNumber,
            note: input.reason || `استرجاع مخزون لطلب التاجر ${subOrder.subOrderNumber}`,
            performedBy: new Types.ObjectId(actorUserId),
          });
        }
      }
    }

    // Sync parent Order status if ALL sub-orders are now terminal (all cancelled or all delivered)
    await this.syncParentOrderStatusIfUniform(subOrder.parentOrderId);

    await this.auditModel.create({
      actorId: new Types.ObjectId(actorUserId),
      actorRole: 'vendor',
      action: 'vendor.order_status_changed',
      entityType: 'vendor_order',
      entityId: subOrder._id.toString(),
      before: { status: prevStatus },
      after: { status: input.status, reason: input.reason },
    });

    if (this.realtimeService) {
      const statusArMap: Record<OrderStatus, string> = {
        pending_confirmation: 'بانتظار التأكيد',
        confirmed: 'تم تأكيد الطلب من التاجر',
        preparing: 'جاري تجهيز طلبك لدى التاجر',
        ready_for_dispatch: 'طلبك جاهز للشحن',
        out_for_delivery: 'طلبك في الطريق للتوصيل',
        delivered: 'تم تسليم طلبك بنجاح',
        cancelled: 'تم إلغاء جزء الطلب الخاص بهذا المتجر',
        returned: 'تم تسجيل مرتجع لطلب هذا المتجر',
      };
      try {
        await this.realtimeService.notifyCustomerByUserOrPhone({
          phone: subOrder.customerSnapshot.phone,
          type: 'order_status',
          title: `تحديث طلب ${subOrder.vendorStoreNameSnapshot} (#${subOrder.subOrderNumber})`,
          body: statusArMap[input.status] || input.status,
          route: `/track?order=${encodeURIComponent(subOrder.parentOrderNumber)}`,
          data: {
            orderNumber: subOrder.parentOrderNumber,
            subOrderNumber: subOrder.subOrderNumber,
            status: input.status,
          },
        });
      } catch {
        // non-blocking
      }
    }

    return this.toVendorOrderDto(subOrder);
  }

  private async syncParentOrderStatusIfUniform(parentOrderId: Types.ObjectId) {
    const parent = await this.orderModel.findById(parentOrderId).exec();
    if (!parent) return;

    // Only auto-sync parent if parent has NO platform items (pure vendor items)
    const hasPlatformItems = parent.items.some((i) => i.ownerType !== 'vendor');
    if (hasPlatformItems) return;

    const siblings = await this.vendorOrderModel.find({ parentOrderId }).exec();
    if (siblings.length === 0) return;

    const allCancelled = siblings.every((s) => s.status === 'cancelled');
    const allDelivered = siblings.every((s) => s.status === 'delivered');

    if (allCancelled && parent.orderStatus !== 'cancelled') {
      parent.orderStatus = 'cancelled';
      parent.statusHistory.push({
        status: 'cancelled',
        note: 'تم إلغاء جميع الطلبات الفرعية للتجار',
        changedAt: new Date(),
      });
      await parent.save();
    } else if (allDelivered && parent.orderStatus !== 'delivered') {
      parent.orderStatus = 'delivered';
      parent.deliveredAt = new Date();
      parent.paymentStatus = 'paid';
      parent.statusHistory.push({
        status: 'delivered',
        note: 'تم تسليم جميع الطلبات الفرعية بنجاح',
        changedAt: new Date(),
      });
      await parent.save();
    }
  }

  /**
   * Data Minimization: exposes ONLY customer name, phone, delivery address,
   * and this vendor's own items (never customer email, CRM stats, or other vendors' items).
   */
  private toVendorOrderDto(doc: VendorOrderDocument): VendorOrderDto {
    const ts = doc as unknown as { createdAt?: Date };
    return {
      id: doc._id.toString(),
      parentOrderId: doc.parentOrderId.toString(),
      parentOrderNumber: doc.parentOrderNumber,
      subOrderNumber: doc.subOrderNumber,
      vendorId: doc.vendorId.toString(),
      vendorStoreName: doc.vendorStoreNameSnapshot,
      customer: {
        name: doc.customerSnapshot.name,
        phone: doc.customerSnapshot.phone,
      },
      deliveryAddress: {
        governorate: doc.deliveryAddressSnapshot.governorate,
        area: doc.deliveryAddressSnapshot.area,
        street: doc.deliveryAddressSnapshot.street,
        building: doc.deliveryAddressSnapshot.building,
        floor: doc.deliveryAddressSnapshot.floor,
        apartment: doc.deliveryAddressSnapshot.apartment,
        landmark: doc.deliveryAddressSnapshot.landmark,
        deliveryNotes: doc.deliveryAddressSnapshot.deliveryNotes,
      },
      items: doc.items.map((i) => ({
        sku: i.sku,
        nameSnapshotAr: i.nameSnapshotAr,
        nameSnapshotEn: i.nameSnapshotEn,
        variantLabelSnapshot: i.variantLabelSnapshot,
        imageSnapshot: i.imageSnapshot,
        unitPriceSnapshot: i.unitPriceSnapshot,
        appliedTierMinQty: i.appliedTierMinQty,
        quantity: i.quantity,
        lineTotal: i.lineTotal,
      })),
      subtotal: doc.subtotal,
      shippingFee: doc.shippingFee,
      shippingResponsibility: doc.shippingResponsibility,
      estimatedDeliveryTextAr: doc.estimatedDeliveryTextAr,
      totalAmount: doc.totalAmount,
      status: doc.status,
      statusHistory: doc.statusHistory.map((h) => ({
        status: h.status,
        note: h.note,
        reason: h.reason,
        changedAt: h.changedAt.toISOString(),
      })),
      cancellationOrReturnReason: doc.cancellationOrReturnReason,
      deliveredAt: doc.deliveredAt?.toISOString(),
      createdAt: (ts.createdAt ?? new Date()).toISOString(),
    };
  }
}
