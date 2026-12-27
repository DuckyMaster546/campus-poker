# Campus Poker

DIY Hustler Casino Live for college dorm poker nights — built with Expo (React Native + Web), Apple Human Interface Guidelines (iOS Dark Mode), and Supabase.

## Features

- **Table Cam + QR Private Hole Cards (`Play`):** Host a Casual Game or Tourney with a blind timer, display a scannable table QR code, and let friends join on their own phone to lock 2 private hole cards (hidden until showdown).
- **Verified `.edu` Campus Accounts:** Sign in with a 6-digit `.edu` email code (`@ucla.edu`, `@g.ucla.edu`, `@usc.edu`, `@berkeley.edu`, `@stanford.edu`, and subdomains) to unlock your verified campus checkmark and authenticated Live Sync. Guest / Local Demo mode works right out of the box without any keys.
- **Real Video Upload + Live Broadcast HUD:** Record or pick a table clip, upload it to Supabase Storage (`table-clips` bucket), and play it back full-bleed inside a 9:16 Broadcast Clip frame with the Hustler-style revealed hole cards HUD overlaid on top.
- **University Spaces & Public Games (`Spaces`):** Browse your campus feed of logged hands and clips, or RSVP and jump into open public games and tourneys.

## Quick Start

```bash
npm install
npx expo start
```

Press **`i`** for iOS Simulator, **`w`** for Web, or scan the QR code with Expo Go.

## Enabling Live Sync, `.edu` Auth & Cloud Video Storage

1. Copy `.env.example` to `.env` (never commit `.env`):
   ```bash
   cp .env.example .env
   ```
2. Open your **Supabase Dashboard -> Project Settings -> API** and paste:
   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY`
3. Apply the SQL migrations in `supabase/migrations/`:
   - `001_campus_poker.sql` — `sessions`, `session_players`, `highlights`, `invites` + Realtime + RLS
   - `002_table_cam_hands.sql` — `table_hands`, `hand_hole_cards` + Realtime + RLS
   - `003_auth_profiles_and_storage.sql` — `public.profiles`, private `.edu` auto-profile trigger, and the `table-clips` Storage bucket (50 MB limit)
4. *(Optional AI Commentary)* In **Supabase Dashboard -> Edge Functions -> Secrets**, set `XAI_API_KEY` or `OPENAI_API_KEY` for the `analyze-hand` Edge Function.

## Scripts

- `npm run typecheck` — TypeScript check (`tsc --noEmit`)
- `npm test` — Vitest unit tests (Texas Hold'em hand evaluator, tournament clock, `.edu` domain resolver)
- `npm run export:web` — Production Expo Web bundle
