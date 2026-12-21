import { describe, expect, it, vi } from 'vitest';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import {
  ADMIN_ACCESS_COOKIE,
  AdminAuthGuard,
  resolveEffectivePermissions,
} from './admin-auth.guard';
import {
  analyticsEventSchema,
  egyptianPhoneSchema,
} from '@hagaty/validation';

// Ensure test env has required secrets
process.env.MONGODB_URI = 'mongodb://localhost:27017/hagaty_test';
process.env.JWT_ADMIN_ACCESS_SECRET = 'test_admin_access_secret_at_least_32_characters_long';
process.env.JWT_ADMIN_REFRESH_SECRET = 'test_admin_refresh_secret_at_least_32_characters_long';

function createMockContext(cookies: Record<string, string>): ExecutionContext {
  const req: Record<string, unknown> = { cookies };
  return {
    switchToHttp: () => ({
      getRequest: () => req,
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

describe('RBAC & AdminAuthGuard', () => {
  const jwtService = new JwtService();

  it('grants finance:read to super_admin and analyst, but NOT support_agent or operations_manager', () => {
    expect(resolveEffectivePermissions('super_admin')).toContain('finance:read');
    expect(resolveEffectivePermissions('analyst')).toContain('finance:read');
    expect(resolveEffectivePermissions('support_agent')).not.toContain('finance:read');
    expect(resolveEffectivePermissions('operations_manager')).not.toContain('finance:read');
  });

  it('rejects requests without admin cookie', async () => {
    const reflector = { getAllAndOverride: vi.fn().mockReturnValue(['dashboard:read']) } as unknown as Reflector;
    const guard = new AdminAuthGuard(jwtService, reflector);
    await expect(guard.canActivate(createMockContext({}))).rejects.toThrow();
  });

  it('blocks support_agent from accessing finance:read endpoints', async () => {
    const token = await jwtService.signAsync(
      {
        sub: 'u_support',
        email: 'support@hagaty.shop',
        name: 'Support',
        role: 'support_agent',
        permissions: [],
        scope: 'admin',
      },
      { secret: process.env.JWT_ADMIN_ACCESS_SECRET },
    );
    const reflector = { getAllAndOverride: vi.fn().mockReturnValue(['finance:read']) } as unknown as Reflector;
    const guard = new AdminAuthGuard(jwtService, reflector);
    await expect(
      guard.canActivate(createMockContext({ [ADMIN_ACCESS_COOKIE]: token })),
    ).rejects.toThrow();
  });

  it('allows super_admin to access finance:read endpoints', async () => {
    const token = await jwtService.signAsync(
      {
        sub: 'u_owner',
        email: 'owner@hagaty.shop',
        name: 'Owner',
        role: 'super_admin',
        permissions: [],
        scope: 'admin',
      },
      { secret: process.env.JWT_ADMIN_ACCESS_SECRET },
    );
    const reflector = { getAllAndOverride: vi.fn().mockReturnValue(['finance:read']) } as unknown as Reflector;
    const guard = new AdminAuthGuard(jwtService, reflector);
    const allowed = await guard.canActivate(
      createMockContext({ [ADMIN_ACCESS_COOKIE]: token }),
    );
    expect(allowed).toBe(true);
  });
});

describe('Shared Validation Schemas', () => {
  it('normalizes valid Egyptian phone numbers and rejects invalid ones', () => {
    expect(egyptianPhoneSchema.parse('010 1234-5678')).toBe('+201012345678');
    expect(egyptianPhoneSchema.parse('+201555555555')).toBe('+201555555555');
    expect(() => egyptianPhoneSchema.parse('12345')).toThrow();
  });

  it('strictly rejects PII fields inside analytics events', () => {
    const valid = analyticsEventSchema.safeParse({
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
      eventType: 'view_item',
      path: '/ar/products/satin-bonnet',
      productId: 'prod_123',
    });
    expect(valid.success).toBe(true);

    const withPii = analyticsEventSchema.safeParse({
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
      eventType: 'view_item',
      path: '/ar/products/satin-bonnet',
      phone: '+201012345678',
    });
    expect(withPii.success).toBe(false);
  });
});
