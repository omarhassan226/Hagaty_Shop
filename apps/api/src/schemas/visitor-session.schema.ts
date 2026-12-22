import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type VisitorSessionDocument = HydratedDocument<VisitorSession>;

@Schema({ _id: false })
export class SessionUtmSubdoc {
  @Prop({ type: String })
  source?: string;

  @Prop({ type: String })
  medium?: string;

  @Prop({ type: String })
  campaign?: string;

  @Prop({ type: String })
  content?: string;

  @Prop({ type: String })
  term?: string;
}

/**
 * Strictly anonymous visitor session — NEVER stores PII (no name, phone, email, or raw IP).
 * Auto-expires after 90 days to stay well within MongoDB Atlas M0 512MB limits.
 */
@Schema({ collection: 'visitor_sessions' })
export class VisitorSession {
  @Prop({ type: String, required: true, unique: true })
  sessionId: string;

  @Prop({ type: String, enum: ['mobile', 'tablet', 'desktop'], default: 'mobile' })
  deviceType: 'mobile' | 'tablet' | 'desktop';

  @Prop({ type: String, default: '/ar' })
  landingPage: string;

  @Prop({ type: String, default: '/ar' })
  lastPage: string;

  @Prop({ type: String })
  referrerDomain?: string;

  @Prop({ type: SessionUtmSubdoc, default: () => ({}) })
  utm: SessionUtmSubdoc;

  @Prop({ type: Number, default: 1 })
  pageViewsCount: number;

  @Prop({ type: Boolean, default: false })
  hasViewedProduct: boolean;

  @Prop({ type: Boolean, default: false })
  hasAddedToCart: boolean;

  @Prop({ type: Boolean, default: false })
  hasBegunCheckout: boolean;

  @Prop({ type: Types.ObjectId, ref: 'Order' })
  convertedOrderId?: Types.ObjectId;

  @Prop({ type: Number, default: 0 })
  cartSnapshotValue: number;

  @Prop({ type: Date, required: true, default: () => new Date() })
  startedAt: Date;

  @Prop({ type: Date, required: true, default: () => new Date() })
  lastSeenAt: Date;
}

export const VisitorSessionSchema = SchemaFactory.createForClass(VisitorSession);
VisitorSessionSchema.index({ lastSeenAt: -1 });
VisitorSessionSchema.index({ startedAt: -1, 'utm.source': 1, 'utm.campaign': 1 });
VisitorSessionSchema.index({ hasAddedToCart: 1, convertedOrderId: 1, lastSeenAt: -1 });
// 90-day TTL retention
VisitorSessionSchema.index({ startedAt: 1 }, { expireAfterSeconds: 7_776_000 });
