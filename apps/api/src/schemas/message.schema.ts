import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type MessageDocument = HydratedDocument<Message>;

@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: 'messages' })
export class Message {
  @Prop({ type: Types.ObjectId, ref: 'Conversation', required: true })
  conversationId: Types.ObjectId;

  @Prop({ type: String, required: true, enum: ['customer', 'admin', 'support'] })
  senderType: 'customer' | 'admin' | 'support';

  @Prop({ type: Types.ObjectId, ref: 'User' })
  senderId?: Types.ObjectId;

  @Prop({ type: String, default: 'text', enum: ['text'] })
  messageType: 'text';

  @Prop({ type: String, required: true, trim: true, maxlength: 1500 })
  text: string;

  @Prop({
    type: {
      messageId: { type: String },
      text: { type: String },
      senderType: { type: String, enum: ['customer', 'admin', 'support'] },
    },
    _id: false,
  })
  replyTo?: {
    messageId: string;
    text: string;
    senderType: 'customer' | 'admin' | 'support';
  };

  @Prop({ type: Date })
  readAt?: Date;
}

export const MessageSchema = SchemaFactory.createForClass(Message);
MessageSchema.index({ conversationId: 1, createdAt: 1 });
