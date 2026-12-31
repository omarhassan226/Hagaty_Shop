import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type SubscriptionPlanDocument = HydratedDocument<SubscriptionPlan>;

@Schema({ _id: false })
export class PlanLocalizedTextSubdoc {
  @Prop({ type: String, required: true, trim: true })
  ar: string;

  @Prop({ type: String, trim: true })
  en?: string;
}

@Schema({ timestamps: true, collection: 'subscription_plans' })
export class SubscriptionPlan {
  @Prop({ type: String, required: true, unique: true, lowercase: true, trim: true })
  code: string;

  @Prop({ type: PlanLocalizedTextSubdoc, required: true })
  name: PlanLocalizedTextSubdoc;

  @Prop({ type: PlanLocalizedTextSubdoc })
  description?: PlanLocalizedTextSubdoc;

  @Prop({ type: Number, required: true, min: 0 })
  monthlyPriceEgp: number;

  @Prop({ type: Number, required: true, min: 1 })
  maxProducts: number;

  @Prop({ type: Number, default: 0, min: 0 })
  featuredSlots: number;

  @Prop({ type: Number, default: 0, min: 0, max: 100 })
  defaultCommissionRate: number;

  @Prop({ type: Boolean, default: true })
  isActive: boolean;

  @Prop({ type: Number, default: 0 })
  sortOrder: number;
}

export const SubscriptionPlanSchema = SchemaFactory.createForClass(SubscriptionPlan);
