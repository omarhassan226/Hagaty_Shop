import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import type { AnalyticsEventType } from '@hagaty/shared-types';

export type AnalyticsEventDocument = HydratedDocument<AnalyticsEvent>;

/**
 * Append-only first-party analytics telemetry — strictly zero PII.
 * 90-day TTL index keeps raw event storage bounded on MongoDB Atlas M0.
 */
@Schema({ collection: 'analytics_events' })
export class AnalyticsEvent {
  @Prop({ type: String, required: true })
  sessionId: string;

  @Prop({
    type: String,
    required: true,
    enum: [
      'page_view',
      'view_category',
      'view_item',
      'search',
      'add_to_cart',
      'remove_from_cart',
      'begin_checkout',
      'purchase',
      'chat_started',
      'coupon_applied',
    ],
  })
  eventType: AnalyticsEventType;

  @Prop({ type: String, required: true })
  path: string;

  @Prop({ type: Types.ObjectId, ref: 'Product' })
  productId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Category' })
  categoryId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Bundle' })
  bundleId?: Types.ObjectId;

  @Prop({ type: String, lowercase: true, trim: true })
  searchQuery?: string;

  @Prop({ type: Number })
  searchResultsCount?: number;

  @Prop({ type: Number })
  quantity?: number;

  @Prop({ type: Number })
  value?: number;

  @Prop({ type: String })
  utmSource?: string;

  @Prop({ type: String })
  utmCampaign?: string;

  @Prop({ type: Date, required: true, default: () => new Date() })
  createdAt: Date;
}

export const AnalyticsEventSchema = SchemaFactory.createForClass(AnalyticsEvent);
AnalyticsEventSchema.index({ eventType: 1, createdAt: -1 });
AnalyticsEventSchema.index({ productId: 1, eventType: 1, createdAt: -1 });
AnalyticsEventSchema.index({ categoryId: 1, eventType: 1, createdAt: -1 });
AnalyticsEventSchema.index({ eventType: 1, searchQuery: 1, createdAt: -1 });
AnalyticsEventSchema.index({ sessionId: 1, createdAt: 1 });
// 90-day TTL retention
AnalyticsEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7_776_000 });
