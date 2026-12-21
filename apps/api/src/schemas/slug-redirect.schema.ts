import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type SlugRedirectDocument = HydratedDocument<SlugRedirect>;

@Schema({ timestamps: true, collection: 'slug_redirects' })
export class SlugRedirect {
  @Prop({ type: String, required: true, enum: ['product', 'category', 'bundle'] })
  entityType: 'product' | 'category' | 'bundle';

  @Prop({ type: String, required: true, lowercase: true, trim: true })
  oldSlug: string;

  @Prop({ type: String, required: true, lowercase: true, trim: true })
  newSlug: string;
}

export const SlugRedirectSchema = SchemaFactory.createForClass(SlugRedirect);
SlugRedirectSchema.index({ entityType: 1, oldSlug: 1 }, { unique: true });
