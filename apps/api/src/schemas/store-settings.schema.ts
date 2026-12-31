import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { EGYPT_GOVERNORATES, type EgyptGovernorate } from '@hagaty/shared-types';

export type StoreSettingsDocument = HydratedDocument<StoreSettings>;

@Schema({ _id: false })
export class DeliveryZone {
  @Prop({ type: String, required: true, enum: [...EGYPT_GOVERNORATES] })
  governorate: EgyptGovernorate;

  @Prop({ type: [String], default: [] })
  areas: string[];

  @Prop({ type: Number, required: true, min: 0 })
  customerShippingFee: number;

  @Prop({ type: Number, required: true, min: 0 })
  estimatedCourierCost: number;

  @Prop({ type: String, required: true })
  estimatedDeliveryTextAr: string;

  @Prop({ type: Boolean, default: true })
  isActive: boolean;
}

@Schema({ timestamps: true, collection: 'store_settings' })
export class StoreSettings {
  @Prop({ type: String, required: true, unique: true, default: 'default' })
  singletonKey: string;

  @Prop({ type: String, required: true, default: 'HAGATY' })
  storeName: string;

  @Prop({ type: String, default: 'ar' })
  defaultLanguage: string;

  @Prop({ type: String, default: 'EGP' })
  currency: string;

  @Prop({ type: Number, default: 15, min: 0 })
  defaultPackagingCost: number;

  @Prop({ type: Number, default: 8000, min: 0 })
  inventoryBudgetCapEgp: number;

  @Prop({ type: Number, default: 450, min: 0 })
  freeShippingThresholdEgp: number;

  @Prop({ type: [DeliveryZone], default: [] })
  deliveryZones: DeliveryZone[];

  @Prop({ type: String, default: 'يوميًا من 10 صباحًا حتى 10 مساءً' })
  supportHoursAr: string;

  @Prop({ type: String, default: '01066035716' })
  vodafoneCashNumber: string;

  @Prop({ type: String, default: '01066035716' })
  instapayNumber: string;

  @Prop({ type: String, default: '' })
  instapayHandle?: string;

  @Prop({ type: String, default: '' })
  instapayPaymentLink?: string;

  @Prop({ type: String, default: '' })
  instapayQrImageUrl?: string;
}

export const StoreSettingsSchema = SchemaFactory.createForClass(StoreSettings);
