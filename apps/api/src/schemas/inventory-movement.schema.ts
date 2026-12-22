import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type InventoryMovementDocument = HydratedDocument<InventoryMovement>;

export type InventoryMovementReason =
  | 'order_created'
  | 'order_cancelled'
  | 'order_returned'
  | 'manual_restock'
  | 'manual_adjustment'
  | 'damaged';

@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: 'inventory_movements' })
export class InventoryMovement {
  @Prop({ type: Types.ObjectId, ref: 'Product', required: true })
  productId: Types.ObjectId;

  @Prop({ type: String })
  variantId?: string;

  @Prop({ type: String, required: true })
  sku: string;

  @Prop({ type: String, required: true })
  productNameAr: string;

  @Prop({ type: Number, required: true })
  quantityChange: number;

  @Prop({ type: Number, required: true, min: 0 })
  stockAfter: number;

  @Prop({
    type: String,
    required: true,
    enum: [
      'order_created',
      'order_cancelled',
      'order_returned',
      'manual_restock',
      'manual_adjustment',
      'damaged',
    ],
  })
  reason: InventoryMovementReason;

  @Prop({ type: String, required: true, enum: ['order', 'manual'] })
  referenceType: 'order' | 'manual';

  @Prop({ type: String })
  referenceId?: string;

  @Prop({ type: String })
  note?: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  performedBy?: Types.ObjectId;
}

export const InventoryMovementSchema = SchemaFactory.createForClass(InventoryMovement);
InventoryMovementSchema.index({ productId: 1, createdAt: -1 });
InventoryMovementSchema.index({ referenceId: 1 });
