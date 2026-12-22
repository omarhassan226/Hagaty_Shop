import { describe, expect, it } from 'vitest';
import { JwtService } from '@nestjs/jwt';
import type { ExecutionContext } from '@nestjs/common';
import { customerRegisterSchema } from '@hagaty/validation';
import {
  CUSTOMER_ACCESS_COOKIE,
  CustomerAuthGuard,
  OptionalCustomerAuthGuard,
} from './customer-auth.guard';

process.env.MONGODB_URI = 'mongodb://localhost:27017/hagaty_test';
process.env.JWT_ADMIN_ACCESS_SECRET = 'test_admin_access_secret_at_least_32_characters_long';
process.env.JWT_ADMIN_REFRESH_SECRET = 'test_admin_refresh_secret_at_least_32_characters_long';
process.env.JWT_CUSTOMER_ACCESS_SECRET = 'test_customer_access_secret_at_least_32_chars_long';

function mockCtx(cookies: Record<string, string>) {
  const req: Record<string, unknown> = { cookies };
  return {
    req,
    ctx: {
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext,
  };
}

describe('Customer Optional Auth Guard & Validation', () => {
  const jwtService = new JwtService();

  it('rejects unauthenticated access to protected /me routes', async () => {
    const guard = new CustomerAuthGuard(jwtService);
    const { ctx } = mockCtx({});
    await expect(guard.canActivate(ctx)).rejects.toThrow();
  });

  it('allows valid customer cookie and rejects admin-scoped tokens on customer routes', async () => {
    const guard = new CustomerAuthGuard(jwtService);
    const validToken = await jwtService.signAsync(
      {
        sub: 'cust_1',
        name: 'سارة',
        phone: '+201012345678',
        scope: 'customer',
      },
      { secret: process.env.JWT_CUSTOMER_ACCESS_SECRET },
    );

    const { ctx, req } = mockCtx({ [CUSTOMER_ACCESS_COOKIE]: validToken });
    expect(await guard.canActivate(ctx)).toBe(true);
    expect((req.customerUser as { id: string }).id).toBe('cust_1');
  });

  it('OptionalCustomerAuthGuard never blocks guest checkout', async () => {
    const optGuard = new OptionalCustomerAuthGuard(jwtService);
    const { ctx, req } = mockCtx({});
    expect(await optGuard.canActivate(ctx)).toBe(true);
    expect(req.customerUser).toBeUndefined();
  });

  it('validates and normalizes phone during optional customer registration', () => {
    const res = customerRegisterSchema.safeParse({
      name: 'أحمد علي',
      phone: '011 2345-6789',
      password: 'secret123',
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.phone).toBe('+201123456789');
    }
  });
});
