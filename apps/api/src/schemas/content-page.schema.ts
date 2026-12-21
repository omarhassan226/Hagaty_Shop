import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { LocalizedTextSubdoc } from './product.schema';

export type ContentPageDocument = HydratedDocument<ContentPage>;

@Schema({ timestamps: true, collection: 'content_pages' })
export class ContentPage {
  @Prop({ type: String, required: true, unique: true, lowercase: true, trim: true })
  slug: string;

  @Prop({ type: LocalizedTextSubdoc, required: true })
  title: LocalizedTextSubdoc;

  @Prop({ type: LocalizedTextSubdoc, required: true })
  body: LocalizedTextSubdoc;

  @Prop({ type: LocalizedTextSubdoc })
  seoTitle?: LocalizedTextSubdoc;

  @Prop({ type: LocalizedTextSubdoc })
  seoDescription?: LocalizedTextSubdoc;

  @Prop({ type: Boolean, default: true })
  isPublished: boolean;
}

export const ContentPageSchema = SchemaFactory.createForClass(ContentPage);
