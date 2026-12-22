import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type StockAlertDocument = HydratedDocument<StockAlert>;

@Schema({ timestamps: true, collection: 'stock_alerts' })
export class StockAlert {
  @Prop({ type: Types.ObjectId, ref: 'Product', required: true, index: true })
  productId: Types.ObjectId;

  @Prop({ type: String, required: true, trim: true })
  phone: string;

  @Prop({ type: String, trim: true })
  customerName?: string;

  @Prop({ type: Boolean, default: false, index: true })
  notified: boolean;
}

export const StockAlertSchema = SchemaFactory.createForClass(StockAlert);

StockAlertSchema.index({ productId: 1, phone: 1 }, { unique: true });
