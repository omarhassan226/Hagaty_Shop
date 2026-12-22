import type { ProfitLossReportDto } from '@hagaty/shared-types';

export interface OrderFinancialInput {
  orderStatus: string;
  grandTotal: number;
  subtotal: number;
  discountTotal: number;
  shippingFee: number;
  actualCourierCost: number;
  packagingCost: number;
  totalCogs: number;
}

export interface ExpenseFinancialInput {
  category: string;
  amount: number;
}

/**
 * Pure unit-economics P&L calculator aligned with HAGATY SRS v2.0.
 * Never confuses Gross Order Value with Delivered Revenue or Net Profit.
 */
export function calculateProfitLoss(
  period: { from: string; to: string },
  orders: OrderFinancialInput[],
  expenses: ExpenseFinancialInput[],
): ProfitLossReportDto {
  let ordersCreatedCount = 0;
  let ordersDeliveredCount = 0;
  let ordersCancelledCount = 0;
  let ordersReturnedCount = 0;
  let grossOrderValue = 0;
  let deliveredRevenue = 0;
  let totalCogs = 0;
  let totalPackagingCost = 0;
  let customerShippingCollected = 0;
  let actualCourierCostDelivered = 0;
  let returnedShippingLoss = 0;

  for (const o of orders) {
    ordersCreatedCount += 1;
    grossOrderValue += o.grandTotal;

    if (o.orderStatus === 'delivered') {
      ordersDeliveredCount += 1;
      // Revenue collected for products (excluding shipping pass-through or total collected)
      const productRevenue = Math.max(0, o.subtotal - o.discountTotal);
      deliveredRevenue += productRevenue;
      totalCogs += o.totalCogs;
      totalPackagingCost += o.packagingCost;
      customerShippingCollected += o.shippingFee;
      actualCourierCostDelivered += o.actualCourierCost;
    } else if (o.orderStatus === 'cancelled') {
      ordersCancelledCount += 1;
    } else if (o.orderStatus === 'returned') {
      ordersReturnedCount += 1;
      // Refused COD shipment loses courier cost + packaging
      returnedShippingLoss += o.actualCourierCost + o.packagingCost;
    }
  }

  let adSpend = 0;
  let fixedOperatingExpenses = 0;
  for (const exp of expenses) {
    if (exp.category === 'ads') {
      adSpend += exp.amount;
    } else if (exp.category === 'shipping_loss') {
      returnedShippingLoss += exp.amount;
    } else {
      fixedOperatingExpenses += exp.amount;
    }
  }

  const merchantShippingSubsidy = Math.max(
    0,
    actualCourierCostDelivered - customerShippingCollected,
  );
  const grossProductMargin = deliveredRevenue - totalCogs;
  const contributionMargin =
    deliveredRevenue -
    totalCogs -
    totalPackagingCost -
    merchantShippingSubsidy -
    adSpend -
    returnedShippingLoss;
  const netProfit = contributionMargin - fixedOperatingExpenses;

  const decidedShipments = ordersDeliveredCount + ordersReturnedCount;
  const refusalRatePct =
    decidedShipments > 0
      ? Math.round((ordersReturnedCount / decidedShipments) * 100)
      : 0;

  const aovDelivered =
    ordersDeliveredCount > 0
      ? Math.round(deliveredRevenue / ordersDeliveredCount)
      : 0;
  const adCostPerDeliveredOrder =
    ordersDeliveredCount > 0 ? Math.round(adSpend / ordersDeliveredCount) : 0;
  const contributionPerDeliveredOrder =
    ordersDeliveredCount > 0
      ? Math.round(contributionMargin / ordersDeliveredCount)
      : 0;

  return {
    period,
    ordersCreatedCount,
    ordersDeliveredCount,
    ordersCancelledCount,
    ordersReturnedCount,
    refusalRatePct,
    grossOrderValue,
    deliveredRevenue,
    aovDelivered,
    totalCogs,
    totalPackagingCost,
    customerShippingCollected,
    actualCourierCostDelivered,
    merchantShippingSubsidy,
    returnedShippingLoss,
    adSpend,
    adCostPerDeliveredOrder,
    grossProductMargin,
    contributionMargin,
    contributionPerDeliveredOrder,
    fixedOperatingExpenses,
    netProfit,
  };
}

export function classifyInventoryVelocity(
  stockQuantity: number,
  unitsSold30d: number,
): 'fast_mover' | 'steady' | 'slow_mover' | 'out_of_stock' {
  if (stockQuantity <= 0) return 'out_of_stock';
  if (unitsSold30d >= 6) return 'fast_mover';
  if (unitsSold30d >= 2) return 'steady';
  return 'slow_mover';
}
