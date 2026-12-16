export type BubbleColor = 'coral' | 'amber' | 'emerald' | 'sky' | 'violet';

export type ShopItemId = 'precision-sight' | 'wild-bubble' | 'cluster-bomb' | 'extra-shots';

export type BoardCell = {
  row: number;
  col: number;
  color: BubbleColor;
  hasKey: boolean;
  factId?: string;
};

export type FactCard = {
  id: string;
  topic: string;
  title: string;
  body: string;
  coinReward: number;
};

export type DailyPuzzle = {
  dateKey: string; // e.g., "2026-12-14"
  seed: number;
  themeTitle: string;
  rows: number;
  cols: number;
  cells: BoardCell[];
  facts: FactCard[];
  setCompletionBonus: number;
};

export type ShopItem = {
  id: ShopItemId;
  name: string;
  description: string;
  cost: number;
  chargesPerPurchase: number;
};

export type PlayerInventory = Record<ShopItemId, number>;

export type PlayerProgress = {
  dateKey: string;
  coins: number;
  score: number;
  shotsRemaining: number;
  streakDays: number;
  unlockedFactIds: string[];
  setBonusClaimed: boolean;
  inventory: PlayerInventory;
  activeWildCharge: boolean;
  activeBombCharge: boolean;
  activeSightShots: number;
};