import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { adminVendorDecisionSchema, updateVendorStoreSchema } from '@hagaty/validation';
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

@Controller()
export class VendorsController {
  constructor(private readonly vendorsService: VendorsService) {}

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
