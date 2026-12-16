import type { PlayerInventory, PlayerProgress, ShopItem, ShopItemId } from '../types';

export const SHOP_ITEMS: readonly ShopItem[] = [
  {
    id: 'wild-bubble',
    name: 'Wild Bubble',
    description: 'Next shot matches any bubble color on impact.',
    cost: 75,
    chargesPerPurchase: 1,
  },
  {
    id: 'cluster-bomb',
    name: 'Cluster Bomb',
    description: 'Next shot clears adjacent bubbles around the impact cell.',
    cost: 95,
    chargesPerPurchase: 1,
  },
  {
    id: 'extra-shots',
    name: 'Extra Shots (+5)',
    description: 'Adds 5 shots to keep clearing key bubbles.',
    cost: 80,
    chargesPerPurchase: 5,
  },
];

export function createEmptyInventory(): PlayerInventory {
  return {
    'precision-sight': 0,
    'wild-bubble': 0,
    'cluster-bomb': 0,
    'extra-shots': 0,
  };
}

export function getShopItem(itemId: ShopItemId): ShopItem | undefined {
  return SHOP_ITEMS.find((item) => item.id === itemId);
}

export function buyShopItem(
  progress: PlayerProgress,
  itemId: ShopItemId,
): { ok: true; progress: PlayerProgress } | { ok: false; reason: string } {
  const item = getShopItem(itemId);
  if (!item) {
    return { ok: false, reason: 'Unknown item.' };
  }

  if (progress.coins < item.cost) {
    return { ok: false, reason: `Need ${item.cost} coins to buy ${item.name}.` };
  }

  const nextCoins = progress.coins - item.cost;

  if (itemId === 'extra-shots') {
    return {
      ok: true,
      progress: {
        ...progress,
        coins: nextCoins,
        shotsRemaining: progress.shotsRemaining + item.chargesPerPurchase,
      },
    };
  }

  return {
    ok: true,
    progress: {
      ...progress,
      coins: nextCoins,
      inventory: {
        ...progress.inventory,
        [itemId]: progress.inventory[itemId] + item.chargesPerPurchase,
      },
    },
  };
}

export function activateInventoryItem(
  progress: PlayerProgress,
  itemId: Exclude<ShopItemId, 'extra-shots' | 'precision-sight'>,
): { ok: true; progress: PlayerProgress } | { ok: false; reason: string } {
  const currentCount = progress.inventory[itemId];
  if (currentCount <= 0) {
    return { ok: false, reason: 'No charges left in inventory.' };
  }

  if (itemId === 'wild-bubble') {
    if (progress.activeWildCharge) {
      return { ok: false, reason: 'Wild Bubble is already armed for your next shot.' };
    }
    return {
      ok: true,
      progress: {
        ...progress,
        inventory: {
          ...progress.inventory,
          'wild-bubble': currentCount - 1,
        },
        activeWildCharge: true,
      },
    };
  }

  if (progress.activeBombCharge) {
    return { ok: false, reason: 'Cluster Bomb is already armed for your next shot.' };
  }

  return {
    ok: true,
    progress: {
      ...progress,
      inventory: {
        ...progress.inventory,
        'cluster-bomb': currentCount - 1,
      },
      activeBombCharge: true,
    },
  };
}