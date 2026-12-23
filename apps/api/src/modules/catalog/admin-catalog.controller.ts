import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  updateStoreSettingsSchema,
  upsertBundleSchema,
  upsertCategorySchema,
  upsertContentPageSchema,
  upsertProductSchema,
} from '@hagaty/validation';
import { AppException } from '../../common/filters/http-exception.filter';
import { AdminAuthGuard } from '../admin-auth/admin-auth.guard';
import { RequirePermissions } from '../admin-auth/permissions.decorator';
import { CatalogService } from './catalog.service';

function parseOrThrow<T>(
  schema: { safeParse: (input: unknown) => { success: true; data: T } | { success: false; error: { issues: Array<{ path: (string | number)[]; message: string }> } } },
  input: unknown,
): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    throw new AppException(
      'VALIDATION_ERROR',
      'يرجى مراجعة البيانات المدخلة',
      HttpStatus.BAD_REQUEST,
      parsed.error.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      })),
    );
  }
  return parsed.data;
}

@Controller('admin')
@UseGuards(AdminAuthGuard)
export class AdminCatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  // --- Categories ---

  @Get('categories')
  @RequirePermissions('catalog:read')
  listCategories() {
    return this.catalogService.listAdminCategories();
  }

  @Post('categories')
  @RequirePermissions('catalog:write')
  createCategory(@Body() body: unknown) {
    const data = parseOrThrow(upsertCategorySchema, body);
    return this.catalogService.createCategory(data);
  }

  @Patch('categories/:id')
  @RequirePermissions('catalog:write')
  updateCategory(@Param('id') id: string, @Body() body: unknown) {
    const data = parseOrThrow(upsertCategorySchema.partial(), body);
    return this.catalogService.updateCategory(id, data);
  }

  @Delete('categories/:id')
  @RequirePermissions('catalog:write')
  deleteCategory(@Param('id') id: string) {
    return this.catalogService.deleteCategory(id);
  }

  // --- Products ---

  @Get('products')
  @RequirePermissions('catalog:read')
  listProducts(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('status') status?: string,
  ) {
    return this.catalogService.listAdminProducts(
      page ? Number(page) : 1,
      limit ? Number(limit) : 30,
      search,
      status,
    );
  }

  @Get('products/:id')
  @RequirePermissions('catalog:read')
  getProduct(@Param('id') id: string) {
    return this.catalogService.getAdminProduct(id);
  }

  @Post('products')
  @RequirePermissions('catalog:write')
  createProduct(@Body() body: unknown) {
    const data = parseOrThrow(upsertProductSchema, body);
    return this.catalogService.createProduct(data);
  }

  @Patch('products/:id')
  @RequirePermissions('catalog:write')
  updateProduct(@Param('id') id: string, @Body() body: unknown) {
    const data = parseOrThrow(upsertProductSchema.partial(), body);
    return this.catalogService.updateProduct(id, data);
  }

  @Delete('products/:id')
  @RequirePermissions('catalog:write')
  deleteProduct(@Param('id') id: string) {
    return this.catalogService.deleteProduct(id);
  }

  // --- Bundles ---

  @Get('bundles')
  @RequirePermissions('catalog:read')
  listBundles() {
    return this.catalogService.listAdminBundles();
  }

  @Post('bundles')
  @RequirePermissions('catalog:write')
  createBundle(@Body() body: unknown) {
    const data = parseOrThrow(upsertBundleSchema, body);
    return this.catalogService.createBundle(data);
  }

  @Patch('bundles/:id')
  @RequirePermissions('catalog:write')
  updateBundle(@Param('id') id: string, @Body() body: unknown) {
    const data = parseOrThrow(upsertBundleSchema.partial(), body);
    return this.catalogService.updateBundle(id, data);
  }

  @Delete('bundles/:id')
  @RequirePermissions('catalog:write')
  deleteBundle(@Param('id') id: string) {
    return this.catalogService.deleteBundle(id);
  }

  // --- Content / Policy Pages ---

  @Get('content')
  @RequirePermissions('catalog:read')
  listContentPages() {
    return this.catalogService.listAdminContentPages();
  }

  @Put('content')
  @RequirePermissions('content:write')
  upsertContentPage(@Body() body: unknown) {
    const data = parseOrThrow(upsertContentPageSchema, body);
    return this.catalogService.upsertContentPage(data);
  }

  // --- Store Settings ---

  @Get('settings')
  @RequirePermissions('dashboard:read')
  getSettings() {
    return this.catalogService.getAdminStoreSettings();
  }

  @Patch('settings')
  @RequirePermissions('settings:write')
  updateSettings(@Body() body: unknown) {
    const data = parseOrThrow(updateStoreSettingsSchema, body);
    return this.catalogService.updateStoreSettings(data);
  }

  // --- Back-in-Stock Demand Alerts ---

  @Get('stock-alerts/summary')
  @RequirePermissions('inventory:read')
  getStockAlertsSummary() {
    return this.catalogService.getStockAlertsSummary();
  }

  // --- Reviews & Contact Messages ---

  @Get('reviews')
  @RequirePermissions('catalog:read')
  listReviews() {
    return this.catalogService.listAdminReviews();
  }

  @Delete('reviews/:id')
  @RequirePermissions('catalog:write')
  deleteReview(@Param('id') id: string) {
    return this.catalogService.deleteAdminReview(id);
  }

  @Get('contact-messages')
  @RequirePermissions('dashboard:read')
  listContactMessages() {
    return this.catalogService.listAdminContactMessages();
  }
}
