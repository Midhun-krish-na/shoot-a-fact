import { useEffect } from 'react';
import type { PlayerInventory, ShopItemId } from '../shared/types';
import { SHOP_ITEMS } from '../shared/game/shopEconomy';
import { LIGHT_THEME } from './themes';

export type ShopModalProps = {
  isOpen: boolean;
  onClose: () => void;
  coins: number;
  inventory: PlayerInventory;
  activeWildCharge: boolean;
  activeBombCharge: boolean;
  activeSightShots: number;
  busyItemId: ShopItemId | null;
  onBuy: (itemId: ShopItemId) => void | Promise<void>;
  onActivate: (itemId: 'wild-bubble' | 'cluster-bomb') => void | Promise<void>;
  darkMode: boolean;
};

export function ShopModal({
  isOpen,
  onClose,
  coins,
  inventory,
  activeWildCharge,
  activeBombCharge,
  busyItemId,
  onBuy,
  onActivate,
}: ShopModalProps) {
  const theme = LIGHT_THEME;

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const visibleItems = SHOP_ITEMS.filter((item) => item.id !== 'precision-sight');

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/35 p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Gameplay Shop"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-md overflow-hidden rounded-2xl border border-t-4 border-t-red-600 p-4 shadow-lg scrollbar-none [&::-webkit-scrollbar]:hidden ${theme.surface}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-[#e5e2dc] pb-2.5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-red-600">
              Gameplay Shop
            </p>
            <h2 className="font-serif text-lg font-bold tracking-tight text-zinc-900">
              Coins: <span className="tabular-nums">{coins}</span>
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${theme.button}`}
          >
            Close
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] text-zinc-600">
          <span className={`rounded-lg border px-2 py-0.5 tabular-nums ${theme.subtleCard}`}>
            Wild armed: <strong className="text-zinc-900">{activeWildCharge ? 'Yes' : 'No'}</strong>
          </span>
          <span className={`rounded-lg border px-2 py-0.5 tabular-nums ${theme.subtleCard}`}>
            Bomb armed: <strong className="text-zinc-900">{activeBombCharge ? 'Yes' : 'No'}</strong>
          </span>
        </div>

        <div className="mt-3 space-y-2 overflow-y-auto scrollbar-none [&::-webkit-scrollbar]:hidden">
          {visibleItems.map((item) => {
            const ownedCount = inventory[item.id] ?? 0;
            const canAfford = coins >= item.cost;
            const isBusy = busyItemId === item.id;

            const isAlreadyArmed =
              (item.id === 'wild-bubble' && activeWildCharge) ||
              (item.id === 'cluster-bomb' && activeBombCharge);

            return (
              <div
                key={item.id}
                className={`rounded-xl border p-3 ${theme.subtleCard}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-xs font-semibold text-zinc-900">{item.name}</h3>
                    <p className="mt-0.5 text-[11px] leading-snug text-zinc-600">
                      {item.description}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md border border-[#e5e2dc] bg-white px-2 py-0.5 text-[11px] font-semibold tabular-nums text-zinc-900">
                    {item.cost} coins
                  </span>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] tabular-nums text-zinc-500">
                    {item.id === 'extra-shots'
                      ? `Adds +${item.chargesPerPurchase} shots immediately`
                      : `In bag: ${ownedCount}`}
                  </span>

                  <div className="flex items-center gap-1.5">
                    {(item.id === 'wild-bubble' || item.id === 'cluster-bomb') && (() => {
                      const activatableId = item.id;
                      return (
                        <button
                          type="button"
                          disabled={ownedCount <= 0 || isBusy || isAlreadyArmed}
                          onClick={() => void onActivate(activatableId)}
                          className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${theme.button}`}
                        >
                          {isAlreadyArmed ? 'Armed' : 'Equip'}
                        </button>
                      );
                    })()}

                    <button
                      type="button"
                      disabled={!canAfford || isBusy}
                      onClick={() => void onBuy(item.id)}
                      className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${theme.primaryButton}`}
                    >
                      {isBusy ? 'Working...' : 'Buy'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}