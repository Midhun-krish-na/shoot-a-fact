import type { BoardCell, BubbleColor, DailyPuzzle } from '../types';
import { buildDailyFactPack } from './factCodex';
import { createSeededRng, deriveSeedFromDate, type SeededRng } from './seed';

export const BUBBLE_COLORS: readonly BubbleColor[] = [
  'coral',
  'amber',
  'emerald',
  'sky',
  'violet',
];

export type GeneratorConfig = {
  rows: number;
  cols: number;
  keyCount: number;
  fillProbability: number;
};

export const DEFAULT_GENERATOR_CONFIG: GeneratorConfig = {
  rows: 7,
  cols: 8,
  keyCount: 6,
  fillProbability: 0.78,
};

function enforceColorMinimums(
  cells: BoardCell[],
  activeColors: readonly BubbleColor[],
  rng: SeededRng,
  minPerColor = 3,
): void {
  if (cells.length === 0 || activeColors.length === 0) {
    return;
  }

  for (const color of activeColors) {
    let count = cells.filter((cell) => cell.color === color).length;
    while (count < minPerColor) {
      const counts = new Map<BubbleColor, number>();
      for (const cell of cells) {
        counts.set(cell.color, (counts.get(cell.color) ?? 0) + 1);
      }

      const donorCandidates = cells.filter(
        (cell) => cell.color !== color && (counts.get(cell.color) ?? 0) > minPerColor,
      );
      if (donorCandidates.length === 0) {
        break;
      }

      const donor = rng.pick(donorCandidates);
      donor.color = color;
      count += 1;
    }
  }
}

function isBoardSolvable(cells: readonly BoardCell[], cols: number): boolean {
  if (cells.length === 0) {
    return false;
  }

  const occupied = new Map<string, BoardCell>();
  for (const cell of cells) {
    occupied.set(`${cell.row},${cell.col}`, cell);
  }

  for (const cell of cells) {
    if (!cell.hasKey) {
      continue;
    }

    const belowKey = `${cell.row + 1},${cell.col}`;
    const hasBubbleDirectlyBelow = occupied.has(belowKey);

    const sameColorCount = cells.filter((c) => c.color === cell.color).length;
    if (sameColorCount < 2 && !hasBubbleDirectlyBelow) {
      return false;
    }

    if (cell.col < 0 || cell.col >= cols) {
      return false;
    }
  }

  return true;
}

export function generateDailyPuzzle(
  dateKey: string,
  config: GeneratorConfig = DEFAULT_GENERATOR_CONFIG,
  salt = 'shoot-a-fact-v1',
): DailyPuzzle {
  const baseSeed = deriveSeedFromDate(dateKey, salt);

  for (let attempt = 0; attempt < 25; attempt += 1) {
    const attemptSeed = (baseSeed + attempt * 7919) >>> 0;
    const rng = createSeededRng(attemptSeed);

    const activeColors = BUBBLE_COLORS.slice(0, 5);
    const cells: BoardCell[] = [];

    for (let row = 0; row < config.rows; row += 1) {
      for (let col = 0; col < config.cols; col += 1) {
        const shouldPlace = row === 0 ? true : rng.next() < config.fillProbability;
        if (shouldPlace) {
          cells.push({
            row,
            col,
            color: rng.pick(activeColors),
            hasKey: false,
          });
        }
      }
    }

    enforceColorMinimums(cells, activeColors, rng, 3);

    const factPack = buildDailyFactPack(rng, config.keyCount);

    const preferredKeyPool = cells.filter((cell) => cell.row >= 1);
    const fallbackPool = cells;
    const candidatePool =
      preferredKeyPool.length >= factPack.facts.length ? preferredKeyPool : fallbackPool;

    const shuffledCandidates = rng.shuffle(candidatePool);
    const chosenCells = shuffledCandidates.slice(0, factPack.facts.length);

    chosenCells.forEach((cell, index) => {
      const fact = factPack.facts.at(index);
      if (fact) {
        cell.hasKey = true;
        cell.factId = fact.id;
      }
    });

    if (isBoardSolvable(cells, config.cols)) {
      return {
        dateKey,
        seed: attemptSeed,
        themeTitle: factPack.themeTitle,
        rows: config.rows,
        cols: config.cols,
        cells,
        facts: factPack.facts,
        setCompletionBonus: factPack.setCompletionBonus,
      };
    }
  }

  const fallbackSeed = baseSeed;
  const rng = createSeededRng(fallbackSeed);
  const factPack = buildDailyFactPack(rng, Math.min(config.keyCount, 3));
  const fallbackCells: BoardCell[] = [];

  for (let col = 0; col < config.cols; col += 1) {
    const fact = col < factPack.facts.length ? factPack.facts.at(col) : undefined;
    const color = BUBBLE_COLORS.at(col % BUBBLE_COLORS.length) ?? 'coral';
    fallbackCells.push({
      row: 0,
      col,
      color,
      hasKey: Boolean(fact),
      ...(fact ? { factId: fact.id } : {}),
    });
  }

  return {
    dateKey,
    seed: fallbackSeed,
    themeTitle: factPack.themeTitle,
    rows: config.rows,
    cols: config.cols,
    cells: fallbackCells,
    facts: factPack.facts,
    setCompletionBonus: factPack.setCompletionBonus,
  };
}