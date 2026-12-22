import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import type { Permission, UserRole } from '@hagaty/shared-types';

export type UserDocument = HydratedDocument<User>;

@Schema({ timestamps: true, collection: 'users' })
export class User {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ trim: true, lowercase: true, unique: true, sparse: true })
  email?: string;

  @Prop({ trim: true, unique: true, sparse: true })
  phone?: string;

  @Prop({ type: String, trim: true })
  avatarUrl?: string;

  @Prop({ select: false })
  passwordHash?: string;

  @Prop({
    required: true,
    enum: ['customer', 'super_admin', 'operations_manager', 'support_agent', 'analyst'],
    default: 'customer',
  })
  role: UserRole;

  @Prop({ type: [String], default: [] })
  permissions: Permission[];

  @Prop({ default: true })
  isActive: boolean;

  @Prop()
  emailVerifiedAt?: Date;

  @Prop()
  phoneVerifiedAt?: Date;

  @Prop()
  lastLoginAt?: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
UserSchema.index({ role: 1, isActive: 1 });
