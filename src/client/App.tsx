import { useCallback, useEffect, useMemo, useState } from 'react';
import { navigateTo } from '@devvit/web/client';
import type {
  BoardCell,
  DailyPuzzle,
  FactCard,
  PlayerProgress,
  ShopItemId,
} from '../shared/types';
import { createEmptyInventory } from '../shared/game/shopEconomy';
import { BubbleCanvas, type ShotOutcome } from './BubbleCanvas';
import { ShopModal } from './ShopModal';
import { LIGHT_THEME } from './themes';

type AppView = 'home' | 'playing' | 'outcome';
type OutcomeKind = 'won' | 'lost-shots' | 'lost-breach';

type GameStateResponse =
  | { ok: true; puzzle: DailyPuzzle; progress: PlayerProgress; postUrl?: string }
  | { ok: false; error: string };

type ShopResponse =
  | { ok: true; progress: PlayerProgress }
  | { ok: false; error: string };

type ShareResponse =
  | { ok: true; message?: string }
  | { ok: false; error: string };

const COIN_STORAGE_PREFIX = 'shoot_a_fact_persistent_coins_v1';
const POST_LOSS_CONTINUE_BALLS = 5;

const EMPTY_PROGRESS: PlayerProgress = {
  dateKey: '',
  coins: 0,
  score: 0,
  shotsRemaining: 0,
  streakDays: 0,
  unlockedFactIds: [],
  setBonusClaimed: false,
  inventory: createEmptyInventory(),
  activeWildCharge: false,
  activeBombCharge: false,
  activeSightShots: 0,
};

function computeBoardShots(cellsCount: number): number {
  if (cellsCount <= 0) {
    return 0;
  }
  return Math.max(5, Math.ceil(cellsCount * 0.45));
}

function getCoinStorageKey(dateKey?: string): string {
  return dateKey ? `${COIN_STORAGE_PREFIX}:${dateKey}` : COIN_STORAGE_PREFIX;
}

function readPersistedCoins(dateKey?: string): number | null {
  try {
    const scoped = window.localStorage.getItem(getCoinStorageKey(dateKey));
    const fallback = scoped ?? window.localStorage.getItem(COIN_STORAGE_PREFIX);
    if (fallback === null) {
      return null;
    }
    const parsed = Number(fallback);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : null;
  } catch {
    return null;
  }
}

function writePersistedCoins(coins: number, dateKey?: string): void {
  const sanitized = String(Math.max(0, Math.floor(coins)));
  try {
    window.localStorage.setItem(COIN_STORAGE_PREFIX, sanitized);
    if (dateKey) {
      window.localStorage.setItem(getCoinStorageKey(dateKey), sanitized);
    }
  } catch {
    // Ignore storage quota or restricted context errors
  }
}

const CELL_FILL_MAP: Record<string, string> = {
  red: '#dc2626',
  crimson: '#dc2626',
  coral: '#dc2626',
  yellow: '#f59e0b',
  amber: '#f59e0b',
  gold: '#f59e0b',
  blue: '#2563eb',
  navy: '#1e293b',
  slate: '#1e293b',
  sky: '#2563eb',
  green: '#15803d',
  emerald: '#15803d',
  teal: '#0f766e',
  purple: '#7c3aed',
  violet: '#7c3aed',
};

function resolveCellFill(color: string): string {
  const key = color.trim().toLowerCase();
  return CELL_FILL_MAP[key] ?? '#1e293b';
}

function BoardPreview({
  cells,
  rows,
  cols,
}: {
  cells: readonly BoardCell[];
  rows: number;
  cols: number;
}) {
  const safeCols = Math.max(1, cols);
  const safeRows = Math.max(1, rows);
  const width = 260;
  const height = 148;
  const railInset = 28;
  const playableWidth = width - railInset * 2;
  const radius = Math.min(8.5, playableWidth / (safeCols * 2.25));
  const stepX = (playableWidth - radius * 2) / Math.max(1, safeCols - 1);
  const stepY = radius * 1.78;
  const topOffset = 16;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="mx-auto block h-36 w-full max-w-65"
      role="img"
      aria-label="Board preview"
    >
      <line
        x1={railInset - 8}
        y1={8}
        x2={railInset - 8}
        y2={height - 8}
        stroke="#d6cfc2"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <line
        x1={width - railInset + 8}
        y1={8}
        x2={width - railInset + 8}
        y2={height - 8}
        stroke="#d6cfc2"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {cells.slice(0, safeRows * safeCols).map((cell, idx) => {
        const rowOffset = cell.row % 2 === 1 ? stepX * 0.5 : 0;
        const cx = Math.min(
          width - railInset - radius,
          Math.max(railInset + radius, railInset + radius + cell.col * stepX + rowOffset),
        );
        const cy = topOffset + cell.row * stepY;
        return (
          <circle
            key={`${cell.row}-${cell.col}-${idx}`}
            cx={cx}
            cy={cy}
            r={radius}
            fill={resolveCellFill(String(cell.color))}
          />
        );
      })}

      <polyline
        points={`${width / 2},${height - 14} ${width - railInset + 6},${height * 0.62} ${width * 0.62},${height * 0.48}`}
        fill="none"
        stroke="#a8a29e"
        strokeWidth="1.5"
        strokeDasharray="3 3"
      />
      <circle
        cx={width / 2}
        cy={height - 14}
        r="5"
        fill="#ffffff"
        stroke="#18181b"
        strokeWidth="1.75"
      />
    </svg>
  );
}

async function requestGameState(): Promise<GameStateResponse> {
  try {
    const res = await fetch('/api/game/state');
    const data: unknown = await res.json();
    if (typeof data !== 'object' || data === null) {
      return { ok: false, error: 'Unexpected server response.' };
    }
    return data as GameStateResponse;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to load daily board.',
    };
  }
}

export function App() {
  const [view, setView] = useState<AppView>('home');
  const [outcomeKind, setOutcomeKind] = useState<OutcomeKind | null>(null);
  const [lastClearStats, setLastClearStats] = useState<{
    popped: number;
    remaining: number;
    scoreDelta: number;
    coinsDelta: number;
  }>({ popped: 0, remaining: 0, scoreDelta: 0, coinsDelta: 0 });

  const [puzzle, setPuzzle] = useState<DailyPuzzle | null>(null);
  const [postUrl, setPostUrl] = useState<string | null>(null);
  const [initialShots, setInitialShots] = useState<number>(0);
  const [progress, setProgress] = useState<PlayerProgress>(EMPTY_PROGRESS);
  const [boardCells, setBoardCells] = useState<BoardCell[]>([]);
  const [runKey, setRunKey] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bannerText, setBannerText] = useState<string | null>(null);
  const [latestFact, setLatestFact] = useState<FactCard | null>(null);

  const [shopOpen, setShopOpen] = useState<boolean>(false);
  const [busyItemId, setBusyItemId] = useState<ShopItemId | null>(null);
  const [sharingToReddit, setSharingToReddit] = useState<boolean>(false);
  const [swapSignal, setSwapSignal] = useState<number>(0);

  const theme = LIGHT_THEME;
  const activeDateKey = puzzle?.dateKey ?? progress.dateKey;
  const factPool = useMemo<readonly FactCard[]>(
    () => puzzle?.facts ?? [],
    [puzzle?.facts],
  );

  useEffect(() => {
    if (view !== 'playing' || shopOpen) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'x' || key === 's' || e.key === 'Shift') {
        e.preventDefault();
        setSwapSignal((prev) => prev + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shopOpen, view]);

  const applyGameState = useCallback((result: GameStateResponse) => {
    if (!result.ok) {
      setErrorMsg(result.error);
      setLoading(false);
      return;
    }

    const serverCoins =
      typeof result.progress.coins === 'number' && Number.isFinite(result.progress.coins)
        ? Math.max(0, Math.floor(result.progress.coins))
        : null;
    const storedCoins = readPersistedCoins(result.puzzle.dateKey);
    const resolvedCoins = serverCoins ?? storedCoins ?? 0;

    writePersistedCoins(resolvedCoins, result.puzzle.dateKey);

    const levelShots = computeBoardShots(result.puzzle.cells.length);
    const startingShots =
      levelShots > 0
        ? levelShots
        : Math.max(0, Math.floor(result.progress.shotsRemaining));

    setPuzzle(result.puzzle);
    setPostUrl(result.postUrl ?? null);
    setInitialShots(startingShots);
    setProgress({
      ...result.progress,
      coins: resolvedCoins,
      shotsRemaining: startingShots,
    });
    setBoardCells(result.puzzle.cells);
    setErrorMsg(null);
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void requestGameState().then((result) => {
      if (!cancelled) {
        applyGameState(result);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [applyGameState]);

  const handleRetry = useCallback(() => {
    setLoading(true);
    setErrorMsg(null);
    void requestGameState().then((result) => {
      applyGameState(result);
    });
  }, [applyGameState]);

  const startFreshRun = useCallback(() => {
    if (!puzzle) {
      return;
    }
    const levelShots = computeBoardShots(puzzle.cells.length);
    setInitialShots(levelShots);
    setBoardCells(puzzle.cells);
    setOutcomeKind(null);
    setBannerText(null);
    setLatestFact(null);
    setLastClearStats({
      popped: 0,
      remaining: puzzle.cells.length,
      scoreDelta: 0,
      coinsDelta: 0,
    });
    setRunKey((k) => k + 1);
    setProgress((prev) => ({
      ...prev,
      shotsRemaining: levelShots,
    }));
    setView('playing');
  }, [puzzle]);

  const handleReturnToReddit = () => {
    const fallbackUrl = 'https://www.reddit.com';
    const rawTarget = postUrl || document.referrer || fallbackUrl;
    const targetUrl = /^https?:\/\//i.test(rawTarget) ? rawTarget : fallbackUrl;

    try {
      navigateTo(targetUrl);
    } catch {
      try {
        navigateTo(fallbackUrl);
      } catch {
        if (window.history.length > 1) {
          window.history.back();
        } else {
          setBannerText('Use Reddit’s close or back button to return to the post.');
        }
      }
    }
  };

  const handlePublishToReddit = async () => {
    if (!puzzle || sharingToReddit) {
      return;
    }
    setSharingToReddit(true);
    try {
      const res = await fetch('/api/share/reddit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateKey: puzzle.dateKey,
          themeTitle: puzzle.themeTitle,
          outcome: outcomeKind ?? 'won',
          scoreDelta: lastClearStats.scoreDelta,
          coinsDelta: lastClearStats.coinsDelta,
          factId: latestFact?.id,
          factTitle: latestFact?.title,
        }),
      });

      if (!res.ok) {
        setBannerText(
          res.status === 404
            ? 'Server /api/share/reddit route is not set up yet.'
            : `Could not post comment (${res.status}).`,
        );
        return;
      }

      const data: unknown = await res.json();
      if (typeof data === 'object' && data !== null) {
        const parsed = data as ShareResponse;
        if (parsed.ok) {
          setBannerText(parsed.message ?? 'Posted to Reddit thread.');
        } else {
          setBannerText(parsed.error);
        }
      } else {
        setBannerText('Unexpected response from Reddit share endpoint.');
      }
    } catch {
      setBannerText('Could not reach Reddit share endpoint.');
    } finally {
      setSharingToReddit(false);
    }
  };

  const handleShotComplete = useCallback(
    async (nextCells: BoardCell[], outcome: ShotOutcome) => {
      setBoardCells(nextCells);

      const totalCleared = outcome.poppedCount + outcome.droppedCount;
      const shotsSpent = 1;
      const nextShots = Math.max(0, progress.shotsRemaining - shotsSpent);
      const awardedCoins =
        totalCleared > 0 || outcome.boardCleared ? Math.max(0, outcome.coinsEarned) : 0;
      const nextCoins = Math.max(0, progress.coins + awardedCoins);
      const nextScore = progress.score + outcome.scoreEarned;

      let unlockedForClear: FactCard | null = null;
      let nextUnlockedIds = progress.unlockedFactIds;

      if (outcome.boardCleared) {
        const lockedFact = factPool.find((f) => !progress.unlockedFactIds.includes(f.id));
        unlockedForClear = lockedFact ?? factPool[0] ?? null;
        if (unlockedForClear && !progress.unlockedFactIds.includes(unlockedForClear.id)) {
          nextUnlockedIds = [...progress.unlockedFactIds, unlockedForClear.id];
        }
        setLatestFact(unlockedForClear);
      }

      writePersistedCoins(nextCoins, activeDateKey);

      setProgress((prev) => ({
        ...prev,
        score: nextScore,
        coins: nextCoins,
        shotsRemaining: nextShots,
        unlockedFactIds: nextUnlockedIds,
        activeWildCharge: outcome.usedWild ? false : prev.activeWildCharge,
        activeBombCharge: outcome.usedBomb ? false : prev.activeBombCharge,
        activeSightShots: outcome.usedSight
          ? Math.max(0, prev.activeSightShots - 1)
          : prev.activeSightShots,
      }));

      setLastClearStats((prev) => ({
        popped: prev.popped + totalCleared,
        remaining: nextCells.length,
        scoreDelta: prev.scoreDelta + outcome.scoreEarned,
        coinsDelta: prev.coinsDelta + awardedCoins,
      }));

      if (outcome.boardCleared) {
        setOutcomeKind('won');
        setView('outcome');
      } else if (outcome.breached) {
        setOutcomeKind('lost-breach');
        setView('outcome');
      } else if (nextShots <= 0 && nextCells.length > 0) {
        setOutcomeKind('lost-shots');
        setView('outcome');
      }

      try {
        const res = await fetch('/api/game/shot-update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            scoreDelta: outcome.scoreEarned,
            shotsDelta: -shotsSpent,
            coinsDelta: awardedCoins,
            consumeWild: outcome.usedWild,
            consumeBomb: outcome.usedBomb,
            decrementSight: outcome.usedSight,
            unlockedFactId: unlockedForClear?.id,
          }),
        });
        if (res.ok) {
          const data: unknown = await res.json();
          if (
            typeof data === 'object' &&
            data !== null &&
            'ok' in data &&
            data.ok &&
            'progress' in data
          ) {
            const serverProg = (data as { ok: true; progress: PlayerProgress }).progress;
            const syncedCoins = Math.max(0, Math.floor(serverProg.coins));
            writePersistedCoins(syncedCoins, serverProg.dateKey || activeDateKey);
            setProgress((prev) => ({
              ...prev,
              ...serverProg,
              coins: syncedCoins,
              shotsRemaining: nextShots,
            }));
          }
        }
      } catch {
        setBannerText('Progress saved locally.');
      }
    },
    [activeDateKey, factPool, progress],
  );

  const handleBuyItem = async (itemId: ShopItemId) => {
    setBusyItemId(itemId);
    try {
      const res = await fetch('/api/game/shop/buy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId }),
      });
      const data: unknown = await res.json();
      if (typeof data === 'object' && data !== null) {
        const parsed = data as ShopResponse;
        if (parsed.ok) {
          const syncedCoins = Math.max(0, Math.floor(parsed.progress.coins));
          writePersistedCoins(syncedCoins, parsed.progress.dateKey || activeDateKey);

          const isPostLossContinue =
            itemId === 'extra-shots' && view === 'outcome' && outcomeKind === 'lost-shots';
          const addedShots =
            itemId === 'extra-shots'
              ? isPostLossContinue
                ? POST_LOSS_CONTINUE_BALLS
                : Math.max(1, parsed.progress.shotsRemaining - progress.shotsRemaining)
              : 0;
          const nextShots =
            itemId === 'extra-shots'
              ? progress.shotsRemaining + addedShots
              : progress.shotsRemaining;

          setProgress({
            ...parsed.progress,
            coins: syncedCoins,
            shotsRemaining: nextShots,
          });

          if (isPostLossContinue && nextShots > 0) {
            setOutcomeKind(null);
            setShopOpen(false);
            setBannerText(`+${POST_LOSS_CONTINUE_BALLS} balls added — continuing board!`);
            setView('playing');
          } else {
            setBannerText(
              itemId === 'extra-shots' ? `+${addedShots} balls added!` : 'Supply added.',
            );
          }
        } else {
          setBannerText(parsed.error);
        }
      }
    } catch {
      setBannerText('Could not complete purchase.');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleActivateItem = async (
    itemId: 'wild-bubble' | 'cluster-bomb',
  ) => {
    setBusyItemId(itemId);
    try {
      const res = await fetch('/api/game/shop/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId }),
      });
      const data: unknown = await res.json();
      if (typeof data === 'object' && data !== null) {
        const parsed = data as ShopResponse;
        if (parsed.ok) {
          const syncedCoins = Math.max(0, Math.floor(parsed.progress.coins));
          writePersistedCoins(syncedCoins, parsed.progress.dateKey || activeDateKey);
          setProgress((prev) => ({
            ...parsed.progress,
            coins: syncedCoins,
            shotsRemaining: prev.shotsRemaining,
          }));
          setBannerText('Power-up ready.');
        } else {
          setBannerText(parsed.error);
        }
      }
    } catch {
      setBannerText('Could not activate item.');
    } finally {
      setBusyItemId(null);
    }
  };

  if (loading) {
    return (
      <main className={`flex items-center justify-center ${theme.shell}`}>
        <p className="text-xs uppercase tracking-widest text-zinc-500">Loading board...</p>
      </main>
    );
  }

  if (errorMsg || !puzzle) {
    return (
      <main className={`flex flex-col items-center justify-center gap-3 p-6 ${theme.shell}`}>
        <p className="text-sm text-zinc-700">{errorMsg ?? 'Could not load puzzle.'}</p>
        <button
          type="button"
          onClick={handleRetry}
          className={`cursor-pointer rounded-xl border px-4 py-2 text-xs font-medium ${theme.button}`}
        >
          Retry
        </button>
      </main>
    );
  }

  if (view === 'home') {
    const activeShots = initialShots > 0 ? initialShots : progress.shotsRemaining;
    const hasInProgressBoard =
      boardCells.length > 0 &&
      boardCells.length < puzzle.cells.length &&
      progress.shotsRemaining > 0;

    return (
      <main className={`flex flex-col items-center justify-center p-4 ${theme.shell}`}>
        <div className={`w-full max-w-md rounded-2xl border p-5 shadow-sm ${theme.surface}`}>
          <p className="text-center text-[11px] font-bold uppercase tracking-[0.16em] text-red-600">
            {puzzle.dateKey} · {puzzle.themeTitle}
          </p>

          <h1 className="mt-1.5 text-center font-serif text-2xl font-bold tracking-tight text-zinc-900">
            Shoot-a-Fact
          </h1>

          <p className="mt-1 text-center text-xs leading-relaxed text-zinc-600">
            Bank shots off the side rails to clear matching clusters and reveal a fact.
          </p>

          <div className={`mt-4 rounded-xl border p-3 ${theme.subtleCard}`}>
            <BoardPreview
              cells={hasInProgressBoard ? boardCells : puzzle.cells}
              rows={puzzle.rows}
              cols={puzzle.cols}
            />
            <p className="mt-2 border-t border-[#e5e2dc] pt-2 text-center text-[11px] font-medium tabular-nums text-zinc-600">
              {hasInProgressBoard
                ? `${boardCells.length} bubbles left · ${progress.shotsRemaining} shots`
                : `${puzzle.cells.length} bubbles · ${activeShots} shots`}
            </p>
          </div>

          <div className="mt-4 flex items-center justify-around border-y border-[#e5e2dc] py-3 text-center">
            <div>
              <strong className="block text-base tabular-nums text-zinc-900">
                {progress.coins}
              </strong>
              <span className="text-[11px] text-zinc-500">Coins</span>
            </div>
            <div className="h-8 w-px bg-[#e5e2dc]" />
            <div>
              <strong className="block text-base tabular-nums text-zinc-900">
                {progress.streakDays}d
              </strong>
              <span className="text-[11px] text-zinc-500">Streak</span>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            {hasInProgressBoard ? (
              <>
                <button
                  type="button"
                  onClick={() => setView('playing')}
                  className={`w-full cursor-pointer rounded-xl border px-4 py-3 text-sm transition ${theme.primaryButton}`}
                >
                  Resume Board ({progress.shotsRemaining} shots left)
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={startFreshRun}
                    className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-medium transition ${theme.button}`}
                  >
                    New Run
                  </button>
                  <button
                    type="button"
                    onClick={() => setShopOpen(true)}
                    className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-medium transition ${theme.button}`}
                  >
                    Shop
                  </button>
                </div>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={startFreshRun}
                  className={`w-full cursor-pointer rounded-xl border px-4 py-3 text-sm transition ${theme.primaryButton}`}
                >
                  Play Board
                </button>
                <button
                  type="button"
                  onClick={() => setShopOpen(true)}
                  className={`w-full cursor-pointer rounded-xl border px-4 py-2 text-xs font-medium transition ${theme.button}`}
                >
                  Shop
                </button>
              </>
            )}
          </div>
        </div>

        <ShopModal
          isOpen={shopOpen}
          onClose={() => setShopOpen(false)}
          coins={progress.coins}
          inventory={progress.inventory}
          activeWildCharge={progress.activeWildCharge}
          activeBombCharge={progress.activeBombCharge}
          activeSightShots={progress.activeSightShots}
          busyItemId={busyItemId}
          onBuy={handleBuyItem}
          onActivate={handleActivateItem}
          darkMode={false}
        />
      </main>
    );
  }

  if (view === 'outcome') {
    const isWin = outcomeKind === 'won';
    const canBuyMoreBalls = outcomeKind === 'lost-shots' && boardCells.length > 0;
    const isBuyingBalls = busyItemId === 'extra-shots';
    const failReason =
      outcomeKind === 'lost-breach'
        ? 'Bubbles crossed the breach line above the launcher.'
        : `Out of balls with ${boardCells.length} bubbles remaining.`;

    return (
      <main className={`flex flex-col items-center justify-center p-4 ${theme.shell}`}>
        <div className={`w-full max-w-md rounded-2xl border p-5 shadow-sm ${theme.surface}`}>
          <h1 className="text-center text-2xl font-bold tracking-tight text-red-600">
            {isWin ? 'Completed' : 'Out of Shots'}
          </h1>

          {isWin ? (
            <>
              <h2 className="mt-2.5 text-center font-serif text-lg font-bold text-zinc-900">
                Fun fact:
              </h2>
              {latestFact && (
                <div
                  className={`mt-2.5 rounded-xl border border-[#e5e2dc] border-l-4 ${theme.accentBorder} ${theme.subtleCard} p-3`}
                >
                  <p
                    className={`text-[10px] font-bold uppercase tracking-widest ${theme.accentText}`}
                  >
                    {latestFact.topic}
                  </p>
                  <h3 className="mt-0.5 text-sm font-semibold text-zinc-900">
                    {latestFact.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-700">{latestFact.body}</p>
                </div>
              )}
            </>
          ) : (
            <p className="mt-2 text-center text-xs leading-relaxed text-zinc-600">{failReason}</p>
          )}

          {bannerText && (
            <p className="mt-2.5 rounded-lg border border-[#e5e2dc] bg-zinc-50 px-3 py-1.5 text-center text-[11px] text-zinc-700">
              {bannerText}
            </p>
          )}

          <div className="mt-3.5 flex items-center justify-around border-y border-[#e5e2dc] py-2.5 text-center">
            <div>
              <strong className="block text-base tabular-nums text-zinc-900">
                +{lastClearStats.scoreDelta}
              </strong>
              <span className="text-[11px] text-zinc-500">Run Score</span>
            </div>
            <div className="h-7 w-px bg-[#e5e2dc]" />
            <div>
              <strong className="block text-base tabular-nums text-zinc-900">
                +{lastClearStats.coinsDelta}
              </strong>
              <span className="text-[11px] text-zinc-500">Coins Earned</span>
            </div>
            <div className="h-7 w-px bg-[#e5e2dc]" />
            <div>
              <strong className="block text-base tabular-nums text-zinc-900">
                {progress.coins}c
              </strong>
              <span className="text-[11px] text-zinc-500">Wallet</span>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            {canBuyMoreBalls && (
              <button
                type="button"
                disabled={isBuyingBalls}
                onClick={() => void handleBuyItem('extra-shots')}
                className={`w-full cursor-pointer rounded-xl border px-4 py-3 text-sm transition disabled:opacity-60 ${theme.primaryButton}`}
              >
                {isBuyingBalls
                  ? 'Adding +5 Balls...'
                  : `Buy +${POST_LOSS_CONTINUE_BALLS} Balls & Continue`}
              </button>
            )}

            <button
              type="button"
              disabled={sharingToReddit}
              onClick={() => void handlePublishToReddit()}
              className={`w-full cursor-pointer rounded-xl border px-4 py-2.5 text-sm transition disabled:opacity-60 ${
                isWin ? theme.primaryButton : theme.button
              }`}
            >
              {sharingToReddit
                ? 'Posting to Reddit...'
                : isWin
                  ? 'Share to Reddit'
                  : 'Post Score to Reddit'}
            </button>

            {!isWin && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShopOpen(true)}
                  className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-medium transition ${theme.button}`}
                >
                  Open Shop
                </button>
                <button
                  type="button"
                  onClick={startFreshRun}
                  className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-medium transition ${theme.button}`}
                >
                  Restart Board
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setView('home')}
                className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-medium transition ${theme.button}`}
              >
                Home
              </button>
              <button
                type="button"
                onClick={handleReturnToReddit}
                className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-medium transition ${theme.button}`}
              >
                Return to Reddit
              </button>
            </div>
          </div>
        </div>

        <ShopModal
          isOpen={shopOpen}
          onClose={() => setShopOpen(false)}
          coins={progress.coins}
          inventory={progress.inventory}
          activeWildCharge={progress.activeWildCharge}
          activeBombCharge={progress.activeBombCharge}
          activeSightShots={progress.activeSightShots}
          busyItemId={busyItemId}
          onBuy={handleBuyItem}
          onActivate={handleActivateItem}
          darkMode={false}
        />
      </main>
    );
  }

  return (
    <main className={`flex flex-col justify-between px-3 py-2 ${theme.shell}`}>
      <header className="mx-auto flex w-full max-w-105 shrink-0 items-center justify-between gap-1.5">
        <button
          type="button"
          onClick={() => setView('home')}
          className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium ${theme.button}`}
        >
          Home
        </button>

        <div className="flex items-center gap-1.5 text-xs tabular-nums">
          <span
            className={`rounded-lg border px-2 py-1 font-semibold ${
              progress.shotsRemaining <= 4
                ? 'border-red-500 bg-red-50 text-red-600'
                : theme.button
            }`}
          >
            Shots {progress.shotsRemaining}
          </span>
          <button
            type="button"
            onClick={() => setShopOpen(true)}
            className={`cursor-pointer rounded-lg border px-2 py-1 font-medium transition hover:bg-[#b48a3c]/10 ${theme.button}`}
            title="Open Shop"
          >
            {progress.coins}c · Shop
          </button>
        </div>

        <button
          type="button"
          onClick={handleReturnToReddit}
          className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium ${theme.button}`}
        >
          Exit
        </button>
      </header>

      {bannerText && (
        <div
          className={`mx-auto mt-1 flex w-full max-w-105 shrink-0 items-center justify-between rounded-lg border px-2.5 py-1 text-[11px] ${theme.surface}`}
        >
          <span className="truncate">{bannerText}</span>
          <button
            type="button"
            onClick={() => setBannerText(null)}
            className="ml-2 cursor-pointer text-zinc-500 hover:text-zinc-900"
          >
            Close
          </button>
        </div>
      )}

      <div className="mx-auto mt-1.5 flex min-h-0 w-full max-w-105 flex-1 items-center justify-center">
        <BubbleCanvas
          key={`${puzzle.dateKey}-${puzzle.seed}-${runKey}`}
          seed={puzzle.seed}
          rows={puzzle.rows}
          cols={puzzle.cols}
          initialCells={boardCells}
          shotsRemaining={progress.shotsRemaining}
          activeWildCharge={progress.activeWildCharge}
          activeBombCharge={progress.activeBombCharge}
          activeSightShots={progress.activeSightShots}
          swapSignal={swapSignal}
          darkMode={false}
          disabled={false}
          onShotComplete={handleShotComplete}
        />
      </div>

      <ShopModal
        isOpen={shopOpen}
        onClose={() => setShopOpen(false)}
        coins={progress.coins}
        inventory={progress.inventory}
        activeWildCharge={progress.activeWildCharge}
        activeBombCharge={progress.activeBombCharge}
        activeSightShots={progress.activeSightShots}
        busyItemId={busyItemId}
        onBuy={handleBuyItem}
        onActivate={handleActivateItem}
        darkMode={false}
      />
    </main>
  );
}