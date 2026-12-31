import {
  CanActivate,
  ExecutionContext,
  HttpStatus,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import type { Request } from 'express';
import { Model } from 'mongoose';
import type { AuthVendorProfile } from '@hagaty/shared-types';
import { AppException } from '../../common/filters/http-exception.filter';
import { getVendorJwtSecrets } from '../../config/env';
import { User, UserDocument } from '../../schemas/user.schema';
import { Vendor, VendorDocument } from '../../schemas/vendor.schema';

export const VENDOR_ACCESS_COOKIE = 'hagaty_vendor_at';
export const VENDOR_REFRESH_COOKIE = 'hagaty_vendor_rt';

export const REQUIRE_APPROVED_VENDOR_KEY = 'require_approved_vendor';
export const RequireApprovedVendor = () => SetMetadata(REQUIRE_APPROVED_VENDOR_KEY, true);

export interface VendorJwtPayload {
  sub: string; // userId
  vendorId: string;
  email: string;
  name: string;
  role: 'vendor';
  scope: 'vendor';
}

export interface VendorAuthenticatedRequest extends Request {
  vendorUser?: AuthVendorProfile;
}

@Injectable()
export class VendorAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Vendor.name) private readonly vendorModel: Model<VendorDocument>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<VendorAuthenticatedRequest>();
    const token = request.cookies?.[VENDOR_ACCESS_COOKIE] as string | undefined;

    if (!token) {
      throw new AppException(
        'UNAUTHORIZED',
        'يرجى تسجيل الدخول للوصول إلى لوحة التاجر',
        HttpStatus.UNAUTHORIZED,
      );
    }

    let accessSecret: string;
    try {
      accessSecret = getVendorJwtSecrets().accessSecret;
    } catch (err) {
      throw new AppException(
        'INTERNAL_ERROR',
        err instanceof Error ? err.message : 'Vendor auth is not configured',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }

    let payload: VendorJwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<VendorJwtPayload>(token, {
        secret: accessSecret,
      });
    } catch {
      throw new AppException(
        'UNAUTHORIZED',
        'انتهت صلاحية جلسة التاجر، يرجى تسجيل الدخول مرة أخرى',
        HttpStatus.UNAUTHORIZED,
      );
    }

    if (payload.scope !== 'vendor' || payload.role !== 'vendor' || !payload.vendorId) {
      throw new AppException(
        'FORBIDDEN',
        'غير مصرح لك بالوصول إلى لوحة التاجر',
        HttpStatus.FORBIDDEN,
      );
    }

    // Always verify live User & Vendor state from DB (immediate enforcement on suspend/deactivate)
    const [user, vendor] = await Promise.all([
      this.userModel.findById(payload.sub).exec(),
      this.vendorModel.findById(payload.vendorId).exec(),
    ]);

    if (!user || !user.isActive || user.role !== 'vendor' || !vendor) {
      throw new AppException(
        'UNAUTHORIZED',
        'حساب التاجر غير نشط أو غير موجود',
        HttpStatus.UNAUTHORIZED,
      );
    }

    // Tenant ownership integrity check: token userId must match vendor.userId
    if (vendor.userId.toString() !== user._id.toString()) {
      throw new AppException(
        'FORBIDDEN',
        'عدم تطابق ملكية حساب التاجر',
        HttpStatus.FORBIDDEN,
      );
    }

    if (vendor.approvalStatus === 'suspended') {
      throw new AppException(
        'FORBIDDEN',
        'تم إيقاف حساب متجرك مؤقتًا من قبل الإدارة، يرجى التواصل مع الدعم الفني',
        HttpStatus.FORBIDDEN,
      );
    }

    const requireApproved = this.reflector.getAllAndOverride<boolean | undefined>(
      REQUIRE_APPROVED_VENDOR_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (requireApproved && vendor.approvalStatus !== 'approved') {
      throw new AppException(
        'FORBIDDEN',
        'متجرك لا يزال قيد المراجعة ولم يتم اعتماده للنشر بعد',
        HttpStatus.FORBIDDEN,
      );
    }

    request.vendorUser = {
      userId: user._id.toString(),
      vendorId: vendor._id.toString(),
      name: user.name,
      email: user.email || '',
      phone: user.phone || vendor.phone,
      role: 'vendor',
      storeName: vendor.storeName,
      slug: vendor.slug,
      approvalStatus: vendor.approvalStatus,
      storeStatus: vendor.storeStatus,
    };

    return true;
  }
}
