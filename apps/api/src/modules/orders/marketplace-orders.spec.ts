import { describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
import { vendorUpdateOrderStatusSchema } from '@hagaty/validation';
import { OrdersService } from './orders.service';
import { VendorOrdersService } from '../vendors/vendor-orders.service';

describe('Phase 3 Multi-Vendor Split Orders, Tiered Pricing, Shipping Snapshots & Partial Cancel', () => {
  it('blocks privilege escalation fields in vendorUpdateOrderStatusSchema (.strict())', () => {
    const malicious = vendorUpdateOrderStatusSchema.safeParse({
      status: 'confirmed',
      vendorId: new Types.ObjectId().toString(),
      stockRestored: true,
    });
    expect(malicious.success).toBe(false);

    const valid = vendorUpdateOrderStatusSchema.safeParse({
      status: 'confirmed',
      note: 'جاري التجهيز',
    });
    expect(valid.success).toBe(true);
  });

  it('calculates server-side wholesale tiered pricing and per-vendor shipping breakdown in quoteCheckout', async () => {
    const vendorAId = new Types.ObjectId();
    const vendorBId = new Types.ObjectId();
    const prodAId = new Types.ObjectId();
    const prodBId = new Types.ObjectId();

    const productsMap = new Map<string, Record<string, unknown>>([
      [
        prodAId.toString(),
        {
          _id: prodAId,
          name: { ar: 'منتج جملة أ' },
          sku: 'VA-1',
          ownerType: 'vendor',
          vendorId: vendorAId,
          approvalStatus: 'approved',
          status: 'published',
          hasVariants: false,
          variants: [],
          basePrice: 100,
          pricingTiers: [{ minQty: 6, unitPrice: 80 }],
          stockQuantity: 50,
          images: [],
        },
      ],
      [
        prodBId.toString(),
        {
          _id: prodBId,
          name: { ar: 'منتج ب' },
          sku: 'VB-1',
          ownerType: 'vendor',
          vendorId: vendorBId,
          approvalStatus: 'approved',
          status: 'published',
          hasVariants: false,
          variants: [],
          basePrice: 200,
          pricingTiers: [],
          stockQuantity: 30,
          images: [],
        },
      ],
    ]);

    const vendorsMap = new Map<string, Record<string, unknown>>([
      [
        vendorAId.toString(),
        {
          _id: vendorAId,
          storeName: { ar: 'متجر أ' },
          slug: 'store-a',
          approvalStatus: 'approved',
          storeStatus: 'active',
          shippingPolicy: {
            mode: 'vendor_managed',
            customShippingFee: 40,
            estimatedDeliveryTextAr: 'خلال 24 ساعة',
          },
        },
      ],
      [
        vendorBId.toString(),
        {
          _id: vendorBId,
          storeName: { ar: 'متجر ب' },
          slug: 'store-b',
          approvalStatus: 'approved',
          storeStatus: 'active',
          shippingPolicy: {
            mode: 'vendor_managed',
            customShippingFee: 65,
            estimatedDeliveryTextAr: 'خلال 2-3 أيام',
          },
        },
      ],
    ]);

    const service = new OrdersService(
      {
        findOne: vi.fn((q: { _id: string }) => ({
          exec: vi.fn().mockResolvedValue(productsMap.get(String(q._id)) ?? null),
        })),
      } as never,
      {} as never,
      {
        findOne: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue({
            freeShippingThresholdEgp: 450,
            deliveryZones: [
              {
                governorate: 'Cairo',
                isActive: true,
                customerShippingFee: 50,
                estimatedCourierCost: 40,
                estimatedDeliveryTextAr: 'خلال 48 ساعة',
                areas: ['مدينة نصر'],
              },
            ],
          }),
        }),
      } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      undefined,
      {
        findOne: vi.fn((q: { _id: Types.ObjectId }) => ({
          exec: vi.fn().mockResolvedValue(vendorsMap.get(String(q._id)) ?? null),
        })),
        find: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue(Array.from(vendorsMap.values())),
        }),
      } as never,
      {} as never,
    );

    const quote = await service.quoteCheckout(
      [
        { itemType: 'product', productId: prodAId.toString(), quantity: 6 }, // Wholesale tier: 6 * 80 = 480
        { itemType: 'product', productId: prodBId.toString(), quantity: 1 }, // Retail: 1 * 200 = 200
      ],
      'Cairo',
    );

    expect(quote.items[0].unitPrice).toBe(80);
    expect(quote.items[0].appliedTierMinQty).toBe(6);
    expect(quote.items[1].unitPrice).toBe(200);
    expect(quote.subtotal).toBe(680);
    // Independent vendor shipping fees: 40 + 65 = 105
    expect(quote.shippingFee).toBe(105);
    expect(quote.shippingBreakdown).toHaveLength(2);
    expect(quote.shippingBreakdown?.map((b) => b.shippingFee)).toEqual([40, 65]);
  });

  it('splits a multi-vendor checkout into 1 Parent Order + 2 VendorOrders with shippingSnapshot', async () => {
    const vendorAId = new Types.ObjectId();
    const vendorBId = new Types.ObjectId();
    const prodAId = new Types.ObjectId();
    const prodBId = new Types.ObjectId();
    const parentOrderId = new Types.ObjectId();

    const productsMap = new Map<string, Record<string, unknown>>([
      [
        prodAId.toString(),
        {
          _id: prodAId,
          name: { ar: 'منتج أ' },
          sku: 'VA-1',
          ownerType: 'vendor',
          vendorId: vendorAId,
          approvalStatus: 'approved',
          status: 'published',
          hasVariants: false,
          variants: [],
          basePrice: 120,
          costPrice: 0,
          pricingTiers: [{ minQty: 5, unitPrice: 90 }],
          stockQuantity: 40,
          images: [],
        },
      ],
      [
        prodBId.toString(),
        {
          _id: prodBId,
          name: { ar: 'منتج ب' },
          sku: 'VB-1',
          ownerType: 'vendor',
          vendorId: vendorBId,
          approvalStatus: 'approved',
          status: 'published',
          hasVariants: false,
          variants: [],
          basePrice: 150,
          costPrice: 0,
          pricingTiers: [],
          stockQuantity: 20,
          images: [],
        },
      ],
    ]);

    const vendorsMap = new Map<string, Record<string, unknown>>([
      [
        vendorAId.toString(),
        {
          _id: vendorAId,
          storeName: { ar: 'متجر أ' },
          slug: 'store-a',
          approvalStatus: 'approved',
          storeStatus: 'active',
          shippingPolicy: {
            mode: 'vendor_managed',
            customShippingFee: 45,
            estimatedDeliveryTextAr: '1-2 يوم',
          },
        },
      ],
      [
        vendorBId.toString(),
        {
          _id: vendorBId,
          storeName: { ar: 'متجر ب' },
          slug: 'store-b',
          approvalStatus: 'approved',
          storeStatus: 'active',
          shippingPolicy: {
            mode: 'vendor_managed',
            customShippingFee: 60,
            estimatedDeliveryTextAr: '2-3 أيام',
          },
        },
      ],
    ]);

    const orderCreate = vi.fn(async (doc: Record<string, unknown>) => ({
      _id: parentOrderId,
      ...doc,
    }));
    const vendorOrderInsertMany = vi.fn().mockResolvedValue([]);

    const service = new OrdersService(
      {
        findOne: vi.fn((q: { _id: string }) => ({
          select: () => ({
            exec: vi.fn().mockResolvedValue(productsMap.get(String(q._id)) ?? null),
          }),
          exec: vi.fn().mockResolvedValue(productsMap.get(String(q._id)) ?? null),
        })),
        findOneAndUpdate: vi.fn((q: { _id: Types.ObjectId }) => ({
          exec: vi.fn().mockResolvedValue({
            ...(productsMap.get(String(q._id)) ?? {}),
            stockQuantity: 10,
          }),
        })),
        updateOne: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue({}) }),
      } as never,
      {} as never,
      {
        findOne: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue({
            freeShippingThresholdEgp: 450,
            defaultPackagingCost: 15,
            deliveryZones: [
              {
                governorate: 'Cairo',
                isActive: true,
                customerShippingFee: 50,
                estimatedCourierCost: 40,
                estimatedDeliveryTextAr: '48 ساعة',
                areas: ['مدينة نصر'],
              },
            ],
          }),
        }),
      } as never,
      { create: orderCreate } as never,
      {
        findOneAndUpdate: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue({ _id: new Types.ObjectId() }),
        }),
      } as never,
      { insertMany: vi.fn().mockResolvedValue([]) } as never,
      { create: vi.fn().mockResolvedValue({}) } as never,
      {} as never,
      {} as never,
      { createAdminNotification: vi.fn().mockResolvedValue({}) } as never,
      undefined,
      {
        findOne: vi.fn((q: { _id: Types.ObjectId }) => ({
          exec: vi.fn().mockResolvedValue(vendorsMap.get(String(q._id)) ?? null),
        })),
        find: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue(Array.from(vendorsMap.values())),
        }),
      } as never,
      { insertMany: vendorOrderInsertMany } as never,
    );

    const res = await service.createOrder({
      items: [
        { itemType: 'product', productId: prodAId.toString(), quantity: 5 }, // 5 * 90 = 450
        { itemType: 'product', productId: prodBId.toString(), quantity: 1 }, // 1 * 150 = 150
      ],
      customer: { name: 'عمر', phone: '+201012345678', email: 'customer@example.com' },
      deliveryAddress: { governorate: 'Cairo', area: 'مدينة نصر', street: 'شارع 1' },
    });

    expect(res.subtotal).toBe(600);
    expect(res.shippingFee).toBe(105); // 45 + 60
    expect(orderCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        isMultiVendor: true,
        vendorOrdersCount: 2,
        shippingFee: 105,
      }),
    );

    expect(vendorOrderInsertMany).toHaveBeenCalledTimes(1);
    const createdSubs = vendorOrderInsertMany.mock.calls[0][0] as Array<Record<string, unknown>>;
    expect(createdSubs).toHaveLength(2);
    // Data minimization check: customerSnapshot MUST NOT contain email!
    expect(createdSubs[0].customerSnapshot).toEqual({ name: 'عمر', phone: '+201012345678' });
    expect((createdSubs[0].customerSnapshot as Record<string, unknown>).email).toBeUndefined();
    expect(createdSubs[0].subtotal).toBe(450);
    expect(createdSubs[0].shippingFee).toBe(45);
    expect(createdSubs[1].subtotal).toBe(150);
    expect(createdSubs[1].shippingFee).toBe(60);
  });

  it('enforces vendor tenant isolation and partial cancellation stock restore without affecting sibling vendor', async () => {
    const vendorA = new Types.ObjectId();
    const vendorB = new Types.ObjectId();
    const userA = new Types.ObjectId();
    const parentOrderId = new Types.ObjectId();
    const subOrderAId = new Types.ObjectId();
    const prodAId = new Types.ObjectId();

    const subOrderA = {
      _id: subOrderAId,
      parentOrderId,
      parentOrderNumber: 'HGT-2612-ABCDE',
      subOrderNumber: 'HGT-2612-ABCDE-V1',
      vendorId: vendorA,
      vendorStoreNameSnapshot: 'متجر أ',
      customerSnapshot: { name: 'عميل', phone: '+201012345678' },
      deliveryAddressSnapshot: { governorate: 'Cairo', area: 'المعادي', street: 'شارع 9' },
      items: [
        {
          itemType: 'product',
          productId: prodAId,
          sku: 'VA-1',
          nameSnapshotAr: 'منتج أ',
          unitPriceSnapshot: 90,
          appliedTierMinQty: 5,
          quantity: 5,
          lineTotal: 450,
          lineCostTotal: 0,
        },
      ],
      subtotal: 450,
      shippingFee: 45,
      shippingResponsibility: 'vendor',
      estimatedDeliveryTextAr: '24 ساعة',
      totalAmount: 495,
      status: 'pending_confirmation',
      statusHistory: [],
      stockRestored: false,
      save: vi.fn().mockResolvedValue(true),
    };

    const parentOrder = {
      _id: parentOrderId,
      orderStatus: 'pending_confirmation',
      items: [
        { ownerType: 'vendor', vendorId: vendorA },
        { ownerType: 'vendor', vendorId: vendorB },
      ],
      statusHistory: [],
      save: vi.fn().mockResolvedValue(true),
    };

    const productUpdate = vi.fn().mockReturnValue({
      exec: vi.fn().mockResolvedValue({ stockQuantity: 25 }),
    });
    const movementCreate = vi.fn().mockResolvedValue({});
    const auditCreate = vi.fn().mockResolvedValue({});

    const service = new VendorOrdersService(
      {
        findOne: vi.fn((q: { vendorId: Types.ObjectId }) => ({
          exec: vi.fn().mockResolvedValue(
            String(q.vendorId) === vendorA.toString() ? subOrderA : null,
          ),
        })),
        // Sibling vendor B is still pending -> parent should NOT be cancelled!
        find: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue([
            subOrderA,
            { status: 'confirmed', vendorId: vendorB },
          ]),
        }),
      } as never,
      {
        findById: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(parentOrder) }),
      } as never,
      { findOneAndUpdate: productUpdate } as never,
      { create: movementCreate } as never,
      { create: auditCreate } as never,
    );

    // 1. Vendor B cannot update Vendor A's sub-order
    await expect(
      service.updateVendorOrderStatus(vendorB.toString(), userA.toString(), subOrderAId.toString(), {
        status: 'confirmed',
      }),
    ).rejects.toMatchObject({ status: 403 });

    // 2. Vendor A cancels their sub-order -> restores ONLY Vendor A's stock & leaves Parent Order active
    const cancelled = await service.updateVendorOrderStatus(
      vendorA.toString(),
      userA.toString(),
      subOrderAId.toString(),
      { status: 'cancelled', reason: 'نفاد الكمية لدى التاجر' },
    );

    expect(cancelled.status).toBe('cancelled');
    expect(subOrderA.stockRestored).toBe(true);
    expect(productUpdate).toHaveBeenCalledTimes(1);
    expect(productUpdate).toHaveBeenCalledWith(
      { _id: prodAId },
      { $inc: { stockQuantity: 5 } },
      { new: true },
    );
    expect(movementCreate).toHaveBeenCalledTimes(1);
    expect(auditCreate).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'vendor.order_status_changed' }),
    );
    // Parent order stays active because Vendor B's sub-order is still confirmed!
    expect(parentOrder.orderStatus).toBe('pending_confirmation');
  });
});
