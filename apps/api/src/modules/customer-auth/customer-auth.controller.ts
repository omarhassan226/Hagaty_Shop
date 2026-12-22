import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import {
  customerLoginSchema,
  customerRegisterSchema,
  updateCustomerProfileSchema,
  upsertCustomerAddressSchema,
} from '@hagaty/validation';
import { AppException } from '../../common/filters/http-exception.filter';
import { getEnv } from '../../config/env';
import { CHAT_TOKEN_COOKIE } from '../realtime/chat-token.util';
import { RealtimeService } from '../realtime/realtime.service';
import {
  CUSTOMER_ACCESS_COOKIE,
  CUSTOMER_REFRESH_COOKIE,
  type CustomerAuthenticatedRequest,
  CustomerAuthGuard,
} from './customer-auth.guard';
import { CustomerAuthService } from './customer-auth.service';

@Controller()
export class CustomerAuthController {
  constructor(
    private readonly customerAuthService: CustomerAuthService,
    private readonly realtimeService: RealtimeService,
  ) {}

  @Post('auth/register')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async register(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const parsed = customerRegisterSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        'يرجى مراجعة بيانات التسجيل',
        HttpStatus.BAD_REQUEST,
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }

    const { user, accessToken, refreshToken } =
      await this.customerAuthService.register(
        parsed.data,
        req.header('user-agent') ?? '',
      );
    this.setCookies(res, accessToken, refreshToken);
    return { user };
  }

  @Post('auth/login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  async login(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const parsed = customerLoginSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        'يرجى إدخال بيانات الدخول بشكل صحيح',
        HttpStatus.BAD_REQUEST,
      );
    }

    const { user, accessToken, refreshToken } =
      await this.customerAuthService.login(
        parsed.data.identifier,
        parsed.data.password,
        req.header('user-agent') ?? '',
      );
    this.setCookies(res, accessToken, refreshToken);
    return { user };
  }

  @Post('auth/refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const raw = req.cookies?.[CUSTOMER_REFRESH_COOKIE] as string | undefined;
    if (!raw) throw new AppException('UNAUTHORIZED', 'لا توجد جلسة', HttpStatus.UNAUTHORIZED);

    const { user, accessToken, refreshToken } =
      await this.customerAuthService.refresh(raw, req.header('user-agent') ?? '');
    this.setCookies(res, accessToken, refreshToken);
    return { user };
  }

  @Post('auth/logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const raw = req.cookies?.[CUSTOMER_REFRESH_COOKIE] as string | undefined;
    await this.customerAuthService.logout(raw);
    this.clearCookies(res);
    return { loggedOut: true };
  }

  @Get('me')
  @UseGuards(CustomerAuthGuard)
  async getMe(@Req() req: CustomerAuthenticatedRequest) {
    const user = await this.customerAuthService.getMe(req.customerUser!.id);
    return { user };
  }

  @Patch('me')
  @UseGuards(CustomerAuthGuard)
  async updateMe(
    @Req() req: CustomerAuthenticatedRequest,
    @Body() body: unknown,
  ) {
    const parsed = updateCustomerProfileSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException('VALIDATION_ERROR', 'بيانات غير صالحة', HttpStatus.BAD_REQUEST);
    }
    const user = await this.customerAuthService.updateMe(
      req.customerUser!.id,
      parsed.data,
    );
    return { user };
  }

  @Get('me/orders')
  @UseGuards(CustomerAuthGuard)
  listMyOrders(@Req() req: CustomerAuthenticatedRequest) {
    return this.customerAuthService.listMyOrders(
      req.customerUser!.id,
      req.customerUser!.phone,
    );
  }

  @Get('me/addresses')
  @UseGuards(CustomerAuthGuard)
  listMyAddresses(@Req() req: CustomerAuthenticatedRequest) {
    return this.customerAuthService.listMyAddresses(req.customerUser!.id);
  }

  @Post('me/addresses')
  @UseGuards(CustomerAuthGuard)
  createAddress(
    @Req() req: CustomerAuthenticatedRequest,
    @Body() body: unknown,
  ) {
    const parsed = upsertCustomerAddressSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        'يرجى مراجعة بيانات العنوان',
        HttpStatus.BAD_REQUEST,
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }
    return this.customerAuthService.createAddress(req.customerUser!.id, parsed.data);
  }

  @Delete('me/addresses/:id')
  @UseGuards(CustomerAuthGuard)
  deleteAddress(
    @Req() req: CustomerAuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.customerAuthService.deleteAddress(req.customerUser!.id, id);
  }

  // --- Customer Notifications ---

  @Get('me/notifications')
  @UseGuards(CustomerAuthGuard)
  listMyNotifications(@Req() req: CustomerAuthenticatedRequest) {
    return this.realtimeService.listCustomerNotifications(req.customerUser!.id);
  }

  @Patch('me/notifications/:id/read')
  @UseGuards(CustomerAuthGuard)
  markMyNotificationRead(
    @Param('id') id: string,
    @Req() req: CustomerAuthenticatedRequest,
  ) {
    return this.realtimeService.markCustomerNotificationRead(id, req.customerUser!.id);
  }

  @Patch('me/notifications/read-all')
  @UseGuards(CustomerAuthGuard)
  markAllMyNotificationsRead(@Req() req: CustomerAuthenticatedRequest) {
    return this.realtimeService.markAllCustomerNotificationsRead(req.customerUser!.id);
  }

  private setCookies(res: Response, access: string, refresh: string) {
    const env = getEnv();
    const base = {
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: 'lax' as const,
    };
    res.cookie(CUSTOMER_ACCESS_COOKIE, access, {
      ...base,
      maxAge: 30 * 60 * 1000,
      path: '/',
    });
    res.cookie(CUSTOMER_REFRESH_COOKIE, refresh, {
      ...base,
      maxAge: 30 * 24 * 60 * 60 * 1000,
      path: `/${env.API_PREFIX}/auth`,
    });
    // Clear any stale guest chat cookie on shared device so new account never inherits another person's guest chat
    res.clearCookie(CHAT_TOKEN_COOKIE, { ...base, path: '/' });
  }

  private clearCookies(res: Response) {
    const env = getEnv();
    const base = {
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: 'lax' as const,
    };
    res.clearCookie(CUSTOMER_ACCESS_COOKIE, { ...base, path: '/' });
    res.clearCookie(CUSTOMER_REFRESH_COOKIE, { ...base, path: `/${env.API_PREFIX}/auth` });
    res.clearCookie(CHAT_TOKEN_COOKIE, { ...base, path: '/' });
  }
}
