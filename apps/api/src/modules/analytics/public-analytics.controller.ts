import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { analyticsIngestSchema } from '@hagaty/validation';
import { z } from 'zod';
import { AppException } from '../../common/filters/http-exception.filter';
import { AnalyticsService } from './analytics.service';

const heartbeatSchema = z
  .object({
    sessionId: z.string().uuid(),
    path: z.string().trim().max(300),
    deviceType: z.enum(['mobile', 'tablet', 'desktop']).optional(),
  })
  .strict();

@Controller('analytics')
export class PublicAnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Post('events')
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  async ingest(@Body() body: unknown) {
    const parsed = analyticsIngestSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        'Invalid analytics event payload',
        HttpStatus.BAD_REQUEST,
      );
    }
    await this.analyticsService.ingestEvent(parsed.data);
    return { accepted: true };
  }

  @Post('heartbeat')
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  async heartbeat(@Body() body: unknown) {
    const parsed = heartbeatSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException('VALIDATION_ERROR', 'Invalid heartbeat', HttpStatus.BAD_REQUEST);
    }
    await this.analyticsService.heartbeat(
      parsed.data.sessionId,
      parsed.data.path,
      parsed.data.deviceType,
    );
    return { accepted: true };
  }
}
