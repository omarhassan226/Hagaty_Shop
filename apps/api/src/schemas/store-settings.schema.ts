import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { EGYPT_GOVERNORATES, type EgyptGovernorate } from '@hagaty/shared-types';

export type StoreSettingsDocument = HydratedDocument<StoreSettings>;

@Schema({ _id: false })
export class DeliveryZone {
  @Prop({ required: true, enum: [...EGYPT_GOVERNORATES] })
  governorate: EgyptGovernorate;

  @Prop({ type: [String], default: [] })
  areas: string[];

  @Prop({ required: true, min: 0 })
  customerShippingFee: number;

  @Prop({ required: true, min: 0 })
  estimatedCourierCost: number;

  @Prop({ required: true })
  estimatedDeliveryTextAr: string;

  @Prop({ default: true })
  isActive: boolean;
}

@Schema({ timestamps: true, collection: 'store_settings' })
export class StoreSettings {
  @Prop({ required: true, unique: true, default: 'default' })
  singletonKey: string;

  @Prop({ required: true, default: 'HAGATY' })
  storeName: string;

  @Prop({ default: 'ar' })
  defaultLanguage: string;

  @Prop({ default: 'EGP' })
  currency: string;

  @Prop({ default: 15, min: 0 })
  defaultPackagingCost: number;

  @Prop({ default: 8000, min: 0 })
  inventoryBudgetCapEgp: number;

  @Prop({ default: 450, min: 0 })
  freeShippingThresholdEgp: number;

  @Prop({ type: [DeliveryZone], default: [] })
  deliveryZones: DeliveryZone[];

  @Prop({ default: 'يوميًا من 10 صباحًا حتى 10 مساءً' })
  supportHoursAr: string;

  @Prop({ default: '01066035716' })
  vodafoneCashNumber: string;

  @Prop({ default: '01066035716' })
  instapayNumber: string;

  @Prop({ default: '' })
  instapayHandle?: string;

  @Prop({ default: '' })
  instapayPaymentLink?: string;

  @Prop({ default: '' })
  instapayQrImageUrl?: string;
}

export const StoreSettingsSchema = SchemaFactory.createForClass(StoreSettings);
