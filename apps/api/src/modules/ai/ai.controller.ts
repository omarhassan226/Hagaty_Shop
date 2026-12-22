import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { aiConciergeChatSchema } from '@hagaty/validation';
import { AppException } from '../../common/filters/http-exception.filter';
import { AiService } from './ai.service';

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('status')
  getStatus() {
    return this.aiService.getStatus();
  }

  @Post('concierge')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  chatConcierge(@Body() body: unknown) {
    const parsed = aiConciergeChatSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        'يرجى كتابة سؤالك أو إرفاق صورة صالحة (JPG/PNG/WebP)',
        HttpStatus.BAD_REQUEST,
        parsed.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      );
    }
    return this.aiService.chatConcierge(parsed.data);
  }
}
