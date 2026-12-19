import { useCallback, useEffect, useRef, useState } from 'react';
import type { BoardCell, BubbleColor } from '../shared/types';
import { BUBBLE_COLORS } from '../shared/game/boardGenerator';
import { createSeededRng } from '../shared/game/seed';

export type ShotOutcome = {
  poppedCount: number;
  droppedCount: number;
  boardCleared: boolean;
  breached: boolean;
  scoreEarned: number;
  coinsEarned: number;
  usedWild: boolean;
  usedBomb: boolean;
  usedSight: boolean;
};

export type BubbleCanvasProps = {
  seed: number;
  rows: number;
  cols: number;
  initialCells: readonly BoardCell[];
  shotsRemaining: number;
  activeWildCharge: boolean;
  activeBombCharge: boolean;
  activeSightShots: number;
  swapSignal?: number;
  darkMode: boolean;
  disabled?: boolean;
  onShotComplete: (nextCells: BoardCell[], outcome: ShotOutcome) => void;
};

type ActiveBubble = {
  id: string;
  row: number;
  col: number;
  color: BubbleColor;
  x: number;
  y: number;
};

type Projectile = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: BubbleColor;
  isWild: boolean;
  isBomb: boolean;
  squish: number;
  inSqueeze: boolean;
  forceStick: boolean;
};

type PopParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
};

type SparkParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  alpha: number;
};

type FallingBubble = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: BubbleColor;
};

type AimPoint = { x: number; y: number };

const CANVAS_WIDTH = 420;
const CANVAS_HEIGHT = 560;
const SIDE_WALL = 16;
const TOP_MARGIN = 22;
const LAUNCHER_Y = CANVAS_HEIGHT - 44;
const BREACH_LINE_Y = LAUNCHER_Y - 56;
const PROJECTILE_SPEED = 880;
const TOUCH_THUMB_OFFSET_Y = 28;
const CANCEL_ZONE_Y = LAUNCHER_Y + 28;

// Collision factors for tight-gap squeeze mechanic
const HARD_HIT_FACTOR = 0.74;

const PALETTE: Record<
  BubbleColor,
  { core: string; highlight: string; shadow: string; rim: string; beam: string }
> = {
  coral: {
    core: '#d94e47',
    highlight: '#ffaba6',
    shadow: '#7f1d1d',
    rim: '#5c1414',
    beam: '#ef4444',
  },
  amber: {
    core: '#d99116',
    highlight: '#fde08d',
    shadow: '#78350f',
    rim: '#542409',
    beam: '#f59e0b',
  },
  emerald: {
    core: '#1f8a5b',
    highlight: '#86efac',
    shadow: '#064e3b',
    rim: '#043629',
    beam: '#10b981',
  },
  sky: {
    core: '#256fb8',
    highlight: '#93c5fd',
    shadow: '#1e3a8a',
    rim: '#14275e',
    beam: '#3b82f6',
  },
  violet: {
    core: '#734db8',
    highlight: '#d8b4fe',
    shadow: '#4c1d95',
    rim: '#331266',
    beam: '#8b5cf6',
  },
};

function getProjectionColor(
  color: BubbleColor,
  isWild: boolean,
  isBomb: boolean,
  darkMode: boolean,
): string {
  if (isBomb) {
    return darkMode ? '#e7e5e4' : '#292524';
  }
  if (isWild) {
    return '#eab308';
  }
  return PALETTE[color].beam;
}

function getRowMaxCols(row: number, baseCols: number): number {
  return row % 2 === 1 ? Math.max(1, baseCols - 1) : baseCols;
}

function getCellCenter(
  row: number,
  col: number,
  baseCols: number,
  bubbleRadius: number,
): { x: number; y: number } {
  const diameter = bubbleRadius * 2;
  const gridWidth = baseCols * diameter;
  const leftOrigin = (CANVAS_WIDTH - gridWidth) / 2 + bubbleRadius;
  const rowIndent = row % 2 === 1 ? bubbleRadius : 0;
  const x = leftOrigin + col * diameter + rowIndent;
  const y = TOP_MARGIN + bubbleRadius + row * (bubbleRadius * 1.732);
  return { x, y };
}

function getNeighbors(
  row: number,
  col: number,
  baseCols: number,
): Array<{ row: number; col: number }> {
  const odd = row % 2 === 1;
  const raw = odd
    ? [
        { row, col: col - 1 },
        { row, col: col + 1 },
        { row: row - 1, col },
        { row: row - 1, col: col + 1 },
        { row: row + 1, col },
        { row: row + 1, col: col + 1 },
      ]
    : [
        { row, col: col - 1 },
        { row, col: col + 1 },
        { row: row - 1, col: col - 1 },
        { row: row - 1, col },
        { row: row + 1, col: col - 1 },
        { row: row + 1, col },
      ];

  return raw.filter((pos) => {
    if (pos.row < 0 || pos.col < 0) {
      return false;
    }
    return pos.col < getRowMaxCols(pos.row, baseCols);
  });
}

function findNearestAnchoredSlot(
  x: number,
  y: number,
  maxRows: number,
  baseCols: number,
  bubbleRadius: number,
  bubbles: readonly ActiveBubble[],
): { row: number; col: number } {
  const occupied = new Set(bubbles.map((b) => `${b.row},${b.col}`));
  let bestSlot: { row: number; col: number } | null = null;
  let bestDistSq = Number.POSITIVE_INFINITY;
  const searchRows = Math.max(maxRows + 4, 14);

  for (let r = 0; r < searchRows; r += 1) {
    const maxC = getRowMaxCols(r, baseCols);
    for (let c = 0; c < maxC; c += 1) {
      const key = `${r},${c}`;
      if (occupied.has(key)) {
        continue;
      }

      const touchesCeiling = r === 0;
      const touchesNeighbor =
        !touchesCeiling &&
        getNeighbors(r, c, baseCols).some((n) => occupied.has(`${n.row},${n.col}`));

      if (!touchesCeiling && !touchesNeighbor) {
        continue;
      }

      const center = getCellCenter(r, c, baseCols, bubbleRadius);
      const dx = center.x - x;
      const dy = center.y - y;
      const distSq = dx * dx + dy * dy;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        bestSlot = { row: r, col: c };
      }
    }
  }

  return bestSlot ?? { row: 0, col: 0 };
}

function computeAimPath(
  startX: number,
  startY: number,
  angleRad: number,
  bubbleRadius: number,
  bubbles: readonly ActiveBubble[],
  maxBounces: number,
): AimPoint[] {
  const points: AimPoint[] = [{ x: startX, y: startY }];
  let x = startX;
  let y = startY;
  const stepSize = 5;
  let vx = Math.cos(angleRad) * stepSize;
  const vy = Math.sin(angleRad) * stepSize;

  let bounces = 0;
  const minX = SIDE_WALL + bubbleRadius;
  const maxX = CANVAS_WIDTH - SIDE_WALL - bubbleRadius;
  const minY = TOP_MARGIN + bubbleRadius;
  const hardHitDist = bubbleRadius * 2 * HARD_HIT_FACTOR;

  for (let step = 0; step < 380; step += 1) {
    x += vx;
    y += vy;

    if (x <= minX) {
      x = minX;
      vx = Math.abs(vx);
      bounces += 1;
      points.push({ x, y });
      if (bounces > maxBounces) {
        break;
      }
    } else if (x >= maxX) {
      x = maxX;
      vx = -Math.abs(vx);
      bounces += 1;
      points.push({ x, y });
      if (bounces > maxBounces) {
        break;
      }
    }

    if (y <= minY) {
      y = minY;
      points.push({ x, y });
      break;
    }

    const hit = bubbles.some((b) => Math.hypot(b.x - x, b.y - y) <= hardHitDist);
    if (hit) {
      points.push({ x, y });
      break;
    }
  }

  return points;
}

function drawMarbleBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: BubbleColor,
  options?: {
    isWild?: boolean;
    isBomb?: boolean;
    squish?: number;
    moveAngle?: number;
  },
) {
  const r = Math.max(4, radius - 1);
  const squish = Math.min(1, Math.max(0, options?.squish ?? 0));

  ctx.save();
  ctx.translate(x, y);

  if (squish > 0.01 && options?.moveAngle !== undefined) {
    ctx.rotate(options.moveAngle);
    const scaleX = 1 + squish * 0.3;
    const scaleY = 1 - squish * 0.28;
    ctx.scale(scaleX, scaleY);
  }

  ctx.beginPath();
  ctx.arc(0, 1.5, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fill();

  const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.35, r * 0.1, 0, 0, r);

  if (options?.isBomb) {
    grad.addColorStop(0, '#78716c');
    grad.addColorStop(0.55, '#292524');
    grad.addColorStop(1, '#0c0a09');
  } else if (options?.isWild) {
    grad.addColorStop(0, '#fef9c3');
    grad.addColorStop(0.5, '#f59e0b');
    grad.addColorStop(1, '#b45309');
  } else {
    const p = PALETTE[color];
    grad.addColorStop(0, p.highlight);
    grad.addColorStop(0.45, p.core);
    grad.addColorStop(1, p.shadow);
  }

  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = 1.5;
  ctx.strokeStyle = options?.isBomb ? '#a8a29e' : PALETTE[color].rim;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(-r * 0.3, -r * 0.34, r * 0.26, r * 0.14, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.fill();

  if (options?.isBomb) {
    ctx.fillStyle = '#fafaf9';
    ctx.beginPath();
    ctx.arc(0, 1, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  } else if (options?.isWild) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.32);
    ctx.lineTo(r * 0.28, 0);
    ctx.lineTo(0, r * 0.32);
    ctx.lineTo(-r * 0.28, 0);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

export function BubbleCanvas({
  seed,
  rows,
  cols,
  initialCells,
  shotsRemaining,
  activeWildCharge,
  activeBombCharge,
  activeSightShots,
  swapSignal,
  darkMode,
  disabled = false,
  onShotComplete,
}: BubbleCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const effectiveCols = Math.max(7, cols);
  const bubbleRadius = Math.floor((CANVAS_WIDTH - SIDE_WALL * 2) / (effectiveCols * 2));

  const buildActiveBubbles = useCallback(
    (cells: readonly BoardCell[]): ActiveBubble[] => {
      return cells
        .filter((cell) => cell.col < getRowMaxCols(cell.row, effectiveCols))
        .map((cell, index) => {
          const pos = getCellCenter(cell.row, cell.col, effectiveCols, bubbleRadius);
          return {
            id: `cell-${cell.row}-${cell.col}-${index}`,
            row: cell.row,
            col: cell.col,
            color: cell.color,
            x: pos.x,
            y: pos.y,
          };
        });
    },
    [effectiveCols, bubbleRadius],
  );

  const [bubbles, setBubbles] = useState<ActiveBubble[]>(() => buildActiveBubbles(initialCells));
  const [currentColor, setCurrentColor] = useState<BubbleColor>(() => {
    const rng = createSeededRng((seed ^ 0x9e3779b9) >>> 0);
    return rng.pick(BUBBLE_COLORS);
  });
  const [queuedColor, setQueuedColor] = useState<BubbleColor>(() => {
    const rng = createSeededRng((seed ^ 0x517cc1b7) >>> 0);
    return rng.pick(BUBBLE_COLORS);
  });
  const [aimAngle, setAimAngle] = useState<number>(-Math.PI / 2);
  const [statusNote, setStatusNote] = useState<string>('Drag to aim · Release to fire');

  const projectileRef = useRef<Projectile | null>(null);
  const particlesRef = useRef<PopParticle[]>([]);
  const sparksRef = useRef<SparkParticle[]>([]);
  const fallingRef = useRef<FallingBubble[]>([]);
  const bubblesRef = useRef<ActiveBubble[]>(bubbles);
  const currentColorRef = useRef<BubbleColor>(currentColor);
  const queuedColorRef = useRef<BubbleColor>(queuedColor);
  const aimAngleRef = useRef<number>(aimAngle);
  const lastSwapSignalRef = useRef<number>(swapSignal ?? 0);
  const rngRef = useRef(createSeededRng((seed ^ 0x85ebca6b) >>> 0));

  const activePointerIdRef = useRef<number | null>(null);
  const isTouchAimingRef = useRef<boolean>(false);
  const isInCancelZoneRef = useRef<boolean>(false);

  useEffect(() => {
    const runSeed = ((seed ^ 0xa5a5a5a5) ^ Math.floor(performance.now() * 1000)) >>> 0;
    const runRng = createSeededRng(runSeed);
    const nextCurrent = runRng.pick(BUBBLE_COLORS);
    const nextQueued = runRng.pick(BUBBLE_COLORS);

    rngRef.current = runRng;
    currentColorRef.current = nextCurrent;
    queuedColorRef.current = nextQueued;

    const rafId = requestAnimationFrame(() => {
      setCurrentColor(nextCurrent);
      setQueuedColor(nextQueued);
    });

    return () => cancelAnimationFrame(rafId);
  }, [seed]);

  useEffect(() => {
    bubblesRef.current = bubbles;
  }, [bubbles]);

  useEffect(() => {
    currentColorRef.current = currentColor;
  }, [currentColor]);

  useEffect(() => {
    queuedColorRef.current = queuedColor;
  }, [queuedColor]);

  useEffect(() => {
    aimAngleRef.current = aimAngle;
  }, [aimAngle]);

  const spawnPopParticles = useCallback((x: number, y: number, color: BubbleColor) => {
    const hex = PALETTE[color].core;
    for (let i = 0; i < 8; i += 1) {
      const angle = (Math.PI * 2 * i) / 8 + (i % 2) * 0.22;
      const speed = 70 + (i % 3) * 40;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 3.2,
        color: hex,
        alpha: 1,
      });
    }
  }, []);

  const spawnBounceSparks = useCallback(
    (x: number, y: number, dirX: number, color: BubbleColor, isWild: boolean, isBomb: boolean) => {
      const sparkColor = getProjectionColor(color, isWild, isBomb, darkMode);
      for (let i = 0; i < 5; i += 1) {
        const spread = -0.65 + i * 0.32;
        const speed = 90 + (i % 2) * 45;
        sparksRef.current.push({
          x,
          y,
          vx: Math.cos(spread) * speed * dirX,
          vy: Math.sin(spread) * speed - 35,
          color: sparkColor,
          alpha: 1,
        });
      }
    },
    [darkMode],
  );

  const pickSmartColor = useCallback((remaining: readonly ActiveBubble[]): BubbleColor => {
    if (remaining.length === 0) {
      return rngRef.current.pick(BUBBLE_COLORS);
    }
    const presentColors = Array.from(new Set(remaining.map((b) => b.color)));
    return rngRef.current.pick(presentColors.length > 0 ? presentColors : BUBBLE_COLORS);
  }, []);

  const resolveImpact = useCallback(
    (proj: Projectile) => {
      const current = [...bubblesRef.current];
      const slot = findNearestAnchoredSlot(
        proj.x,
        proj.y,
        rows,
        effectiveCols,
        bubbleRadius,
        current,
      );
      const pos = getCellCenter(slot.row, slot.col, effectiveCols, bubbleRadius);

      const placedBubble: ActiveBubble = {
        id: `placed-${slot.row}-${slot.col}-${Date.now()}`,
        row: slot.row,
        col: slot.col,
        color: proj.color,
        x: pos.x,
        y: pos.y,
      };

      const withPlaced = [...current, placedBubble];
      const toRemoveIds = new Set<string>();

      if (proj.isBomb) {
        const neighborCoords = getNeighbors(slot.row, slot.col, effectiveCols);
        for (const b of withPlaced) {
          if (
            (b.row === slot.row && b.col === slot.col) ||
            neighborCoords.some((n) => n.row === b.row && n.col === b.col)
          ) {
            toRemoveIds.add(b.id);
          }
        }
      } else {
        const neighborCoords = getNeighbors(slot.row, slot.col, effectiveCols);
        const adjacentBubbles = withPlaced.filter((b) =>
          neighborCoords.some((n) => n.row === b.row && n.col === b.col),
        );

        let targetColor: BubbleColor = proj.color;
        if (proj.isWild && adjacentBubbles.length > 0) {
          let bestCount = -1;
          for (const adj of adjacentBubbles) {
            const count = adjacentBubbles.filter((b) => b.color === adj.color).length;
            if (count > bestCount) {
              bestCount = count;
              targetColor = adj.color;
            }
          }
        }

        const queue: ActiveBubble[] = [placedBubble];
        const visited = new Set<string>([placedBubble.id]);
        const matched: ActiveBubble[] = [];

        while (queue.length > 0) {
          const curr = queue.shift();
          if (!curr) {
            continue;
          }
          matched.push(curr);

          const neighbors = getNeighbors(curr.row, curr.col, effectiveCols);
          for (const b of withPlaced) {
            if (visited.has(b.id)) {
              continue;
            }
            const isAdj = neighbors.some((n) => n.row === b.row && n.col === b.col);
            if (isAdj && b.color === targetColor) {
              visited.add(b.id);
              queue.push(b);
            }
          }
        }

        if (matched.length >= 3 || (proj.isWild && matched.length >= 2)) {
          for (const m of matched) {
            toRemoveIds.add(m.id);
          }
        }
      }

      const poppedBubbles = withPlaced.filter((b) => toRemoveIds.has(b.id));
      const remainingAfterPop = withPlaced.filter((b) => !toRemoveIds.has(b.id));

      for (const p of poppedBubbles) {
        spawnPopParticles(p.x, p.y, p.color);
      }

      const anchored = new Set<string>();
      const anchorQueue: ActiveBubble[] = remainingAfterPop.filter((b) => b.row === 0);
      for (const root of anchorQueue) {
        anchored.add(root.id);
      }

      while (anchorQueue.length > 0) {
        const curr = anchorQueue.shift();
        if (!curr) {
          continue;
        }
        const neighbors = getNeighbors(curr.row, curr.col, effectiveCols);
        for (const b of remainingAfterPop) {
          if (anchored.has(b.id)) {
            continue;
          }
          const isAdj = neighbors.some((n) => n.row === b.row && n.col === b.col);
          if (isAdj) {
            anchored.add(b.id);
            anchorQueue.push(b);
          }
        }
      }

      const floatingBubbles = remainingAfterPop.filter((b) => !anchored.has(b.id));
      const finalBubbles = remainingAfterPop.filter((b) => anchored.has(b.id));

      for (const fb of floatingBubbles) {
        fallingRef.current.push({
          x: fb.x,
          y: fb.y,
          vx: (fb.x - CANVAS_WIDTH / 2) * 0.25,
          vy: 70,
          radius: bubbleRadius,
          color: fb.color,
        });
      }

      const totalCleared = poppedBubbles.length + floatingBubbles.length;
      const boardCleared = finalBubbles.length === 0;
      const breached = finalBubbles.some((b) => b.y + bubbleRadius >= BREACH_LINE_Y);

      const coinsEarned = totalCleared >= 6 ? 10 : totalCleared > 0 ? 4 : 0;
      const scoreEarned = totalCleared * 25 + (boardCleared ? 250 : 0);

      setBubbles(finalBubbles);
      setCurrentColor(queuedColorRef.current);
      setQueuedColor(pickSmartColor(finalBubbles));

      if (boardCleared) {
        setStatusNote('Board cleared — curiosity unlocked.');
      } else if (breached) {
        setStatusNote('Breach line reached.');
      } else if (totalCleared > 0) {
        setStatusNote(
          `Popped ${poppedBubbles.length}${floatingBubbles.length > 0 ? ` + dropped ${floatingBubbles.length}` : ''}.`,
        );
      } else {
        setStatusNote('Drag to aim · Tap/Space mid-flight to stick in gap');
      }

      const nextBoardCells: BoardCell[] = finalBubbles.map(({ row, col, color }) => ({
        row,
        col,
        color,
        hasKey: false,
      }));

      onShotComplete(nextBoardCells, {
        poppedCount: poppedBubbles.length,
        droppedCount: floatingBubbles.length,
        boardCleared,
        breached,
        scoreEarned,
        coinsEarned,
        usedWild: proj.isWild,
        usedBomb: proj.isBomb,
        usedSight: activeSightShots > 0,
      });
    },
    [
      rows,
      effectiveCols,
      bubbleRadius,
      activeSightShots,
      onShotComplete,
      spawnPopParticles,
      pickSmartColor,
    ],
  );

  const handleSwapAmmo = useCallback(() => {
    if (disabled || projectileRef.current) {
      return;
    }
    const prevCurrent = currentColorRef.current;
    setCurrentColor(queuedColorRef.current);
    setQueuedColor(prevCurrent);
  }, [disabled]);

  useEffect(() => {
    const nextSignal = swapSignal ?? 0;
    if (nextSignal !== lastSwapSignalRef.current) {
      lastSwapSignalRef.current = nextSignal;
      handleSwapAmmo();
    }
  }, [swapSignal, handleSwapAmmo]);

  useEffect(() => {
    if (disabled) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space' && projectileRef.current) {
        e.preventDefault();
        projectileRef.current.forceStick = true;
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'x' || key === 's' || e.key === 'Shift') {
        e.preventDefault();
        handleSwapAmmo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disabled, handleSwapAmmo]);

  useEffect(() => {
    let frameId = 0;
    let lastTime = performance.now();

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');

      const proj = projectileRef.current;
      if (proj) {
        const speedFactor = proj.inSqueeze ? 0.86 : 1;
        proj.x += proj.vx * dt * speedFactor;
        proj.y += proj.vy * dt * speedFactor;

        const minX = SIDE_WALL + proj.radius;
        const maxX = CANVAS_WIDTH - SIDE_WALL - proj.radius;
        const minY = TOP_MARGIN + proj.radius;

        if (proj.x <= minX) {
          proj.x = minX;
          proj.vx = Math.abs(proj.vx);
          spawnBounceSparks(SIDE_WALL, proj.y, 1, proj.color, proj.isWild, proj.isBomb);
        } else if (proj.x >= maxX) {
          proj.x = maxX;
          proj.vx = -Math.abs(proj.vx);
          spawnBounceSparks(
            CANVAS_WIDTH - SIDE_WALL,
            proj.y,
            -1,
            proj.color,
            proj.isWild,
            proj.isBomb,
          );
        }

        const hardHitDist = (proj.radius + bubbleRadius) * HARD_HIT_FACTOR;
        const squeezeOuterDist = proj.radius + bubbleRadius - 2;

        let minNeighborDist = Number.POSITIVE_INFINITY;
        for (const b of bubblesRef.current) {
          const d = Math.hypot(b.x - proj.x, b.y - proj.y);
          if (d < minNeighborDist) {
            minNeighborDist = d;
          }
        }

        const hitHard = minNeighborDist <= hardHitDist;
        const inSqueeze = !hitHard && minNeighborDist <= squeezeOuterDist;
        proj.inSqueeze = inSqueeze;

        if (inSqueeze) {
          const tightness =
            1 -
            Math.max(
              0,
              (minNeighborDist - hardHitDist) /
                Math.max(1, squeezeOuterDist - hardHitDist),
            );
          proj.squish = Math.min(1, Math.max(proj.squish, tightness));
        } else {
          proj.squish *= 0.8;
        }

        if (proj.y <= minY || hitHard || (proj.forceStick && inSqueeze)) {
          projectileRef.current = null;
          resolveImpact(proj);
        } else if (proj.forceStick && minNeighborDist <= squeezeOuterDist + bubbleRadius * 0.5) {
          // Player tapped/pressed Space right near a gap — stick cleanly
          projectileRef.current = null;
          resolveImpact(proj);
        }
      }

      particlesRef.current = particlesRef.current
        .map((p) => ({
          ...p,
          x: p.x + p.vx * dt,
          y: p.y + p.vy * dt,
          vy: p.vy + 220 * dt,
          alpha: p.alpha - dt * 2.4,
        }))
        .filter((p) => p.alpha > 0);

      sparksRef.current = sparksRef.current
        .map((s) => ({
          ...s,
          x: s.x + s.vx * dt,
          y: s.y + s.vy * dt,
          vy: s.vy + 260 * dt,
          alpha: s.alpha - dt * 3.4,
        }))
        .filter((s) => s.alpha > 0);

      fallingRef.current = fallingRef.current
        .map((fb) => ({
          ...fb,
          x: fb.x + fb.vx * dt,
          y: fb.y + fb.vy * dt,
          vy: fb.vy + 780 * dt,
        }))
        .filter((fb) => fb.y < CANVAS_HEIGHT + 40);

      if (ctx) {
        ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

        // Board well
        ctx.fillStyle = darkMode ? '#181411' : '#ebe2d2';
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

        // Brushed brass / walnut side rails
        ctx.fillStyle = darkMode ? '#29211b' : '#d8c9ae';
        ctx.fillRect(0, 0, SIDE_WALL, CANVAS_HEIGHT);
        ctx.fillRect(CANVAS_WIDTH - SIDE_WALL, 0, SIDE_WALL, CANVAS_HEIGHT);

        ctx.strokeStyle = darkMode ? 'rgba(229, 181, 92, 0.35)' : 'rgba(138, 98, 28, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(SIDE_WALL, 0);
        ctx.lineTo(SIDE_WALL, CANVAS_HEIGHT);
        ctx.moveTo(CANVAS_WIDTH - SIDE_WALL, 0);
        ctx.lineTo(CANVAS_WIDTH - SIDE_WALL, CANVAS_HEIGHT);
        ctx.stroke();

        // Top rail bar
        ctx.fillStyle = darkMode ? '#302720' : '#d2c1a3';
        ctx.fillRect(0, 0, CANVAS_WIDTH, TOP_MARGIN);

        // Breach / hazard line
        ctx.save();
        ctx.setLineDash([6, 5]);
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = darkMode ? 'rgba(248, 113, 113, 0.45)' : 'rgba(185, 28, 28, 0.4)';
        ctx.beginPath();
        ctx.moveTo(SIDE_WALL + 4, BREACH_LINE_Y);
        ctx.lineTo(CANVAS_WIDTH - SIDE_WALL - 4, BREACH_LINE_Y);
        ctx.stroke();
        ctx.fillStyle = darkMode ? 'rgba(248, 113, 113, 0.65)' : 'rgba(185, 28, 28, 0.65)';
        ctx.font = '600 9px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('BREACH LINE', CANVAS_WIDTH - SIDE_WALL - 6, BREACH_LINE_Y - 4);
        ctx.restore();

        // Wall-bounce aim trajectory matched to active ball color
        if (
          !disabled &&
          !projectileRef.current &&
          shotsRemaining > 0 &&
          !isInCancelZoneRef.current
        ) {
          const maxBounces = activeSightShots > 0 ? 2 : 1;
          const path = computeAimPath(
            CANVAS_WIDTH / 2,
            LAUNCHER_Y,
            aimAngleRef.current,
            bubbleRadius,
            bubblesRef.current,
            maxBounces,
          );
          const beamColor = getProjectionColor(
            currentColorRef.current,
            activeWildCharge,
            activeBombCharge,
            darkMode,
          );

          ctx.save();
          ctx.setLineDash(activeSightShots > 0 ? [] : [4, 6]);
          ctx.lineWidth = activeSightShots > 0 ? 2.5 : 2;
          ctx.strokeStyle = beamColor;

          ctx.beginPath();
          path.forEach((pt, idx) => {
            if (idx === 0) {
              ctx.moveTo(pt.x, pt.y);
            } else {
              ctx.lineTo(pt.x, pt.y);
            }
          });
          ctx.stroke();

          const tip = path[path.length - 1];
          if (tip) {
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.arc(tip.x, tip.y, 4.5, 0, Math.PI * 2);
            ctx.fillStyle = beamColor;
            ctx.fill();
          }
          ctx.restore();
        }

        // Grid bubbles
        for (const b of bubblesRef.current) {
          drawMarbleBubble(ctx, b.x, b.y, bubbleRadius, b.color);
        }

        // Falling disconnected bubbles
        for (const fb of fallingRef.current) {
          drawMarbleBubble(ctx, fb.x, fb.y, fb.radius, fb.color);
        }

        // Pop particles
        for (const p of particlesRef.current) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Wall-bounce sparks matched to active ball color
        for (const s of sparksRef.current) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, s.alpha);
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, 2.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Launcher turret
        const cx = CANVAS_WIDTH / 2;
        ctx.save();
        ctx.translate(cx, LAUNCHER_Y);
        ctx.rotate(aimAngleRef.current + Math.PI / 2);
        ctx.fillStyle = darkMode ? '#574838' : '#b89f78';
        ctx.fillRect(-6, -bubbleRadius - 12, 12, 14);
        ctx.restore();

        ctx.beginPath();
        ctx.arc(cx, LAUNCHER_Y, bubbleRadius + 6, 0, Math.PI * 2);
        ctx.fillStyle = darkMode ? '#29221c' : '#dfd2ba';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = darkMode ? 'rgba(229, 181, 92, 0.45)' : 'rgba(138, 98, 28, 0.45)';
        ctx.stroke();

        drawMarbleBubble(ctx, cx, LAUNCHER_Y, bubbleRadius, currentColorRef.current, {
          isWild: activeWildCharge,
          isBomb: activeBombCharge,
        });

        // Next queued bubble
        const queueX = cx + bubbleRadius * 2.55;
        const queueY = LAUNCHER_Y + 4;
        drawMarbleBubble(ctx, queueX, queueY, bubbleRadius * 0.72, queuedColorRef.current);

        // Flying projectile (with squish deformation through tight gaps)
        const activeProj = projectileRef.current;
        if (activeProj) {
          const moveAngle = Math.atan2(activeProj.vy, activeProj.vx);
          drawMarbleBubble(ctx, activeProj.x, activeProj.y, activeProj.radius, activeProj.color, {
            isWild: activeProj.isWild,
            isBomb: activeProj.isBomb,
            squish: activeProj.squish,
            moveAngle,
          });
        }
      }

      frameId = requestAnimationFrame(renderFrame);
    };

    frameId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(frameId);
  }, [
    bubbleRadius,
    darkMode,
    disabled,
    shotsRemaining,
    activeSightShots,
    activeWildCharge,
    activeBombCharge,
    resolveImpact,
    spawnBounceSparks,
  ]);

  const updateAimFromPointer = (
    clientX: number,
    clientY: number,
    pointerType: string,
  ): boolean => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return false;
    }
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_WIDTH / rect.width;
    const scaleY = CANVAS_HEIGHT / rect.height;
    const px = (clientX - rect.left) * scaleX;
    const rawPy = (clientY - rect.top) * scaleY;

    if (pointerType !== 'mouse' && rawPy > CANCEL_ZONE_Y) {
      isInCancelZoneRef.current = true;
      setStatusNote('Release below launcher to cancel');
      return false;
    }

    isInCancelZoneRef.current = false;
    if (pointerType !== 'mouse') {
      setStatusNote('Release to fire');
    }

    const py = pointerType === 'mouse' ? rawPy : rawPy - TOUCH_THUMB_OFFSET_Y;
    const dx = px - CANVAS_WIDTH / 2;
    const dy = Math.min(-14, py - LAUNCHER_Y);
    const rawAngle = Math.atan2(dy, dx);
    const clamped = Math.max(-2.85, Math.min(-0.29, rawAngle));
    setAimAngle(clamped);
    return true;
  };

  const handleShoot = () => {
    if (
      disabled ||
      projectileRef.current ||
      shotsRemaining <= 0 ||
      bubblesRef.current.length === 0
    ) {
      return;
    }

    const angle = aimAngleRef.current;
    projectileRef.current = {
      x: CANVAS_WIDTH / 2,
      y: LAUNCHER_Y,
      vx: Math.cos(angle) * PROJECTILE_SPEED,
      vy: Math.sin(angle) * PROJECTILE_SPEED,
      radius: bubbleRadius,
      color: currentColorRef.current,
      isWild: activeWildCharge,
      isBomb: activeBombCharge,
      squish: 0,
      inSqueeze: false,
      forceStick: false,
    };
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-between overflow-hidden">
      <div className="flex min-h-0 w-full flex-1 items-center justify-center">
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          onPointerDown={(e) => {
            // Tap/click while bubble is in flight to wedge & stick it in a gap
            if (projectileRef.current) {
              projectileRef.current.forceStick = true;
              return;
            }
            if (disabled || shotsRemaining <= 0 || bubblesRef.current.length === 0) {
              return;
            }
            if (e.pointerType !== 'mouse') {
              activePointerIdRef.current = e.pointerId;
              isTouchAimingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
            }
            updateAimFromPointer(e.clientX, e.clientY, e.pointerType);
          }}
          onPointerMove={(e) => {
            if (e.pointerType === 'mouse') {
              updateAimFromPointer(e.clientX, e.clientY, e.pointerType);
              return;
            }
            if (isTouchAimingRef.current && activePointerIdRef.current === e.pointerId) {
              updateAimFromPointer(e.clientX, e.clientY, e.pointerType);
            }
          }}
          onPointerUp={(e) => {
            if (e.pointerType === 'mouse') {
              const validAim = updateAimFromPointer(e.clientX, e.clientY, e.pointerType);
              if (validAim) {
                handleShoot();
              }
              return;
            }

            if (activePointerIdRef.current !== e.pointerId) {
              return;
            }
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
            const validAim = updateAimFromPointer(e.clientX, e.clientY, e.pointerType);
            activePointerIdRef.current = null;
            isTouchAimingRef.current = false;
            isInCancelZoneRef.current = false;
            if (validAim) {
              handleShoot();
            } else {
              setStatusNote('Drag to aim · Release to fire');
            }
          }}
          onPointerCancel={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
            activePointerIdRef.current = null;
            isTouchAimingRef.current = false;
            isInCancelZoneRef.current = false;
            setStatusNote('Drag to aim · Release to fire');
          }}
          className="aspect-3/4 h-full max-h-full w-auto max-w-full cursor-crosshair touch-none rounded-xl border border-[#b48a3c]/35 shadow-md"
        />
      </div>

      <div className="mt-1.5 flex w-full max-w-105 shrink-0 items-center justify-between gap-2 px-1">
        <p className="truncate text-[11px] font-medium opacity-75">{statusNote}</p>
        <button
          type="button"
          onClick={handleSwapAmmo}
          disabled={disabled}
          className="shrink-0 cursor-pointer rounded-lg border border-[#b48a3c]/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide opacity-85 transition hover:opacity-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Swap (X)
        </button>
      </div>
    </div>
  );
}