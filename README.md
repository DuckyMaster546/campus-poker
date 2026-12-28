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

## Local Setup

1. Install dependencies:
   ```bash
   git clone https://github.com/DuckyMaster546/campus-poker.git
   cd campus-poker
   npm install
   ```
2. *(Optional, for Live Mode)* Copy the env template and add your Supabase Project URL and anon / publishable key:
   ```bash
   cp .env.example .env
   ```
   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-publishable-or-anon-key
   ```
   Skip this step to run in Local Demo mode.
3. *(Optional, Live Mode)* In your Supabase project, apply the migrations in `supabase/migrations/` in order:
   - `001_campus_poker.sql`: `sessions`, `session_players`, `highlights`, `invites` + Realtime + RLS
   - `002_table_cam_hands.sql`: `table_hands`, `hand_hole_cards` + Realtime + RLS
   - `003_auth_profiles_and_storage.sql`: `public.profiles`, the `.edu` auto-profile trigger, and the `table-clips` Storage bucket

   Then deploy the Edge Function:
   ```bash
   supabase functions deploy analyze-hand
   ```
4. *(Optional, AI vision)* In **Supabase Dashboard → Edge Functions → Secrets**, add `GEMINI_API_KEY` (recommended), or `OPENAI_API_KEY` / `XAI_API_KEY`. Never put these keys in `.env`, because anything there ships inside the app bundle.
5. Start the app:
   ```bash
   npx expo start
   ```
   Press `i` for the iOS Simulator, `a` for Android, `w` for web, or scan the QR code with Expo Go.
6. Check types and run tests:
   ```bash
   npm run typecheck
   npm test
   ```

## License

[MIT](LICENSE) © 2026 Daksh Jain
