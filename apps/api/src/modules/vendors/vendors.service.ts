import { HttpStatus, Injectable, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, randomUUID } from 'crypto';
import * as argon2 from 'argon2';
import { FilterQuery, Model, Types } from 'mongoose';
import type {
  AuthAdminProfile,
  AuthVendorProfile,
  SubscriptionPlanDto,
  VendorApprovalStatus,
  VendorProfileDto,
  VendorSubscriptionDto,
} from '@hagaty/shared-types';
import { normalizeEgyptianPhone } from '@hagaty/validation';
import { AppException } from '../../common/filters/http-exception.filter';
import { getVendorJwtSecrets } from '../../config/env';
import { User, UserDocument } from '../../schemas/user.schema';
import { Vendor, VendorDocument } from '../../schemas/vendor.schema';
import { Product, ProductDocument } from '../../schemas/product.schema';
import { toPublicProduct } from '../catalog/catalog.mapper';
import {
  RefreshSession,
  RefreshSessionDocument,
} from '../../schemas/refresh-session.schema';
import {
  SubscriptionPlan,
  SubscriptionPlanDocument,
} from '../../schemas/subscription-plan.schema';
import {
  VendorSubscription,
  VendorSubscriptionDocument,
} from '../../schemas/vendor-subscription.schema';
import {
  VendorLedgerEntry,
  VendorLedgerEntryDocument,
} from '../../schemas/vendor-ledger.schema';
import { AuditLog, AuditLogDocument } from '../../schemas/audit-log.schema';
import { RealtimeService } from '../realtime/realtime.service';
import { EmailService } from '../email/email.service';
import type { VendorJwtPayload } from './vendor-auth.guard';

const ACCESS_TTL = '20m';
const REFRESH_TTL_MS = 14 * 24 * 60 * 60 * 1000;

function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

function slugifyStoreName(name: string): string {
  const ascii = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (ascii.length >= 3) return ascii;
  return `store-${randomBytes(4).toString('hex')}`;
}

@Injectable()
export class VendorsService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Vendor.name) private readonly vendorModel: Model<VendorDocument>,
    @InjectModel(RefreshSession.name)
    private readonly sessionModel: Model<RefreshSessionDocument>,
    @InjectModel(SubscriptionPlan.name)
    private readonly planModel: Model<SubscriptionPlanDocument>,
    @InjectModel(VendorSubscription.name)
    private readonly subscriptionModel: Model<VendorSubscriptionDocument>,
    @InjectModel(AuditLog.name) private readonly auditModel: Model<AuditLogDocument>,
    private readonly jwtService: JwtService,
    @Optional() private readonly realtimeService?: RealtimeService,
    @Optional() private readonly emailService?: EmailService,
    @Optional() @InjectModel(Product.name) private readonly productModel?: Model<ProductDocument>,
    @Optional()
    @InjectModel(VendorLedgerEntry.name)
    private readonly ledgerModel?: Model<VendorLedgerEntryDocument>,
  ) {}

  // ==================== SUBSCRIPTION PLANS ====================

  async ensureDefaultPlans(): Promise<SubscriptionPlanDocument[]> {
    const defaults = [
      {
        code: 'early_vendor',
        name: { ar: 'باقة التجار الأوائل (مجانية)', en: 'Early Vendor (Free)' },
        description: {
          ar: 'مجانية لفترة محدودة للتجار الأوائل — حتى 10 منتجات + عرض جملة وقطاعي.',
          en: 'Limited-time free launch plan — up to 10 products + wholesale & retail pricing.',
        },
        monthlyPriceEgp: 0,
        maxProducts: 10,
        featuredSlots: 1,
        defaultCommissionRate: 0,
        sortOrder: 1,
      },
      {
        code: 'basic',
        name: { ar: 'الباقة الأساسية (Basic)', en: 'Basic Plan' },
        description: {
          ar: 'حتى 50 منتجًا + لوحة تحكم متكاملة وإشعارات فورية للطلبات.',
          en: 'Up to 50 products + full vendor portal & instant order alerts.',
        },
        monthlyPriceEgp: 99,
        maxProducts: 50,
        featuredSlots: 2,
        defaultCommissionRate: 0,
        sortOrder: 2,
      },
      {
        code: 'pro',
        name: { ar: 'الباقة الاحترافية (Pro)', en: 'Pro Plan' },
        description: {
          ar: 'حتى 200 منتج + أولوية في المراجعة + 5 منتجات مميزة وتقارير متقدمة.',
          en: 'Up to 200 products + priority review + 5 featured slots & analytics.',
        },
        monthlyPriceEgp: 199,
        maxProducts: 200,
        featuredSlots: 5,
        defaultCommissionRate: 0,
        sortOrder: 3,
      },
      {
        code: 'featured',
        name: { ar: 'باقة الشركاء المميزين (Featured)', en: 'Featured Partner' },
        description: {
          ar: 'منتجات غير محدودة (حتى 1000) + ظهور بارز في الصفحة الرئيسية وحملات تسويقية.',
          en: 'Up to 1000 products + homepage spotlight & promotional campaigns.',
        },
        monthlyPriceEgp: 499,
        maxProducts: 1000,
        featuredSlots: 15,
        defaultCommissionRate: 0,
        sortOrder: 4,
      },
    ];

    for (const plan of defaults) {
      await this.planModel.updateOne(
        { code: plan.code },
        { $setOnInsert: { ...plan, isActive: true } },
        { upsert: true },
      );
    }

    return this.planModel.find({ isActive: true }).sort({ sortOrder: 1 }).exec();
  }

  async listPublicPlans(): Promise<SubscriptionPlanDto[]> {
    const docs = await this.ensureDefaultPlans();
    return docs.map((p) => ({
      id: p._id.toString(),
      code: p.code,
      name: p.name,
      description: p.description,
      monthlyPriceEgp: p.monthlyPriceEgp,
      maxProducts: p.maxProducts,
      featuredSlots: p.featuredSlots,
      defaultCommissionRate: p.defaultCommissionRate,
      isActive: p.isActive,
      sortOrder: p.sortOrder,
    }));
  }

  // ==================== VENDOR ONBOARDING & AUTH ====================

  async registerVendor(
    input: {
      name: string;
      email: string;
      phone: string;
      password: string;
      storeName: { ar: string; en?: string };
      slug?: string;
      whatsappNumber: string;
      governorate: Vendor['governorate'];
      address: string;
      description?: { ar?: string; en?: string };
      logoUrl?: string;
      customShippingFee: number;
      estimatedDeliveryTextAr: string;
      returnPolicyAr?: string;
      requestedPlanCode?: string;
      planPaymentMethod?: 'vodafone_cash' | 'instapay';
      planPaymentReference?: string;
      planPaymentProofUrl?: string;
      businessDocuments: Array<{ label: string; url: string }>;
      acceptedTerms: true;
    },
    userAgent: string,
  ) {
    const email = input.email.toLowerCase().trim();
    const phone = normalizeEgyptianPhone(input.phone);
    const whatsappNumber = normalizeEgyptianPhone(input.whatsappNumber);

    const [existingEmail, existingPhone] = await Promise.all([
      this.userModel.findOne({ email }).exec(),
      this.userModel.findOne({ phone }).exec(),
    ]);

    if (existingEmail) {
      throw new AppException(
        'VALIDATION_ERROR',
        'البريد الإلكتروني مسجل بالفعل في المنصة',
        HttpStatus.CONFLICT,
      );
    }
    if (existingPhone) {
      throw new AppException(
        'VALIDATION_ERROR',
        'رقم الموبايل مسجل بالفعل في المنصة',
        HttpStatus.CONFLICT,
      );
    }

    let slug = input.slug ? input.slug.toLowerCase().trim() : slugifyStoreName(input.storeName.en || input.storeName.ar);
    const existingSlug = await this.vendorModel.findOne({ slug }).exec();
    if (existingSlug) {
      slug = `${slug}-${randomBytes(2).toString('hex')}`;
    }

    const plans = await this.ensureDefaultPlans();
    const requestedPlan = plans.find((p) => p.code === (input.requestedPlanCode?.trim() || 'early_vendor'));
    if (requestedPlan && requestedPlan.monthlyPriceEgp > 0) {
      if (!input.planPaymentMethod || !input.planPaymentReference?.trim()) {
        throw new AppException(
          'VALIDATION_ERROR',
          `هذه الباقة مدفوعة (${requestedPlan.monthlyPriceEgp} ج.م). يرجى اختيار طريقة الدفع (فودافون كاش أو إنستاباي) وإدخال رقم عملية التحويل أولًا.`,
          HttpStatus.BAD_REQUEST,
        );
      }
    }

    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });

    const user = await this.userModel.create({
      name: input.name.trim(),
      email,
      phone,
      passwordHash,
      role: 'vendor',
      permissions: [],
      isActive: true,
      lastLoginAt: new Date(),
    });

    let vendor: VendorDocument;
    try {
      vendor = await this.vendorModel.create({
        userId: user._id,
        storeName: input.storeName,
        slug,
        phone,
        whatsappNumber,
        governorate: input.governorate,
        address: input.address.trim(),
        logoUrl: input.logoUrl?.trim() || undefined,
        description: input.description?.ar
          ? { ar: input.description.ar, en: input.description.en }
          : undefined,
        businessDocuments: input.businessDocuments.map((d) => ({
          label: d.label,
          url: d.url,
          uploadedAt: new Date(),
        })),
        shippingPolicy: {
          mode: 'vendor_managed',
          customShippingFee: input.customShippingFee,
          estimatedDeliveryTextAr: input.estimatedDeliveryTextAr,
          returnPolicyAr: input.returnPolicyAr?.trim() || undefined,
        },
        requestedPlanCode: input.requestedPlanCode?.trim() || 'early_vendor',
        planPaymentMethod: input.planPaymentMethod,
        planPaymentReference: input.planPaymentReference?.trim() || undefined,
        planPaymentProofUrl: input.planPaymentProofUrl?.trim() || undefined,
        approvalStatus: 'pending',
        storeStatus: 'draft',
        acceptedTermsAt: new Date(),
        acceptedTermsVersion: 'v1.0-2026',
      });
    } catch (err) {
      // Roll back user creation if vendor creation fails
      await this.userModel.deleteOne({ _id: user._id }).exec();
      throw err;
    }

    await this.auditModel.create({
      actorId: user._id,
      actorRole: 'vendor',
      action: 'vendor.registered',
      entityType: 'vendor',
      entityId: vendor._id.toString(),
      after: {
        storeName: vendor.storeName,
        slug: vendor.slug,
        approvalStatus: vendor.approvalStatus,
        acceptedTermsVersion: vendor.acceptedTermsVersion,
      },
    });

    // Notify admins in real time (non-blocking)
    if (this.realtimeService) {
      try {
        await this.realtimeService.createAdminNotification({
          type: 'system',
          title: `طلب انضمام تاجر جديد: ${vendor.storeName.ar}`,
          body: `${user.name} (${vendor.governorate}) — بانتظار المراجعة والاعتماد`,
          data: { vendorId: vendor._id.toString(), route: `/vendors/${vendor._id.toString()}` },
        });
      } catch {
        // never block onboarding
      }
    }

    const authProfile = this.toAuthProfile(user, vendor);
    const { accessToken, refreshToken } = await this.issueVendorTokens(authProfile, userAgent);
    return { vendor: authProfile, accessToken, refreshToken };
  }

  async loginVendor(identifier: string, password: string, userAgent: string) {
    const trimmed = identifier.trim();
    const isEmail = trimmed.includes('@');
    const query = isEmail
      ? { email: trimmed.toLowerCase(), role: 'vendor' }
      : { phone: normalizeEgyptianPhone(trimmed), role: 'vendor' };

    const user = await this.userModel.findOne(query).select('+passwordHash').exec();
    if (!user || !user.passwordHash || !user.isActive) {
      throw new AppException(
        'UNAUTHORIZED',
        'بيانات الدخول غير صحيحة أو الحساب غير مفعل',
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

    const vendor = await this.vendorModel.findOne({ userId: user._id }).exec();
    if (!vendor) {
      throw new AppException(
        'NOT_FOUND',
        'لم يتم العثور على ملف متجر مرتبط بهذا الحساب',
        HttpStatus.NOT_FOUND,
      );
    }

    if (vendor.approvalStatus === 'suspended') {
      throw new AppException(
        'FORBIDDEN',
        'تم إيقاف حساب متجرك مؤقتًا من قبل الإدارة، يرجى التواصل مع الدعم الفني',
        HttpStatus.FORBIDDEN,
      );
    }

    user.lastLoginAt = new Date();
    await user.save();

    const authProfile = this.toAuthProfile(user, vendor);
    const { accessToken, refreshToken } = await this.issueVendorTokens(authProfile, userAgent);
    return { vendor: authProfile, accessToken, refreshToken };
  }

  async refreshVendor(rawRefreshToken: string, userAgent: string) {
    const { refreshSecret } = getVendorJwtSecrets();
    let payload: { sub: string; vendorId: string; familyId: string; scope: string };
    try {
      payload = await this.jwtService.verifyAsync(rawRefreshToken, {
        secret: refreshSecret,
      });
    } catch {
      throw new AppException(
        'UNAUTHORIZED',
        'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مرة أخرى',
        HttpStatus.UNAUTHORIZED,
      );
    }

    if (payload.scope !== 'vendor') {
      throw new AppException('UNAUTHORIZED', 'نطاق جلسة غير صالح', HttpStatus.UNAUTHORIZED);
    }

    const tokenHash = hashToken(rawRefreshToken);
    const session = await this.sessionModel
      .findOne({ tokenHash, appScope: 'vendor' })
      .exec();

    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      // Reuse detection: revoke whole vendor token family
      if (payload.familyId) {
        await this.sessionModel
          .updateMany(
            { familyId: payload.familyId, appScope: 'vendor', revokedAt: { $exists: false } },
            { $set: { revokedAt: new Date() } },
          )
          .exec();
      }
      throw new AppException('UNAUTHORIZED', 'الجلسة غير صالحة أو تم إلغاؤها', HttpStatus.UNAUTHORIZED);
    }

    const [user, vendor] = await Promise.all([
      this.userModel.findById(payload.sub).exec(),
      this.vendorModel.findById(payload.vendorId).exec(),
    ]);

    if (
      !user ||
      !user.isActive ||
      user.role !== 'vendor' ||
      !vendor ||
      vendor.userId.toString() !== user._id.toString() ||
      vendor.approvalStatus === 'suspended'
    ) {
      await this.revokeAllVendorSessions(payload.sub);
      throw new AppException('FORBIDDEN', 'تم إيقاف جلسة التاجر', HttpStatus.FORBIDDEN);
    }

    // Rotate refresh token
    session.revokedAt = new Date();
    await session.save();

    const authProfile = this.toAuthProfile(user, vendor);
    const { accessToken, refreshToken } = await this.issueVendorTokens(
      authProfile,
      userAgent,
      session.familyId,
    );
    return { vendor: authProfile, accessToken, refreshToken };
  }

  async logoutVendor(rawRefreshToken?: string) {
    if (!rawRefreshToken) return;
    await this.sessionModel
      .updateOne(
        { tokenHash: hashToken(rawRefreshToken), appScope: 'vendor' },
        { $set: { revokedAt: new Date() } },
      )
      .exec();
  }

  async revokeAllVendorSessions(userId: string) {
    if (!Types.ObjectId.isValid(userId)) return;
    await this.sessionModel
      .updateMany(
        {
          userId: new Types.ObjectId(userId),
          appScope: 'vendor',
          revokedAt: { $exists: false },
        },
        { $set: { revokedAt: new Date() } },
      )
      .exec();
  }

  // ==================== VENDOR SELF-SERVICE (STRICT TENANT ISOLATION) ====================

  async getOwnVendorProfile(vendorId: string): Promise<VendorProfileDto> {
    const vendor = await this.vendorModel.findById(vendorId).exec();
    if (!vendor) {
      throw new AppException('NOT_FOUND', 'ملف المتجر غير موجود', HttpStatus.NOT_FOUND);
    }
    const [user, activeSub] = await Promise.all([
      this.userModel.findById(vendor.userId).exec(),
      this.subscriptionModel
        .findOne({ vendorId: vendor._id, status: 'active' })
        .sort({ endDate: -1 })
        .exec(),
    ]);
    return this.toVendorProfileDto(vendor, user, activeSub);
  }

  async updateOwnStore(
    vendorId: string,
    actorUserId: string,
    input: {
      storeName?: { ar: string; en?: string };
      whatsappNumber?: string;
      phone?: string;
      governorate?: Vendor['governorate'];
      address?: string;
      description?: { ar?: string; en?: string };
      logoUrl?: string;
      bannerUrl?: string;
      businessDocuments?: Array<{ label: string; url: string }>;
      shippingPolicy?: {
        customShippingFee: number;
        estimatedDeliveryTextAr: string;
        returnPolicyAr?: string;
      };
      storeStatus?: 'draft' | 'active' | 'hidden';
    },
  ): Promise<VendorProfileDto> {
    const vendor = await this.vendorModel
      .findOne({ _id: vendorId, userId: new Types.ObjectId(actorUserId) })
      .exec();

    if (!vendor) {
      throw new AppException('FORBIDDEN', 'غير مصرح لك بتعديل هذا المتجر', HttpStatus.FORBIDDEN);
    }

    // Pending or rejected vendors cannot set storeStatus to 'active'
    if (input.storeStatus === 'active' && vendor.approvalStatus !== 'approved') {
      throw new AppException(
        'FORBIDDEN',
        'لا يمكن تفعيل ظهور المتجر للعملاء قبل موافقة الإدارة على حسابك',
        HttpStatus.FORBIDDEN,
      );
    }

    const before = {
      storeName: vendor.storeName,
      whatsappNumber: vendor.whatsappNumber,
      shippingPolicy: vendor.shippingPolicy,
      storeStatus: vendor.storeStatus,
    };

    if (input.storeName) vendor.storeName = input.storeName;
    if (input.whatsappNumber) vendor.whatsappNumber = normalizeEgyptianPhone(input.whatsappNumber);
    if (input.phone) vendor.phone = normalizeEgyptianPhone(input.phone);
    if (input.governorate) vendor.governorate = input.governorate;
    if (input.address) vendor.address = input.address.trim();
    if (input.description !== undefined) {
      vendor.description = input.description.ar
        ? { ar: input.description.ar, en: input.description.en }
        : undefined;
    }
    if (input.logoUrl !== undefined) vendor.logoUrl = input.logoUrl.trim() || undefined;
    if (input.bannerUrl !== undefined) vendor.bannerUrl = input.bannerUrl.trim() || undefined;
    if (input.businessDocuments !== undefined) {
      vendor.businessDocuments = input.businessDocuments.map((d) => ({
        label: d.label,
        url: d.url,
        uploadedAt: new Date(),
      }));
    }
    if (input.shippingPolicy) {
      // Phase 1 policy: always vendor_managed until platform shipping launches in later phase
      vendor.shippingPolicy = {
        mode: 'vendor_managed',
        customShippingFee: input.shippingPolicy.customShippingFee,
        estimatedDeliveryTextAr: input.shippingPolicy.estimatedDeliveryTextAr,
        returnPolicyAr: input.shippingPolicy.returnPolicyAr?.trim() || undefined,
      };
    }
    if (input.storeStatus) {
      vendor.storeStatus = input.storeStatus;
    }

    await vendor.save();

    await this.auditModel.create({
      actorId: new Types.ObjectId(actorUserId),
      actorRole: 'vendor',
      action: 'vendor.store_updated',
      entityType: 'vendor',
      entityId: vendor._id.toString(),
      before,
      after: {
        storeName: vendor.storeName,
        whatsappNumber: vendor.whatsappNumber,
        shippingPolicy: vendor.shippingPolicy,
        storeStatus: vendor.storeStatus,
      },
    });

    return this.getOwnVendorProfile(vendor._id.toString());
  }

  // ==================== ADMIN VENDOR MANAGEMENT ====================

  async listAdminVendors(params: { status?: string; search?: string }) {
    const filter: FilterQuery<VendorDocument> = {};
    if (params.status && params.status !== 'all') {
      filter.approvalStatus = params.status as VendorApprovalStatus;
    }
    if (params.search && params.search.trim().length > 0) {
      const rx = new RegExp(params.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ 'storeName.ar': rx }, { 'storeName.en': rx }, { slug: rx }, { phone: rx }];
    }

    const [vendors, counts] = await Promise.all([
      this.vendorModel.find(filter).sort({ createdAt: -1 }).limit(100).exec(),
      this.vendorModel.aggregate([
        { $group: { _id: '$approvalStatus', count: { $sum: 1 } } },
      ]),
    ]);

    const userIds = vendors.map((v) => v.userId);
    const vendorIds = vendors.map((v) => v._id);
    const [users, subs] = await Promise.all([
      this.userModel.find({ _id: { $in: userIds } }).exec(),
      this.subscriptionModel
        .find({ vendorId: { $in: vendorIds }, status: 'active' })
        .sort({ endDate: -1 })
        .exec(),
    ]);

    const userMap = new Map(users.map((u) => [u._id.toString(), u]));
    const subMap = new Map<string, VendorSubscriptionDocument>();
    for (const s of subs) {
      const key = s.vendorId.toString();
      if (!subMap.has(key)) subMap.set(key, s);
    }

    const statusCounts: Record<string, number> = {
      pending: 0,
      approved: 0,
      rejected: 0,
      suspended: 0,
    };
    for (const row of counts) {
      if (row._id) statusCounts[String(row._id)] = Number(row.count) || 0;
    }

    return {
      counts: statusCounts,
      items: vendors.map((v) =>
        this.toVendorProfileDto(v, userMap.get(v.userId.toString()) ?? null, subMap.get(v._id.toString()) ?? null),
      ),
    };
  }

  async getAdminVendorDetail(vendorId: string) {
    if (!Types.ObjectId.isValid(vendorId)) {
      throw new AppException('NOT_FOUND', 'التاجر غير موجود', HttpStatus.NOT_FOUND);
    }
    const vendor = await this.vendorModel.findById(vendorId).exec();
    if (!vendor) {
      throw new AppException('NOT_FOUND', 'التاجر غير موجود', HttpStatus.NOT_FOUND);
    }

    const [user, subs, auditLogs] = await Promise.all([
      this.userModel.findById(vendor.userId).exec(),
      this.subscriptionModel.find({ vendorId: vendor._id }).sort({ createdAt: -1 }).limit(10).exec(),
      this.auditModel
        .find({ entityType: 'vendor', entityId: vendor._id.toString() })
        .sort({ createdAt: -1 })
        .limit(20)
        .exec(),
    ]);

    return {
      vendor: this.toVendorProfileDto(vendor, user, subs.find((s) => s.status === 'active') ?? null),
      subscriptions: subs.map((s) => this.toSubDto(s)),
      auditLogs: auditLogs.map((a) => {
        const ts = a as unknown as { createdAt?: Date };
        return {
          id: a._id.toString(),
          actorRole: a.actorRole,
          action: a.action,
          before: a.before,
          after: a.after,
          createdAt: (ts.createdAt ?? new Date()).toISOString(),
        };
      }),
    };
  }

  async decideAdminVendor(
    vendorId: string,
    admin: AuthAdminProfile,
    input: {
      action: 'approve' | 'reject' | 'suspend' | 'reactivate';
      reason?: string;
      activateStore?: boolean;
    },
  ) {
    if (!Types.ObjectId.isValid(vendorId)) {
      throw new AppException('NOT_FOUND', 'التاجر غير موجود', HttpStatus.NOT_FOUND);
    }
    const vendor = await this.vendorModel.findById(vendorId).exec();
    if (!vendor) {
      throw new AppException('NOT_FOUND', 'التاجر غير موجود', HttpStatus.NOT_FOUND);
    }

    if ((input.action === 'reject' || input.action === 'suspend') && !input.reason?.trim()) {
      throw new AppException(
        'VALIDATION_ERROR',
        'يرجى كتابة سبب الرفض أو الإيقاف للتوثيق وإبلاغ التاجر',
        HttpStatus.BAD_REQUEST,
      );
    }

    const before = {
      approvalStatus: vendor.approvalStatus,
      storeStatus: vendor.storeStatus,
      rejectionReason: vendor.rejectionReason,
      suspensionReason: vendor.suspensionReason,
    };

    if (input.action === 'approve' || input.action === 'reactivate') {
      vendor.approvalStatus = 'approved';
      vendor.approvedBy = new Types.ObjectId(admin.id);
      vendor.approvedByName = admin.name;
      vendor.approvedAt = new Date();
      vendor.rejectionReason = undefined;
      vendor.suspensionReason = undefined;
      if (input.activateStore) {
        vendor.storeStatus = 'active';
      }

      // Ensure vendor has an active subscription (uses vendor's requestedPlanCode or defaults to free Early Vendor plan)
      const existingSub = await this.subscriptionModel
        .findOne({ vendorId: vendor._id, status: 'active' })
        .exec();
      if (!existingSub) {
        const plans = await this.ensureDefaultPlans();
        const chosenPlan =
          plans.find((p) => p.code === vendor.requestedPlanCode) ??
          plans.find((p) => p.code === 'early_vendor') ??
          plans[0];
        if (chosenPlan) {
          const now = new Date();
          const durationDays = chosenPlan.monthlyPriceEgp === 0 ? 90 : 30;
          const endDate = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
          const invoiceNumber = `SUB-${now.getFullYear()}-${randomBytes(3).toString('hex').toUpperCase()}`;
          const createdSub = await this.subscriptionModel.create({
            vendorId: vendor._id,
            planId: chosenPlan._id,
            planCodeSnapshot: chosenPlan.code,
            planNameSnapshot: chosenPlan.name,
            priceEgpSnapshot: chosenPlan.monthlyPriceEgp,
            maxProductsSnapshot: chosenPlan.maxProducts,
            status: 'active',
            startDate: now,
            endDate,
            paymentReference: vendor.planPaymentReference,
            invoiceNumber,
          });

          // Automatically record paid subscription invoice in VendorLedgerEntry for full accounting audit
          if (chosenPlan.monthlyPriceEgp > 0 && this.ledgerModel) {
            await this.ledgerModel.create({
              vendorId: vendor._id,
              entryType: 'subscription_fee',
              status: 'paid',
              amountEgp: chosenPlan.monthlyPriceEgp,
              currency: 'EGP',
              invoiceNumber,
              subscriptionId: createdSub._id,
              descriptionAr: `اشتراك باقة ${chosenPlan.name.ar} (${vendor.planPaymentMethod === 'instapay' ? 'إنستاباي' : 'فودافون كاش'})`,
              paymentReference: vendor.planPaymentReference,
              recordedBy: new Types.ObjectId(admin.id),
              settledAt: now,
            });
          }
        }
      }
    } else if (input.action === 'reject') {
      vendor.approvalStatus = 'rejected';
      vendor.storeStatus = 'hidden';
      vendor.rejectionReason = input.reason?.trim();
      await this.revokeAllVendorSessions(vendor.userId.toString());
    } else if (input.action === 'suspend') {
      vendor.approvalStatus = 'suspended';
      vendor.storeStatus = 'hidden';
      vendor.suspensionReason = input.reason?.trim();
      // Immediately revoke ALL vendor refresh sessions so suspended vendor cannot refresh or stay active
      await this.revokeAllVendorSessions(vendor.userId.toString());
    }

    await vendor.save();

    await this.auditModel.create({
      actorId: new Types.ObjectId(admin.id),
      actorRole: admin.role,
      action: `vendor.${input.action}`,
      entityType: 'vendor',
      entityId: vendor._id.toString(),
      before,
      after: {
        approvalStatus: vendor.approvalStatus,
        storeStatus: vendor.storeStatus,
        reason: input.reason?.trim(),
        approvedByName: vendor.approvedByName,
      },
    });

    // Notify vendor by email (non-blocking)
    const user = await this.userModel.findById(vendor.userId).exec();
    if (user?.email && this.emailService) {
      const subjectMap = {
        approve: `تهانينا! تم قبول متجرك (${vendor.storeName.ar}) في حاجاتي 🎉`,
        reactivate: `تم إعادة تفعيل متجرك (${vendor.storeName.ar}) في حاجاتي ✅`,
        reject: `تحديث بخصوص طلب انضمام متجرك (${vendor.storeName.ar}) في حاجاتي`,
        suspend: `إشعار هام: تم إيقاف متجرك (${vendor.storeName.ar}) مؤقتًا`,
      };
      const bodyMap = {
        approve: `أهلاً ${user.name}، تمت الموافقة على متجرك بنجاح وتفعيل باقة التجار الأوائل المجانية! يمكنك الآن تسجيل الدخول إلى لوحة التاجر واستكمال بيانات متجرك.`,
        reactivate: `أهلاً ${user.name}، تم إعادة تفعيل حساب متجرك بنجاح ويمكنك العودة لإدارة متجرك الآن.`,
        reject: `أهلاً ${user.name}، نأسف لعدم قبول طلب انضمام متجرك حاليًا. السبب: ${input.reason?.trim() || ''}`,
        suspend: `أهلاً ${user.name}، تم إيقاف حساب متجرك مؤقتًا وإلغاء الجلسات النشطة. السبب: ${input.reason?.trim() || ''}`,
      };
      void this.emailService.sendRawEmail({
        to: user.email,
        subject: subjectMap[input.action],
        html: `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;padding:24px;background:#f0fdfa;"><div style="max-width:540px;margin:0 auto;background:#fff;border-radius:16px;padding:24px;border:1px solid #ccfbf1;"><h2 style="color:#0f766e;margin-top:0;">حاجاتي HAGATY</h2><p style="font-size:15px;color:#0f172a;line-height:1.8;">${bodyMap[input.action]}</p></div></div>`,
      });
    }

    return this.getAdminVendorDetail(vendor._id.toString());
  }

  // ==================== PUBLIC VENDOR STORE PAGE ====================

  async getPublicStoreBySlug(slug: string) {
    const vendor = await this.vendorModel
      .findOne({
        slug: slug.toLowerCase().trim(),
        approvalStatus: 'approved',
        storeStatus: 'active',
      })
      .exec();

    if (!vendor) {
      throw new AppException('NOT_FOUND', 'المتجر غير موجود أو غير متاح حاليًا', HttpStatus.NOT_FOUND);
    }

    void this.vendorModel.updateOne({ _id: vendor._id }, { $inc: { viewsCount: 1 } }).exec();

    const products = this.productModel
      ? await this.productModel
          .find({
            ownerType: 'vendor',
            vendorId: vendor._id,
            status: 'published',
            approvalStatus: { $nin: ['pending_review', 'rejected'] },
          })
          .sort({ isFeatured: -1, createdAt: -1 })
          .limit(60)
          .exec()
      : [];

    const vendorSummary = {
      id: vendor._id.toString(),
      storeName: vendor.storeName,
      slug: vendor.slug,
      governorate: vendor.governorate,
      logoUrl: vendor.logoUrl,
      whatsappNumber: vendor.whatsappNumber,
      shippingFee: vendor.shippingPolicy?.customShippingFee ?? 55,
      estimatedDeliveryTextAr:
        vendor.shippingPolicy?.estimatedDeliveryTextAr ?? 'خلال 1 إلى 3 أيام عمل',
      returnPolicyAr: vendor.shippingPolicy?.returnPolicyAr,
      averageRating: vendor.averageRating ?? 0,
      reviewCount: vendor.reviewCount ?? 0,
    };

    return {
      store: {
        ...vendorSummary,
        description: vendor.description,
        bannerUrl: vendor.bannerUrl,
        address: vendor.address,
      },
      products: products.map((p) => toPublicProduct(p, vendorSummary)),
    };
  }

  // ==================== HELPERS ====================

  private async issueVendorTokens(
    profile: AuthVendorProfile,
    userAgent: string,
    familyId: string = randomUUID(),
  ) {
    const { accessSecret, refreshSecret } = getVendorJwtSecrets();

    const accessPayload: VendorJwtPayload = {
      sub: profile.userId,
      vendorId: profile.vendorId,
      email: profile.email,
      name: profile.name,
      role: 'vendor',
      scope: 'vendor',
    };

    const accessToken = await this.jwtService.signAsync(accessPayload, {
      secret: accessSecret,
      expiresIn: ACCESS_TTL,
    });

    const refreshToken = await this.jwtService.signAsync(
      {
        sub: profile.userId,
        vendorId: profile.vendorId,
        familyId,
        scope: 'vendor',
        jti: randomBytes(12).toString('hex'),
      },
      {
        secret: refreshSecret,
        expiresIn: '14d',
      },
    );

    await this.sessionModel.create({
      userId: new Types.ObjectId(profile.userId),
      appScope: 'vendor',
      tokenHash: hashToken(refreshToken),
      familyId,
      userAgent: userAgent.slice(0, 200),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    });

    return { accessToken, refreshToken };
  }

  private toAuthProfile(user: UserDocument, vendor: VendorDocument): AuthVendorProfile {
    return {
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
  }

  private toSubDto(sub: VendorSubscriptionDocument): VendorSubscriptionDto {
    return {
      id: sub._id.toString(),
      vendorId: sub.vendorId.toString(),
      planId: sub.planId.toString(),
      planCode: sub.planCodeSnapshot,
      planName: sub.planNameSnapshot,
      priceEgpSnapshot: sub.priceEgpSnapshot,
      maxProductsSnapshot: sub.maxProductsSnapshot,
      status: sub.status,
      startDate: sub.startDate.toISOString(),
      endDate: sub.endDate.toISOString(),
      renewedAt: sub.renewedAt?.toISOString(),
      paymentReference: sub.paymentReference,
      invoiceNumber: sub.invoiceNumber,
    };
  }

  private toVendorProfileDto(
    vendor: VendorDocument,
    user: UserDocument | null,
    activeSub: VendorSubscriptionDocument | null,
  ): VendorProfileDto {
    const ts = vendor as unknown as { createdAt?: Date; updatedAt?: Date };
    return {
      id: vendor._id.toString(),
      userId: vendor.userId.toString(),
      ownerName: user?.name ?? '',
      ownerEmail: user?.email ?? '',
      ownerPhone: user?.phone ?? vendor.phone,
      storeName: vendor.storeName,
      slug: vendor.slug,
      phone: vendor.phone,
      whatsappNumber: vendor.whatsappNumber,
      governorate: vendor.governorate,
      address: vendor.address,
      logoUrl: vendor.logoUrl,
      bannerUrl: vendor.bannerUrl,
      description: vendor.description,
      businessDocuments: (vendor.businessDocuments ?? []).map((d) => ({
        label: d.label,
        url: d.url,
        uploadedAt: d.uploadedAt ? d.uploadedAt.toISOString() : new Date().toISOString(),
      })),
      shippingPolicy: {
        mode: vendor.shippingPolicy?.mode ?? 'vendor_managed',
        customShippingFee: vendor.shippingPolicy?.customShippingFee ?? 55,
        estimatedDeliveryTextAr:
          vendor.shippingPolicy?.estimatedDeliveryTextAr ?? 'خلال 1 إلى 3 أيام عمل',
        returnPolicyAr: vendor.shippingPolicy?.returnPolicyAr,
      },
      requestedPlanCode: vendor.requestedPlanCode ?? 'early_vendor',
      planPaymentMethod: vendor.planPaymentMethod,
      planPaymentReference: vendor.planPaymentReference,
      planPaymentProofUrl: vendor.planPaymentProofUrl,
      approvalStatus: vendor.approvalStatus,
      storeStatus: vendor.storeStatus,
      approvedAt: vendor.approvedAt?.toISOString(),
      approvedByName: vendor.approvedByName,
      rejectionReason: vendor.rejectionReason,
      suspensionReason: vendor.suspensionReason,
      acceptedTermsAt: vendor.acceptedTermsAt.toISOString(),
      acceptedTermsVersion: vendor.acceptedTermsVersion,
      averageRating: vendor.averageRating ?? 0,
      reviewCount: vendor.reviewCount ?? 0,
      viewsCount: vendor.viewsCount ?? 0,
      whatsappClicksCount: vendor.whatsappClicksCount ?? 0,
      activeSubscription: activeSub ? this.toSubDto(activeSub) : null,
      createdAt: (ts.createdAt ?? new Date()).toISOString(),
      updatedAt: (ts.updatedAt ?? new Date()).toISOString(),
    };
  }
}
