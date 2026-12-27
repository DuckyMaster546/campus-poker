# Campus Poker

Cross-platform React Native + Expo (TypeScript) social poker ledger, highlight studio, and campus hub for college home games (UCLA default, plus USC, UC Berkeley, and Stanford). Strictly **play-chips & friendly social ledger** — no real-money wagering or processing.

## What's Inside (v2)

- **Game Ledger & Minimal Settlement:** Track buy-ins, quick rebuys, chip balance checks, and minimum-transfer settlements with one-tap copy/share.
- **QR Table Join & Supabase Realtime Sync:** Tap the 6-character table code pill (e.g. `UCL-482`) in any session header to show a scannable QR code (`campuspoker://join/<CODE>`) or join an existing table from another phone so every player can tap their own `+ Rebuy`, enter their own Final Stack, and drop highlights live.
- **Voice / Quick Speak Highlight Capture + Reels HUD:** Dictate or type natural-language poker moments (*"Jake just rivered a straight with 7-2 offsuit for a 400 chip pot"*) to auto-extract player, hand type, hole cards, and pot size—then tap **Reels HUD** on any highlight for a 9:16 poker-broadcast overlay with Screenshot Mode for IG Reels, TikTok, and Snap Stories.
- **Photo Chip-Stack Counter:** Tap **Scan** next to any player's Final Stack to snap or pick a photo of their stack, optionally run Vision AI counting via Supabase Edge Functions, and fine-tune counts in 2 seconds with color-chip steppers (White 1, Red 5, Blue 10, Green 25, Black 100 — all editable).
- **Host & Campus Hubs:** Partiful-style RSVP/waitlist invites, live dorm tournament blind timer + knockout tracker, UCLA vs. USC rivalry board, dynamic fun leaderboards, and a 9:16 Recap Card.

## Quick Start

Requires **Node.js 22.13+**.

```bash
npm install
npx expo start
```

- Press **`i`** for Xcode iOS Simulator, **`w`** for Web preview, or scan the QR code with **Expo Go** on iPhone/Android.
- Runs out of the box in **Local Demo** mode with pre-seeded UCLA data and on-device persistence (`AsyncStorage`).

## Optional: Enable Live Sync (Supabase Postgres + Realtime + Edge Functions)

1. Copy `.env.example` to `.env` (never commit `.env`):

   ```bash
   cp .env.example .env
   ```

2. Fill in your Supabase project URL and publishable/anon key:

   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-or-publishable-key
   ```

3. Database schema & Realtime publication live in `supabase/migrations/001_campus_poker.sql`.
4. Edge Functions live in:
   - `supabase/functions/parse-highlight/index.ts` — parses spoken highlight transcripts (uses `XAI_API_KEY` or `OPENAI_API_KEY` Supabase secret when set, otherwise falls back to structured parsing).
   - `supabase/functions/count-chips/index.ts` — counts chip stack photos by color when `XAI_API_KEY` or `OPENAI_API_KEY` is set as a Supabase secret.

Once `.env` is configured and you restart `npx expo start`, the header badge switches from **Local Demo** to **Live Sync**.

## Scripts

```bash
npm run typecheck   # npx tsc --noEmit
npm test            # vitest run
npm run export:web  # npx expo export --platform web
```
