/**
 * EcoSphere XP Marketplace catalogue.
 *
 * The catalogue is intentionally static: redemptions are recorded against the
 * item id, name and XP cost that were live at the time, so changing a price
 * here never rewrites past orders.
 */

export type MarketplaceCategory =
  | 'apparel'
  | 'stationery'
  | 'accessories'
  | 'home';

export interface MarketplaceItem {
  id: string;
  name: string;
  description: string;
  category: MarketplaceCategory;
  xpCost: number;
  /** Small visual used by the marketplace card. */
  emoji: string;
  /** Short merchandising note, e.g. "Limited drop". */
  tag?: string;
}

export const MARKETPLACE_CATEGORIES: {
  id: MarketplaceCategory;
  label: string;
  emoji: string;
}[] = [
  { id: 'apparel', label: 'Apparel', emoji: '👕' },
  { id: 'stationery', label: 'Stationery', emoji: '✏️' },
  { id: 'accessories', label: 'Accessories', emoji: '🎒' },
  { id: 'home', label: 'Home & Garden', emoji: '🌱' },
];

export const MARKETPLACE_ITEMS: MarketplaceItem[] = [
  {
    id: 'organic-tee',
    name: 'EcoSphere Organic Tee',
    description:
      'GOTS-certified organic cotton t-shirt with the EcoSphere leaf mark. Unisex fit, sizes S–XXL.',
    category: 'apparel',
    xpCost: 2400,
    emoji: '👕',
    tag: 'Most redeemed',
  },
  {
    id: 'sabuj-hoodie',
    name: 'Sabuj Bangla Hoodie',
    description:
      'Brushed-fleece hoodie made from 80% recycled cotton. Warm enough for early-morning wetland surveys.',
    category: 'apparel',
    xpCost: 4200,
    emoji: '🧥',
    tag: 'Limited drop',
  },
  {
    id: 'recycled-cap',
    name: 'Recycled Field Cap',
    description:
      'Six-panel cap woven from recycled PET bottles, with an adjustable strap and embroidered leaf.',
    category: 'apparel',
    xpCost: 1600,
    emoji: '🧢',
  },
  {
    id: 'cotton-tote',
    name: 'Cotton Tote Bag',
    description:
      'Sturdy handloom tote for market runs and clean-up drives. Replaces roughly 300 plastic bags a year.',
    category: 'apparel',
    xpCost: 1200,
    emoji: '👜',
  },
  {
    id: 'seed-pencils',
    name: 'Plantable Seed Pencils',
    description:
      'Pack of five pencils with a seed capsule at the tip. Plant the stub and grow basil, tomato or marigold.',
    category: 'stationery',
    xpCost: 350,
    emoji: '✏️',
    tag: 'Best value',
  },
  {
    id: 'bamboo-pens',
    name: 'Bamboo Pens (3-pack)',
    description:
      'Refillable bamboo pens with smooth black ink. Plastic-free barrel, made by a Kolkata craft workshop.',
    category: 'stationery',
    xpCost: 500,
    emoji: '🖊️',
  },
  {
    id: 'recycled-notebook',
    name: 'Recycled Paper Notebook',
    description:
      'A5 notebook with 160 pages of 100% recycled paper. Dot-grid pages for field notes and sketches.',
    category: 'stationery',
    xpCost: 900,
    emoji: '📒',
  },
  {
    id: 'sticker-pack',
    name: 'EcoSphere Sticker Pack',
    description:
      'Twelve weatherproof stickers featuring Kolkata’s wetlands, mangroves and urban birds.',
    category: 'stationery',
    xpCost: 250,
    emoji: '🏷️',
  },
  {
    id: 'enamel-pins',
    name: 'Enamel Pin Set',
    description:
      'Three hard-enamel pins — a mangrove leaf, a kingfisher and the EcoSphere badge.',
    category: 'accessories',
    xpCost: 400,
    emoji: '📌',
  },
  {
    id: 'steel-bottle',
    name: 'Insulated Steel Bottle',
    description:
      '750 ml double-wall bottle that keeps water cold for 24 hours. Replaces single-use bottles at every drive.',
    category: 'accessories',
    xpCost: 3200,
    emoji: '🧴',
    tag: 'Plastic-free',
  },
  {
    id: 'produce-bags',
    name: 'Cloth Produce Bags (5-pack)',
    description:
      'Lightweight mesh bags for vegetables and grains. A simple switch that keeps plastic out of the Hooghly.',
    category: 'home',
    xpCost: 700,
    emoji: '🥕',
  },
  {
    id: 'terracotta-planter',
    name: 'Terracotta Planter',
    description:
      'Hand-thrown Bengal terracotta pot with a drainage tray — perfect for a balcony native plant.',
    category: 'home',
    xpCost: 1800,
    emoji: '🪴',
  },
];

export const MARKETPLACE_ITEM_MAP = new Map(
  MARKETPLACE_ITEMS.map((item) => [item.id, item])
);

export function marketplaceItem(id: string): MarketplaceItem | undefined {
  return MARKETPLACE_ITEM_MAP.get(id);
}

export function marketplaceCategoryLabel(category: MarketplaceCategory): string {
  return (
    MARKETPLACE_CATEGORIES.find((entry) => entry.id === category)?.label ||
    'Other'
  );
}
