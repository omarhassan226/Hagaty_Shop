import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import type { Permission, UserRole } from '@hagaty/shared-types';

export type UserDocument = HydratedDocument<User>;

@Schema({ timestamps: true, collection: 'users' })
export class User {
  @Prop({ type: String, required: true, trim: true })
  name: string;

  @Prop({ type: String, trim: true, lowercase: true, unique: true, sparse: true })
  email?: string;

  @Prop({ type: String, trim: true, unique: true, sparse: true })
  phone?: string;

  @Prop({ type: String, trim: true })
  avatarUrl?: string;

  @Prop({ type: String, select: false })
  passwordHash?: string;

  @Prop({
    type: String,
    required: true,
    enum: ['customer', 'vendor', 'super_admin', 'operations_manager', 'support_agent', 'analyst'],
    default: 'customer',
  })
  role: UserRole;

  @Prop({ type: [String], default: [] })
  permissions: Permission[];

  @Prop({ type: Boolean, default: true })
  isActive: boolean;

  @Prop({ type: Date })
  emailVerifiedAt?: Date;

  @Prop({ type: Date })
  phoneVerifiedAt?: Date;

  @Prop({ type: Date })
  lastLoginAt?: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
UserSchema.index({ role: 1, isActive: 1 });
