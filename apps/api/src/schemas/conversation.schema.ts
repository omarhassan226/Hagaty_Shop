import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ConversationDocument = HydratedDocument<Conversation>;

@Schema({ timestamps: true, collection: 'conversations' })
export class Conversation {
  @Prop({ type: Types.ObjectId, ref: 'User' })
  customerId?: Types.ObjectId;

  @Prop({ type: String, required: true, index: true })
  guestSessionId: string;

  @Prop({ type: String, required: true, trim: true })
  customerName: string;

  @Prop({ type: String, required: true, trim: true })
  customerPhone: string;

  @Prop({ type: String })
  relatedOrderNumber?: string;

  @Prop({ type: String })
  relatedProductSlug?: string;

  @Prop({ type: String, enum: ['open', 'pending', 'closed'], default: 'open' })
  status: 'open' | 'pending' | 'closed';

  @Prop({ type: Boolean, default: false })
  isBlocked: boolean;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  assignedTo?: Types.ObjectId;

  @Prop({ type: Date, default: () => new Date() })
  lastMessageAt: Date;

  @Prop({ type: String, default: '' })
  lastMessagePreview: string;

  @Prop({ type: Number, default: 0 })
  unreadCountCustomer: number;

  @Prop({ type: Number, default: 0 })
  unreadCountAdmin: number;
}

export const ConversationSchema = SchemaFactory.createForClass(Conversation);
ConversationSchema.index({ status: 1, lastMessageAt: -1 });
ConversationSchema.index({ customerPhone: 1, lastMessageAt: -1 });
