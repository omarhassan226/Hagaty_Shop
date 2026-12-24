import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { EGYPT_GOVERNORATES, type EgyptGovernorate } from '@hagaty/shared-types';

export type AddressDocument = HydratedDocument<Address>;

@Schema({ timestamps: true, collection: 'addresses' })
export class Address {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ type: String, required: true, trim: true })
  recipientName: string;

  @Prop({ type: String, required: true, trim: true })
  phone: string;

  @Prop({ type: String, required: true, enum: [...EGYPT_GOVERNORATES] })
  governorate: EgyptGovernorate;

  @Prop({ type: String, required: true, trim: true })
  area: string;

  @Prop({ type: String, required: true, trim: true })
  street: string;

  @Prop({ type: String, trim: true })
  building?: string;

  @Prop({ type: String, trim: true })
  floor?: string;

  @Prop({ type: String, trim: true })
  apartment?: string;

  @Prop({ type: String, trim: true })
  deliveryNotes?: string;

  @Prop({ type: Boolean, default: false })
  isDefault: boolean;
}

export const AddressSchema = SchemaFactory.createForClass(Address);
AddressSchema.index({ userId: 1, isDefault: -1 });
