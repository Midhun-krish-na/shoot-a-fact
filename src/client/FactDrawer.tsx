import type { FactCard } from '../shared/types';
import { WONDER_FACTS } from './wonderFacts';

export type FactDrawerProps = {
  isOpen: boolean;
  onClose: () => void;
  themeTitle: string;
  facts: readonly FactCard[];
  unlockedFactIds: readonly string[];
  setBonusClaimed: boolean;
  setCompletionBonus: number;
  streakDays: number;
  darkMode: boolean;
};

export function FactDrawer({
  isOpen,
  onClose,
  themeTitle,
  facts,
  unlockedFactIds,
  setBonusClaimed,
  setCompletionBonus,
  streakDays,
  darkMode,
}: FactDrawerProps) {
  if (!isOpen) {
    return null;
  }

  const catalog = facts.length > 0 ? facts : WONDER_FACTS;
  const unlockedSet = new Set(unlockedFactIds);
  const unlockedCount = catalog.filter((f) => unlockedSet.has(f.id)).length;

  const panelClass = darkMode
    ? 'bg-[#1e1814] text-[#f5efe6] border-[#b48a3c]/35'
    : 'bg-[#fbf7ef] text-[#1f1914] border-[#8c6d36]/35';

  const cardClass = darkMode
    ? 'bg-[#261f19] border-[#b48a3c]/20'
    : 'bg-[#f3ebdc] border-[#8c6d36]/20';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black/70 p-4">
      <div
        className={`flex max-h-[86dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border p-4 shadow-2xl ${panelClass}`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-current/15 pb-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#d99116]">
              Curiosity Codex · {themeTitle}
            </p>
            <h2 className="font-serif text-lg font-semibold">
              Unsealed Wonders ({unlockedCount}/{catalog.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-current/25 px-3 py-1 text-xs font-medium hover:bg-current/10"
          >
            Close
          </button>
        </div>

        <div className="mt-2 flex shrink-0 items-center justify-between text-xs opacity-75">
          <span>Streak: {streakDays}d</span>
          <span>
            {setBonusClaimed
              ? 'Collection bonus claimed'
              : `Clear boards to unseal (+${setCompletionBonus} bonus)`}
          </span>
        </div>

        <div className="mt-3 min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1">
          {catalog.map((fact, idx) => {
            const unlocked = unlockedSet.has(fact.id);
            return (
              <article key={fact.id} className={`rounded-xl border p-3 ${cardClass}`}>
                <div className="flex items-center justify-between text-[11px] opacity-70">
                  <span>#{String(idx + 1).padStart(2, '0')} · {fact.topic}</span>
                  <span>{unlocked ? 'UNSEALED' : 'SEALED'}</span>
                </div>
                {unlocked ? (
                  <>
                    <h3 className="mt-1 text-sm font-semibold">{fact.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed opacity-90">{fact.body}</p>
                  </>
                ) : (
                  <p className="mt-1 text-xs italic opacity-65">
                    Clear a board to unseal this surprising real-world fact.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}