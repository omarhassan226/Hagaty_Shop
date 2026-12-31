import { describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
import { computeTieredUnitPrice } from '@hagaty/shared-types';
import {
  vendorCreateProductSchema,
  vendorUpdateProductSchema,
} from '@hagaty/validation';
import { VendorProductsService } from './vendor-products.service';

describe('Phase 2 Tiered Wholesale Pricing, Zero-Downtime Revisions & Tenant Isolation', () => {
  it('computes retail and multi-tier wholesale unit prices accurately', () => {
    const productTiers = [
      { minQty: 6, unitPrice: 120 },
      { minQty: 12, unitPrice: 100 },
      { minQty: 50, unitPrice: 80 },
    ];

    // Below minQty -> retail
    expect(computeTieredUnitPrice(150, 1, productTiers)).toEqual({
      unitPrice: 150,
    });
    expect(computeTieredUnitPrice(150, 5, productTiers)).toEqual({
      unitPrice: 150,
    });

    // Tier 1 (6..11)
    expect(computeTieredUnitPrice(150, 6, productTiers)).toEqual({
      unitPrice: 120,
      appliedTierMinQty: 6,
    });

    // Tier 2 (12..49)
    expect(computeTieredUnitPrice(150, 20, productTiers)).toEqual({
      unitPrice: 100,
      appliedTierMinQty: 12,
    });

    // Tier 3 (50+)
    expect(computeTieredUnitPrice(150, 60, productTiers)).toEqual({
      unitPrice: 80,
      appliedTierMinQty: 50,
    });

    // Variant-level tiers override product-level tiers
    const variantTiers = [{ minQty: 10, unitPrice: 95 }];
    expect(computeTieredUnitPrice(150, 10, productTiers, variantTiers)).toEqual({
      unitPrice: 95,
      appliedTierMinQty: 10,
    });

    // Variant with empty tiers inherits product-level tiers
    expect(computeTieredUnitPrice(150, 12, productTiers, [])).toEqual({
      unitPrice: 100,
      appliedTierMinQty: 12,
    });
  });

  it('blocks privilege escalation fields in vendor product validation schemas (.strict())', () => {
    const createMalicious = vendorCreateProductSchema.safeParse({
      name: { ar: 'منتج تجريبي' },
      basePrice: 100,
      stockQuantity: 10,
      ownerType: 'platform',
      approvalStatus: 'approved',
      isFeatured: true,
    });
    expect(createMalicious.success).toBe(false);

    const updateMalicious = vendorUpdateProductSchema.safeParse({
      stockQuantity: 25,
      vendorId: new Types.ObjectId().toString(),
      status: 'published',
    });
    expect(updateMalicious.success).toBe(false);

    const validUpdate = vendorUpdateProductSchema.safeParse({
      stockQuantity: 25,
    });
    expect(validUpdate.success).toBe(true);
  });

  it('enforces subscription product quota and rejects wholesale price >= retail price', async () => {
    const vendorId = new Types.ObjectId().toString();
    const userId = new Types.ObjectId().toString();

    const serviceAtQuota = new VendorProductsService(
      {
        countDocuments: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(10) }),
      } as never,
      {} as never,
      {
        findOne: vi.fn().mockReturnValue({
          sort: () => ({ exec: vi.fn().mockResolvedValue({ maxProductsSnapshot: 10 }) }),
        }),
      } as never,
      { create: vi.fn() } as never,
    );

    await expect(
      serviceAtQuota.createVendorProduct(vendorId, userId, {
        name: { ar: 'منتج زائد عن الحد' },
        categoryIds: [],
        benefitsAr: [],
        benefitsEn: [],
        specifications: [],
        images: [],
        basePrice: 200,
        pricingTiers: [],
        wholesaleScope: 'product',
        stockQuantity: 5,
        tags: [],
      }),
    ).rejects.toMatchObject({ status: 403 });

    const serviceInvalidTier = new VendorProductsService(
      {
        countDocuments: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(2) }),
      } as never,
      {} as never,
      {
        findOne: vi.fn().mockReturnValue({
          sort: () => ({ exec: vi.fn().mockResolvedValue({ maxProductsSnapshot: 10 }) }),
        }),
      } as never,
      { create: vi.fn() } as never,
    );

    await expect(
      serviceInvalidTier.createVendorProduct(vendorId, userId, {
        name: { ar: 'منتج بشريحة خاطئة' },
        categoryIds: [],
        benefitsAr: [],
        benefitsEn: [],
        specifications: [],
        images: [],
        basePrice: 200,
        pricingTiers: [{ minQty: 6, unitPrice: 210 }],
        wholesaleScope: 'product',
        stockQuantity: 20,
        tags: [],
      }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('enforces tenant isolation, immediate stock updates, and zero-downtime pendingRevision for live products', async () => {
    const vendorA = new Types.ObjectId();
    const vendorB = new Types.ObjectId();
    const userA = new Types.ObjectId();
    const productId = new Types.ObjectId();

    const liveProduct = {
      _id: productId,
      name: { ar: 'اسم معتمد حالي', en: 'Approved Name' },
      slug: 'approved-item',
      sku: 'VND-111',
      ownerType: 'vendor',
      vendorId: vendorA,
      categoryIds: [],
      images: [],
      basePrice: 300,
      pricingTiers: [{ minQty: 6, unitPrice: 250 }],
      wholesaleScope: 'product',
      stockQuantity: 15,
      status: 'published',
      approvalStatus: 'approved',
      hasPendingRevision: false,
      pendingRevision: undefined as { data: Record<string, unknown>; submittedAt: Date } | undefined,
      rejectionReason: undefined as string | undefined,
      save: vi.fn().mockResolvedValue(true),
    };

    const auditCreate = vi.fn().mockResolvedValue({});
    const findOne = vi.fn((query: Record<string, unknown>) => ({
      exec: vi.fn().mockResolvedValue(
        String(query.vendorId) === vendorA.toString() ? liveProduct : null,
      ),
    }));

    const service = new VendorProductsService(
      { findOne } as never,
      {} as never,
      {} as never,
      { create: auditCreate } as never,
    );

    // 1. Tenant isolation: Vendor B cannot modify Vendor A's product
    await expect(
      service.updateVendorProduct(vendorB.toString(), userA.toString(), productId.toString(), {
        stockQuantity: 99,
      }),
    ).rejects.toMatchObject({ status: 403 });

    // 2. Stock-only update on live published product applies IMMEDIATELY with NO pendingRevision
    const afterStock = await service.updateVendorProduct(
      vendorA.toString(),
      userA.toString(),
      productId.toString(),
      { stockQuantity: 40 },
    );
    expect(afterStock.stockQuantity).toBe(40);
    expect(afterStock.hasPendingRevision).toBe(false);
    expect(liveProduct.pendingRevision).toBeUndefined();

    // 3. Sensitive update (basePrice + name) on live published product goes to pendingRevision
    //    while the live approved basePrice & name stay 100% UNTOUCHED!
    const afterSensitive = await service.updateVendorProduct(
      vendorA.toString(),
      userA.toString(),
      productId.toString(),
      {
        basePrice: 450,
        name: { ar: 'اسم جديد بانتظار المراجعة' },
      },
    );
    expect(afterSensitive.hasPendingRevision).toBe(true);
    expect(liveProduct.basePrice).toBe(300); // Live price untouched!
    expect(liveProduct.name.ar).toBe('اسم معتمد حالي'); // Live name untouched!
    expect(liveProduct.pendingRevision?.data.basePrice).toBe(450);
  });

  it('approves or rejects pendingRevision cleanly without taking live product offline', async () => {
    const productId = new Types.ObjectId();
    const vendorId = new Types.ObjectId();
    const adminId = new Types.ObjectId();
    const adminProfile = {
      id: adminId.toString(),
      name: 'Owner',
      email: 'owner@hagaty.shop',
      role: 'super_admin' as const,
      permissions: ['products:approve'],
    };

    const makeLiveProductWithRevision = () => ({
      _id: productId,
      name: { ar: 'المنتج الأصلي' },
      slug: 'orig-prod',
      sku: 'VND-222',
      ownerType: 'vendor',
      vendorId,
      categoryIds: [],
      images: [],
      basePrice: 200,
      pricingTiers: [],
      wholesaleScope: 'product',
      stockQuantity: 10,
      status: 'published',
      approvalStatus: 'approved',
      hasPendingRevision: true,
      pendingRevision: {
        data: { basePrice: 260, name: { ar: 'المنتج المحدث' } },
        submittedAt: new Date(),
      },
      rejectionReason: undefined as string | undefined,
      approvedBy: undefined as Types.ObjectId | undefined,
      approvedAt: undefined as Date | undefined,
      save: vi.fn().mockResolvedValue(true),
    });

    // Rejecting revision keeps live product published with original price & name
    const docForReject = makeLiveProductWithRevision();
    const auditCreate = vi.fn().mockResolvedValue({});
    const serviceReject = new VendorProductsService(
      { findOne: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(docForReject) }) } as never,
      { updateOne: vi.fn() } as never,
      {} as never,
      { create: auditCreate } as never,
    );

    const rejected = await serviceReject.decideAdminProduct(productId.toString(), adminProfile, {
      action: 'reject',
      reason: 'السعر غير مناسب للسوق',
    });
    expect(rejected.status).toBe('published');
    expect(rejected.approvalStatus).toBe('approved');
    expect(rejected.basePrice).toBe(200);
    expect(rejected.name.ar).toBe('المنتج الأصلي');
    expect(rejected.hasPendingRevision).toBe(false);
    expect(rejected.rejectionReason).toBe('السعر غير مناسب للسوق');

    // Approving revision applies pendingRevision to live product
    const docForApprove = makeLiveProductWithRevision();
    const serviceApprove = new VendorProductsService(
      { findOne: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(docForApprove) }) } as never,
      { updateOne: vi.fn() } as never,
      {} as never,
      { create: auditCreate } as never,
    );

    const approved = await serviceApprove.decideAdminProduct(productId.toString(), adminProfile, {
      action: 'approve',
    });
    expect(approved.status).toBe('published');
    expect(approved.basePrice).toBe(260);
    expect(approved.name.ar).toBe('المنتج المحدث');
    expect(approved.hasPendingRevision).toBe(false);
    expect(auditCreate).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'admin.product_approve' }),
    );
  });
});
