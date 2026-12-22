import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type CategoryDocument = HydratedDocument<Category>;

@Schema({ _id: false })
class LocalizedField {
  @Prop({ required: true, trim: true })
  ar: string;

  @Prop({ trim: true })
  en?: string;
}

@Schema({ timestamps: true, collection: 'categories' })
export class Category {
  @Prop({ type: LocalizedField, required: true })
  name: LocalizedField;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  slug: string;

  @Prop({ type: LocalizedField })
  description?: LocalizedField;

  @Prop({ type: String, trim: true })
  imageUrl?: string;

  @Prop({ type: Types.ObjectId, ref: 'Category', default: null })
  parentId: Types.ObjectId | null;

  @Prop({ default: 0 })
  sortOrder: number;

  @Prop({ default: true })
  isActive: boolean;

  @Prop({ type: LocalizedField })
  seoTitle?: LocalizedField;

  @Prop({ type: LocalizedField })
  seoDescription?: LocalizedField;
}

export const CategorySchema = SchemaFactory.createForClass(Category);
CategorySchema.index({ isActive: 1, sortOrder: 1 });
CategorySchema.index({ parentId: 1 });
