import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import RewardRedemption from '@/models/RewardRedemption';
import { getSessionUser, requireRole } from '@/lib/session';
import {
  MARKETPLACE_CATEGORIES,
  MARKETPLACE_ITEMS,
  marketplaceItem,
} from '@/lib/marketplace-catalog';

const levelFor = (xp: number) =>
  Math.max(1, Math.floor(1 + Math.sqrt(Math.max(0, xp) / 10)));

function serializeRedemption(row: any) {
  return {
    id: String(row._id),
    itemId: row.itemId,
    itemName: row.itemName,
    category: row.category,
    xpCost: row.xpCost,
    status: row.status,
    deliveryNote: row.deliveryNote || '',
    createdAt: row.createdAt,
  };
}

/**
 * Public catalogue plus the signed-in volunteer's balance and recent
 * redemptions. Signing out still shows the rewards so the page can be shared.
 */
export async function GET(req: NextRequest) {
  try {
    await connectDB();

    const user = await getSessionUser(req);
    let redemptions: any[] = [];

    if (user) {
      const rows = await RewardRedemption.find({ userId: String(user._id) })
        .sort({ createdAt: -1 })
        .limit(20)
        .lean();
      redemptions = rows.map(serializeRedemption);
    }

    const balance = user?.xpPoints || 0;

    return NextResponse.json({
      success: true,
      items: MARKETPLACE_ITEMS,
      categories: MARKETPLACE_CATEGORIES,
      signedIn: Boolean(user),
      role: user?.role || null,
      canRedeem: user?.role === 'user',
      balance,
      level: user?.level || levelFor(balance),
      redemptions,
    });
  } catch (error) {
    console.error('Error loading marketplace:', error);
    return NextResponse.json(
      { success: false, message: 'Could not load the marketplace.' },
      { status: 500 }
    );
  }
}

/**
 * Redeem one catalogue item. XP is deducted atomically only when the balance
 * covers the cost, and the redemption + activity entry are written afterwards.
 */
export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const auth = await requireRole(req, ['user']);
    if (!auth.user) return auth.response;

    const body = await req.json().catch(() => ({}));
    const item = marketplaceItem(String(body.itemId || ''));

    if (!item) {
      return NextResponse.json(
        { success: false, message: 'That reward is not in the marketplace.' },
        { status: 400 }
      );
    }

    const deliveryNote = String(body.note || '').trim().slice(0, 180);

    // The balance guard is part of the update filter, so two open tabs cannot
    // spend the same XP twice.
    const updated = await User.findOneAndUpdate(
      { _id: auth.user._id, xpPoints: { $gte: item.xpCost } },
      { $inc: { xpPoints: -item.xpCost } },
      { new: true }
    ).select('xpPoints level name email');

    if (!updated) {
      const fresh = await User.findById(auth.user._id).select('xpPoints').lean();
      return NextResponse.json(
        {
          success: false,
          message: 'You need more XP for this reward.',
          balance: fresh?.xpPoints || 0,
        },
        { status: 400 }
      );
    }

    const newLevel = levelFor(updated.xpPoints);
    if (newLevel !== updated.level) {
      await User.updateOne({ _id: updated._id }, { $set: { level: newLevel } });
    }

    const redemption = await RewardRedemption.create({
      userId: String(updated._id),
      userName: updated.name,
      userEmail: updated.email,
      itemId: item.id,
      itemName: item.name,
      category: item.category,
      xpCost: item.xpCost,
      status: 'processing',
      deliveryNote: deliveryNote || undefined,
    });

    await User.updateOne(
      { _id: updated._id },
      {
        $push: {
          activityHistory: {
            $each: [
              {
                _id: new mongoose.Types.ObjectId(),
                eventType: 'community_event',
                description: `Redeemed ${item.name} from the XP Marketplace`,
                xpEarned: -item.xpCost,
                timestamp: new Date(),
                relatedItemId: String(redemption._id),
              },
            ],
            $position: 0,
            $slice: 50,
          },
        },
      }
    );

    return NextResponse.json(
      {
        success: true,
        message: `${item.name} is on its way. We'll email ${updated.email} when it ships.`,
        balance: updated.xpPoints,
        level: newLevel,
        redemption: serializeRedemption(redemption.toObject()),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error redeeming marketplace reward:', error);
    return NextResponse.json(
      { success: false, message: 'Could not complete the redemption.' },
      { status: 500 }
    );
  }
}
