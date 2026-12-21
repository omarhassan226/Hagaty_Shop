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
import { adminLoginSchema } from '@hagaty/validation';
import { AppException } from '../../common/filters/http-exception.filter';
import { getEnv } from '../../config/env';
import {
  ADMIN_ACCESS_COOKIE,
  ADMIN_REFRESH_COOKIE,
  type AdminAuthenticatedRequest,
  AdminAuthGuard,
} from './admin-auth.guard';
import { AdminAuthService } from './admin-auth.service';
import { RequirePermissions } from './permissions.decorator';

@Controller('admin/auth')
export class AdminAuthController {
  constructor(private readonly adminAuthService: AdminAuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async login(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const parsed = adminLoginSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        'يرجى مراجعة البريد الإلكتروني وكلمة المرور',
        HttpStatus.BAD_REQUEST,
        parsed.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      );
    }

    const { profile, accessToken, refreshToken } =
      await this.adminAuthService.login(
        parsed.data.email,
        parsed.data.password,
        req.header('user-agent') ?? '',
      );

    this.setAuthCookies(res, accessToken, refreshToken);
    return { user: profile };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const rawRefresh = req.cookies?.[ADMIN_REFRESH_COOKIE] as string | undefined;
    if (!rawRefresh) {
      throw new AppException(
        'UNAUTHORIZED',
        'لا توجد جلسة نشطة',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const { profile, accessToken, refreshToken } =
      await this.adminAuthService.refresh(
        rawRefresh,
        req.header('user-agent') ?? '',
      );

    this.setAuthCookies(res, accessToken, refreshToken);
    return { user: profile };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const rawRefresh = req.cookies?.[ADMIN_REFRESH_COOKIE] as string | undefined;
    await this.adminAuthService.logout(rawRefresh);
    this.clearAuthCookies(res);
    return { loggedOut: true };
  }

  @Get('me')
  @UseGuards(AdminAuthGuard)
  @RequirePermissions('dashboard:read')
  getMe(@Req() req: AdminAuthenticatedRequest) {
    return { user: req.adminUser };
  }

  private setAuthCookies(
    res: Response,
    accessToken: string,
    refreshToken: string,
  ): void {
    const env = getEnv();
    const baseOptions = {
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: 'strict' as const,
      ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
    };

    res.cookie(ADMIN_ACCESS_COOKIE, accessToken, {
      ...baseOptions,
      maxAge: 15 * 60 * 1000,
      path: '/',
    });

    res.cookie(ADMIN_REFRESH_COOKIE, refreshToken, {
      ...baseOptions,
      maxAge: 14 * 24 * 60 * 60 * 1000,
      path: `/${env.API_PREFIX}/admin/auth`,
    });
  }

  private clearAuthCookies(res: Response): void {
    const env = getEnv();
    const baseOptions = {
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: 'strict' as const,
      ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
    };

    res.clearCookie(ADMIN_ACCESS_COOKIE, { ...baseOptions, path: '/' });
    res.clearCookie(ADMIN_REFRESH_COOKIE, {
      ...baseOptions,
      path: `/${env.API_PREFIX}/admin/auth`,
    });
  }
}
