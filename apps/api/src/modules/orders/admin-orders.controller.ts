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
  inventoryAdjustmentSchema,
  updateOrderCostsSchema,
  updateOrderPaymentSchema,
  updateOrderStatusSchema,
  upsertCouponSchema,
} from '@hagaty/validation';
import { AppException } from '../../common/filters/http-exception.filter';
import {
  type AdminAuthenticatedRequest,
  AdminAuthGuard,
} from '../admin-auth/admin-auth.guard';
import { RequirePermissions } from '../admin-auth/permissions.decorator';
import { OrdersService } from './orders.service';

@Controller('admin')
@UseGuards(AdminAuthGuard)
export class AdminOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  // --- Orders ---

  @Get('orders')
  @RequirePermissions('orders:read')
  listOrders(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    return this.ordersService.listAdminOrders({
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 25,
      status,
      search,
    });
  }

  @Get('orders/:id')
  @RequirePermissions('orders:read')
  getOrder(@Param('id') id: string) {
    return this.ordersService.getAdminOrder(id);
  }

  @Patch('orders/:id/status')
  @RequirePermissions('orders:write')
  updateStatus(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AdminAuthenticatedRequest,
  ) {
    const parsed = updateOrderStatusSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException('VALIDATION_ERROR', 'حالة الطلب غير صالحة', HttpStatus.BAD_REQUEST);
    }
    return this.ordersService.updateOrderStatus(
      id,
      parsed.data.status,
      { id: req.adminUser!.id, role: req.adminUser!.role },
      parsed.data.note,
      parsed.data.reason,
    );
  }

  @Patch('orders/:id/payment')
  @RequirePermissions('orders:write')
  updatePayment(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AdminAuthenticatedRequest,
  ) {
    const parsed = updateOrderPaymentSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException('VALIDATION_ERROR', 'حالة الدفع غير صالحة', HttpStatus.BAD_REQUEST);
    }
    return this.ordersService.updateOrderPayment(id, parsed.data.paymentStatus, {
      id: req.adminUser!.id,
      role: req.adminUser!.role,
    });
  }

  @Patch('orders/:id/costs')
  @RequirePermissions('finance:write')
  updateCosts(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AdminAuthenticatedRequest,
  ) {
    const parsed = updateOrderCostsSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException('VALIDATION_ERROR', 'قيم التكاليف غير صالحة', HttpStatus.BAD_REQUEST);
    }
    return this.ordersService.updateOrderCosts(id, parsed.data, {
      id: req.adminUser!.id,
      role: req.adminUser!.role,
    });
  }

  @Patch('orders/:id/notes')
  @RequirePermissions('orders:write')
  updateNotes(@Param('id') id: string, @Body() body: { internalNotes?: string }) {
    return this.ordersService.updateOrderNotes(id, String(body?.internalNotes ?? ''));
  }

  // --- Inventory Ledger ---

  @Post('inventory/adjustments')
  @RequirePermissions('inventory:write')
  adjustInventory(
    @Body() body: unknown,
    @Req() req: AdminAuthenticatedRequest,
  ) {
    const parsed = inventoryAdjustmentSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        'يرجى مراجعة بيانات تعديل المخزون',
        HttpStatus.BAD_REQUEST,
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }
    return this.ordersService.adjustInventory(parsed.data, {
      id: req.adminUser!.id,
      role: req.adminUser!.role,
    });
  }

  @Get('inventory/movements')
  @RequirePermissions('inventory:read')
  listMovements(@Query('limit') limit?: string) {
    return this.ordersService.listInventoryMovements(limit ? Number(limit) : 50);
  }

  // --- Customer CRM ---

  @Get('customers')
  @RequirePermissions('customers:read')
  listCustomers(
    @Query('search') search?: string,
    @Query('risk') risk?: string,
  ) {
    return this.ordersService.listCustomers(search, risk);
  }

  @Get('customers/:id')
  @RequirePermissions('customers:read')
  getCustomer(@Param('id') id: string) {
    return this.ordersService.getCustomerDetail(id);
  }

  @Patch('customers/:id/notes')
  @RequirePermissions('customers:write')
  updateCustomerNotes(
    @Param('id') id: string,
    @Body() body: { internalNotes?: string },
  ) {
    return this.ordersService.updateCustomerNotes(id, String(body?.internalNotes ?? ''));
  }

  // --- Audit Logs ---

  @Get('audit-logs')
  @RequirePermissions('audit:read')
  listAuditLogs(@Query('limit') limit?: string) {
    return this.ordersService.listAuditLogs(limit ? Number(limit) : 50);
  }

  // --- Coupons ---

  @Get('coupons')
  @RequirePermissions('catalog:read')
  listCoupons() {
    return this.ordersService.listCoupons();
  }

  @Post('coupons')
  @RequirePermissions('catalog:write')
  createCoupon(@Body() body: unknown) {
    const parsed = upsertCouponSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        'يرجى مراجعة بيانات الكوبون',
        HttpStatus.BAD_REQUEST,
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }
    return this.ordersService.createCoupon(parsed.data);
  }

  @Patch('coupons/:id')
  @RequirePermissions('catalog:write')
  toggleCoupon(@Param('id') id: string, @Body() body: { isActive?: boolean }) {
    return this.ordersService.toggleCoupon(id, Boolean(body?.isActive));
  }

  @Delete('coupons/:id')
  @RequirePermissions('catalog:write')
  deleteCoupon(@Param('id') id: string) {
    return this.ordersService.deleteCoupon(id);
  }
}
