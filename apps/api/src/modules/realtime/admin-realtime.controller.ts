import {
  Body,
  Controller,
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
  sendChatMessageSchema,
  updateConversationStatusSchema,
} from '@hagaty/validation';
import { AppException } from '../../common/filters/http-exception.filter';
import {
  type AdminAuthenticatedRequest,
  AdminAuthGuard,
} from '../admin-auth/admin-auth.guard';
import { RequirePermissions } from '../admin-auth/permissions.decorator';
import { RealtimeService } from './realtime.service';

@Controller('admin')
@UseGuards(AdminAuthGuard)
export class AdminRealtimeController {
  constructor(private readonly realtimeService: RealtimeService) {}

  // --- Notifications ---

  @Get('notifications')
  @RequirePermissions('dashboard:read')
  listNotifications(
    @Req() req: AdminAuthenticatedRequest,
    @Query('limit') limit?: string,
  ) {
    return this.realtimeService.listAdminNotifications(
      req.adminUser!.id,
      limit ? Number(limit) : 30,
    );
  }

  @Patch('notifications/:id/read')
  @RequirePermissions('dashboard:read')
  markRead(@Param('id') id: string, @Req() req: AdminAuthenticatedRequest) {
    return this.realtimeService.markNotificationRead(id, req.adminUser!.id);
  }

  @Patch('notifications/read-all')
  @RequirePermissions('dashboard:read')
  markAllRead(@Req() req: AdminAuthenticatedRequest) {
    return this.realtimeService.markAllNotificationsRead(req.adminUser!.id);
  }

  // --- Support Inbox ---

  @Get('conversations')
  @RequirePermissions('chat:read')
  listConversations(@Query('status') status?: string) {
    return this.realtimeService.listAdminConversations(status);
  }

  @Get('conversations/:id/messages')
  @RequirePermissions('chat:read')
  getConversationMessages(@Param('id') id: string) {
    return this.realtimeService.getAdminConversationMessages(id);
  }

  @Post('conversations/:id/messages')
  @RequirePermissions('chat:write')
  sendAdminReply(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AdminAuthenticatedRequest,
  ) {
    const parsed = sendChatMessageSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException('VALIDATION_ERROR', 'الرسالة غير صالحة', HttpStatus.BAD_REQUEST);
    }
    return this.realtimeService.sendAdminReply(
      id,
      parsed.data.text,
      {
        id: req.adminUser!.id,
        role: req.adminUser!.role,
      },
      parsed.data.replyTo,
    );
  }

  @Patch('conversations/:id/status')
  @RequirePermissions('chat:write')
  updateStatus(@Param('id') id: string, @Body() body: unknown) {
    const parsed = updateConversationStatusSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException('VALIDATION_ERROR', 'بيانات التحديث غير صالحة', HttpStatus.BAD_REQUEST);
    }
    return this.realtimeService.updateConversationStatus(id, parsed.data);
  }
}
