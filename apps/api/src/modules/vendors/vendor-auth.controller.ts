import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { vendorLoginSchema, vendorRegisterSchema } from '@hagaty/validation';
import { AppException } from '../../common/filters/http-exception.filter';
import { getEnv } from '../../config/env';
import {
  VENDOR_ACCESS_COOKIE,
  VENDOR_REFRESH_COOKIE,
  VendorAuthGuard,
  type VendorAuthenticatedRequest,
} from './vendor-auth.guard';
import { VendorsService } from './vendors.service';

@Controller()
export class VendorAuthController {
  constructor(private readonly vendorsService: VendorsService) {}

  @Get('subscription-plans/public')
  listPublicPlans() {
    return this.vendorsService.listPublicPlans();
  }

  @Post('vendors/register')
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  async register(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const parsed = vendorRegisterSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'يرجى مراجعة بيانات تسجيل المتجر',
        HttpStatus.BAD_REQUEST,
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }

    const { vendor, accessToken, refreshToken } = await this.vendorsService.registerVendor(
      parsed.data,
      req.header('user-agent') ?? '',
    );
    this.setVendorCookies(res, accessToken, refreshToken);
    return { vendor };
  }

  @Post('vendor/auth/login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  async login(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const parsed = vendorLoginSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message || 'يرجى إدخال بيانات الدخول بشكل صحيح',
        HttpStatus.BAD_REQUEST,
      );
    }

    const { vendor, accessToken, refreshToken } = await this.vendorsService.loginVendor(
      parsed.data.identifier,
      parsed.data.password,
      req.header('user-agent') ?? '',
    );
    this.setVendorCookies(res, accessToken, refreshToken);
    return { vendor };
  }

  @Post('vendor/auth/refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const raw = req.cookies?.[VENDOR_REFRESH_COOKIE] as string | undefined;
    if (!raw) {
      throw new AppException('UNAUTHORIZED', 'لا توجد جلسة تاجر نشطة', HttpStatus.UNAUTHORIZED);
    }

    const { vendor, accessToken, refreshToken } = await this.vendorsService.refreshVendor(
      raw,
      req.header('user-agent') ?? '',
    );
    this.setVendorCookies(res, accessToken, refreshToken);
    return { vendor };
  }

  @Post('vendor/auth/logout')
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const raw = req.cookies?.[VENDOR_REFRESH_COOKIE] as string | undefined;
    await this.vendorsService.logoutVendor(raw);
    this.clearVendorCookies(res);
    return { loggedOut: true };
  }

  @Get('vendor/auth/me')
  @UseGuards(VendorAuthGuard)
  async me(@Req() req: VendorAuthenticatedRequest) {
    const profile = await this.vendorsService.getOwnVendorProfile(req.vendorUser!.vendorId);
    return { vendor: req.vendorUser, profile };
  }

  private setVendorCookies(res: Response, access: string, refresh: string) {
    const env = getEnv();
    const base = {
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: 'lax' as const,
      ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
    };
    res.cookie(VENDOR_ACCESS_COOKIE, access, {
      ...base,
      maxAge: 20 * 60 * 1000,
      path: '/',
    });
    res.cookie(VENDOR_REFRESH_COOKIE, refresh, {
      ...base,
      maxAge: 14 * 24 * 60 * 60 * 1000,
      path: `/${env.API_PREFIX}/vendor/auth`,
    });
  }

  private clearVendorCookies(res: Response) {
    const env = getEnv();
    const base = {
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: 'lax' as const,
      ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
    };
    res.clearCookie(VENDOR_ACCESS_COOKIE, { ...base, path: '/' });
    res.clearCookie(VENDOR_REFRESH_COOKIE, { ...base, path: `/${env.API_PREFIX}/vendor/auth` });
  }
}
