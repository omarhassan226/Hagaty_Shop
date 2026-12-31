import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type VendorLedgerEntryDocument = HydratedDocument<VendorLedgerEntry>;

export type VendorLedgerEntryType =
  | 'subscription_fee'
  | 'order_commission'
  | 'payout_settlement'
  | 'refund_adjustment';

export type VendorLedgerStatus = 'pending' | 'paid' | 'settled' | 'refunded';

/**
 * Keeps Subscription Billing and Order Commission Accounting completely separate
 * while maintaining an immutable audit trail of invoices, payouts, and refunds.
 */
@Schema({ timestamps: true, collection: 'vendor_ledger_entries' })
export class VendorLedgerEntry {
  @Prop({ type: Types.ObjectId, ref: 'Vendor', required: true, index: true })
  vendorId: Types.ObjectId;

  @Prop({
    type: String,
    required: true,
    enum: ['subscription_fee', 'order_commission', 'payout_settlement', 'refund_adjustment'],
    index: true,
  })
  entryType: VendorLedgerEntryType;

  @Prop({
    type: String,
    required: true,
    enum: ['pending', 'paid', 'settled', 'refunded'],
    default: 'pending',
  })
  status: VendorLedgerStatus;

  /** Positive for charges/commissions owed to platform, negative for payouts/refunds */
  @Prop({ type: Number, required: true })
  amountEgp: number;

  @Prop({ type: String, default: 'EGP' })
  currency: string;

  @Prop({ type: String, trim: true, index: true })
  invoiceNumber?: string;

  @Prop({ type: Types.ObjectId, ref: 'VendorOrder' })
  vendorOrderId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'VendorSubscription' })
  subscriptionId?: Types.ObjectId;

  @Prop({ type: String, required: true, trim: true })
  descriptionAr: string;

  @Prop({ type: String, trim: true })
  paymentReference?: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  recordedBy?: Types.ObjectId;

  @Prop({ type: Date })
  settledAt?: Date;
}

export const VendorLedgerEntrySchema = SchemaFactory.createForClass(VendorLedgerEntry);
VendorLedgerEntrySchema.index({ vendorId: 1, entryType: 1, createdAt: -1 });
VendorLedgerEntrySchema.index({ vendorOrderId: 1, entryType: 1 }, { sparse: true });
