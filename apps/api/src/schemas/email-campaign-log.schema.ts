import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type EmailCampaignLogDocument = HydratedDocument<EmailCampaignLog>;

export type EmailCampaignType =
  | 'new_product'
  | 'new_bundle'
  | 'custom_campaign'
  | 'welcome'
  | 'order_update'
  | 'test';

@Schema({ timestamps: true, collection: 'email_campaign_logs' })
export class EmailCampaignLog {
  @Prop({
    type: String,
    required: true,
    enum: ['new_product', 'new_bundle', 'custom_campaign', 'welcome', 'order_update', 'test'],
  })
  type: EmailCampaignType;

  @Prop({ type: String, required: true })
  subject: string;

  @Prop({ type: String, default: '' })
  previewText: string;

  @Prop({ type: Number, default: 0 })
  recipientCount: number;

  @Prop({ type: Number, default: 0 })
  sentCount: number;

  @Prop({ type: Number, default: 0 })
  failedCount: number;

  @Prop({ type: String, default: 'none' })
  provider: string; // 'resend' | 'smtp' | 'console'

  @Prop({ type: String, default: 'completed', enum: ['completed', 'partial', 'failed', 'skipped'] })
  status: 'completed' | 'partial' | 'failed' | 'skipped';

  @Prop({ type: String })
  errorSample?: string;

  @Prop({ type: String })
  relatedEntityId?: string;
}

export const EmailCampaignLogSchema = SchemaFactory.createForClass(EmailCampaignLog);
