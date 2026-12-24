import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ReferralInviteDocument = HydratedDocument<ReferralInvite>;

@Schema({ timestamps: true, collection: 'referral_invites' })
export class ReferralInvite {
  @Prop({ type: String, required: true, unique: true, uppercase: true, trim: true })
  code: string;

  /** Privacy-preserving SHA-256 hash of creator's IP + User-Agent so self-clicks never count */
  @Prop({ type: String, required: true })
  ownerVisitorHash: string;

  /** Deduplicated SHA-256 hashes of distinct visitors who opened ?ref=CODE */
  @Prop({ type: [String], default: [] })
  visitorHashes: string[];

  @Prop({ type: Number, default: 0, min: 0 })
  uniqueClicks: number;
}

export const ReferralInviteSchema = SchemaFactory.createForClass(ReferralInvite);
// Expire referral sessions after 30 days to keep M0 storage lean
ReferralInviteSchema.index({ createdAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });
