import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { getEnv } from '../../config/env';
import { AppException } from '../../common/filters/http-exception.filter';
import {
  NewsletterSubscriber,
  NewsletterSubscriberDocument,
} from '../../schemas/newsletter-subscriber.schema';
import {
  EmailCampaignLog,
  EmailCampaignLogDocument,
  EmailCampaignType,
} from '../../schemas/email-campaign-log.schema';
import { Product, ProductDocument } from '../../schemas/product.schema';
import {
  renderCustomCampaignEmail,
  renderNewBundleEmail,
  renderNewProductEmail,
  renderOrderInvoiceEmail,
  renderWelcomeEmail,
} from './email-templates';

export type EmailProviderKind = 'resend' | 'smtp' | 'unconfigured';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private smtpTransporter: Transporter | null = null;

  constructor(
    @InjectModel(NewsletterSubscriber.name)
    private readonly subscriberModel: Model<NewsletterSubscriberDocument>,
    @InjectModel(EmailCampaignLog.name)
    private readonly campaignLogModel: Model<EmailCampaignLogDocument>,
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
  ) {}

  getProviderStatus(): {
    provider: EmailProviderKind;
    configured: boolean;
    from: string;
    siteUrl: string;
    hintAr: string;
  } {
    const env = getEnv();
    if (env.RESEND_API_KEY) {
      return {
        provider: 'resend',
        configured: true,
        from: env.EMAIL_FROM,
        siteUrl: env.NEXT_PUBLIC_SITE_URL,
        hintAr: 'الإرسال مفعّل عبر Resend API بنجاح.',
      };
    }
    if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS) {
      return {
        provider: 'smtp',
        configured: true,
        from: env.EMAIL_FROM || env.SMTP_USER,
        siteUrl: env.NEXT_PUBLIC_SITE_URL,
        hintAr: `الإرسال مفعّل عبر SMTP (${env.SMTP_HOST}).`,
      };
    }
    return {
      provider: 'unconfigured',
      configured: false,
      from: env.EMAIL_FROM,
      siteUrl: env.NEXT_PUBLIC_SITE_URL,
      hintAr:
        'أضف RESEND_API_KEY أو بيانات Gmail SMTP (SMTP_HOST, SMTP_USER, SMTP_PASS) في ملف .env لتفعيل الإرسال الفعلي.',
    };
  }

  private getSmtpTransporter(): Transporter | null {
    const env = getEnv();
    if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) return null;
    if (!this.smtpTransporter) {
      this.smtpTransporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE || env.SMTP_PORT === 465,
        auth: {
          user: env.SMTP_USER,
          pass: env.SMTP_PASS,
        },
      });
    }
    return this.smtpTransporter;
  }

  private buildUnsubscribeUrl(token?: string): string | undefined {
    if (!token) return undefined;
    const env = getEnv();
    const apiBase =
      env.NODE_ENV === 'production'
        ? 'https://api.hagaty.shop'
        : `http://localhost:${env.API_PORT}`;
    return `${apiBase}/${env.API_PREFIX}/email/unsubscribe?token=${encodeURIComponent(token)}`;
  }

  private formatSafeFromHeader(rawFrom: string): string {
    const trimmed = rawFrom.trim().replace(/^["']|["']$/g, '');
    const match = trimmed.match(/^(.*?)<([^>]+)>$/);
    if (!match) return trimmed;
    const displayName = (match[1] ?? '').trim().replace(/^["']|["']$/g, '');
    const emailAddr = (match[2] ?? '').trim();
    // If display name contains non-ASCII (e.g. Arabic), use clean ASCII brand name for strict SMTP/Resend compatibility
    if (/[^\x20-\x7E]/.test(displayName)) {
      return `HAGATY <${emailAddr}>`;
    }
    return displayName ? `${displayName} <${emailAddr}>` : emailAddr;
  }

  async sendRawEmail(params: {
    to: string;
    subject: string;
    html: string;
  }): Promise<{ ok: boolean; provider: EmailProviderKind; error?: string }> {
    const env = getEnv();
    const status = this.getProviderStatus();

    if (status.provider === 'resend' && env.RESEND_API_KEY) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: this.formatSafeFromHeader(env.EMAIL_FROM),
            to: [params.to],
            subject: params.subject,
            html: params.html,
          }),
        });
        if (!res.ok) {
          const text = await res.text().catch(() => `HTTP ${res.status}`);
          this.logger.warn(`Resend failed for ${params.to}: ${text}`);
          return { ok: false, provider: 'resend', error: text.slice(0, 220) };
        }
        return { ok: true, provider: 'resend' };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Resend network error';
        this.logger.warn(`Resend exception for ${params.to}: ${msg}`);
        return { ok: false, provider: 'resend', error: msg };
      }
    }

    if (status.provider === 'smtp') {
      const transporter = this.getSmtpTransporter();
      if (transporter) {
        try {
          await transporter.sendMail({
            from: env.EMAIL_FROM.includes('@') ? env.EMAIL_FROM : `"حاجاتي HAGATY" <${env.SMTP_USER}>`,
            to: params.to,
            subject: params.subject,
            html: params.html,
          });
          return { ok: true, provider: 'smtp' };
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'SMTP error';
          this.logger.warn(`SMTP failed for ${params.to}: ${msg}`);
          return { ok: false, provider: 'smtp', error: msg };
        }
      }
    }

    this.logger.log(`[Email Preview Mode] Would send "${params.subject}" -> ${params.to}`);
    return {
      ok: false,
      provider: 'unconfigured',
      error: 'Email provider not configured in .env (RESEND_API_KEY or SMTP_USER/SMTP_PASS)',
    };
  }

  /**
   * Sends a welcome email immediately when a visitor subscribes to Gmail updates.
   */
  async sendWelcomeEmail(email: string, unsubscribeToken?: string): Promise<void> {
    const env = getEnv();
    const { subject, html } = renderWelcomeEmail({
      siteUrl: env.NEXT_PUBLIC_SITE_URL,
      unsubscribeUrl: this.buildUnsubscribeUrl(unsubscribeToken),
    });
    const res = await this.sendRawEmail({ to: email, subject, html });
    if (res.ok) {
      await this.subscriberModel.updateOne(
        { email: email.toLowerCase().trim() },
        { $set: { lastEmailedAt: new Date() }, $inc: { emailsReceivedCount: 1 } },
      );
    }
    await this.campaignLogModel.create({
      type: 'welcome',
      subject,
      previewText: email,
      recipientCount: 1,
      sentCount: res.ok ? 1 : 0,
      failedCount: res.ok ? 0 : res.provider === 'unconfigured' ? 0 : 1,
      provider: res.provider,
      status: res.ok ? 'completed' : res.provider === 'unconfigured' ? 'skipped' : 'failed',
      errorSample: res.error,
    });
  }

  /**
   * Sends a branded luxury HTML invoice email to the customer right after placing an order.
   */
  async sendOrderInvoiceEmail(
    toEmail: string,
    order: Parameters<typeof renderOrderInvoiceEmail>[0]['order'],
  ): Promise<void> {
    const cleanEmail = toEmail.trim().toLowerCase();
    if (!cleanEmail) return;
    const env = getEnv();
    const { subject, html } = renderOrderInvoiceEmail({
      siteUrl: env.NEXT_PUBLIC_SITE_URL,
      order,
    });
    const res = await this.sendRawEmail({ to: cleanEmail, subject, html });
    await this.campaignLogModel.create({
      type: 'order_update',
      subject,
      previewText: `${cleanEmail} — ${order.grandTotal} ج.م`,
      recipientCount: 1,
      sentCount: res.ok ? 1 : 0,
      failedCount: res.ok ? 0 : res.provider === 'unconfigured' ? 0 : 1,
      provider: res.provider,
      status: res.ok ? 'completed' : res.provider === 'unconfigured' ? 'skipped' : 'failed',
      errorSample: res.error,
      relatedEntityId: order.orderNumber,
    });
  }

  private async broadcastToSubscribers(params: {
    type: EmailCampaignType;
    subject: string;
    previewText: string;
    relatedEntityId?: string;
    buildHtml: (unsubscribeUrl?: string) => string;
  }) {
    const subscribers = await this.subscriberModel.find({ isActive: true }).exec();
    const providerInfo = this.getProviderStatus();

    if (subscribers.length === 0) {
      const log = await this.campaignLogModel.create({
        type: params.type,
        subject: params.subject,
        previewText: params.previewText,
        recipientCount: 0,
        sentCount: 0,
        failedCount: 0,
        provider: providerInfo.provider,
        status: 'skipped',
        errorSample: 'لا يوجد مشتركين نشطين حالياً',
        relatedEntityId: params.relatedEntityId,
      });
      return log;
    }

    if (!providerInfo.configured) {
      const log = await this.campaignLogModel.create({
        type: params.type,
        subject: params.subject,
        previewText: params.previewText,
        recipientCount: subscribers.length,
        sentCount: 0,
        failedCount: 0,
        provider: 'unconfigured',
        status: 'skipped',
        errorSample: providerInfo.hintAr,
        relatedEntityId: params.relatedEntityId,
      });
      return log;
    }

    let sentCount = 0;
    let failedCount = 0;
    let errorSample: string | undefined;
    const sentIds: Types.ObjectId[] = [];

    // Send in polite batches of 5 to respect provider rate limits
    for (let i = 0; i < subscribers.length; i += 5) {
      const batch = subscribers.slice(i, i + 5);
      const results = await Promise.all(
        batch.map(async (sub) => {
          const html = params.buildHtml(this.buildUnsubscribeUrl(sub.unsubscribeToken));
          const r = await this.sendRawEmail({
            to: sub.email,
            subject: params.subject,
            html,
          });
          return { sub, r };
        }),
      );

      for (const { sub, r } of results) {
        if (r.ok) {
          sentCount += 1;
          sentIds.push(sub._id);
        } else {
          failedCount += 1;
          if (!errorSample && r.error) errorSample = r.error;
        }
      }
    }

    if (sentIds.length > 0) {
      await this.subscriberModel.updateMany(
        { _id: { $in: sentIds } },
        { $set: { lastEmailedAt: new Date() }, $inc: { emailsReceivedCount: 1 } },
      );
    }

    const status =
      sentCount === subscribers.length
        ? 'completed'
        : sentCount > 0
          ? 'partial'
          : 'failed';

    return this.campaignLogModel.create({
      type: params.type,
      subject: params.subject,
      previewText: params.previewText,
      recipientCount: subscribers.length,
      sentCount,
      failedCount,
      provider: providerInfo.provider,
      status,
      errorSample,
      relatedEntityId: params.relatedEntityId,
    });
  }

  /**
   * Automatically notifies all active subscribers when a new product is published.
   */
  async notifySubscribersNewProduct(product: {
    id: string;
    nameAr: string;
    shortDescriptionAr?: string;
    slug: string;
    basePrice: number;
    compareAtPrice?: number;
    imageUrl?: string;
    badgeAr?: string;
  }) {
    const env = getEnv();
    const preview = renderNewProductEmail({
      siteUrl: env.NEXT_PUBLIC_SITE_URL,
      product,
    });
    return this.broadcastToSubscribers({
      type: 'new_product',
      subject: preview.subject,
      previewText: `${product.nameAr} — ${product.basePrice} ج.م`,
      relatedEntityId: product.id,
      buildHtml: (unsubscribeUrl) =>
        renderNewProductEmail({
          siteUrl: env.NEXT_PUBLIC_SITE_URL,
          unsubscribeUrl,
          product,
        }).html,
    });
  }

  /**
   * Automatically notifies all active subscribers when a new gift bundle is published.
   */
  async notifySubscribersNewBundle(bundle: {
    id: string;
    nameAr: string;
    descriptionAr?: string;
    slug: string;
    bundlePrice: number;
    compareAtPrice?: number;
    imageUrl?: string;
  }) {
    const env = getEnv();
    const preview = renderNewBundleEmail({
      siteUrl: env.NEXT_PUBLIC_SITE_URL,
      bundle,
    });
    return this.broadcastToSubscribers({
      type: 'new_bundle',
      subject: preview.subject,
      previewText: `${bundle.nameAr} — ${bundle.bundlePrice} ج.م`,
      relatedEntityId: bundle.id,
      buildHtml: (unsubscribeUrl) =>
        renderNewBundleEmail({
          siteUrl: env.NEXT_PUBLIC_SITE_URL,
          unsubscribeUrl,
          bundle,
        }).html,
    });
  }

  async notifyProductById(productId: string) {
    if (!Types.ObjectId.isValid(productId)) {
      throw new AppException('NOT_FOUND', 'المنتج غير موجود', HttpStatus.NOT_FOUND);
    }
    const product = await this.productModel.findById(productId).exec();
    if (!product) {
      throw new AppException('NOT_FOUND', 'المنتج غير موجود', HttpStatus.NOT_FOUND);
    }
    return this.notifySubscribersNewProduct({
      id: product._id.toString(),
      nameAr: product.name.ar,
      shortDescriptionAr: product.shortDescription?.ar,
      slug: product.slug,
      basePrice: product.basePrice,
      compareAtPrice: product.compareAtPrice,
      imageUrl: product.images?.[0]?.url,
      badgeAr: product.badge?.ar,
    });
  }

  async sendCustomCampaign(input: {
    subject: string;
    headline: string;
    message: string;
    couponCode?: string;
    ctaLabel?: string;
    ctaUrl?: string;
    productIds?: string[];
  }) {
    const env = getEnv();
    let products: Array<{
      nameAr: string;
      slug: string;
      basePrice: number;
      compareAtPrice?: number;
      imageUrl?: string;
    }> = [];

    if (input.productIds && input.productIds.length > 0) {
      const validIds = input.productIds
        .filter((id) => Types.ObjectId.isValid(id))
        .map((id) => new Types.ObjectId(id));
      if (validIds.length > 0) {
        const docs = await this.productModel.find({ _id: { $in: validIds } }).exec();
        products = docs.map((p) => ({
          nameAr: p.name.ar,
          slug: p.slug,
          basePrice: p.basePrice,
          compareAtPrice: p.compareAtPrice,
          imageUrl: p.images?.[0]?.url,
        }));
      }
    }

    return this.broadcastToSubscribers({
      type: 'custom_campaign',
      subject: input.subject.trim(),
      previewText: input.headline.trim(),
      buildHtml: (unsubscribeUrl) =>
        renderCustomCampaignEmail({
          siteUrl: env.NEXT_PUBLIC_SITE_URL,
          unsubscribeUrl,
          subject: input.subject.trim(),
          headline: input.headline.trim(),
          message: input.message.trim(),
          couponCode: input.couponCode,
          ctaLabel: input.ctaLabel,
          ctaUrl: input.ctaUrl,
          products,
        }).html,
    });
  }

  async sendTestEmail(toEmail: string) {
    const env = getEnv();
    const { subject, html } = renderWelcomeEmail({
      siteUrl: env.NEXT_PUBLIC_SITE_URL,
    });
    const testSubject = `[تجربة] ${subject}`;
    const res = await this.sendRawEmail({ to: toEmail.trim().toLowerCase(), subject: testSubject, html });
    await this.campaignLogModel.create({
      type: 'test',
      subject: testSubject,
      previewText: toEmail.trim().toLowerCase(),
      recipientCount: 1,
      sentCount: res.ok ? 1 : 0,
      failedCount: res.ok ? 0 : 1,
      provider: res.provider,
      status: res.ok ? 'completed' : 'failed',
      errorSample: res.error,
    });
    if (!res.ok) {
      throw new AppException(
        'INTERNAL_ERROR',
        res.error || 'تعذر إرسال الإيميل التجريبي',
        HttpStatus.BAD_REQUEST,
      );
    }
    return { sent: true, to: toEmail.trim().toLowerCase(), provider: res.provider };
  }

  async unsubscribeByToken(token: string): Promise<boolean> {
    if (!token) return false;
    const updated = await this.subscriberModel
      .findOneAndUpdate({ unsubscribeToken: token }, { $set: { isActive: false } }, { new: true })
      .exec();
    return Boolean(updated);
  }

  async getAdminEmailOverview() {
    const [subscribers, logs, activeCount, totalCount] = await Promise.all([
      this.subscriberModel.find().sort({ createdAt: -1 }).limit(100).exec(),
      this.campaignLogModel.find().sort({ createdAt: -1 }).limit(30).exec(),
      this.subscriberModel.countDocuments({ isActive: true }).exec(),
      this.subscriberModel.countDocuments().exec(),
    ]);

    return {
      provider: this.getProviderStatus(),
      stats: {
        activeSubscribers: activeCount,
        totalSubscribers: totalCount,
        campaignsSent: logs.filter((l) => l.status === 'completed' || l.status === 'partial').length,
      },
      subscribers: subscribers.map((s) => {
        const ts = s as unknown as { createdAt?: Date };
        return {
          id: s._id.toString(),
          email: s.email,
          source: s.source,
          isActive: s.isActive,
          emailsReceivedCount: s.emailsReceivedCount ?? 0,
          lastEmailedAt: s.lastEmailedAt?.toISOString(),
          createdAt: (ts.createdAt ?? new Date()).toISOString(),
        };
      }),
      logs: logs.map((l) => {
        const ts = l as unknown as { createdAt?: Date };
        return {
          id: l._id.toString(),
          type: l.type,
          subject: l.subject,
          previewText: l.previewText,
          recipientCount: l.recipientCount,
          sentCount: l.sentCount,
          failedCount: l.failedCount,
          provider: l.provider,
          status: l.status,
          errorSample: l.errorSample,
          createdAt: (ts.createdAt ?? new Date()).toISOString(),
        };
      }),
    };
  }

  async toggleSubscriber(id: string) {
    const sub = await this.subscriberModel.findById(id).exec();
    if (!sub) {
      throw new AppException('NOT_FOUND', 'المشترك غير موجود', HttpStatus.NOT_FOUND);
    }
    sub.isActive = !sub.isActive;
    await sub.save();
    return { id: sub._id.toString(), isActive: sub.isActive };
  }

  async deleteSubscriber(id: string) {
    const deleted = await this.subscriberModel.findByIdAndDelete(id).exec();
    if (!deleted) {
      throw new AppException('NOT_FOUND', 'المشترك غير موجود', HttpStatus.NOT_FOUND);
    }
    return { deleted: true, id };
  }
}
