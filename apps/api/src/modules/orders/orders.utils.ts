import { createHash, createHmac, randomBytes } from 'crypto';
import {
  type OrderStatus,
  VALID_ORDER_TRANSITIONS,
} from '@hagaty/shared-types';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateOrderNumber(now = new Date()): string {
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const bytes = randomBytes(5);
  let suffix = '';
  for (let i = 0; i < 5; i += 1) {
    suffix += ALPHABET[(bytes[i] ?? 0) % ALPHABET.length];
  }
  return `HGT-${yy}${mm}-${suffix}`;
}

export function createTrackingToken(orderNumber: string, secret: string): string {
  const nonce = randomBytes(12).toString('hex');
  const sig = createHmac('sha256', secret)
    .update(`${orderNumber}:${nonce}`)
    .digest('hex')
    .slice(0, 24);
  return `${nonce}.${sig}`;
}

export function hashTrackingToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function isValidOrderTransition(
  from: OrderStatus,
  to: OrderStatus,
): boolean {
  const allowed = VALID_ORDER_TRANSITIONS[from] ?? [];
  return allowed.includes(to);
}

export function computeCodRisk(
  totalOrders: number,
  returnedOrders: number,
  cancelledOrders: number,
): { refusalRatePct: number; codRiskLevel: 'normal' | 'watch' | 'high_risk' } {
  if (totalOrders <= 0) {
    return { refusalRatePct: 0, codRiskLevel: 'normal' };
  }
  const refusalRatePct = Math.round((returnedOrders / totalOrders) * 100);
  if (returnedOrders >= 2 || (totalOrders >= 2 && refusalRatePct >= 40)) {
    return { refusalRatePct, codRiskLevel: 'high_risk' };
  }
  if (returnedOrders === 1 || cancelledOrders >= 2) {
    return { refusalRatePct, codRiskLevel: 'watch' };
  }
  return { refusalRatePct, codRiskLevel: 'normal' };
}

export function computeCouponDiscount(
  subtotal: number,
  coupon: {
    code: string;
    discountType: 'fixed' | 'percentage';
    discountValue: number;
    minimumOrderValue: number;
    usageLimit: number;
    usageCount: number;
    expiresAt?: Date;
    isActive: boolean;
    requiresShareUnlock?: boolean;
  } | null,
  now = new Date(),
  shareCount?: number,
): { discountTotal: number; appliedCode?: string; error?: string } {
  if (!coupon) {
    return { discountTotal: 0, error: 'كود الخصم غير صحيح' };
  }
  if (!coupon.isActive) {
    return { discountTotal: 0, error: 'كود الخصم غير مفعل حاليًا' };
  }
  if (coupon.expiresAt && coupon.expiresAt < now) {
    return { discountTotal: 0, error: 'انتهت صلاحية كود الخصم' };
  }
  if (coupon.usageLimit > 0 && coupon.usageCount >= coupon.usageLimit) {
    return { discountTotal: 0, error: 'تم استنفاد الحد الأقصى لاستخدام هذا الكود' };
  }
  if (coupon.requiresShareUnlock !== false && shareCount !== undefined && shareCount < 5) {
    return {
      discountTotal: 0,
      error: `يجب مشاركة رابط حاجاتي مع 5 أصدقاء على السوشيال ميديا أولًا لتفعيل كود الخصم (تمت مشاركة ${shareCount}/5)`,
    };
  }
  if (subtotal < coupon.minimumOrderValue) {
    return {
      discountTotal: 0,
      error: `الحد الأدنى لتفعيل الكود هو ${coupon.minimumOrderValue} ج.م`,
    };
  }

  let discount = 0;
  if (coupon.discountType === 'fixed') {
    discount = Math.min(subtotal, coupon.discountValue);
  } else {
    const pct = Math.min(80, Math.max(0, coupon.discountValue));
    discount = Math.round((subtotal * pct) / 100);
  }

  return { discountTotal: Math.max(0, discount), appliedCode: coupon.code };
}

export function computeMixAndMatchDiscount(
  totalUnits: number,
  subtotal: number,
): { bundleDiscount: number; bundleDiscountTierPct: number } {
  if (subtotal <= 0 || totalUnits < 3) {
    return { bundleDiscount: 0, bundleDiscountTierPct: 0 };
  }
  const tierPct = totalUnits >= 4 ? 15 : 10;
  const bundleDiscount = Math.round((subtotal * tierPct) / 100);
  return { bundleDiscount, bundleDiscountTierPct: tierPct };
}

export function computeEffectiveShipping(
  subtotalAfterDiscount: number,
  zoneFee: number,
  freeShippingThresholdEgp: number,
): { shippingFee: number; freeShippingUnlocked: boolean } {
  if (freeShippingThresholdEgp > 0 && subtotalAfterDiscount >= freeShippingThresholdEgp) {
    return { shippingFee: 0, freeShippingUnlocked: true };
  }
  return { shippingFee: zoneFee, freeShippingUnlocked: false };
}
