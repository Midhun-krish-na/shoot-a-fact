import './index.css';
import { StrictMode, useCallback, useEffect, useState, type MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { requestExpandedMode } from '@devvit/web/client';
import type { BoardCell, DailyPuzzle, PlayerProgress } from '../shared/types';
import { createEmptyInventory } from '../shared/game/shopEconomy';
import { LIGHT_THEME } from './themes';

type GameStateResponse =
  | { ok: true; puzzle: DailyPuzzle; progress: PlayerProgress }
  | { ok: false; error: string };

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

const PREVIEW_FILL: Record<BoardCell['color'], string> = {
  coral: '#dc2626',
  amber: '#f59e0b',
  emerald: '#15803d',
  sky: '#2563eb',
  violet: '#7c3aed',
};

function SplashBoardPreview({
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
  const width = 280;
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
      className="mx-auto block h-24 w-full max-w-64"
      role="img"
      aria-label="Board preview"
    >
      <rect
        x={railInset - 10}
        y={6}
        width={width - (railInset - 10) * 2}
        height={height - 12}
        rx={8}
        fill="#f7f6f2"
        stroke="#e5e2dc"
        strokeWidth="1"
      />
      <line
        x1={railInset - 6}
        y1={10}
        x2={railInset - 6}
        y2={height - 10}
        stroke="#c8b99a"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <line
        x1={width - railInset + 6}
        y1={10}
        x2={width - railInset + 6}
        y2={height - 10}
        stroke="#c8b99a"
        strokeWidth="2.5"
        strokeLinecap="round"
      />

      {cells.slice(0, safeRows * safeCols).map((cell, idx) => {
        const rowOffset = cell.row % 2 === 1 ? stepX * 0.5 : 0;
        const cx = Math.min(
          width - railInset - radius,
          Math.max(railInset + radius, railInset + radius + cell.col * stepX + rowOffset),
        );
        const cy = topOffset + cell.row * stepY;
        const fill = PREVIEW_FILL[cell.color];
        return (
          <g key={`${cell.row}-${cell.col}-${idx}`}>
            <circle cx={cx} cy={cy + 1.2} r={radius} fill="rgba(24, 24, 27, 0.12)" />
            <circle cx={cx} cy={cy} r={radius} fill={fill} />
            <circle
              cx={cx - radius * 0.28}
              cy={cy - radius * 0.28}
              r={Math.max(1.5, radius * 0.24)}
              fill="rgba(255, 255, 255, 0.45)"
            />
          </g>
        );
      })}

      <polyline
        points={`${width / 2},${height - 14} ${width - railInset + 4},${height * 0.62} ${width * 0.62},${height * 0.46}`}
        fill="none"
        stroke="#dc2626"
        strokeOpacity="0.65"
        strokeWidth="1.75"
        strokeDasharray="3.5 3.5"
      />
      <circle
        cx={width / 2}
        cy={height - 14}
        r="5.5"
        fill="#f59e0b"
        stroke="#18181b"
        strokeWidth="1.75"
      />
    </svg>
  );
}

async function fetchSplashState(): Promise<GameStateResponse> {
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
      error: err instanceof Error ? err.message : 'Failed to load puzzle.',
    };
  }
}

export function Splash() {
  const [puzzle, setPuzzle] = useState<DailyPuzzle | null>(null);
  const [progress, setProgress] = useState<PlayerProgress>(EMPTY_PROGRESS);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const theme = LIGHT_THEME;

  const loadState = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const result = await fetchSplashState();
    if (!result.ok) {
      setErrorMsg(result.error);
      setLoading(false);
      return;
    }
    setPuzzle(result.puzzle);
    setProgress(result.progress);
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchSplashState().then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setErrorMsg(result.error);
        setLoading(false);
        return;
      }
      setPuzzle(result.puzzle);
      setProgress(result.progress);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleOpenGame = useCallback((e: MouseEvent<HTMLButtonElement>) => {
    void requestExpandedMode(e.nativeEvent, 'game');
  }, []);

  if (loading) {
    return (
      <main
        style={{ backgroundColor: '#f7f6f2', height: '100%', overflow: 'hidden' }}
        className={`flex h-full w-full items-center justify-center overflow-hidden p-3 ${theme.shell}`}
      >
        <div className={`rounded-xl border px-4 py-2.5 shadow-xs ${theme.surface}`}>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
            Loading board...
          </p>
        </div>
      </main>
    );
  }

  if (errorMsg || !puzzle) {
    return (
      <main
        style={{ backgroundColor: '#f7f6f2', height: '100%', overflow: 'hidden' }}
        className={`flex h-full w-full flex-col items-center justify-center gap-2 overflow-hidden p-3 ${theme.shell}`}
      >
        <div className={`w-full max-w-sm rounded-2xl border p-4 text-center shadow-xs ${theme.surface}`}>
          <p className="text-xs text-zinc-700">{errorMsg ?? 'Could not load puzzle.'}</p>
          <button
            type="button"
            onClick={() => void loadState()}
            className={`mt-3 cursor-pointer rounded-xl border px-4 py-1.5 text-xs font-medium transition active:scale-[0.99] ${theme.button}`}
          >
            Retry
          </button>
        </div>
      </main>
    );
  }

  return (
    <main
      style={{ backgroundColor: '#f7f6f2', height: '100%', overflow: 'hidden' }}
      className={`flex h-full w-full items-center justify-center overflow-hidden p-2 ${theme.shell}`}
    >
      <div
        style={{ backgroundColor: '#ffffff', borderColor: '#e5e2dc' }}
        className={`w-full max-w-sm overflow-hidden rounded-2xl border border-t-4 border-t-red-600 p-3 shadow-sm ${theme.surface}`}
      >
        <div className="flex items-center justify-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-red-600" />
          <p className="truncate text-[10px] font-bold uppercase tracking-[0.16em] text-red-600">
            {puzzle.dateKey} · {puzzle.themeTitle}
          </p>
        </div>

        <h1 className="mt-1 text-center font-serif text-xl font-bold tracking-tight text-zinc-900">
          Shoot-a-Fact
        </h1>

        <p className="mx-auto mt-0.5 max-w-xs text-center text-[11px] leading-snug text-zinc-600">
          Bank shots off side rails to clear clusters and unlock a fact.
        </p>

        <div className={`mt-2.5 rounded-xl border p-2 ${theme.subtleCard}`}>
          <SplashBoardPreview
            cells={puzzle.cells}
            rows={puzzle.rows}
            cols={puzzle.cols}
          />
          <div className="mt-1.5 flex items-center justify-between border-t border-[#e5e2dc] px-1 pt-1.5 text-[11px] font-medium tabular-nums text-zinc-600">
            <span>{puzzle.cells.length} bubbles</span>
            <span className="text-zinc-300">/</span>
            <span>{progress.shotsRemaining} shots</span>
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-2 divide-x divide-[#e5e2dc] rounded-xl border border-[#e5e2dc] bg-[#fcfbf8] py-1.5 text-center">
          <div className="px-2">
            <strong className="block text-sm font-bold tabular-nums text-zinc-900">
              {progress.coins}
            </strong>
            <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
              Coins
            </span>
          </div>
          <div className="px-2">
            <strong className="block text-sm font-bold tabular-nums text-zinc-900">
              {progress.streakDays}d
            </strong>
            <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
              Streak
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenGame}
          style={{ backgroundColor: '#f59e0b', borderColor: '#d97706', color: '#09090b' }}
          className={`mt-2.5 w-full cursor-pointer rounded-xl border px-4 py-2 text-sm shadow-2xs transition active:scale-[0.99] ${theme.primaryButton}`}
        >
          Play Board
        </button>
      </div>
    </main>
  );
}

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <Splash />
    </StrictMode>,
  );
}