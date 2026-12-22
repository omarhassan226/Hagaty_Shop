import {
  CanActivate,
  ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import type { CustomerProfileAuthDto } from '@hagaty/shared-types';
import { AppException } from '../../common/filters/http-exception.filter';
import { getEnv } from '../../config/env';

export const CUSTOMER_ACCESS_COOKIE = 'hagaty_cust_at';
export const CUSTOMER_REFRESH_COOKIE = 'hagaty_cust_rt';

export interface CustomerJwtPayload {
  sub: string;
  name: string;
  phone: string;
  email?: string;
  scope: 'customer';
}

export interface CustomerAuthenticatedRequest extends Request {
  customerUser?: CustomerProfileAuthDto;
}

@Injectable()
export class CustomerAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<CustomerAuthenticatedRequest>();
    const token = request.cookies?.[CUSTOMER_ACCESS_COOKIE] as string | undefined;

    if (!token) {
      throw new AppException(
        'UNAUTHORIZED',
        'يرجى تسجيل الدخول للوصول إلى حسابك',
        HttpStatus.UNAUTHORIZED,
      );
    }

    try {
      const env = getEnv();
      const payload = await this.jwtService.verifyAsync<CustomerJwtPayload>(
        token,
        { secret: env.JWT_CUSTOMER_ACCESS_SECRET },
      );
      if (payload.scope !== 'customer') {
        throw new Error('Invalid scope');
      }
      request.customerUser = {
        id: payload.sub,
        name: payload.name,
        phone: payload.phone,
        email: payload.email,
      };
      return true;
    } catch {
      throw new AppException(
        'UNAUTHORIZED',
        'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجددًا',
        HttpStatus.UNAUTHORIZED,
      );
    }
  }
}

@Injectable()
export class OptionalCustomerAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<CustomerAuthenticatedRequest>();
    const token = request.cookies?.[CUSTOMER_ACCESS_COOKIE] as string | undefined;
    if (!token) return true;

    try {
      const env = getEnv();
      const payload = await this.jwtService.verifyAsync<CustomerJwtPayload>(
        token,
        { secret: env.JWT_CUSTOMER_ACCESS_SECRET },
      );
      if (payload.scope === 'customer') {
        request.customerUser = {
          id: payload.sub,
          name: payload.name,
          phone: payload.phone,
          email: payload.email,
        };
      }
    } catch {
      // Guest fallback — never block checkout
    }
    return true;
  }
}
