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
  adminProductDecisionSchema,
  adminVendorDecisionSchema,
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

@Controller()
export class VendorsController {
  constructor(
    private readonly vendorsService: VendorsService,
    private readonly vendorProductsService: VendorProductsService,
    private readonly vendorOrdersService: VendorOrdersService,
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
