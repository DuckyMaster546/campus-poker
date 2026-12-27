# Campus Poker — Table Cam & Private QR Hole Cards

A dead-simple, camera-first social poker companion for college dorms (**$0 DIY Hustler Casino Live**). Strictly play-chips / social entertainment — no real-money gambling.

## How It Works
1. **Prop one phone to film the table** (**Play -> Host Game / Tourney**) and show the QR code.
2. **Friends scan the QR / enter the 6-char code** (**Play -> Join with QR / Code**) with their **University Tag** (`UCLA`, `USC`, `UC Berkeley`, `Stanford`) and tap their **2 private hole cards** (hidden until the hand ends).
3. **End Hand & Reveal Winner:** Confirm or AI auto-detect the 5 board cards -> the real Texas Hold'em hand evaluator unlocks everyone's cards, declares who won, logs the hand to the University Space, and creates a **9:16 Broadcast Clip Card** ready for Instagram Reels and Snap Stories.

## 3 Clean Tabs
- **Play:** Host a **Casual Game** or **Tourney** (with a compact live blind timer inside the Table Cam) or Join any live table via QR/code.
- **Spaces:** Browse **University Spaces** (logged games, tourneys, and revealed hand clips per campus) and **Public Games** (open games & tourneys to join or RSVP).
- **You:** Your Name, editable University Tag, Games/Wins/Clips stats, logged hands, and Replay Intro / Reset Demo Data.

## Quick Start
```bash
npm install
npx expo start
```
Press `i` for Xcode iOS Simulator, `w` for web, or scan the QR code with Expo Go.

### Optional Live Supabase Sync
Copy `.env.example` to `.env` and add your `campus-poker` Supabase project's `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
- Migrations: `supabase/migrations/001_campus_poker.sql`, `supabase/migrations/002_table_cam_hands.sql`
- Edge Function: `supabase/functions/analyze-hand/index.ts` (optional `XAI_API_KEY` or `OPENAI_API_KEY` secret for LLM broadcast commentary; instant structured fallback otherwise).

## Scripts
```bash
npm run typecheck   # TypeScript check
npm test            # Vitest unit tests (Texas Hold'em evaluator + tournament clock)
npm run export:web  # Expo web production bundle
```
