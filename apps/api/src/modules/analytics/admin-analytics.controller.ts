import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { createExpenseSchema } from '@hagaty/validation';
import { AppException } from '../../common/filters/http-exception.filter';
import {
  type AdminAuthenticatedRequest,
  AdminAuthGuard,
} from '../admin-auth/admin-auth.guard';
import { RequirePermissions } from '../admin-auth/permissions.decorator';
import { AnalyticsService } from './analytics.service';

@Controller('admin')
@UseGuards(AdminAuthGuard)
export class AdminAnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('analytics/live-visitors')
  @RequirePermissions('analytics:read')
  getLiveVisitors(@Query('windowMinutes') windowMinutes?: string) {
    return this.analyticsService.getLiveVisitors(
      windowMinutes ? Math.min(30, Math.max(1, Number(windowMinutes))) : 3,
    );
  }

  @Get('analytics/products')
  @RequirePermissions('analytics:read')
  getProducts(@Query('from') from?: string, @Query('to') to?: string) {
    return this.analyticsService.getProductAnalytics(from, to);
  }

  @Get('analytics/search')
  @RequirePermissions('analytics:read')
  getSearch(@Query('from') from?: string, @Query('to') to?: string) {
    return this.analyticsService.getSearchAnalytics(from, to);
  }

  @Get('analytics/funnel')
  @RequirePermissions('analytics:read')
  getFunnel(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('utmCampaign') utmCampaign?: string,
  ) {
    return this.analyticsService.getConversionFunnel(from, to, utmCampaign);
  }

  @Get('analytics/traffic')
  @RequirePermissions('analytics:read')
  getTraffic(@Query('from') from?: string, @Query('to') to?: string) {
    return this.analyticsService.getTrafficSources(from, to);
  }

  @Get('analytics/profit-loss')
  @RequirePermissions('finance:read')
  async getProfitLoss(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('format') format?: string,
    @Res({ passthrough: true }) res?: Response,
  ) {
    const report = await this.analyticsService.getProfitLossReport(from, to);
    if (format === 'csv' && res) {
      const rows = [
        ['Metric', 'Value'],
        ['Period From', report.period.from],
        ['Period To', report.period.to],
        ['Orders Created', report.ordersCreatedCount],
        ['Orders Delivered', report.ordersDeliveredCount],
        ['Orders Returned', report.ordersReturnedCount],
        ['Refusal Rate %', report.refusalRatePct],
        ['Gross Order Value (EGP)', report.grossOrderValue],
        ['Delivered Revenue (EGP)', report.deliveredRevenue],
        ['COGS (EGP)', report.totalCogs],
        ['Packaging Cost (EGP)', report.totalPackagingCost],
        ['Merchant Shipping Subsidy (EGP)', report.merchantShippingSubsidy],
        ['Returned Shipping Loss (EGP)', report.returnedShippingLoss],
        ['Ad Spend (EGP)', report.adSpend],
        ['Contribution Margin (EGP)', report.contributionMargin],
        ['Fixed Operating Expenses (EGP)', report.fixedOperatingExpenses],
        ['Net Profit (EGP)', report.netProfit],
      ];
      const csv = rows.map((r) => r.join(',')).join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="hagaty-pnl-${report.period.from}-to-${report.period.to}.csv"`,
      );
      return csv;
    }
    return report;
  }

  @Get('analytics/inventory-intelligence')
  @RequirePermissions('inventory:read')
  getInventoryIntelligence() {
    return this.analyticsService.getInventoryIntelligence();
  }

  // --- Expenses ---

  @Get('expenses')
  @RequirePermissions('finance:read')
  listExpenses(@Query('from') from?: string, @Query('to') to?: string) {
    return this.analyticsService.listExpenses(from, to);
  }

  @Post('expenses')
  @RequirePermissions('finance:write')
  createExpense(@Body() body: unknown, @Req() req: AdminAuthenticatedRequest) {
    const parsed = createExpenseSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        'يرجى مراجعة بيانات المصروف',
        HttpStatus.BAD_REQUEST,
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }
    return this.analyticsService.createExpense(parsed.data, req.adminUser!.id);
  }

  @Delete('expenses/:id')
  @RequirePermissions('finance:write')
  deleteExpense(@Param('id') id: string) {
    return this.analyticsService.deleteExpense(id);
  }
}
