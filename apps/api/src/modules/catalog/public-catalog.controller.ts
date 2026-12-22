import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { createStockAlertSchema } from '@hagaty/validation';
import { AppException } from '../../common/filters/http-exception.filter';
import { CatalogService } from './catalog.service';

@Controller()
export class PublicCatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get('categories')
  listCategories() {
    return this.catalogService.listPublicCategories();
  }

  @Get('categories/:slug')
  getCategory(@Param('slug') slug: string) {
    return this.catalogService.getPublicCategoryBySlug(slug);
  }

  @Get('products')
  listProducts(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('category') categorySlug?: string,
    @Query('minPrice') minPrice?: string,
    @Query('maxPrice') maxPrice?: string,
    @Query('inStock') inStock?: string,
    @Query('featured') featured?: string,
    @Query('sort') sort?: 'newest' | 'price_asc' | 'price_desc' | 'featured',
  ) {
    return this.catalogService.listPublicProducts({
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
      categorySlug,
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
      inStock: inStock === 'true',
      featured: featured === 'true',
      sort,
    });
  }

  @Get('products/:slug')
  getProduct(@Param('slug') slug: string) {
    return this.catalogService.getPublicProductBySlug(slug);
  }

  @Get('search')
  searchProducts(
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.catalogService.listPublicProducts({
      search: q ?? '',
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
  }

  @Get('bundles')
  listBundles() {
    return this.catalogService.listPublicBundles();
  }

  @Get('bundles/:slug')
  getBundle(@Param('slug') slug: string) {
    return this.catalogService.getPublicBundleBySlug(slug);
  }

  @Get('pages/:slug')
  getContentPage(@Param('slug') slug: string) {
    return this.catalogService.getPublicContentPage(slug);
  }

  @Get('store-settings/public')
  getPublicSettings() {
    return this.catalogService.getPublicStoreSettings();
  }

  @Get('sitemap-data')
  getSitemapData() {
    return this.catalogService.getSitemapData();
  }

  @Post('stock-alerts')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  createStockAlert(@Body() body: unknown) {
    const parsed = createStockAlertSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        'يرجى إدخال رقم موبايل مصري صحيح',
        HttpStatus.BAD_REQUEST,
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }
    return this.catalogService.createStockAlert(parsed.data);
  }
}
