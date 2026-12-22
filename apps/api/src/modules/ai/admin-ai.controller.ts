import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { adminAiAdvisorSchema, adminAiAutofillSchema } from '@hagaty/validation';
import { AppException } from '../../common/filters/http-exception.filter';
import { AdminAuthGuard } from '../admin-auth/admin-auth.guard';
import { RequirePermissions } from '../admin-auth/permissions.decorator';
import { AdminAiService } from './admin-ai.service';

@Controller('admin/ai')
@UseGuards(AdminAuthGuard)
export class AdminAiController {
  constructor(private readonly adminAiService: AdminAiService) {}

  @Post('autofill')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('catalog:write')
  autofill(@Body() body: unknown) {
    const parsed = adminAiAutofillSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        'يرجى مراجعة بيانات طلب الذكاء الاصطناعي',
        HttpStatus.BAD_REQUEST,
        parsed.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      );
    }
    return this.adminAiService.autofillEntity(parsed.data);
  }

  @Post('advisor')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('dashboard:read')
  advisor(@Body() body: unknown) {
    const parsed = adminAiAdvisorSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppException(
        'VALIDATION_ERROR',
        'يرجى مراجعة السؤال المدخل',
        HttpStatus.BAD_REQUEST,
        parsed.error.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        })),
      );
    }
    return this.adminAiService.analyzeBusiness(parsed.data);
  }
}
