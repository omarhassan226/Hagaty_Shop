import { describe, expect, it, vi } from 'vitest';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import { Types } from 'mongoose';
import {
  updateVendorStoreSchema,
  vendorRegisterSchema,
} from '@hagaty/validation';
import { getVendorJwtSecrets } from '../../config/env';
import {
  REQUIRE_APPROVED_VENDOR_KEY,
  VENDOR_ACCESS_COOKIE,
  VendorAuthGuard,
} from './vendor-auth.guard';
import { VendorsService } from './vendors.service';

function makeExecutionContext(cookies: Record<string, string>, handler = () => {}) {
  const req: Record<string, unknown> = { cookies };
  return {
    request: req,
    ctx: {
      switchToHttp: () => ({
        getRequest: () => req,
      }),
      getHandler: () => handler,
      getClass: () => class DummyController {},
    },
  };
}

describe('Phase 1 Marketplace Security, RBAC & Tenant Isolation', () => {
  const jwtService = new JwtService({});

  it('uses isolated Vendor JWT secrets and never shares Admin secret', () => {
    const secrets = getVendorJwtSecrets();
    expect(secrets.accessSecret.length).toBeGreaterThanOrEqual(32);
    expect(secrets.refreshSecret.length).toBeGreaterThanOrEqual(32);
    expect(secrets.accessSecret).not.toBe(process.env.JWT_ADMIN_ACCESS_SECRET);
    expect(secrets.refreshSecret).not.toBe(process.env.JWT_ADMIN_REFRESH_SECRET);
  });

  it('rejects vendor registration without explicit terms acceptance', () => {
    const missingTerms = vendorRegisterSchema.safeParse({
      name: 'أحمد التاجر',
      email: 'vendor@example.com',
      phone: '01012345678',
      password: 'StrongPassword123!',
      storeName: { ar: 'متجر النور' },
      whatsappNumber: '01012345678',
      governorate: 'Cairo',
      address: 'مدينة نصر، القاهرة',
      acceptedTerms: false,
    });
    expect(missingTerms.success).toBe(false);

    const valid = vendorRegisterSchema.safeParse({
      name: 'أحمد التاجر',
      email: 'vendor@example.com',
      phone: '01012345678',
      password: 'StrongPassword123!',
      storeName: { ar: 'متجر النور' },
      whatsappNumber: '01012345678',
      governorate: 'Cairo',
      address: 'مدينة نصر، القاهرة',
      customShippingFee: 60,
      acceptedTerms: true,
    });
    expect(valid.success).toBe(true);
  });

  it('blocks privilege escalation fields in updateVendorStoreSchema (.strict())', () => {
    const malicious = updateVendorStoreSchema.safeParse({
      storeName: { ar: 'متجر معدل' },
      approvalStatus: 'approved',
      vendorId: '507f1f77bcf86cd799439011',
      commissionRateOverride: 0,
    });
    expect(malicious.success).toBe(false);
  });

  it('rejects Admin or Customer JWT tokens on VendorAuthGuard (cross-scope isolation)', async () => {
    const adminToken = await jwtService.signAsync(
      { sub: new Types.ObjectId().toString(), role: 'super_admin', scope: 'admin' },
      { secret: process.env.JWT_ADMIN_ACCESS_SECRET || 'replace-with-strong-admin-access-secret-min-32-chars' },
    );

    const guard = new VendorAuthGuard(
      jwtService,
      new Reflector(),
      { findById: vi.fn() } as never,
      { findById: vi.fn() } as never,
    );

    const { ctx } = makeExecutionContext({ [VENDOR_ACCESS_COOKIE]: adminToken });
    await expect(guard.canActivate(ctx as never)).rejects.toMatchObject({
      status: 401,
    });
  });

  it('blocks suspended vendors immediately even with a valid access token', async () => {
    const userId = new Types.ObjectId();
    const vendorId = new Types.ObjectId();
    const { accessSecret } = getVendorJwtSecrets();

    const token = await jwtService.signAsync(
      {
        sub: userId.toString(),
        vendorId: vendorId.toString(),
        email: 'v@example.com',
        name: 'Vendor',
        role: 'vendor',
        scope: 'vendor',
      },
      { secret: accessSecret },
    );

    const guard = new VendorAuthGuard(
      jwtService,
      new Reflector(),
      {
        findById: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue({
            _id: userId,
            name: 'Vendor',
            email: 'v@example.com',
            phone: '+201012345678',
            role: 'vendor',
            isActive: true,
          }),
        }),
      } as never,
      {
        findById: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue({
            _id: vendorId,
            userId,
            storeName: { ar: 'متجر موقوف' },
            slug: 'suspended-store',
            phone: '+201012345678',
            approvalStatus: 'suspended',
            storeStatus: 'hidden',
          }),
        }),
      } as never,
    );

    const { ctx } = makeExecutionContext({ [VENDOR_ACCESS_COOKIE]: token });
    await expect(guard.canActivate(ctx as never)).rejects.toMatchObject({
      status: 403,
    });
  });

  it('blocks tenant mismatch when token userId does not match vendor.userId', async () => {
    const userA = new Types.ObjectId();
    const userB = new Types.ObjectId();
    const vendorB = new Types.ObjectId();
    const { accessSecret } = getVendorJwtSecrets();

    const token = await jwtService.signAsync(
      {
        sub: userA.toString(),
        vendorId: vendorB.toString(),
        email: 'a@example.com',
        name: 'Vendor A',
        role: 'vendor',
        scope: 'vendor',
      },
      { secret: accessSecret },
    );

    const guard = new VendorAuthGuard(
      jwtService,
      new Reflector(),
      {
        findById: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue({
            _id: userA,
            role: 'vendor',
            isActive: true,
          }),
        }),
      } as never,
      {
        findById: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue({
            _id: vendorB,
            userId: userB, // belongs to B, NOT A!
            approvalStatus: 'approved',
            storeStatus: 'active',
          }),
        }),
      } as never,
    );

    const { ctx } = makeExecutionContext({ [VENDOR_ACCESS_COOKIE]: token });
    await expect(guard.canActivate(ctx as never)).rejects.toMatchObject({
      status: 403,
    });
  });

  it('blocks pending vendors on @RequireApprovedVendor() publish endpoints', async () => {
    const userId = new Types.ObjectId();
    const vendorId = new Types.ObjectId();
    const { accessSecret } = getVendorJwtSecrets();

    const token = await jwtService.signAsync(
      {
        sub: userId.toString(),
        vendorId: vendorId.toString(),
        email: 'p@example.com',
        name: 'Pending Vendor',
        role: 'vendor',
        scope: 'vendor',
      },
      { secret: accessSecret },
    );

    const reflector = {
      getAllAndOverride: vi.fn((key: string) => key === REQUIRE_APPROVED_VENDOR_KEY),
    } as unknown as Reflector;

    const guard = new VendorAuthGuard(
      jwtService,
      reflector,
      {
        findById: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue({
            _id: userId,
            name: 'Pending Vendor',
            email: 'p@example.com',
            phone: '+201012345678',
            role: 'vendor',
            isActive: true,
          }),
        }),
      } as never,
      {
        findById: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue({
            _id: vendorId,
            userId,
            storeName: { ar: 'متجر معلق' },
            slug: 'pending-store',
            phone: '+201012345678',
            approvalStatus: 'pending',
            storeStatus: 'draft',
          }),
        }),
      } as never,
    );

    const { ctx } = makeExecutionContext({ [VENDOR_ACCESS_COOKIE]: token });
    await expect(guard.canActivate(ctx as never)).rejects.toMatchObject({
      status: 403,
    });
  });

  it('prevents pending vendor from activating storeStatus and revokes sessions on admin suspend', async () => {
    const userId = new Types.ObjectId();
    const vendorId = new Types.ObjectId();
    const adminId = new Types.ObjectId();

    const mockVendorDoc = {
      _id: vendorId,
      userId,
      storeName: { ar: 'متجر تجريبي' },
      slug: 'test-store',
      phone: '+201012345678',
      whatsappNumber: '+201012345678',
      governorate: 'Cairo',
      address: 'القاهرة',
      approvalStatus: 'pending',
      storeStatus: 'draft',
      acceptedTermsAt: new Date(),
      acceptedTermsVersion: 'v1.0-2026',
      shippingPolicy: { mode: 'vendor_managed', customShippingFee: 55, estimatedDeliveryTextAr: '1-3 أيام' },
      save: vi.fn().mockResolvedValue(true),
    };

    const sessionUpdateMany = vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue({ modifiedCount: 2 }) });
    const auditCreate = vi.fn().mockResolvedValue({});

    const service = new VendorsService(
      {
        findById: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue({ _id: userId, name: 'V', email: 'v@test.com', phone: '+201012345678' }) }),
      } as never,
      {
        findOne: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(mockVendorDoc) }),
        findById: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(mockVendorDoc) }),
      } as never,
      { updateMany: sessionUpdateMany } as never,
      {} as never,
      {
        find: vi.fn().mockReturnValue({ sort: () => ({ limit: () => ({ exec: vi.fn().mockResolvedValue([]) }) }) }),
      } as never,
      {
        create: auditCreate,
        find: vi.fn().mockReturnValue({ sort: () => ({ limit: () => ({ exec: vi.fn().mockResolvedValue([]) }) }) }),
      } as never,
      jwtService,
    );

    // Pending vendor CANNOT activate storeStatus
    await expect(
      service.updateOwnStore(vendorId.toString(), userId.toString(), { storeStatus: 'active' }),
    ).rejects.toMatchObject({ status: 403 });

    // Admin suspending vendor MUST revoke all vendor refresh sessions and log AuditLog
    await service.decideAdminVendor(
      vendorId.toString(),
      {
        id: adminId.toString(),
        name: 'Owner',
        email: 'owner@hagaty.shop',
        role: 'super_admin',
        permissions: ['vendors:approve'],
      },
      { action: 'suspend', reason: 'مخالفة شروط البيع' },
    );

    expect(mockVendorDoc.approvalStatus).toBe('suspended');
    expect(mockVendorDoc.storeStatus).toBe('hidden');
    expect(sessionUpdateMany).toHaveBeenCalledTimes(1);
    expect(auditCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'vendor.suspend',
        entityType: 'vendor',
        entityId: vendorId.toString(),
      }),
    );
  });
});
