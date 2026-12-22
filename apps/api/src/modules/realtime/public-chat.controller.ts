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
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import {
  sendChatMessageSchema,
  startConversationSchema,
} from '@hagaty/validation';
import { AppException } from '../../common/filters/http-exception.filter';
import { getEnv } from '../../config/env';
import { CHAT_TOKEN_COOKIE, verifyChatToken } from './chat-token.util';
import { RealtimeService } from './realtime.service';

@Controller('conversations')
export class PublicChatController {
  constructor(private readonly realtimeService: RealtimeService) {}

  @Post()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async startConversation(
    @Body() body: unknown,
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

    const { conversation, message, chatToken } =
      await this.realtimeService.startConversation(parsed.data);

    const env = getEnv();
    res.cookie(CHAT_TOKEN_COOKIE, chatToken, {
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60 * 1000,
      path: '/',
    });

    return { conversation, message };
  }

  @Get('me')
  async getMyConversation(@Req() req: Request) {
    const verified = this.verifyGuestCookieOrNull(req);
    if (!verified) return { conversation: null, messages: [] };
    return this.realtimeService.getCustomerConversation(
      verified.conversationId,
      verified.guestSessionId,
    );
  }

  @Get(':id/messages')
  async getMessages(@Param('id') id: string, @Req() req: Request) {
    const verified = this.verifyGuestCookieOrThrow(req, id);
    return this.realtimeService.getCustomerConversation(
      verified.conversationId,
      verified.guestSessionId,
    );
  }

  @Post(':id/messages')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  async sendMessage(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    const verified = this.verifyGuestCookieOrThrow(req, id);
    const parsed = sendChatMessageSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        'الرسالة غير صالحة',
        HttpStatus.BAD_REQUEST,
      );
    }
    return this.realtimeService.sendCustomerMessage(
      verified.conversationId,
      verified.guestSessionId,
      parsed.data.text,
    );
  }

  @Patch(':id/read')
  async markRead(@Param('id') id: string, @Req() req: Request) {
    const verified = this.verifyGuestCookieOrThrow(req, id);
    return this.realtimeService.markCustomerRead(
      verified.conversationId,
      verified.guestSessionId,
    );
  }

  private verifyGuestCookieOrNull(req: Request) {
    const env = getEnv();
    const raw = req.cookies?.[CHAT_TOKEN_COOKIE] as string | undefined;
    return verifyChatToken(raw, env.CHAT_TOKEN_SECRET);
  }

  private verifyGuestCookieOrThrow(req: Request, expectedConversationId: string) {
    const verified = this.verifyGuestCookieOrNull(req);
    if (!verified || verified.conversationId !== expectedConversationId) {
      throw new AppException(
        'FORBIDDEN',
        'غير مصرح بالوصول إلى هذه المحادثة',
        HttpStatus.FORBIDDEN,
      );
    }
    return verified;
  }
}
