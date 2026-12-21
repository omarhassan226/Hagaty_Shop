import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, randomUUID } from 'crypto';
import * as argon2 from 'argon2';
import { Model, Types } from 'mongoose';
import {
  ADMIN_ROLES,
  type AdminRole,
  type AuthAdminProfile,
} from '@hagaty/shared-types';
import { AppException } from '../../common/filters/http-exception.filter';
import { getEnv } from '../../config/env';
import { User, UserDocument } from '../../schemas/user.schema';
import {
  RefreshSession,
  RefreshSessionDocument,
} from '../../schemas/refresh-session.schema';
import {
  type AdminJwtPayload,
  resolveEffectivePermissions,
} from './admin-auth.guard';

const ACCESS_TOKEN_TTL = '15m';
const REFRESH_TOKEN_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

@Injectable()
export class AdminAuthService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(RefreshSession.name)
    private readonly sessionModel: Model<RefreshSessionDocument>,
    private readonly jwtService: JwtService,
  ) {}

  async login(
    email: string,
    password: string,
    userAgent: string,
  ): Promise<{
    profile: AuthAdminProfile;
    accessToken: string;
    refreshToken: string;
  }> {
    const user = await this.userModel
      .findOne({ email: email.toLowerCase(), isActive: true })
      .select('+passwordHash')
      .exec();

    if (
      !user ||
      !user.passwordHash ||
      !ADMIN_ROLES.includes(user.role as AdminRole)
    ) {
      throw new AppException(
        'UNAUTHORIZED',
        'بيانات الدخول غير صحيحة',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const valid = await argon2.verify(user.passwordHash, password);
    if (!valid) {
      throw new AppException(
        'UNAUTHORIZED',
        'بيانات الدخول غير صحيحة',
        HttpStatus.UNAUTHORIZED,
      );
    }

    user.lastLoginAt = new Date();
    await user.save();

    const role = user.role as AdminRole;
    const permissions = resolveEffectivePermissions(role, user.permissions);
    const profile: AuthAdminProfile = {
      id: user._id.toString(),
      name: user.name,
      email: user.email ?? '',
      role,
      permissions,
    };

    const accessToken = await this.signAdminAccessToken(profile);
    const refreshToken = await this.createRefreshSession(
      user._id,
      randomUUID(),
      userAgent,
    );

    return { profile, accessToken, refreshToken };
  }

  async refresh(
    rawRefreshToken: string,
    userAgent: string,
  ): Promise<{
    profile: AuthAdminProfile;
    accessToken: string;
    refreshToken: string;
  }> {
    const tokenHash = hashToken(rawRefreshToken);
    const existing = await this.sessionModel
      .findOne({ tokenHash, appScope: 'admin' })
      .exec();

    if (!existing) {
      throw new AppException(
        'UNAUTHORIZED',
        'جلسة غير صالحة، يرجى تسجيل الدخول مجددًا',
        HttpStatus.UNAUTHORIZED,
      );
    }

    // Reuse detection: if token was already revoked, revoke entire family
    if (existing.revokedAt || existing.expiresAt < new Date()) {
      await this.sessionModel.updateMany(
        { familyId: existing.familyId },
        { $set: { revokedAt: new Date() } },
      );
      throw new AppException(
        'UNAUTHORIZED',
        'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجددًا',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const user = await this.userModel
      .findOne({ _id: existing.userId, isActive: true })
      .exec();

    if (!user || !ADMIN_ROLES.includes(user.role as AdminRole)) {
      throw new AppException(
        'UNAUTHORIZED',
        'الحساب غير نشط أو غير مصرح له',
        HttpStatus.UNAUTHORIZED,
      );
    }

    // Rotate refresh token
    existing.revokedAt = new Date();
    await existing.save();

    const role = user.role as AdminRole;
    const permissions = resolveEffectivePermissions(role, user.permissions);
    const profile: AuthAdminProfile = {
      id: user._id.toString(),
      name: user.name,
      email: user.email ?? '',
      role,
      permissions,
    };

    const accessToken = await this.signAdminAccessToken(profile);
    const refreshToken = await this.createRefreshSession(
      user._id,
      existing.familyId,
      userAgent,
    );

    return { profile, accessToken, refreshToken };
  }

  async logout(rawRefreshToken?: string): Promise<void> {
    if (!rawRefreshToken) return;
    const tokenHash = hashToken(rawRefreshToken);
    await this.sessionModel.updateOne(
      { tokenHash, appScope: 'admin' },
      { $set: { revokedAt: new Date() } },
    );
  }

  private async signAdminAccessToken(profile: AuthAdminProfile): Promise<string> {
    const env = getEnv();
    const payload: AdminJwtPayload = {
      sub: profile.id,
      email: profile.email,
      name: profile.name,
      role: profile.role,
      permissions: profile.permissions,
      scope: 'admin',
    };
    return this.jwtService.signAsync(payload, {
      secret: env.JWT_ADMIN_ACCESS_SECRET,
      expiresIn: ACCESS_TOKEN_TTL,
    });
  }

  private async createRefreshSession(
    userId: Types.ObjectId,
    familyId: string,
    userAgent: string,
  ): Promise<string> {
    const raw = randomBytes(48).toString('hex');
    await this.sessionModel.create({
      userId,
      appScope: 'admin',
      tokenHash: hashToken(raw),
      familyId,
      userAgent: userAgent.slice(0, 200),
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
    });
    return raw;
  }
}
