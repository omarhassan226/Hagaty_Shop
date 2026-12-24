import { HttpStatus, Injectable, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, randomUUID } from 'crypto';
import * as argon2 from 'argon2';
import { Model, Types } from 'mongoose';
import type {
  CanalGovernorate,
  CustomerAddressDto,
  CustomerProfileAuthDto,
} from '@hagaty/shared-types';
import { normalizeEgyptianPhone } from '@hagaty/validation';
import { AppException } from '../../common/filters/http-exception.filter';
import { getEnv } from '../../config/env';
import { EmailService } from '../email/email.service';
import { User, UserDocument } from '../../schemas/user.schema';
import {
  RefreshSession,
  RefreshSessionDocument,
} from '../../schemas/refresh-session.schema';
import { Address, AddressDocument } from '../../schemas/address.schema';
import { Order, OrderDocument } from '../../schemas/order.schema';
import {
  CustomerProfile,
  CustomerProfileDocument,
} from '../../schemas/customer-profile.schema';
import {
  Conversation,
  ConversationDocument,
} from '../../schemas/conversation.schema';
import type { CustomerJwtPayload } from './customer-auth.guard';

const ACCESS_TTL = '30m';
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

@Injectable()
export class CustomerAuthService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(RefreshSession.name)
    private readonly sessionModel: Model<RefreshSessionDocument>,
    @InjectModel(Address.name) private readonly addressModel: Model<AddressDocument>,
    @InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>,
    @InjectModel(CustomerProfile.name)
    private readonly profileModel: Model<CustomerProfileDocument>,
    @InjectModel(Conversation.name)
    private readonly convModel: Model<ConversationDocument>,
    private readonly jwtService: JwtService,
    @Optional() private readonly emailService?: EmailService,
  ) {}

  async register(
    input: {
      name: string;
      phone: string;
      email?: string;
      avatarUrl?: string;
      password: string;
    },
    userAgent: string,
  ) {
    const existingPhone = await this.userModel
      .findOne({ phone: input.phone })
      .exec();
    if (existingPhone) {
      throw new AppException(
        'VALIDATION_ERROR',
        'رقم الموبايل مسجل بالفعل، يمكنك تسجيل الدخول مباشرة',
        HttpStatus.CONFLICT,
      );
    }

    if (input.email) {
      const existingEmail = await this.userModel
        .findOne({ email: input.email.toLowerCase() })
        .exec();
      if (existingEmail) {
        throw new AppException(
          'VALIDATION_ERROR',
          'البريد الإلكتروني مستخدم بالفعل',
          HttpStatus.CONFLICT,
        );
      }
    }

    const passwordHash = await argon2.hash(input.password, {
      type: argon2.argon2id,
    });

    const user = await this.userModel.create({
      name: input.name,
      phone: input.phone,
      email: input.email || undefined,
      avatarUrl: input.avatarUrl || undefined,
      passwordHash,
      role: 'customer',
      isActive: true,
      lastLoginAt: new Date(),
    });

    // Automatically link any previous guest orders, CRM profile, and chats with this phone!
    await Promise.all([
      this.orderModel.updateMany(
        { 'customer.phone': input.phone, userId: { $exists: false } },
        { $set: { userId: user._id } },
      ),
      this.profileModel.updateOne(
        { phone: input.phone },
        { $set: { userId: user._id, name: input.name } },
      ),
      this.convModel.updateMany(
        { customerPhone: input.phone, customerId: { $exists: false } },
        { $set: { customerId: user._id } },
      ),
    ]);

    if (user.email && this.emailService) {
      void this.emailService.sendWelcomeEmail(user.email);
    }

    const profile = this.toProfile(user);
    const accessToken = await this.signAccessToken(profile);
    const refreshToken = await this.createRefreshSession(
      user._id,
      randomUUID(),
      userAgent,
    );

    return { user: profile, accessToken, refreshToken };
  }

  async login(identifier: string, password: string, userAgent: string) {
    const isEmail = identifier.includes('@');
    const query = isEmail
      ? { email: identifier.toLowerCase(), role: 'customer', isActive: true }
      : {
          phone: normalizeEgyptianPhone(identifier),
          role: 'customer',
          isActive: true,
        };

    const user = await this.userModel
      .findOne(query)
      .select('+passwordHash')
      .exec();

    if (!user || !user.passwordHash) {
      throw new AppException(
        'UNAUTHORIZED',
        'رقم الموبايل / البريد أو كلمة المرور غير صحيحة',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const ok = await argon2.verify(user.passwordHash, password);
    if (!ok) {
      throw new AppException(
        'UNAUTHORIZED',
        'رقم الموبايل / البريد أو كلمة المرور غير صحيحة',
        HttpStatus.UNAUTHORIZED,
      );
    }

    user.lastLoginAt = new Date();
    await user.save();

    const profile = this.toProfile(user);
    const accessToken = await this.signAccessToken(profile);
    const refreshToken = await this.createRefreshSession(
      user._id,
      randomUUID(),
      userAgent,
    );

    return { user: profile, accessToken, refreshToken };
  }

  async refresh(rawRefresh: string, userAgent: string) {
    const tokenHash = hashToken(rawRefresh);
    const existing = await this.sessionModel
      .findOne({ tokenHash, appScope: 'storefront' })
      .exec();

    if (!existing || existing.revokedAt || existing.expiresAt < new Date()) {
      if (existing) {
        await this.sessionModel.updateMany(
          { familyId: existing.familyId },
          { $set: { revokedAt: new Date() } },
        );
      }
      throw new AppException('UNAUTHORIZED', 'انتهت الجلسة', HttpStatus.UNAUTHORIZED);
    }

    const user = await this.userModel
      .findOne({ _id: existing.userId, role: 'customer', isActive: true })
      .exec();
    if (!user) {
      throw new AppException('UNAUTHORIZED', 'الحساب غير نشط', HttpStatus.UNAUTHORIZED);
    }

    existing.revokedAt = new Date();
    await existing.save();

    const profile = this.toProfile(user);
    const accessToken = await this.signAccessToken(profile);
    const refreshToken = await this.createRefreshSession(
      user._id,
      existing.familyId,
      userAgent,
    );
    return { user: profile, accessToken, refreshToken };
  }

  async logout(rawRefresh?: string) {
    if (!rawRefresh) return;
    await this.sessionModel.updateOne(
      { tokenHash: hashToken(rawRefresh), appScope: 'storefront' },
      { $set: { revokedAt: new Date() } },
    );
  }

  async getMe(userId: string) {
    const user = await this.userModel.findById(userId).exec();
    if (!user) throw new AppException('NOT_FOUND', 'المستخدم غير موجود', HttpStatus.NOT_FOUND);
    return this.toProfile(user);
  }

  async updateMe(
    userId: string,
    data: { name?: string; email?: string; avatarUrl?: string },
  ) {
    const update: Record<string, unknown> = {};
    if (data.name) update.name = data.name;
    if (data.email !== undefined) update.email = data.email || undefined;
    if (data.avatarUrl !== undefined) update.avatarUrl = data.avatarUrl || undefined;
    const user = await this.userModel
      .findByIdAndUpdate(userId, { $set: update }, { new: true })
      .exec();
    if (!user) throw new AppException('NOT_FOUND', 'المستخدم غير موجود', HttpStatus.NOT_FOUND);
    return this.toProfile(user);
  }

  async listMyOrders(userId: string, phone: string) {
    const docs = await this.orderModel
      .find({
        $or: [{ userId: new Types.ObjectId(userId) }, { 'customer.phone': phone }],
      })
      .sort({ createdAt: -1 })
      .limit(50)
      .exec();

    return docs.map((o) => {
      const ts = o as unknown as { createdAt?: Date };
      return {
        id: o._id.toString(),
        orderNumber: o.orderNumber,
        orderStatus: o.orderStatus,
        paymentStatus: o.paymentStatus,
        governorate: o.deliveryAddress.governorate,
        area: o.deliveryAddress.area,
        itemsCount: o.items.reduce((s, i) => s + i.quantity, 0),
        thumbnailUrl: o.items[0]?.imageSnapshot,
        grandTotal: o.grandTotal,
        currency: o.currency,
        createdAt: (ts.createdAt ?? new Date()).toISOString(),
      };
    });
  }

  async listMyAddresses(userId: string): Promise<CustomerAddressDto[]> {
    const docs = await this.addressModel
      .find({ userId: new Types.ObjectId(userId) })
      .sort({ isDefault: -1, createdAt: -1 })
      .exec();
    return docs.map((d) => ({
      id: d._id.toString(),
      recipientName: d.recipientName,
      phone: d.phone,
      governorate: d.governorate,
      area: d.area,
      street: d.street,
      building: d.building,
      floor: d.floor,
      apartment: d.apartment,
      deliveryNotes: d.deliveryNotes,
      isDefault: d.isDefault,
    }));
  }

  async createAddress(
    userId: string,
    data: {
      recipientName: string;
      phone: string;
      governorate: CanalGovernorate;
      area: string;
      street: string;
      building?: string;
      floor?: string;
      apartment?: string;
      deliveryNotes?: string;
      isDefault: boolean;
    },
  ) {
    const uid = new Types.ObjectId(userId);
    if (data.isDefault) {
      await this.addressModel.updateMany({ userId: uid }, { $set: { isDefault: false } });
    }
    const doc = await this.addressModel.create({ ...data, userId: uid });
    return {
      id: doc._id.toString(),
      recipientName: doc.recipientName,
      phone: doc.phone,
      governorate: doc.governorate,
      area: doc.area,
      street: doc.street,
      building: doc.building,
      floor: doc.floor,
      apartment: doc.apartment,
      deliveryNotes: doc.deliveryNotes,
      isDefault: doc.isDefault,
    };
  }

  async deleteAddress(userId: string, id: string) {
    const deleted = await this.addressModel
      .findOneAndDelete({ _id: id, userId: new Types.ObjectId(userId) })
      .exec();
    if (!deleted) {
      throw new AppException('NOT_FOUND', 'العنوان غير موجود', HttpStatus.NOT_FOUND);
    }
    return { deleted: true, id };
  }

  private toProfile(user: UserDocument): CustomerProfileAuthDto {
    return {
      id: user._id.toString(),
      name: user.name,
      phone: user.phone ?? '',
      email: user.email,
      avatarUrl: user.avatarUrl,
    };
  }

  private async signAccessToken(profile: CustomerProfileAuthDto): Promise<string> {
    const env = getEnv();
    const payload: CustomerJwtPayload = {
      sub: profile.id,
      name: profile.name,
      phone: profile.phone,
      email: profile.email,
      scope: 'customer',
    };
    return this.jwtService.signAsync(payload, {
      secret: env.JWT_CUSTOMER_ACCESS_SECRET,
      expiresIn: ACCESS_TTL,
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
      appScope: 'storefront',
      tokenHash: hashToken(raw),
      familyId,
      userAgent: userAgent.slice(0, 200),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    });
    return raw;
  }
}
