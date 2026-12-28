# Campus Poker

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Status: On Hold](https://img.shields.io/badge/Status-On%20Hold-orange.svg)](#project-status)
[![Expo](https://img.shields.io/badge/Expo-~58.1.5-000020.svg?logo=expo)](https://expo.dev)
[![React Native](https://img.shields.io/badge/React%20Native-0.88.2-61DAFB.svg?logo=react)](https://reactnative.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-~6.0.3-3178C6.svg?logo=typescript)](https://www.typescriptlang.org)
[![Supabase](https://img.shields.io/badge/Supabase%20JS-^2.121.0-3FCF8E.svg?logo=supabase)](https://supabase.com)

A DIY "Hustler Casino Live" for college dorm poker nights: a table camera, QR-based private hole cards, AI video vision that logs the hand, and university Spaces. Built with Expo (React Native + Web) and Supabase.

## Project Status

> **On hold / work in progress.** Campus Poker was actively in the works and got paused because I (Daksh) got busy. I'm open-sourcing it as-is so anyone who's interested can explore it, learn from it, or fork it and take it further. It isn't actively maintained, and issues or pull requests may not get a response.

## Overview

Campus Poker is a dark-mode, Apple Human Interface Guidelines (iOS HIG) style app with three tabs:

- **Play**: host a Casual Game or a Tourney (with a blind timer), record or upload a table clip with **Table Cam**, and end the hand to reveal the winner.
- **Spaces**: browse your campus feed of logged hands and Broadcast Clips, and RSVP to open public games and tourneys.
- **You**: your profile, verified campus badge, and a replayable guide.

Without a `.env`, the app runs in **Local Demo mode** with seeded data and offline video playback, so you can try it with no backend.

## What's Built

- **Table Cam + QR private hole cards.** The host shows a table QR code. Friends scan it on their own phones and lock in their 2 private hole cards, which stay hidden until showdown.
- **Texas Hold'em hand evaluator.** Ranks all 10 hand categories, handles wheel straights, kickers, and split pots, and picks the winner from the locked hole cards plus the board.
- **Broadcast Clip.** Plays the table video full-bleed in a 9:16 frame, with the revealed hole cards, board, winner, and action log overlaid like a poker broadcast HUD.
- **Verified `.edu` campus accounts.** Sign in with a 6-digit code sent to a university email (`@ucla.edu`, `@g.ucla.edu`, `@usc.edu`, `@berkeley.edu`, `@stanford.edu`, and their subdomains) to get a verified campus checkmark and authenticated Live Sync. Guest mode works without signing in.
- **Supabase backend.** Postgres tables with Row Level Security, Realtime sync for table sessions and locked hole cards, Supabase Auth for `.edu` email OTP, and a `table-clips` Storage bucket (50 MB limit) for uploaded videos.
- **AI video vision hand logger (`analyze-hand` Edge Function).**
  - With `GEMINI_API_KEY`, Gemini watches the full table clip, video and audio, and pulls out the community board cards, folded players, a pot estimate, a play-by-play action log, and a broadcast summary.
  - With `OPENAI_API_KEY` or `XAI_API_KEY`, the app samples key frames from the clip on-device and sends those for vision analysis instead.
  - With no AI key, the function returns a structured fallback and the host enters the board cards by hand.
  - The host can override anything the AI detected: tap a board card to swap it, or tap a player to toggle Folded / In Hand (including wins by fold).

## What Was Still In Progress

- Live testing on campus with real table clips, and tuning how accurately the vision model reads cards.
- Custom SMTP (for example Resend) so `.edu` OTP emails can be sent at scale. Supabase's built-in mailer is rate-limited.
- Native push notifications for table invites and hand results.
- Fuller tournament support, such as brackets and multi-table tracking.
- Removing or updating leftover v2 Edge Functions (`count-chips`, `parse-highlight`) and the v1 tables from the earlier chip-counter / highlights concept.

## Packages & Versions

Versions are the ranges declared in [`package.json`](package.json).

### Dependencies

| Package | Version | Role |
| --- | --- | --- |
| `expo` | `~58.1.5` | Expo SDK, app runtime and dev tooling |
| `react` | `19.3.0` | UI library |
| `react-native` | `0.88.2` | Native iOS / Android rendering |
| `react-dom` | `19.3.0` | Web rendering |
| `react-native-web` | `^0.21.4` | Runs React Native components in the browser |
| `@supabase/supabase-js` | `^2.121.0` | Supabase client: Auth, Postgres, Realtime, Storage, Edge Function calls |
| `expo-video` | `~58.0.14` | Table clip recording playback and Broadcast Clip video |
| `expo-video-thumbnails` | `~58.0.3` | Samples frames from clips for the OpenAI / xAI vision fallback |
| `expo-image-picker` | `~58.0.10` | Record or pick a table video |
| `expo-image-manipulator` | `~58.0.16` | Resizes sampled frames before upload |
| `expo-file-system` | `~58.0.18` | Reads local video and frame files |
| `qrcode` | `^1.5.4` | Generates the table QR code |
| `react-native-svg` | `15.16.0` | Renders the QR code and vector graphics |
| `expo-clipboard` | `~58.0.4` | Copies invite links / codes |
| `@react-native-async-storage/async-storage` | `2.2.0` | Local persistence and Supabase auth session storage |
| `react-native-safe-area-context` | `~5.11.1` | Safe-area insets |
| `@expo/vector-icons` | `^15.0.2` | Tab bar and UI icons |
| `expo-status-bar` | `~58.0.6` | Status bar styling |
| `react-native-url-polyfill` | `^4.0.0` | URL polyfill required by supabase-js on React Native |

### Dev Dependencies

| Package | Version | Role |
| --- | --- | --- |
| `typescript` | `~6.0.3` | Type checking |
| `vitest` | `^5.1.2` | Unit tests |
| `@types/react` | `~19.3.0` | React type definitions |
| `@types/qrcode` | `^1.5.6` | qrcode type definitions |

### Backend Stack

| Service | Role |
| --- | --- |
| Supabase Postgres | Sessions, players, table hands, locked hole cards, and profiles (`supabase/migrations/`) |
| Supabase Realtime | Live sync of table sessions and QR hole-card locks |
| Supabase Auth | `.edu` email OTP sign-in, with a trigger that creates a campus profile |
| Supabase Storage | `table-clips` bucket for uploaded table videos |
| Supabase Edge Functions (Deno) | `analyze-hand` (AI video vision + commentary); `count-chips` and `parse-highlight` are left over from v2 |

## Milestones & Commit History

All feature work was committed directly to `main`. There were no earlier pull requests; the open-source release is the first one.

| Commit | Date | Milestone |
| --- | --- | --- |
| [`89566c4`](https://github.com/DuckyMaster546/campus-poker/commit/89566c4) | 2026-12-26 | **v1**: cross-platform Expo app (Campus, Game, and Host screens, highlights, recap cards, settlement, tournament clock) |
| [`51a4e49`](https://github.com/DuckyMaster546/campus-poker/commit/51a4e49) | 2026-12-26 | **v2**: Supabase Realtime QR table join, voice highlights + Reels HUD, and photo chip counter |
| [`34187cc`](https://github.com/DuckyMaster546/campus-poker/commit/34187cc) | 2026-12-26 | **Onboarding**: first-launch tutorial, replayable Guide, and per-tab quick tips |
| [`c6739a8`](https://github.com/DuckyMaster546/campus-poker/commit/c6739a8) | 2026-12-26 | **Table Cam pivot**: simplified to a 3-tab app (Play, Spaces, You) built around Table Cam + QR private cards, plus the Hold'em evaluator |
| [`8f23587`](https://github.com/DuckyMaster546/campus-poker/commit/8f23587) | 2026-12-26 | **Apple HIG redesign**: dark-mode iOS look across every screen |
| [`98d1944`](https://github.com/DuckyMaster546/campus-poker/commit/98d1944) | 2026-12-26 | **`.edu` auth & video playback**: campus email sign-in, authenticated live sync, `table-clips` Storage, and Broadcast Clip HUD playback |
| [`ef4c0f0`](https://github.com/DuckyMaster546/campus-poker/commit/ef4c0f0) | 2026-12-26 | **AI video vision**: Gemini video + audio analysis, frame fallbacks for OpenAI / xAI, and host override UI |
| `v0.4.0` | 2026-12-27 | **Open-source release**: MIT license, this README, package metadata, and the repo made public |

## Taking Over / Forking This Project

If you want to pick up Campus Poker and run it as your own app, here is the full handoff checklist:

### Prerequisites
- **Node.js `>= 22.13`** (required by Expo SDK 58)
- **Expo Go** on iOS/Android, or **Xcode** / **Android Studio** for simulators
- A free **[Supabase](https://supabase.com)** project (only needed for Live Mode, `.edu` auth, and cloud video uploads)
- *(Optional)* A **[Google AI Studio](https://aistudio.google.com/apikey)** `GEMINI_API_KEY` (recommended for native video + audio analysis), or an `OPENAI_API_KEY` / `XAI_API_KEY`

### 1. Fork, clone, and run locally (Demo Mode)
```bash
git clone https://github.com/<your-username>/campus-poker.git
cd campus-poker
npm install
npx expo start
```
Press `i` for iOS Simulator, `a` for Android, `w` for web, or scan the QR code with Expo Go. Without `.env`, the app runs offline in **Local Demo mode** with seeded tables and local clip playback.

### 2. Wire up your own Supabase backend (Live Mode)
1. Create a new project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Copy `.env.example` to `.env` and paste your **Project URL** and **anon / publishable key** (from **Project Settings → API**):
   ```bash
   cp .env.example .env
   ```
   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-publishable-or-anon-key
   ```
3. Apply the three SQL migrations in `supabase/migrations/` in order (either via the Supabase SQL Editor or `supabase db push` after `supabase link --project-ref <your-ref>`):
   - `001_campus_poker.sql` — `sessions`, `session_players`, `highlights`, `invites` + Realtime + RLS
   - `002_table_cam_hands.sql` — `table_hands`, `hand_hole_cards` + Realtime + RLS
   - `003_auth_profiles_and_storage.sql` — `public.profiles`, the `.edu` auto-profile trigger, and the `table-clips` 50 MB Storage bucket
4. Deploy the AI video vision Edge Function and set your AI key in Supabase Secrets (never put AI keys in `.env`):
   ```bash
   supabase functions deploy analyze-hand --no-verify-jwt
   supabase secrets set GEMINI_API_KEY=your-key-here
   ```
   *(Or set `OPENAI_API_KEY` / `XAI_API_KEY` instead—the app will automatically sample video frames on-device.)*
5. **Email OTP (`.edu` sign-in):** Email auth is enabled by default in Supabase, but the built-in mailer is rate-limited to a few emails/hour. Before launching to a campus, connect a custom SMTP provider (like Resend or Postmark) under **Authentication → SMTP Settings**.

### 3. Where to customize the codebase
- **Add more universities / `.edu` domains:** `src/lib/eduDomain.ts` and the domain mapping in `supabase/migrations/003_auth_profiles_and_storage.sql`
- **Tune AI vision prompts & models:** `supabase/functions/analyze-hand/index.ts`
- **Core screens & app state:** `src/screens/` (`PlayScreen.tsx`, `SpacesScreen.tsx`, `ProfileScreen.tsx`) and `src/state/AppStateContext.tsx`
- **Hand evaluation & vision parsing:** `src/lib/pokerEvaluator.ts`, `src/lib/visionParser.ts`, and unit tests in `src/lib/__tests__/`
- **Legacy v2 cleanup:** `supabase/functions/count-chips` and `supabase/functions/parse-highlight` are left over from an earlier prototype and can be removed if you don't need them

### 4. Shipping to TestFlight / App Store / Play Store
- Configure [EAS Build](https://docs.expo.dev/build/setup/) (`npx eas-cli build:configure`), update the app name/bundle identifier in `app.json`, and run `eas build --platform ios` or `android`.
- Keep all copy strictly **play-chips / social entertainment** (no real-money buy-ins, cash-outs, or rake) to stay within App Store / Play Store guidelines.

### Verification commands
```bash
npm run typecheck
npm test
```

## License

[MIT](LICENSE) © 2026 Daksh Jain
