import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import type {
  AnalyticsEventType,
  ConversionFunnelDto,
  ExpenseDto,
  InventoryIntelligenceDto,
  LiveVisitorsDto,
  ProductAnalyticsRowDto,
  ProfitLossReportDto,
  SearchAnalyticsDto,
  TrafficSourceRowDto,
} from '@hagaty/shared-types';
import { AppException } from '../../common/filters/http-exception.filter';
import {
  VisitorSession,
  VisitorSessionDocument,
} from '../../schemas/visitor-session.schema';
import {
  AnalyticsEvent,
  AnalyticsEventDocument,
} from '../../schemas/analytics-event.schema';
import { Expense, ExpenseDocument } from '../../schemas/expense.schema';
import { Order, OrderDocument } from '../../schemas/order.schema';
import { Product, ProductDocument } from '../../schemas/product.schema';
import { Category, CategoryDocument } from '../../schemas/category.schema';
import {
  StoreSettings,
  StoreSettingsDocument,
} from '../../schemas/store-settings.schema';
import {
  calculateProfitLoss,
  classifyInventoryVelocity,
} from './profit-calculator';

function resolveDateRange(from?: string, to?: string): {
  fromStr: string;
  toStr: string;
  startDate: Date;
  endDate: Date;
} {
  const now = new Date();
  const endDate = to ? new Date(`${to}T23:59:59.999Z`) : now;
  const startDate = from
    ? new Date(`${from}T00:00:00.000Z`)
    : new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000);

  return {
    fromStr: startDate.toISOString().slice(0, 10),
    toStr: endDate.toISOString().slice(0, 10),
    startDate,
    endDate,
  };
}

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectModel(VisitorSession.name)
    private readonly sessionModel: Model<VisitorSessionDocument>,
    @InjectModel(AnalyticsEvent.name)
    private readonly eventModel: Model<AnalyticsEventDocument>,
    @InjectModel(Expense.name)
    private readonly expenseModel: Model<ExpenseDocument>,
    @InjectModel(Order.name)
    private readonly orderModel: Model<OrderDocument>,
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    @InjectModel(Category.name)
    private readonly categoryModel: Model<CategoryDocument>,
    @InjectModel(StoreSettings.name)
    private readonly settingsModel: Model<StoreSettingsDocument>,
  ) {}

  // ==================== PUBLIC INGESTION (PRIVACY-CONSCIOUS) ====================

  async ingestEvent(payload: {
    sessionId: string;
    eventType: AnalyticsEventType;
    path: string;
    deviceType?: 'mobile' | 'tablet' | 'desktop';
    referrerDomain?: string;
    productId?: string;
    categoryId?: string;
    bundleId?: string;
    searchQuery?: string;
    searchResultsCount?: number;
    quantity?: number;
    value?: number;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
    utmContent?: string;
    utmTerm?: string;
  }): Promise<void> {
    const now = new Date();

    const sessionUpdate: Record<string, unknown> = {
      $set: {
        lastPage: payload.path,
        lastSeenAt: now,
        ...(payload.deviceType ? { deviceType: payload.deviceType } : {}),
        ...(payload.eventType === 'view_item' ? { hasViewedProduct: true } : {}),
        ...(payload.eventType === 'add_to_cart' ? { hasAddedToCart: true } : {}),
        ...(payload.eventType === 'begin_checkout' ? { hasBegunCheckout: true } : {}),
        ...(payload.eventType === 'add_to_cart' && payload.value !== undefined
          ? { cartSnapshotValue: payload.value }
          : {}),
      },
      $setOnInsert: {
        sessionId: payload.sessionId,
        landingPage: payload.path,
        startedAt: now,
        ...(payload.referrerDomain ? { referrerDomain: payload.referrerDomain } : {}),
        utm: {
          source: payload.utmSource,
          medium: payload.utmMedium,
          campaign: payload.utmCampaign,
          content: payload.utmContent,
          term: payload.utmTerm,
        },
      },
      ...(payload.eventType === 'page_view' ? { $inc: { pageViewsCount: 1 } } : {}),
    };

    await this.sessionModel
      .updateOne({ sessionId: payload.sessionId }, sessionUpdate, { upsert: true })
      .exec();

    const validObjId = (id?: string) =>
      id && Types.ObjectId.isValid(id) ? new Types.ObjectId(id) : undefined;

    await this.eventModel.create({
      sessionId: payload.sessionId,
      eventType: payload.eventType,
      path: payload.path,
      productId: validObjId(payload.productId),
      categoryId: validObjId(payload.categoryId),
      bundleId: validObjId(payload.bundleId),
      searchQuery: payload.searchQuery?.trim().toLowerCase(),
      searchResultsCount: payload.searchResultsCount,
      quantity: payload.quantity,
      value: payload.value,
      utmSource: payload.utmSource,
      utmCampaign: payload.utmCampaign,
      createdAt: now,
    });
  }

  async heartbeat(
    sessionId: string,
    path: string,
    deviceType?: 'mobile' | 'tablet' | 'desktop',
  ): Promise<void> {
    const now = new Date();
    await this.sessionModel
      .updateOne(
        { sessionId },
        {
          $set: {
            lastPage: path,
            lastSeenAt: now,
            ...(deviceType ? { deviceType } : {}),
          },
          $setOnInsert: {
            sessionId,
            landingPage: path,
            startedAt: now,
          },
        },
        { upsert: true },
      )
      .exec();
  }

  // ==================== ADMIN BI REPORTS ====================

  async getLiveVisitors(windowMinutes = 3): Promise<LiveVisitorsDto> {
    const cutoff = new Date(Date.now() - windowMinutes * 60 * 1000);
    const activeSessions = await this.sessionModel
      .find({ lastSeenAt: { $gte: cutoff } })
      .lean()
      .exec();

    const pageCounts = new Map<string, number>();
    const sourceCounts = new Map<string, number>();
    const byDevice = { mobile: 0, tablet: 0, desktop: 0 };

    for (const s of activeSessions) {
      pageCounts.set(s.lastPage, (pageCounts.get(s.lastPage) ?? 0) + 1);
      const src = s.utm?.source || s.referrerDomain || 'direct';
      sourceCounts.set(src, (sourceCounts.get(src) ?? 0) + 1);
      if (s.deviceType === 'desktop') byDevice.desktop += 1;
      else if (s.deviceType === 'tablet') byDevice.tablet += 1;
      else byDevice.mobile += 1;
    }

    return {
      activeCount: activeSessions.length,
      windowMinutes,
      byPage: Array.from(pageCounts.entries())
        .map(([path, count]) => ({ path, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10),
      byDevice,
      bySource: Array.from(sourceCounts.entries())
        .map(([source, count]) => ({ source, count }))
        .sort((a, b) => b.count - a.count),
      privacyNotice:
        'جلسات زوار مجهولة الهوية بالكامل — لا يتم جمع أي بيانات شخصية حساسة أو تتبع هوية الزائر.',
    };
  }

  async getProductAnalytics(from?: string, to?: string): Promise<ProductAnalyticsRowDto[]> {
    const { startDate, endDate } = resolveDateRange(from, to);

    const [products, eventAgg, orders] = await Promise.all([
      this.productModel.find().lean().exec(),
      this.eventModel
        .aggregate<{ _id: { productId: Types.ObjectId; eventType: string }; count: number }>([
          {
            $match: {
              productId: { $exists: true, $ne: null },
              eventType: { $in: ['view_item', 'add_to_cart'] },
              createdAt: { $gte: startDate, $lte: endDate },
            },
          },
          {
            $group: {
              _id: { productId: '$productId', eventType: '$eventType' },
              count: { $sum: 1 },
            },
          },
        ])
        .exec(),
      this.orderModel
        .find({ createdAt: { $gte: startDate, $lte: endDate } })
        .lean()
        .exec(),
    ]);

    const viewsMap = new Map<string, number>();
    const atcMap = new Map<string, number>();
    for (const row of eventAgg) {
      const pid = row._id.productId.toString();
      if (row._id.eventType === 'view_item') viewsMap.set(pid, row.count);
      if (row._id.eventType === 'add_to_cart') atcMap.set(pid, row.count);
    }

    const orderedMap = new Map<string, number>();
    const deliveredUnitsMap = new Map<string, number>();
    const deliveredRevMap = new Map<string, number>();

    for (const o of orders) {
      for (const item of o.items) {
        if (!item.productId) continue;
        const pid = item.productId.toString();
        orderedMap.set(pid, (orderedMap.get(pid) ?? 0) + item.quantity);
        if (o.orderStatus === 'delivered') {
          deliveredUnitsMap.set(pid, (deliveredUnitsMap.get(pid) ?? 0) + item.quantity);
          deliveredRevMap.set(pid, (deliveredRevMap.get(pid) ?? 0) + item.lineTotal);
        }
      }
    }

    return products
      .map((p) => {
        const pid = p._id.toString();
        const views = viewsMap.get(pid) ?? 0;
        const addToCarts = atcMap.get(pid) ?? 0;
        const unitsOrdered = orderedMap.get(pid) ?? 0;
        const unitsDelivered = deliveredUnitsMap.get(pid) ?? 0;
        const deliveredRevenue = deliveredRevMap.get(pid) ?? 0;
        const atcRatePct = views > 0 ? Math.round((addToCarts / views) * 100) : 0;
        const conversionRatePct =
          views > 0 ? Math.round((unitsOrdered / views) * 1000) / 10 : 0;

        return {
          productId: pid,
          nameAr: p.name.ar,
          nameEn: p.name.en,
          slug: p.slug,
          sku: p.sku,
          stockQuantity: p.stockQuantity,
          views,
          addToCarts,
          unitsOrdered,
          unitsDelivered,
          deliveredRevenue,
          atcRatePct,
          conversionRatePct,
          highInterestLowConversion: views >= 10 && conversionRatePct < 2,
        };
      })
      .sort((a, b) => b.views - a.views || b.unitsOrdered - a.unitsOrdered);
  }

  async getSearchAnalytics(from?: string, to?: string): Promise<SearchAnalyticsDto> {
    const { startDate, endDate } = resolveDateRange(from, to);

    const agg = await this.eventModel
      .aggregate<{
        _id: string;
        count: number;
        avgResults: number;
        zeroCount: number;
      }>([
        {
          $match: {
            eventType: 'search',
            searchQuery: { $exists: true, $ne: '' },
            createdAt: { $gte: startDate, $lte: endDate },
          },
        },
        {
          $group: {
            _id: '$searchQuery',
            count: { $sum: 1 },
            avgResults: { $avg: { $ifNull: ['$searchResultsCount', 0] } },
            zeroCount: {
              $sum: {
                $cond: [{ $eq: [{ $ifNull: ['$searchResultsCount', 0] }, 0] }, 1, 0],
              },
            },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 30 },
      ])
      .exec();

    return {
      topSearches: agg.map((r) => ({
        query: r._id,
        count: r.count,
        avgResults: Math.round(r.avgResults),
      })),
      zeroResultSearches: agg
        .filter((r) => r.zeroCount > 0)
        .map((r) => ({ query: r._id, count: r.zeroCount }))
        .sort((a, b) => b.count - a.count),
    };
  }

  async getConversionFunnel(
    from?: string,
    to?: string,
    utmCampaign?: string,
  ): Promise<ConversionFunnelDto> {
    const { startDate, endDate } = resolveDateRange(from, to);
    const sessionFilter: FilterQuery<VisitorSessionDocument> = {
      startedAt: { $gte: startDate, $lte: endDate },
    };
    const orderFilter: FilterQuery<OrderDocument> = {
      createdAt: { $gte: startDate, $lte: endDate },
    };

    if (utmCampaign) {
      sessionFilter['utm.campaign'] = utmCampaign;
      orderFilter['attribution.utmCampaign'] = utmCampaign;
    }

    const [sessions, orders] = await Promise.all([
      this.sessionModel.find(sessionFilter).lean().exec(),
      this.orderModel.find(orderFilter).lean().exec(),
    ]);

    const totalSessions = sessions.length;
    const viewedProduct = sessions.filter((s) => s.hasViewedProduct).length;
    const addedToCart = sessions.filter((s) => s.hasAddedToCart).length;
    const begunCheckout = sessions.filter((s) => s.hasBegunCheckout).length;
    const ordersCreated = orders.length;
    const ordersDelivered = orders.filter((o) => o.orderStatus === 'delivered').length;

    const pct = (cur: number, prev: number) =>
      prev > 0 ? Math.min(100, Math.round((cur / prev) * 1000) / 10) : 0;

    // Abandoned carts: sessions with add_to_cart but no order created, inactive > 30 min
    const abandonedCutoff = new Date(Date.now() - 30 * 60 * 1000);
    const orderedSessionIds = new Set(
      orders.map((o) => o.visitorSessionId).filter(Boolean),
    );
    const abandoned = sessions.filter(
      (s) =>
        s.hasAddedToCart &&
        !s.convertedOrderId &&
        !orderedSessionIds.has(s.sessionId) &&
        new Date(s.lastSeenAt) < abandonedCutoff,
    );

    const estimatedValueEgp = abandoned.reduce(
      (sum, s) => sum + (s.cartSnapshotValue || 0),
      0,
    );

    return {
      steps: [
        { key: 'sessions', labelAr: 'زيارات الموقع', labelEn: 'Sessions', count: totalSessions, conversionFromPrevPct: 100 },
        { key: 'view_item', labelAr: 'مشاهدة منتج', labelEn: 'Product Views', count: viewedProduct, conversionFromPrevPct: pct(viewedProduct, totalSessions) },
        { key: 'add_to_cart', labelAr: 'إضافة للسلة', labelEn: 'Add to Cart', count: addedToCart, conversionFromPrevPct: pct(addedToCart, viewedProduct) },
        { key: 'begin_checkout', labelAr: 'بدء إتمام الطلب', labelEn: 'Begin Checkout', count: begunCheckout, conversionFromPrevPct: pct(begunCheckout, addedToCart) },
        { key: 'orders_created', labelAr: 'طلبات مسجلة', labelEn: 'Orders Created', count: ordersCreated, conversionFromPrevPct: pct(ordersCreated, Math.max(begunCheckout, addedToCart, 1)) },
        { key: 'orders_delivered', labelAr: 'طلبات تم تسليمها', labelEn: 'Orders Delivered', count: ordersDelivered, conversionFromPrevPct: pct(ordersDelivered, ordersCreated) },
      ],
      abandonedCarts: {
        sessionsCount: abandoned.length,
        estimatedValueEgp,
        abandonmentRatePct:
          addedToCart > 0 ? Math.round((abandoned.length / addedToCart) * 100) : 0,
      },
    };
  }

  async getTrafficSources(from?: string, to?: string): Promise<TrafficSourceRowDto[]> {
    const { fromStr, toStr, startDate, endDate } = resolveDateRange(from, to);

    const [sessions, orders, adExpenses] = await Promise.all([
      this.sessionModel
        .find({ startedAt: { $gte: startDate, $lte: endDate } })
        .lean()
        .exec(),
      this.orderModel
        .find({ createdAt: { $gte: startDate, $lte: endDate } })
        .lean()
        .exec(),
      this.expenseModel
        .find({ category: 'ads', date: { $gte: fromStr, $lte: toStr } })
        .lean()
        .exec(),
    ]);

    const map = new Map<string, TrafficSourceRowDto>();
    const ensure = (source: string, campaign: string) => {
      const key = `${source}::${campaign}`;
      if (!map.has(key)) {
        map.set(key, {
          source,
          campaign,
          sessions: 0,
          ordersCreated: 0,
          ordersDelivered: 0,
          deliveredRevenue: 0,
          adSpend: 0,
          roas: null,
          cacPerDelivered: null,
        });
      }
      return map.get(key)!;
    };

    for (const s of sessions) {
      const row = ensure(
        s.utm?.source || s.referrerDomain || 'direct',
        s.utm?.campaign || '(none)',
      );
      row.sessions += 1;
    }

    for (const o of orders) {
      const row = ensure(
        o.attribution?.utmSource || o.attribution?.referrerDomain || 'direct',
        o.attribution?.utmCampaign || '(none)',
      );
      row.ordersCreated += 1;
      if (o.orderStatus === 'delivered') {
        row.ordersDelivered += 1;
        row.deliveredRevenue += Math.max(0, o.subtotal - o.discountTotal);
      }
    }

    for (const exp of adExpenses) {
      const row = ensure(exp.utmSource || 'ads', exp.utmCampaign || '(none)');
      row.adSpend += exp.amount;
    }

    return Array.from(map.values())
      .map((row) => ({
        ...row,
        roas: row.adSpend > 0 ? Math.round((row.deliveredRevenue / row.adSpend) * 100) / 100 : null,
        cacPerDelivered:
          row.adSpend > 0 && row.ordersDelivered > 0
            ? Math.round(row.adSpend / row.ordersDelivered)
            : null,
      }))
      .sort((a, b) => b.deliveredRevenue - a.deliveredRevenue || b.sessions - a.sessions);
  }

  async getProfitLossReport(from?: string, to?: string): Promise<ProfitLossReportDto> {
    const { fromStr, toStr, startDate, endDate } = resolveDateRange(from, to);

    const [orders, expenses] = await Promise.all([
      this.orderModel
        .find({ createdAt: { $gte: startDate, $lte: endDate } })
        .lean()
        .exec(),
      this.expenseModel
        .find({ date: { $gte: fromStr, $lte: toStr } })
        .lean()
        .exec(),
    ]);

    return calculateProfitLoss({ from: fromStr, to: toStr }, orders, expenses);
  }

  async getInventoryIntelligence(): Promise<InventoryIntelligenceDto> {
    const cutoff30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [products, categories, settings, orders30d, viewsAgg] = await Promise.all([
      this.productModel.find().select('+costPrice').lean().exec(),
      this.categoryModel.find().lean().exec(),
      this.settingsModel.findOne({ singletonKey: 'default' }).lean().exec(),
      this.orderModel
        .find({
          createdAt: { $gte: cutoff30d },
          orderStatus: { $nin: ['cancelled', 'returned'] },
        })
        .lean()
        .exec(),
      this.eventModel
        .aggregate<{ _id: Types.ObjectId; views: number }>([
          {
            $match: {
              eventType: 'view_item',
              productId: { $exists: true, $ne: null },
              createdAt: { $gte: cutoff30d },
            },
          },
          { $group: { _id: '$productId', views: { $sum: 1 } } },
        ])
        .exec(),
    ]);

    const soldMap = new Map<string, number>();
    for (const o of orders30d) {
      for (const item of o.items) {
        if (!item.productId) continue;
        const pid = item.productId.toString();
        soldMap.set(pid, (soldMap.get(pid) ?? 0) + item.quantity);
      }
    }

    const viewsMap = new Map(viewsAgg.map((v) => [v._id.toString(), v.views]));
    const catMap = new Map(categories.map((c) => [c._id.toString(), c]));
    const catAgg = new Map<
      string,
      { categoryId: string; nameAr: string; nameEn?: string; skuCount: number; totalUnits: number; capitalEgp: number }
    >();

    let totalStockCapitalEgp = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    const items = products.map((p) => {
      const pid = p._id.toString();
      const costPrice = p.costPrice ?? 0;
      const stockValueEgp = p.stockQuantity * costPrice;
      totalStockCapitalEgp += stockValueEgp;

      if (p.stockQuantity <= 0) outOfStockCount += 1;
      else if (p.stockQuantity <= p.lowStockThreshold) lowStockCount += 1;

      const primaryCatId = p.categoryIds?.[0]?.toString() ?? 'uncategorized';
      const catDoc = catMap.get(primaryCatId);
      if (!catAgg.has(primaryCatId)) {
        catAgg.set(primaryCatId, {
          categoryId: primaryCatId,
          nameAr: catDoc?.name.ar ?? 'أخرى',
          nameEn: catDoc?.name.en ?? 'Other',
          skuCount: 0,
          totalUnits: 0,
          capitalEgp: 0,
        });
      }
      const cEntry = catAgg.get(primaryCatId)!;
      cEntry.skuCount += 1;
      cEntry.totalUnits += p.stockQuantity;
      cEntry.capitalEgp += stockValueEgp;

      const unitsSold30d = soldMap.get(pid) ?? 0;
      const dailyVelocity = Math.round((unitsSold30d / 30) * 100) / 100;
      const daysOfStockRemaining =
        dailyVelocity > 0 ? Math.round(p.stockQuantity / dailyVelocity) : null;

      return {
        productId: pid,
        nameAr: p.name.ar,
        nameEn: p.name.en,
        sku: p.sku,
        stockQuantity: p.stockQuantity,
        lowStockThreshold: p.lowStockThreshold,
        costPrice,
        stockValueEgp,
        unitsSold30d,
        dailyVelocity,
        daysOfStockRemaining,
        views30d: viewsMap.get(pid) ?? 0,
        classification: classifyInventoryVelocity(p.stockQuantity, unitsSold30d),
      };
    });

    const inventoryBudgetCapEgp = settings?.inventoryBudgetCapEgp ?? 8000;
    const budgetUtilizationPct =
      inventoryBudgetCapEgp > 0
        ? Math.round((totalStockCapitalEgp / inventoryBudgetCapEgp) * 100)
        : 0;

    return {
      totalStockCapitalEgp,
      inventoryBudgetCapEgp,
      budgetUtilizationPct,
      lowStockCount,
      outOfStockCount,
      byCategory: Array.from(catAgg.values()).sort((a, b) => b.capitalEgp - a.capitalEgp),
      items: items.sort((a, b) => b.unitsSold30d - a.unitsSold30d || b.stockValueEgp - a.stockValueEgp),
    };
  }

  // ==================== EXPENSES CRUD ====================

  async listExpenses(from?: string, to?: string): Promise<ExpenseDto[]> {
    const filter: FilterQuery<ExpenseDocument> = {};
    if (from || to) {
      filter.date = {};
      if (from) filter.date.$gte = from;
      if (to) filter.date.$lte = to;
    }
    const docs = await this.expenseModel.find(filter).sort({ date: -1, createdAt: -1 }).limit(200).exec();
    return docs.map((d) => ({
      id: d._id.toString(),
      date: d.date,
      category: d.category,
      amount: d.amount,
      utmSource: d.utmSource,
      utmCampaign: d.utmCampaign,
      note: d.note,
    }));
  }

  async createExpense(
    data: {
      date: string;
      category: Expense['category'];
      amount: number;
      utmSource?: string;
      utmCampaign?: string;
      note: string;
    },
    actorId: string,
  ): Promise<ExpenseDto> {
    const doc = await this.expenseModel.create({
      ...data,
      createdBy: new Types.ObjectId(actorId),
    });
    return {
      id: doc._id.toString(),
      date: doc.date,
      category: doc.category,
      amount: doc.amount,
      utmSource: doc.utmSource,
      utmCampaign: doc.utmCampaign,
      note: doc.note,
    };
  }

  async deleteExpense(id: string) {
    const deleted = await this.expenseModel.findByIdAndDelete(id).exec();
    if (!deleted) {
      throw new AppException('NOT_FOUND', 'المصروف غير موجود', HttpStatus.NOT_FOUND);
    }
    return { deleted: true, id };
  }
}
