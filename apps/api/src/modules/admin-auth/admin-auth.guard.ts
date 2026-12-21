import {
  CanActivate,
  ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import {
  ADMIN_ROLES,
  type AdminRole,
  type AuthAdminProfile,
  type Permission,
  ROLE_PERMISSIONS,
} from '@hagaty/shared-types';
import { AppException } from '../../common/filters/http-exception.filter';
import { getEnv } from '../../config/env';
import { REQUIRED_PERMISSIONS_KEY } from './permissions.decorator';

export const ADMIN_ACCESS_COOKIE = 'hagaty_admin_at';
export const ADMIN_REFRESH_COOKIE = 'hagaty_admin_rt';

export interface AdminJwtPayload {
  sub: string;
  email: string;
  name: string;
  role: AdminRole;
  permissions: Permission[];
  scope: 'admin';
}

export interface AdminAuthenticatedRequest extends Request {
  adminUser?: AuthAdminProfile;
}

export function resolveEffectivePermissions(
  role: AdminRole,
  extraPermissions: Permission[] = [],
): Permission[] {
  const base = ROLE_PERMISSIONS[role] ?? [];
  return Array.from(new Set([...base, ...extraPermissions]));
}

@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AdminAuthenticatedRequest>();
    const token = request.cookies?.[ADMIN_ACCESS_COOKIE] as string | undefined;

    if (!token) {
      throw new AppException(
        'UNAUTHORIZED',
        'يرجى تسجيل الدخول للوصول إلى لوحة التحكم',
        HttpStatus.UNAUTHORIZED,
      );
    }

    let payload: AdminJwtPayload;
    try {
      const env = getEnv();
      payload = await this.jwtService.verifyAsync<AdminJwtPayload>(token, {
        secret: env.JWT_ADMIN_ACCESS_SECRET,
      });
    } catch {
      throw new AppException(
        'UNAUTHORIZED',
        'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مرة أخرى',
        HttpStatus.UNAUTHORIZED,
      );
    }

    if (
      payload.scope !== 'admin' ||
      !ADMIN_ROLES.includes(payload.role)
    ) {
      throw new AppException(
        'FORBIDDEN',
        'غير مصرح لك بالوصول إلى لوحة التحكم',
        HttpStatus.FORBIDDEN,
      );
    }

    const effectivePermissions = resolveEffectivePermissions(
      payload.role,
      payload.permissions,
    );

    const requiredPermissions = this.reflector.getAllAndOverride<
      Permission[] | undefined
    >(REQUIRED_PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);

    if (requiredPermissions && requiredPermissions.length > 0) {
      const hasAll = requiredPermissions.every((perm) =>
        effectivePermissions.includes(perm),
      );
      if (!hasAll) {
        throw new AppException(
          'FORBIDDEN',
          'ليس لديك الصلاحية الكافية لتنفيذ هذا الإجراء',
          HttpStatus.FORBIDDEN,
        );
      }
    }

    request.adminUser = {
      id: payload.sub,
      name: payload.name,
      email: payload.email,
      role: payload.role,
      permissions: effectivePermissions,
    };

    return true;
  }
}
