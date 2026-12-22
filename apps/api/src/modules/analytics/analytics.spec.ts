import { describe, expect, it } from 'vitest';
import { analyticsIngestSchema } from '@hagaty/validation';
import {
  calculateProfitLoss,
  classifyInventoryVelocity,
} from './profit-calculator';

describe('HAGATY Unit Economics & Profit/Loss Calculator', () => {
  it('matches the exact HAGATY 50-order unit economics scenario (105 EGP/order = 5,250 EGP)', () => {
    const deliveredOrders = Array.from({ length: 50 }, () => ({
      orderStatus: 'delivered',
      subtotal: 350,
      discountTotal: 0,
      shippingFee: 45,
      actualCourierCost: 55, // 10 EGP merchant shipping subsidy
      packagingCost: 15,
      grandTotal: 395,
      totalCogs: 175,
    }));

    const expenses = [
      { category: 'ads', amount: 2250 }, // 45 EGP per delivered order
      { category: 'tools_hosting', amount: 250 },
    ];

    const report = calculateProfitLoss(
      { from: '2026-12-01', to: '2026-12-31' },
      deliveredOrders,
      expenses,
    );

    expect(report.ordersDeliveredCount).toBe(50);
    expect(report.deliveredRevenue).toBe(17500);
    expect(report.totalCogs).toBe(8750);
    expect(report.totalPackagingCost).toBe(750);
    expect(report.merchantShippingSubsidy).toBe(500);
    expect(report.adSpend).toBe(2250);
    expect(report.adCostPerDeliveredOrder).toBe(45);
    expect(report.contributionMargin).toBe(5250);
    expect(report.contributionPerDeliveredOrder).toBe(105);
    expect(report.fixedOperatingExpenses).toBe(250);
    expect(report.netProfit).toBe(5000);
  });

  it('deducts refused COD shipment losses and calculates refusal rate accurately', () => {
    const orders = [
      {
        orderStatus: 'delivered',
        subtotal: 350,
        discountTotal: 0,
        shippingFee: 45,
        actualCourierCost: 55,
        packagingCost: 15,
        grandTotal: 395,
        totalCogs: 175,
      },
      {
        orderStatus: 'returned',
        subtotal: 350,
        discountTotal: 0,
        shippingFee: 45,
        actualCourierCost: 55,
        packagingCost: 15,
        grandTotal: 395,
        totalCogs: 175,
      },
    ];

    const report = calculateProfitLoss(
      { from: '2026-12-01', to: '2026-12-31' },
      orders,
      [],
    );

    expect(report.ordersDeliveredCount).toBe(1);
    expect(report.ordersReturnedCount).toBe(1);
    expect(report.refusalRatePct).toBe(50);
    expect(report.returnedShippingLoss).toBe(70); // 55 courier + 15 packaging
    expect(report.contributionMargin).toBe(350 - 175 - 15 - 10 - 70);
  });

  it('classifies inventory velocity correctly', () => {
    expect(classifyInventoryVelocity(0, 5)).toBe('out_of_stock');
    expect(classifyInventoryVelocity(4, 8)).toBe('fast_mover');
    expect(classifyInventoryVelocity(4, 3)).toBe('steady');
    expect(classifyInventoryVelocity(4, 0)).toBe('slow_mover');
  });

  it('strictly blocks PII in analytics ingestion payloads', () => {
    const clean = analyticsIngestSchema.safeParse({
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
      eventType: 'search',
      path: '/ar/search',
      searchQuery: 'بونيه ستان',
      searchResultsCount: 2,
      utmSource: 'instagram',
    });
    expect(clean.success).toBe(true);

    const leaked = analyticsIngestSchema.safeParse({
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
      eventType: 'page_view',
      path: '/ar',
      customerPhone: '+201012345678',
    });
    expect(leaked.success).toBe(false);
  });
});
