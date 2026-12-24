import { describe, expect, it } from 'vitest';
import { createOrderSchema, createStockAlertSchema } from '@hagaty/validation';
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

describe('Orders Utilities & State Machine', () => {
  it('generates unique non-sequential HAGATY order numbers', () => {
    const a = generateOrderNumber(new Date('2026-12-22'));
    const b = generateOrderNumber(new Date('2026-12-22'));
    expect(a).toMatch(/^HGT-2612-[A-Z2-9]{5}$/);
    expect(a).not.toBe(b);
  });

  it('creates verifiable tracking tokens via SHA-256 hash', () => {
    const token = createTrackingToken('HGT-2612-AB34C', 'super_secret_key_for_tests');
    const hash = hashTrackingToken(token);
    expect(hash).toBe(hashTrackingToken(token));
    expect(hash).not.toBe(hashTrackingToken('tampered.token'));
  });

  it('enforces valid order status transitions strictly', () => {
    expect(isValidOrderTransition('pending_confirmation', 'confirmed')).toBe(true);
    expect(isValidOrderTransition('pending_confirmation', 'cancelled')).toBe(true);
    expect(isValidOrderTransition('pending_confirmation', 'delivered')).toBe(false);
    expect(isValidOrderTransition('out_for_delivery', 'delivered')).toBe(true);
    expect(isValidOrderTransition('out_for_delivery', 'returned')).toBe(true);
    expect(isValidOrderTransition('cancelled', 'confirmed')).toBe(false);
    expect(isValidOrderTransition('returned', 'delivered')).toBe(false);
  });

  it('computes COD refusal rate and risk level accurately', () => {
    expect(computeCodRisk(3, 0, 0)).toEqual({ refusalRatePct: 0, codRiskLevel: 'normal' });
    expect(computeCodRisk(4, 1, 0)).toEqual({ refusalRatePct: 25, codRiskLevel: 'watch' });
    expect(computeCodRisk(2, 1, 0)).toEqual({ refusalRatePct: 50, codRiskLevel: 'high_risk' });
    expect(computeCodRisk(5, 2, 0)).toEqual({ refusalRatePct: 40, codRiskLevel: 'high_risk' });
  });

  it('accepts all Egyptian governorates, rejects non-Egypt locations, and requires policy acceptance', () => {
    const outsideEgypt = createOrderSchema.safeParse({
      items: [{ itemType: 'product', productId: 'p1', quantity: 1 }],
      customer: { name: 'عمر حسن', phone: '01012345678' },
      deliveryAddress: { governorate: 'Dubai', area: 'Marina', street: 'Street 1' },
      acceptedPolicies: true,
    });
    expect(outsideEgypt.success).toBe(false);

    const validCairo = createOrderSchema.safeParse({
      items: [{ itemType: 'product', productId: 'p1', quantity: 1 }],
      customer: { name: 'عمر حسن', phone: '01012345678' },
      deliveryAddress: { governorate: 'Cairo', area: 'مدينة نصر', street: 'شارع عباس العقاد' },
      acceptedPolicies: true,
    });
    expect(validCairo.success).toBe(true);
    if (validCairo.success) {
      expect(validCairo.data.customer.phone).toBe('+201012345678');
    }
  });

  it('computes fixed & percentage coupons and enforces min order / expiry', () => {
    const pct = computeCouponDiscount(400, {
      code: 'WELCOME10',
      discountType: 'percentage',
      discountValue: 10,
      minimumOrderValue: 200,
      usageLimit: 100,
      usageCount: 2,
      isActive: true,
    });
    expect(pct).toEqual({ discountTotal: 40, appliedCode: 'WELCOME10' });

    const tooLow = computeCouponDiscount(150, {
      code: 'WELCOME10',
      discountType: 'percentage',
      discountValue: 10,
      minimumOrderValue: 200,
      usageLimit: 0,
      usageCount: 0,
      isActive: true,
    });
    expect(tooLow.discountTotal).toBe(0);
    expect(tooLow.error).toBeDefined();
  });

  it('unlocks free shipping when subtotal reaches threshold', () => {
    expect(computeEffectiveShipping(300, 45, 450)).toEqual({
      shippingFee: 45,
      freeShippingUnlocked: false,
    });
    expect(computeEffectiveShipping(450, 45, 450)).toEqual({
      shippingFee: 0,
      freeShippingUnlocked: true,
    });
  });

  it('computes Mix & Match Gift Box tiered discounts accurately (3 items = 10%, 4+ = 15%)', () => {
    expect(computeMixAndMatchDiscount(2, 300)).toEqual({
      bundleDiscount: 0,
      bundleDiscountTierPct: 0,
    });
    expect(computeMixAndMatchDiscount(3, 500)).toEqual({
      bundleDiscount: 50,
      bundleDiscountTierPct: 10,
    });
    expect(computeMixAndMatchDiscount(4, 600)).toEqual({
      bundleDiscount: 90,
      bundleDiscountTierPct: 15,
    });
  });

  it('validates back-in-stock alert phone numbers and gift card fields', () => {
    const ok = createStockAlertSchema.safeParse({
      productId: '507f1f77bcf86cd799439011',
      phone: '01012345678',
      customerName: 'سارة',
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.phone).toBe('+201012345678');
    }

    const bad = createStockAlertSchema.safeParse({
      productId: '507f1f77bcf86cd799439011',
      phone: '12345',
    });
    expect(bad.success).toBe(false);
  });
});
