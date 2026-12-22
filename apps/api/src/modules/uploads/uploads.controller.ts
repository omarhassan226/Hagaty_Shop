import {
  Controller,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { AdminAuthGuard } from '../admin-auth/admin-auth.guard';
import { RequirePermissions } from '../admin-auth/permissions.decorator';
import { MAX_IMAGE_BYTES, UploadsService } from './uploads.service';

type UploadedMulterFile = { buffer: Buffer; size: number };

function getBaseOrigin(req: Request): string {
  const proto = req.header('x-forwarded-proto') || req.protocol || 'http';
  const host = req.header('x-forwarded-host') || req.get('host') || 'localhost:4000';
  return `${proto}://${host}`;
}

@Controller()
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  /**
   * Public image upload for customer avatars (register/profile) and order photo attachments.
   */
  @Post('uploads/image')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_IMAGE_BYTES } }),
  )
  uploadPublicImage(
    @UploadedFile() file: UploadedMulterFile | undefined,
    @Query('folder') folder: string | undefined,
    @Req() req: Request,
  ) {
    const safeFolder = folder === 'orders' ? 'orders' : 'avatars';
    return this.uploadsService.saveImage(file, safeFolder, getBaseOrigin(req));
  }

  /**
   * Admin image upload for products, categories, and bundles.
   */
  @Post('admin/uploads/image')
  @UseGuards(AdminAuthGuard)
  @RequirePermissions('catalog:write')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_IMAGE_BYTES } }),
  )
  uploadAdminImage(
    @UploadedFile() file: UploadedMulterFile | undefined,
    @Query('folder') folder: string | undefined,
    @Req() req: Request,
  ) {
    const safeFolder =
      folder === 'categories'
        ? 'categories'
        : folder === 'bundles'
          ? 'bundles'
          : 'products';
    return this.uploadsService.saveImage(file, safeFolder, getBaseOrigin(req));
  }
}
