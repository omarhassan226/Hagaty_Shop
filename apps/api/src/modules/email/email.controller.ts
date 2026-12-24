import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { AppException } from '../../common/filters/http-exception.filter';
import { AdminAuthGuard } from '../admin-auth/admin-auth.guard';
import { EmailService } from './email.service';

function parseOrThrow<T>(schema: z.ZodSchema<T>, body: unknown): T {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new AppException(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message || 'بيانات غير صالحة',
      HttpStatus.BAD_REQUEST,
    );
  }
  return parsed.data;
}

const testEmailSchema = z.object({
  email: z.string().trim().email('يرجى إدخال بريد إلكتروني صحيح'),
});

const customCampaignSchema = z.object({
  subject: z.string().trim().min(2, 'عنوان الرسالة مطلوب').max(160),
  headline: z.string().trim().min(2, 'العنوان الرئيسي مطلوب').max(180),
  message: z.string().trim().min(5, 'محتوى الرسالة مطلوب').max(4000),
  couponCode: z.string().trim().max(40).optional(),
  ctaLabel: z.string().trim().max(80).optional(),
  ctaUrl: z.string().trim().max(400).optional(),
  productIds: z.array(z.string().trim()).max(8).optional(),
});

@Controller()
export class EmailController {
  constructor(private readonly emailService: EmailService) {}

  @Get('email/unsubscribe')
  @Header('Content-Type', 'text/html; charset=utf-8')
  async unsubscribe(@Query('token') token: string) {
    const ok = await this.emailService.unsubscribeByToken(token);
    return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>إلغاء الاشتراك — حاجاتي</title></head>
<body style="font-family:Tahoma,Arial,sans-serif;background:#f0fdfa;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:16px;">
  <div style="background:#fff;border:1px solid #ccfbf1;border-radius:20px;padding:32px;max-width:420px;text-align:center;box-shadow:0 10px 25px rgba(15,118,110,0.08);">
    <h1 style="color:#0f766e;margin:0 0 12px;font-size:22px;">${ok ? 'تم إلغاء اشتراكك بنجاح' : 'الرابط غير صالح أو تم إلغاؤه مسبقاً'}</h1>
    <p style="color:#475569;font-size:14px;line-height:1.8;margin:0 0 20px;">
      ${ok ? 'لن تتلقى رسائل بريدية جديدة من حاجاتي. يمكنك العودة والاشتراك في أي وقت من المتجر.' : 'إذا كنت لا تزال تتلقى رسائل، تواصل معنا من صفحة تواصل معنا.'}
    </p>
    <a href="https://hagaty.shop/ar" style="display:inline-block;background:#0f766e;color:#fff;text-decoration:none;font-weight:700;padding:10px 22px;border-radius:12px;font-size:14px;">العودة لمتجر حاجاتي</a>
  </div>
</body>
</html>`;
  }

  @Get('admin/email/overview')
  @UseGuards(AdminAuthGuard)
  getOverview() {
    return this.emailService.getAdminEmailOverview();
  }

  @Post('admin/email/test')
  @UseGuards(AdminAuthGuard)
  sendTest(@Body() body: unknown) {
    const { email } = parseOrThrow(testEmailSchema, body);
    return this.emailService.sendTestEmail(email);
  }

  @Post('admin/email/campaigns/send')
  @UseGuards(AdminAuthGuard)
  sendCampaign(@Body() body: unknown) {
    const data = parseOrThrow(customCampaignSchema, body);
    return this.emailService.sendCustomCampaign(data);
  }

  @Post('admin/email/notify-product/:id')
  @UseGuards(AdminAuthGuard)
  notifyProduct(@Param('id') id: string) {
    return this.emailService.notifyProductById(id);
  }

  @Patch('admin/email/subscribers/:id/toggle')
  @UseGuards(AdminAuthGuard)
  toggleSubscriber(@Param('id') id: string) {
    return this.emailService.toggleSubscriber(id);
  }

  @Delete('admin/email/subscribers/:id')
  @UseGuards(AdminAuthGuard)
  deleteSubscriber(@Param('id') id: string) {
    return this.emailService.deleteSubscriber(id);
  }
}
