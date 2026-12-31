import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  adminCreateLedgerEntrySchema,
  adminModerateReviewSchema,
  adminProductDecisionSchema,
  adminVendorDecisionSchema,
  createVendorReviewSchema,
  reportVendorReviewSchema,
  updateVendorStoreSchema,
  vendorCreateProductSchema,
  vendorUpdateOrderStatusSchema,
  vendorUpdateProductSchema,
} from '@hagaty/validation';
import { AppException } from '../../common/filters/http-exception.filter';
import {
  AdminAuthGuard,
  type AdminAuthenticatedRequest,
} from '../admin-auth/admin-auth.guard';
import { RequirePermissions } from '../admin-auth/permissions.decorator';
import {
  RequireApprovedVendor,
  VendorAuthGuard,
  type VendorAuthenticatedRequest,
} from './vendor-auth.guard';
import { VendorsService } from './vendors.service';
import { VendorProductsService } from './vendor-products.service';
import { VendorOrdersService } from './vendor-orders.service';
import { VendorFinanceService } from './vendor-finance.service';

@Controller()
export class VendorsController {
  constructor(
    private readonly vendorsService: VendorsService,
    private readonly vendorProductsService: VendorProductsService,
    private readonly vendorOrdersService: VendorOrdersService,
    private readonly vendorFinanceService: VendorFinanceService,
  ) {}

  // ==================== VENDOR PORTAL ENDPOINTS (STRICT TENANT ISOLATION) ====================

  @Get('vendor/store')
  @UseGuards(VendorAuthGuard)
  getOwnStore(@Req() req: VendorAuthenticatedRequest) {
    return this.vendorsService.getOwnVendorProfile(req.vendorUser!.vendorId);
  }

  @Patch('vendor/store')
  @UseGuards(VendorAuthGuard)
  updateOwnStore(
    @Req() req: VendorAuthenticatedRequest,
    @Body() body: unknown,
  ) {
    const parsed = updateVendorStoreSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'بيانات المتجر غير صالحة أو تحتوي على حقول غير مسموح بها',
        HttpStatus.BAD_REQUEST,
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }

    return this.vendorsService.updateOwnStore(
      req.vendorUser!.vendorId,
      req.vendorUser!.userId,
      parsed.data,
    );
  }

  /**
   * Approved-only publish readiness check endpoint (Phase 2 product creation will also use @RequireApprovedVendor)
   */
  @Get('vendor/publish-eligibility')
  @UseGuards(VendorAuthGuard)
  @RequireApprovedVendor()
  checkPublishEligibility(@Req() req: VendorAuthenticatedRequest) {
    return {
      eligible: true,
      vendorId: req.vendorUser!.vendorId,
      approvalStatus: req.vendorUser!.approvalStatus,
    };
  }

  // --- Vendor Products CRUD (Strict Tenant Isolation + Approved-Only Creation) ---

  @Get('vendor/products')
  @UseGuards(VendorAuthGuard)
  listVendorProducts(@Req() req: VendorAuthenticatedRequest) {
    return this.vendorProductsService.listVendorProducts(req.vendorUser!.vendorId);
  }

  @Post('vendor/products')
  @UseGuards(VendorAuthGuard)
  @RequireApprovedVendor()
  createVendorProduct(
    @Req() req: VendorAuthenticatedRequest,
    @Body() body: unknown,
  ) {
    const parsed = vendorCreateProductSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'بيانات المنتج غير صالحة',
        HttpStatus.BAD_REQUEST,
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }
    return this.vendorProductsService.createVendorProduct(
      req.vendorUser!.vendorId,
      req.vendorUser!.userId,
      parsed.data,
    );
  }

  @Patch('vendor/products/:id')
  @UseGuards(VendorAuthGuard)
  @RequireApprovedVendor()
  updateVendorProduct(
    @Req() req: VendorAuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const parsed = vendorUpdateProductSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'بيانات التعديل غير صالحة',
        HttpStatus.BAD_REQUEST,
      );
    }
    return this.vendorProductsService.updateVendorProduct(
      req.vendorUser!.vendorId,
      req.vendorUser!.userId,
      id,
      parsed.data,
    );
  }

  @Delete('vendor/products/:id')
  @UseGuards(VendorAuthGuard)
  deleteVendorProduct(
    @Req() req: VendorAuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.vendorProductsService.deleteVendorProduct(
      req.vendorUser!.vendorId,
      req.vendorUser!.userId,
      id,
    );
  }

  // --- Vendor Orders (Strict Tenant Isolation + Data Minimization) ---

  @Get('vendor/orders')
  @UseGuards(VendorAuthGuard)
  listVendorOrders(
    @Req() req: VendorAuthenticatedRequest,
    @Query('status') status?: string,
  ) {
    return this.vendorOrdersService.listVendorOrders(req.vendorUser!.vendorId, status);
  }

  @Patch('vendor/orders/:id/status')
  @UseGuards(VendorAuthGuard)
  @RequireApprovedVendor()
  updateVendorOrderStatus(
    @Req() req: VendorAuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const parsed = vendorUpdateOrderStatusSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'بيانات تحديث حالة الطلب غير صالحة',
        HttpStatus.BAD_REQUEST,
      );
    }
    return this.vendorOrdersService.updateVendorOrderStatus(
      req.vendorUser!.vendorId,
      req.vendorUser!.userId,
      id,
      parsed.data,
    );
  }

  // ==================== ADMIN PRODUCT APPROVAL QUEUE ====================

  @Get('admin/product-approvals')
  @UseGuards(AdminAuthGuard)
  @RequirePermissions('catalog:write')
  listAdminProductApprovals() {
    return this.vendorProductsService.listAdminProductApprovals();
  }

  @Patch('admin/products/:id/decision')
  @UseGuards(AdminAuthGuard)
  @RequirePermissions('catalog:write')
  decideAdminProduct(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AdminAuthenticatedRequest,
  ) {
    const parsed = adminProductDecisionSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'قرار المراجعة غير صالح',
        HttpStatus.BAD_REQUEST,
      );
    }
    return this.vendorProductsService.decideAdminProduct(id, req.adminUser!, parsed.data);
  }

  // ==================== PUBLIC VENDOR STOREFRONT PAGE ====================

  @Get('stores/:slug')
  getPublicStore(@Param('slug') slug: string) {
    return this.vendorsService.getPublicStoreBySlug(slug);
  }

  @Post('stores/:slug/whatsapp-click')
  trackWhatsappClick(@Param('slug') slug: string) {
    return this.vendorFinanceService.trackStoreWhatsappClick(slug);
  }

  @Get('stores/:slug/reviews')
  listPublicStoreReviews(@Param('slug') slug: string) {
    return this.vendorFinanceService.listPublicVendorReviews(slug);
  }

  @Post('stores/:slug/reviews')
  createPublicStoreReview(@Param('slug') slug: string, @Body() body: unknown) {
    const parsed = createVendorReviewSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'بيانات التقييم غير صالحة',
        HttpStatus.BAD_REQUEST,
      );
    }
    return this.vendorFinanceService.createVendorReview(slug, parsed.data);
  }

  @Post('stores/reviews/:id/report')
  reportStoreReview(@Param('id') id: string, @Body() body: unknown) {
    const parsed = reportVendorReviewSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'اكتب سبب الإبلاغ',
        HttpStatus.BAD_REQUEST,
      );
    }
    return this.vendorFinanceService.reportVendorReview(id, parsed.data.reason);
  }

  // ==================== VENDOR FINANCE & ANALYTICS ====================

  @Get('vendor/finance')
  @UseGuards(VendorAuthGuard)
  getVendorFinance(@Req() req: VendorAuthenticatedRequest) {
    return this.vendorFinanceService.getVendorFinanceSummary(req.vendorUser!.vendorId);
  }

  @Get('vendor/analytics')
  @UseGuards(VendorAuthGuard)
  getVendorAnalytics(@Req() req: VendorAuthenticatedRequest) {
    return this.vendorFinanceService.getVendorAnalytics(req.vendorUser!.vendorId);
  }

  // ==================== ADMIN MARKETPLACE FINANCE & REVIEW MODERATION ====================

  @Get('admin/marketplace/ledger')
  @UseGuards(AdminAuthGuard)
  @RequirePermissions('finance:read')
  listAdminLedger(@Query('vendorId') vendorId?: string) {
    return this.vendorFinanceService.adminListLedgerEntries(vendorId);
  }

  @Post('admin/marketplace/ledger')
  @UseGuards(AdminAuthGuard)
  @RequirePermissions('finance:write')
  createAdminLedgerEntry(
    @Body() body: unknown,
    @Req() req: AdminAuthenticatedRequest,
  ) {
    const parsed = adminCreateLedgerEntrySchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'بيانات القيد المالي غير صالحة',
        HttpStatus.BAD_REQUEST,
      );
    }
    return this.vendorFinanceService.adminCreateLedgerEntry(req.adminUser!, parsed.data);
  }

  @Get('admin/marketplace/flagged-reviews')
  @UseGuards(AdminAuthGuard)
  @RequirePermissions('vendors:read')
  listFlaggedVendorReviews() {
    return this.vendorFinanceService.adminListFlaggedReviews();
  }

  @Patch('admin/marketplace/reviews/:id/moderate')
  @UseGuards(AdminAuthGuard)
  @RequirePermissions('vendors:approve')
  moderateVendorReview(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AdminAuthenticatedRequest,
  ) {
    const parsed = adminModerateReviewSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        'قرار المراجعة غير صالح',
        HttpStatus.BAD_REQUEST,
      );
    }
    return this.vendorFinanceService.adminModerateReview(
      id,
      req.adminUser!,
      parsed.data.action,
    );
  }

  // ==================== ADMIN VENDOR GOVERNANCE ENDPOINTS ====================

  @Get('admin/vendors')
  @UseGuards(AdminAuthGuard)
  @RequirePermissions('vendors:read')
  listAdminVendors(
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    return this.vendorsService.listAdminVendors({ status, search });
  }

  @Get('admin/vendors/:id')
  @UseGuards(AdminAuthGuard)
  @RequirePermissions('vendors:read')
  getAdminVendorDetail(@Param('id') id: string) {
    return this.vendorsService.getAdminVendorDetail(id);
  }

  @Patch('admin/vendors/:id/decision')
  @UseGuards(AdminAuthGuard)
  @RequirePermissions('vendors:approve')
  decideAdminVendor(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AdminAuthenticatedRequest,
  ) {
    const parsed = adminVendorDecisionSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'قرار غير صالح',
        HttpStatus.BAD_REQUEST,
      );
    }

    return this.vendorsService.decideAdminVendor(id, req.adminUser!, parsed.data);
  }
}
