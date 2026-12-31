import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type NotificationDocument = HydratedDocument<Notification>;

export type NotificationType =
  | 'new_order'
  | 'order_status'
  | 'new_message'
  | 'low_stock'
  | 'vendor_application'
  | 'vendor_approved'
  | 'vendor_rejected'
  | 'vendor_suspended'
  | 'system';

@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: 'notifications' })
export class Notification {
  @Prop({ type: String, required: true, enum: ['admin', 'customer', 'vendor'], default: 'admin' })
  recipientType: 'admin' | 'customer' | 'vendor';

  @Prop({ type: Types.ObjectId, ref: 'User' })
  recipientId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Vendor', index: true })
  vendorId?: Types.ObjectId;

  @Prop({
    type: String,
    required: true,
    enum: [
      'new_order',
      'order_status',
      'new_message',
      'low_stock',
      'vendor_application',
      'vendor_approved',
      'vendor_rejected',
      'vendor_suspended',
      'system',
    ],
  })
  type: NotificationType;

  @Prop({ type: String, required: true })
  title: string;

  @Prop({ type: String, required: true })
  body: string;

  @Prop({ type: Object, default: {} })
  data: Record<string, string>;

  @Prop({ type: [Types.ObjectId], default: [] })
  readBy: Types.ObjectId[];
}

export const NotificationSchema = SchemaFactory.createForClass(Notification);
NotificationSchema.index({ recipientType: 1, createdAt: -1 });
