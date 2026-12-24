import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import {
  sendChatMessageSchema,
  startConversationSchema,
} from '@hagaty/validation';
import { AppException } from '../../common/filters/http-exception.filter';
import { getEnv } from '../../config/env';
import {
  CUSTOMER_ACCESS_COOKIE,
  type CustomerJwtPayload,
} from '../customer-auth/customer-auth.guard';
import { CHAT_TOKEN_COOKIE, verifyChatToken } from './chat-token.util';
import { RealtimeService } from './realtime.service';

@Controller('conversations')
export class PublicChatController {
  constructor(
    private readonly realtimeService: RealtimeService,
    private readonly jwtService: JwtService,
  ) {}

  @Post()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async startConversation(
    @Body() body: unknown,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const parsed = startConversationSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        'يرجى إدخال الاسم ورقم الموبايل ورسالتك',
        HttpStatus.BAD_REQUEST,
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }

    const customer = await this.extractLoggedInCustomer(req);
    const { conversation, message, chatToken } =
      await this.realtimeService.startConversation({
        ...parsed.data,
        customerId: customer?.sub,
      });

    // Only set guest chat cookie when unauthenticated
    if (!customer) {
      const env = getEnv();
      res.cookie(CHAT_TOKEN_COOKIE, chatToken, {
        httpOnly: true,
        secure: env.COOKIE_SECURE,
        sameSite: 'lax',
        maxAge: 30 * 24 * 60 * 60 * 1000,
        path: '/',
      });
    }

    return { conversation, message };
  }

  /**
   * Strict Identity Isolation:
   * - If logged in as a customer: ONLY return that customer's own conversation (never a stale guest cookie from a shared device).
   * - If guest: return conversation matching signed hagaty_chat_token cookie.
   */
  @Get('me')
  async getMyConversation(@Req() req: Request) {
    const customer = await this.extractLoggedInCustomer(req);
    if (customer) {
      return this.realtimeService.getAuthenticatedCustomerConversation(
        customer.sub,
        customer.phone,
      );
    }

    const verified = this.verifyGuestCookieOrNull(req);
    if (!verified) return { conversation: null, messages: [] };
    return this.realtimeService.getCustomerConversation(verified.conversationId, {
      guestSessionId: verified.guestSessionId,
    });
  }

  @Get(':id/messages')
  async getMessages(@Param('id') id: string, @Req() req: Request) {
    const auth = await this.resolveChatOwnerOrThrow(req, id);
    return this.realtimeService.getCustomerConversation(id, auth);
  }

  @Post(':id/messages')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  async sendMessage(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    const auth = await this.resolveChatOwnerOrThrow(req, id);
    const parsed = sendChatMessageSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        'الرسالة غير صالحة',
        HttpStatus.BAD_REQUEST,
      );
    }
    return this.realtimeService.sendCustomerMessage(
      id,
      auth,
      parsed.data.text,
      parsed.data.replyTo,
    );
  }

  @Patch(':id/read')
  async markRead(@Param('id') id: string, @Req() req: Request) {
    const auth = await this.resolveChatOwnerOrThrow(req, id);
    return this.realtimeService.markCustomerRead(id, auth);
  }

  private async extractLoggedInCustomer(
    req: Request,
  ): Promise<CustomerJwtPayload | null> {
    const token = req.cookies?.[CUSTOMER_ACCESS_COOKIE] as string | undefined;
    if (!token) return null;
    try {
      const env = getEnv();
      const payload = await this.jwtService.verifyAsync<CustomerJwtPayload>(
        token,
        { secret: env.JWT_CUSTOMER_ACCESS_SECRET },
      );
      return payload.scope === 'customer' ? payload : null;
    } catch {
      return null;
    }
  }

  private verifyGuestCookieOrNull(req: Request) {
    const env = getEnv();
    const raw = req.cookies?.[CHAT_TOKEN_COOKIE] as string | undefined;
    return verifyChatToken(raw, env.CHAT_TOKEN_SECRET);
  }

  private async resolveChatOwnerOrThrow(
    req: Request,
    expectedConversationId: string,
  ): Promise<{ guestSessionId?: string; customerId?: string; customerPhone?: string }> {
    const customer = await this.extractLoggedInCustomer(req);
    if (customer) {
      return { customerId: customer.sub, customerPhone: customer.phone };
    }
    const verified = this.verifyGuestCookieOrNull(req);
    if (!verified || verified.conversationId !== expectedConversationId) {
      throw new AppException(
        'FORBIDDEN',
        'غير مصرح بالوصول إلى هذه المحادثة',
        HttpStatus.FORBIDDEN,
      );
    }
    return { guestSessionId: verified.guestSessionId };
  }
}
