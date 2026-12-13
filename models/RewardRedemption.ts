import mongoose, { Schema, Document } from 'mongoose';
import type { MarketplaceCategory } from '@/lib/marketplace-catalog';

/**
 * A single XP-to-merch redemption. The item name and XP cost are copied onto
 * the record so past orders stay accurate even when the catalogue changes.
 * `userId` is a string to match the rest of the app's cross-collection refs.
 */
export interface IRewardRedemption extends Document {
  userId: string;
  userName: string;
  userEmail: string;
  itemId: string;
  itemName: string;
  category: MarketplaceCategory;
  xpCost: number;
  status: 'processing' | 'packed' | 'shipped' | 'delivered' | 'cancelled';
  deliveryNote?: string;
  createdAt: Date;
  updatedAt: Date;
}

const RewardRedemptionSchema = new Schema<IRewardRedemption>(
  {
    userId: { type: String, required: true },
    userName: { type: String, required: true },
    userEmail: { type: String, required: true },
    itemId: { type: String, required: true },
    itemName: { type: String, required: true },
    category: { type: String, required: true },
    xpCost: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ['processing', 'packed', 'shipped', 'delivered', 'cancelled'],
      default: 'processing',
      required: true,
    },
    deliveryNote: { type: String },
  },
  { timestamps: true }
);

RewardRedemptionSchema.index({ userId: 1, createdAt: -1 });
RewardRedemptionSchema.index({ status: 1 });

export default mongoose.models.RewardRedemption ||
  mongoose.model<IRewardRedemption>('RewardRedemption', RewardRedemptionSchema);
