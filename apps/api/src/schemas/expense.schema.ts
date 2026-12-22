import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ExpenseDocument = HydratedDocument<Expense>;

export type ExpenseCategory =
  | 'ads'
  | 'packaging_bulk'
  | 'samples'
  | 'tools_hosting'
  | 'shipping_loss'
  | 'other_fixed';

@Schema({ timestamps: true, collection: 'expenses' })
export class Expense {
  @Prop({ type: String, required: true })
  date: string; // YYYY-MM-DD

  @Prop({
    type: String,
    required: true,
    enum: [
      'ads',
      'packaging_bulk',
      'samples',
      'tools_hosting',
      'shipping_loss',
      'other_fixed',
    ],
  })
  category: ExpenseCategory;

  @Prop({ type: Number, required: true, min: 0 })
  amount: number;

  @Prop({ type: String, trim: true })
  utmSource?: string;

  @Prop({ type: String, trim: true })
  utmCampaign?: string;

  @Prop({ type: String, trim: true, default: '' })
  note: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  createdBy: Types.ObjectId;
}

export const ExpenseSchema = SchemaFactory.createForClass(Expense);
ExpenseSchema.index({ date: -1, category: 1 });
ExpenseSchema.index({ utmCampaign: 1, date: -1 });
