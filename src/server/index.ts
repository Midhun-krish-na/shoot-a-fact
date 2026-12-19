import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import {
  context,
  createServer,
  getServerPort,
  reddit,
  redis,
} from '@devvit/web/server';
import type {
  DailyPuzzle,
  PlayerProgress,
  ShopItemId,
} from '../shared/types';
import { getUtcDateKey } from '../shared/game/seed';
import { generateDailyPuzzle } from '../shared/game/boardGenerator';
import { resolveKeyUnlock } from '../shared/game/factCodex';
import {
  activateInventoryItem,
  buyShopItem,
  createEmptyInventory,
} from '../shared/game/shopEconomy';

const INITIAL_COINS = 120;
const INITIAL_SHOTS = 24;

type RedditThingId = `t1_${string}` | `t3_${string}`;

function isRedditThingId(value: string): value is RedditThingId {
  return value.startsWith('t1_') || value.startsWith('t3_');
}

function normalizeRedditThingId(value: string, defaultPrefix: 't1_' | 't3_'): RedditThingId | null {
  const normalized =
    value.startsWith('t1_') || value.startsWith('t3_')
      ? value
      : `${defaultPrefix}${value}`;
  return isRedditThingId(normalized) ? normalized : null;
}

function getPuzzleRedisKey(dateKey: string): string {
  return `puzzle:${dateKey}`;
}

function getPostLockRedisKey(dateKey: string): string {
  return `daily-post:${dateKey}`;
}

function getPostDateRedisKey(postId: string): string {
  const normalized = normalizeRedditThingId(postId, 't3_') ?? postId;
  return `post-date:${normalized}`;
}

function getScoreThreadRedisKey(postId: string): string {
  return `score-thread:${postId}`;
}

function getPlayerRedisKey(userId: string, dateKey: string): string {
  return `player:${userId}:${dateKey}`;
}

function getPlayerStreakRedisKey(userId: string): string {
  return `streak:${userId}`;
}

async function resolvePostDateKey(postId?: string): Promise<string> {
  if (postId) {
    const key = getPostDateRedisKey(postId);
    const saved = await redis.get(key);
    if (saved) {
      return saved;
    }

    try {
      const normalized = normalizeRedditThingId(postId, 't3_');
      if (normalized && normalized.startsWith('t3_')) {
        const post = await reddit.getPostById(normalized as `t3_${string}`);
        const match = post.title.match(/\((\d{4}-\d{2}-\d{2})\)/);
        if (match?.[1]) {
          await redis.set(key, match[1]);
          return match[1];
        }
      }
    } catch {
      // Fall through to today's UTC date only if title lookup fails
    }
  }

  return getUtcDateKey();
}

function createDefaultProgress(dateKey: string, streakDays: number): PlayerProgress {
  return {
    dateKey,
    coins: INITIAL_COINS,
    score: 0,
    shotsRemaining: INITIAL_SHOTS,
    streakDays,
    unlockedFactIds: [],
    setBonusClaimed: false,
    inventory: createEmptyInventory(),
    activeWildCharge: false,
    activeBombCharge: false,
    activeSightShots: 0,
  };
}

async function ensureDailyPuzzle(dateKey: string): Promise<DailyPuzzle> {
  const puzzleKey = getPuzzleRedisKey(dateKey);
  const raw = await redis.get(puzzleKey);
  if (raw) {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'object' && parsed !== null && 'dateKey' in parsed) {
      const candidate = parsed as DailyPuzzle;
      if (candidate.dateKey === dateKey && Array.isArray(candidate.cells)) {
        return candidate;
      }
    }
  }

  const puzzle = generateDailyPuzzle(dateKey);
  await redis.set(puzzleKey, JSON.stringify(puzzle));
  return puzzle;
}

async function approvePostSafely(postId: string): Promise<void> {
  const normalizedId = normalizeRedditThingId(postId, 't3_');
  if (!normalizedId) {
    return;
  }

  try {
    await reddit.approve(normalizedId);
  } catch {
    // Ignore if app/actor lacks mod approval permissions in the target subreddit
  }
}

async function ensureScoreParentComment(postId: string): Promise<RedditThingId> {
  const normalizedPostId = normalizeRedditThingId(postId, 't3_');
  if (!normalizedPostId) {
    throw new Error('Invalid post ID for scoreboard thread.');
  }

  const redisKey = getScoreThreadRedisKey(normalizedPostId);
  const existing = await redis.get(redisKey);
  if (existing && existing.startsWith('t1_')) {
    return existing as RedditThingId;
  }

  const parentComment = await reddit.submitComment({
    id: normalizedPostId,
    text: '🏆 **Daily Scoreboard & Runs** — Reply with your Shoot-a-Fact score below!',
  });

  try {
    await parentComment.distinguish(true);
  } catch {
    // Ignore if app lacks mod sticky permissions in a test sub
  }

  const normalizedCommentId = normalizeRedditThingId(parentComment.id, 't1_');
  if (!normalizedCommentId || !normalizedCommentId.startsWith('t1_')) {
    throw new Error('Failed to initialize stickied score thread.');
  }

  await redis.set(redisKey, normalizedCommentId);
  return normalizedCommentId;
}

async function ensureDailyRedditPost(dateKey: string): Promise<{ created: boolean; postId?: string }> {
  const lockKey = getPostLockRedisKey(dateKey);
  const existingPostId = await redis.get(lockKey);
  if (existingPostId) {
    return { created: false, postId: existingPostId };
  }

  const acquired = await redis.hSetNX('daily-post-locks', dateKey, String(Date.now()));
  const recheckPostId = await redis.get(lockKey);
  if (recheckPostId) {
    return { created: false, postId: recheckPostId };
  }

  if (acquired !== 1) {
    return { created: false };
  }

  const puzzle = await ensureDailyPuzzle(dateKey);
  const subredditName = context.subredditName;

  if (!subredditName) {
    return { created: false };
  }

  const post = await reddit.submitCustomPost({
    subredditName,
    title: `Shoot-a-Fact Daily (${dateKey}) — ${puzzle.themeTitle}`,
    entry: 'default',
  });

  await approvePostSafely(post.id);
  try {
    await ensureScoreParentComment(post.id);
  } catch {
    // Will retry lazily if a player shares a score later
  }
  await redis.set(lockKey, post.id);
  await redis.set(getPostDateRedisKey(post.id), dateKey);
  return { created: true, postId: post.id };
}

async function computePlayerStreak(userId: string, todayKey: string): Promise<number> {
  const streakKey = getPlayerStreakRedisKey(userId);
  const raw = await redis.get(streakKey);

  if (!raw) {
    await redis.set(streakKey, JSON.stringify({ lastDate: todayKey, streak: 1 }));
    return 1;
  }

  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== 'object' || parsed === null) {
    await redis.set(streakKey, JSON.stringify({ lastDate: todayKey, streak: 1 }));
    return 1;
  }

  const record = parsed as { lastDate?: string; streak?: number };
  const lastDate = typeof record.lastDate === 'string' ? record.lastDate : todayKey;
  const currentStreak = typeof record.streak === 'number' && record.streak > 0 ? record.streak : 1;

  if (lastDate === todayKey) {
    return currentStreak;
  }

  const yesterdayDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const yesterdayKey = getUtcDateKey(yesterdayDate);
  const nextStreak = lastDate === yesterdayKey ? currentStreak + 1 : 1;

  await redis.set(streakKey, JSON.stringify({ lastDate: todayKey, streak: nextStreak }));
  return nextStreak;
}

async function loadOrInitPlayerProgress(userId: string, dateKey: string): Promise<PlayerProgress> {
  const playerKey = getPlayerRedisKey(userId, dateKey);
  const raw = await redis.get(playerKey);

  if (raw) {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'object' && parsed !== null && 'dateKey' in parsed) {
      const existing = parsed as PlayerProgress;
      const normalizedShots =
        typeof existing.shotsRemaining === 'number' && existing.shotsRemaining > 0
          ? existing.shotsRemaining
          : INITIAL_SHOTS;

      const normalized: PlayerProgress = {
        ...existing,
        dateKey,
        coins:
          typeof existing.coins === 'number' && Number.isFinite(existing.coins)
            ? Math.max(0, Math.floor(existing.coins))
            : INITIAL_COINS,
        shotsRemaining: normalizedShots,
        inventory: {
          ...createEmptyInventory(),
          ...existing.inventory,
        },
      };

      if (normalized.shotsRemaining !== existing.shotsRemaining) {
        await redis.set(playerKey, JSON.stringify(normalized));
      }

      return normalized;
    }
  }

  const streakDays = await computePlayerStreak(userId, getUtcDateKey());
  const fresh = createDefaultProgress(dateKey, streakDays);
  await redis.set(playerKey, JSON.stringify(fresh));
  return fresh;
}

const app = new Hono();
const internal = new Hono();

app.get('/api/game/state', async (c) => {
  try {
    const dateKey = await resolvePostDateKey(context.postId);
    const userId = context.userId ?? 'anonymous-player';
    const puzzle = await ensureDailyPuzzle(dateKey);
    const progress = await loadOrInitPlayerProgress(userId, dateKey);

    let postUrl: string | undefined;
    if (context.postId) {
      try {
        const post = await reddit.getPostById(context.postId);
        postUrl = post.url || post.permalink;
      } catch {
        const cleanId = context.postId.replace(/^t3_/, '');
        postUrl = context.subredditName
          ? `https://www.reddit.com/r/${context.subredditName}/comments/${cleanId}`
          : `https://www.reddit.com/comments/${cleanId}`;
      }
    }

    return c.json({ ok: true, puzzle, progress, postUrl });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load game state.';
    return c.json({ ok: false, error: message }, 500);
  }
});

app.post('/api/game/key-hit', async (c) => {
  try {
    const body: unknown = await c.req.json();
    if (typeof body !== 'object' || body === null) {
      return c.json({ ok: false, error: 'Invalid request payload.' }, 400);
    }

    const { factId, bonusCoins } = body as { factId?: unknown; bonusCoins?: unknown };
    const safeFactId = typeof factId === 'string' ? factId : undefined;
    const safeBonusCoins =
      typeof bonusCoins === 'number' && Number.isFinite(bonusCoins) && bonusCoins >= 0
        ? Math.min(Math.floor(bonusCoins), 200)
        : 0;

    const dateKey = await resolvePostDateKey(context.postId);
    const userId = context.userId ?? 'anonymous-player';
    const puzzle = await ensureDailyPuzzle(dateKey);
    const current = await loadOrInitPlayerProgress(userId, dateKey);

    const resolution = resolveKeyUnlock({
      factId: safeFactId,
      facts: puzzle.facts,
      unlockedFactIds: current.unlockedFactIds,
      setBonusClaimed: current.setBonusClaimed,
      setCompletionBonus: puzzle.setCompletionBonus,
      streakDays: current.streakDays,
    });

    const updatedProgress: PlayerProgress = {
      ...current,
      coins: current.coins + resolution.coinsAwarded + safeBonusCoins,
      score: current.score + resolution.coinsAwarded * 10 + safeBonusCoins * 5,
      unlockedFactIds: resolution.updatedUnlockedFactIds,
      setBonusClaimed: resolution.updatedSetBonusClaimed,
    };

    await redis.set(getPlayerRedisKey(userId, dateKey), JSON.stringify(updatedProgress));

    return c.json({
      ok: true,
      progress: updatedProgress,
      resolution,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to resolve key unlock.';
    return c.json({ ok: false, error: message }, 500);
  }
});

app.post('/api/game/shop/buy', async (c) => {
  try {
    const body: unknown = await c.req.json();
    if (typeof body !== 'object' || body === null) {
      return c.json({ ok: false, error: 'Invalid request payload.' }, 400);
    }

    const { itemId } = body as { itemId?: unknown };
    if (
      itemId !== 'wild-bubble' &&
      itemId !== 'cluster-bomb' &&
      itemId !== 'extra-shots'
    ) {
      return c.json({ ok: false, error: 'Invalid shop item.' }, 400);
    }

    const dateKey = await resolvePostDateKey(context.postId);
    const userId = context.userId ?? 'anonymous-player';
    const current = await loadOrInitPlayerProgress(userId, dateKey);
    const result = buyShopItem(current, itemId as ShopItemId);

    if (!result.ok) {
      return c.json({ ok: false, error: result.reason }, 400);
    }

    await redis.set(getPlayerRedisKey(userId, dateKey), JSON.stringify(result.progress));
    return c.json({ ok: true, progress: result.progress });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to complete purchase.';
    return c.json({ ok: false, error: message }, 500);
  }
});

app.post('/api/game/shop/activate', async (c) => {
  try {
    const body: unknown = await c.req.json();
    if (typeof body !== 'object' || body === null) {
      return c.json({ ok: false, error: 'Invalid request payload.' }, 400);
    }

    const { itemId } = body as { itemId?: unknown };
    if (itemId !== 'wild-bubble' && itemId !== 'cluster-bomb') {
      return c.json({ ok: false, error: 'Item cannot be manually activated.' }, 400);
    }

    const dateKey = await resolvePostDateKey(context.postId);
    const userId = context.userId ?? 'anonymous-player';
    const current = await loadOrInitPlayerProgress(userId, dateKey);
    const result = activateInventoryItem(current, itemId);

    if (!result.ok) {
      return c.json({ ok: false, error: result.reason }, 400);
    }

    await redis.set(getPlayerRedisKey(userId, dateKey), JSON.stringify(result.progress));
    return c.json({ ok: true, progress: result.progress });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to activate item.';
    return c.json({ ok: false, error: message }, 500);
  }
});

app.post('/api/game/shot-update', async (c) => {
  try {
    const body: unknown = await c.req.json();
    if (typeof body !== 'object' || body === null) {
      return c.json({ ok: false, error: 'Invalid request payload.' }, 400);
    }

    const {
      scoreDelta,
      shotsDelta,
      coinsDelta,
      consumeWild,
      consumeBomb,
      decrementSight,
    } = body as {
      scoreDelta?: unknown;
      shotsDelta?: unknown;
      coinsDelta?: unknown;
      consumeWild?: unknown;
      consumeBomb?: unknown;
      decrementSight?: unknown;
    };

    const dateKey = await resolvePostDateKey(context.postId);
    const userId = context.userId ?? 'anonymous-player';
    const current = await loadOrInitPlayerProgress(userId, dateKey);

    const safeScoreDelta =
      typeof scoreDelta === 'number' && Number.isFinite(scoreDelta) ? Math.max(0, Math.floor(scoreDelta)) : 0;
    const safeShotsDelta =
      typeof shotsDelta === 'number' && Number.isFinite(shotsDelta) ? Math.floor(shotsDelta) : 0;
    const safeCoinsDelta =
      typeof coinsDelta === 'number' && Number.isFinite(coinsDelta)
        ? Math.max(0, Math.min(Math.floor(coinsDelta), 100))
        : 0;

    const updated: PlayerProgress = {
      ...current,
      score: current.score + safeScoreDelta,
      coins: current.coins + safeCoinsDelta,
      shotsRemaining: Math.max(0, current.shotsRemaining + safeShotsDelta),
      activeWildCharge: consumeWild === true ? false : current.activeWildCharge,
      activeBombCharge: consumeBomb === true ? false : current.activeBombCharge,
      activeSightShots:
        decrementSight === true ? Math.max(0, current.activeSightShots - 1) : current.activeSightShots,
    };

    await redis.set(getPlayerRedisKey(userId, dateKey), JSON.stringify(updated));
    return c.json({ ok: true, progress: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to update shot state.';
    return c.json({ ok: false, error: message }, 500);
  }
});

app.post('/api/share/reddit', async (c) => {
  try {
    const postId = context.postId;
    if (!postId) {
      return c.json(
        { ok: false, error: 'Open this game inside a Reddit post to share your score.' },
        400,
      );
    }

    const body: unknown = await c.req.json();
    if (typeof body !== 'object' || body === null) {
      return c.json({ ok: false, error: 'Invalid share payload.' }, 400);
    }

    const { confirmed, dateKey, themeTitle, outcome, scoreDelta, coinsDelta, factTitle } = body as {
      confirmed?: unknown;
      dateKey?: unknown;
      themeTitle?: unknown;
      outcome?: unknown;
      scoreDelta?: unknown;
      coinsDelta?: unknown;
      factTitle?: unknown;
    };

    if (confirmed !== true) {
      return c.json(
        { ok: false, error: 'Explicit confirmation is required before posting a score reply.' },
        400,
      );
    }

    const safeDateKey =
      typeof dateKey === 'string' && dateKey.trim()
        ? dateKey.trim().slice(0, 32)
        : await resolvePostDateKey(postId);
    const safeTheme =
      typeof themeTitle === 'string' && themeTitle.trim()
        ? themeTitle.trim().slice(0, 80)
        : 'Daily Board';
    const isWin = outcome === 'won';
    const safeScore =
      typeof scoreDelta === 'number' && Number.isFinite(scoreDelta)
        ? Math.max(0, Math.floor(scoreDelta))
        : 0;
    const safeCoins =
      typeof coinsDelta === 'number' && Number.isFinite(coinsDelta)
        ? Math.max(0, Math.floor(coinsDelta))
        : 0;
    const safeFactTitle =
      typeof factTitle === 'string' && factTitle.trim()
        ? factTitle.trim().slice(0, 120)
        : null;

    const headline = isWin
      ? `**Cleared ${safeTheme} (${safeDateKey}) in Shoot-a-Fact**`
      : `**Played ${safeTheme} (${safeDateKey}) in Shoot-a-Fact**`;

    const lines = [
      headline,
      `Score: **+${safeScore}** · Coins earned: **+${safeCoins}**`,
      ...(isWin && safeFactTitle ? [`Unlocked fact: *${safeFactTitle}*`] : []),
    ];

    const parentCommentId = await ensureScoreParentComment(postId);

    await reddit.submitComment({
      id: parentCommentId,
      text: lines.join('\n\n'),
      runAs: 'USER',
    });

    return c.json({
      ok: true,
      message: 'Posted your score reply under the pinned scoreboard comment.',
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to post score reply as your Reddit account.';
    return c.json({ ok: false, error: message }, 500);
  }
});

internal.post('/scheduler/daily-post', async (c) => {
  try {
    const dateKey = getUtcDateKey();
    const result = await ensureDailyRedditPost(dateKey);
    return c.json({ ok: true, dateKey, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Scheduler daily-post failed.';
    return c.json({ ok: false, error: message }, 500);
  }
});

internal.post('/menu/post-create', async (c) => {
  try {
    const dateKey = getUtcDateKey();
    const puzzle = await ensureDailyPuzzle(dateKey);
    const subredditName = context.subredditName;
    if (!subredditName) {
      return c.json({ navigateTo: undefined, showToast: 'Subreddit context missing.' });
    }
    const post = await reddit.submitCustomPost({
      subredditName,
      title: `Shoot-a-Fact Daily (${dateKey}) — ${puzzle.themeTitle}`,
      entry: 'default',
    });
    await approvePostSafely(post.id);
    try {
      await ensureScoreParentComment(post.id);
    } catch {
      // Will retry lazily if a player shares a score later
    }
    await redis.set(getPostLockRedisKey(dateKey), post.id);
    await redis.set(getPostDateRedisKey(post.id), dateKey);
    return c.json({
      showToast: `Created daily post for ${dateKey}`,
      navigateTo: post.url,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create post.';
    return c.json({ showToast: message });
  }
});

internal.post('/triggers/on-app-install', async (c) => {
  try {
    const dateKey = getUtcDateKey();
    await ensureDailyPuzzle(dateKey);
    await ensureDailyRedditPost(dateKey);
    return c.json({ status: 'ok' });
  } catch {
    return c.json({ status: 'ok' });
  }
});

app.route('/internal', internal);

serve({
  fetch: app.fetch,
  createServer,
  port: getServerPort(),
});