# Shoot-a-Fact

**Shoot-a-Fact** is a daily bubble-shooter trivia puzzle built for Reddit communities using Devvit Web. Every UTC day generates a shared themed board where players clear color-matched clusters, unlock hidden fact keys, and earn coins for power-ups.

---

## Gameplay Overview

- **Daily Seeded Boards:** All players in a subreddit play the same daily puzzle generated from the current UTC date (`YYYY-MM-DD`).
- **Aim & Clear:** Aim and shoot colored bubbles to match 3 or more of the same color. Disconnected clusters drop for bonus points and coins.
- **Fact Codex & Keys:** Popping bubbles around special key cells unlocks curated facts in the **Fact Drawer** and awards coin bonuses.
- **In-Game Shop & Power-Ups:** Spend earned coins on **Wild Bubble**, **Cluster Bomb**, and **Extra Shots (+5)** to rescue tight runs or clear stubborn clusters.
- **Streaks & Score Sharing:** Returning on consecutive UTC days builds a daily streak. At the end of a round, players can preview and explicitly confirm posting their score as a reply under the post's stickied scoreboard comment.

---

## Automated Daily Post Scheduler

Shoot-a-Fact automatically manages daily puzzle threads via `devvit.json`:

- **Scheduled Task (`daily-puzzle-post`):** Runs daily at `00:01 UTC` (`1 0 * * *`) via `/internal/scheduler/daily-post`.
- **Duplicate Protection:** Uses a Redis lock (`daily-post:<YYYY-MM-DD>`) so only one daily post is created per UTC day.
- **Auto-Approval & Scoreboard Thread:** Newly created posts are automatically approved (when the app has moderator post permissions) and initialized with a single stickied parent comment for player score replies.

---

## Configuration & Permissions (`devvit.json`)

- **`permissions.redis` (`true`):** Stores daily puzzles, player progress, inventories, daily streaks, post locks, and the stickied scoreboard comment ID per post.
- **`permissions.reddit` (`true`):** Allows the app to submit daily custom posts, approve its own scheduled posts, create the stickied scoreboard parent comment, and post user-confirmed score replies (`runAs: 'USER'`).
- **Entrypoints:**
  - `default` (`splash.html`, inline): Interactive post card preview in the feed.
  - `game` (`game.html`): Full playable puzzle interface.

---

## Usage Instructions

### For Subreddit Moderators
1. Install **Shoot-a-Fact** on your subreddit and ensure the app account has **Posts & Comments** moderator permissions so daily posts can be approved and the scoreboard comment stickied.
2. Upon installation (`onAppInstall`), today's daily puzzle post is created automatically. Subsequent puzzles post daily at `00:01 UTC`.
3. To manually post the current day's puzzle at any time, open the subreddit moderator menu and select **Create a new post**.

### For Players
1. Open today's **Shoot-a-Fact Daily** post in the subreddit and click **Play**.
2. Aim with your mouse or touch input and release to fire bubbles, unlock all hidden facts before running out of shots, and visit the **Shop** if you need extra shots or power-ups.
3. After finishing a board, click **Share Score**, review the comment preview, and click **Confirm & Post** to add your score under your Reddit username in the pinned scoreboard thread.

---

## Local Development

```bash
npm install
npm run build
npx devvit playtest