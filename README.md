# ♠️ Campus Poker (v1)

A casual, play-chips college poker companion built with **React Native + Expo (TypeScript)** for iOS, Android, and Web. Designed for dorm tables, campus poker clubs (starting with UCLA), and shareable post-game banter — strictly play-chips & friendly social ledger (no real-money processing or rake).

## Features in v1

1. **Live Session Ledger & Minimal Settlement (`Game` tab)**
   - Create sessions with campus tag, location, `Play Chips` or `Friendly Ledger` mode, and default buy-in.
   - Add/remove players, tap `+ Rebuy` / `−1`, and tap any player's **Final Stack** to cash out.
   - Real-time chip-balance indicator (flags exact surplus or deficit).
   - **Greedy minimum-transfer settlement calculator** (`src/lib/settlement.ts`) with one-tap Copy & Native Share formatted for group chats.
2. **Fun Highlight Logger**
   - Log `Crazy Hand`, `Bad Beat`, `Insane Bluff`, or `Table Quote` moments with a visual 2-card hole-card picker (e.g. `7♣ 2♦`), player picker, optional pot size, and caption.
   - Highlights save to the session and immediately post to the Campus Feed.
3. **9:16 Shareable Post-Game Recap Card**
   - Vertical "Spotify Wrapped / Strava for Poker Night" card showing campus pill, **Biggest Heater**, **ATM Award**, **Top Highlight** (with card badges), and table standings.
   - Includes native `Share.share`, copyable recap text, and a **Screenshot Mode** toggle that hides UI chrome for clean 9:16 Snap/IG Story screenshots.
4. **Host Game & Dorm Tournament Mode (`Host` tab)**
   - **Partiful-style Game Invite Creator** with seat capacity bar, live RSVP / Waitlist toggle, quick-add friends, and one-tap shareable invite text.
   - **Dorm Tournament Blind Timer** with live countdown clock, play/pause/skip/reset, editable blind structure (SB/BB/Ante/Duration), knockout & re-entry tracker, and auto-calculated average stack.
5. **University Spaces & Campus Hub (`Campus` tab)**
   - Pre-seeded with **UCLA** (default), **USC**, **UC Berkeley**, and **Stanford**.
   - **UCLA vs. USC Rivalry Cup** tracker, dynamic campus leaderboards (**Biggest Heater**, **ATM Award**, **Most Highlights**), and Campus Feed with persisted `🔥 / 💀 / 🤡` reactions.
   - Local persistence via `@react-native-async-storage/async-storage` + one-tap **Reset Demo Data**.

---

## Quick Start (Mac / iPhone / Xcode / Web)

### 1. Clone & Install
```bash
git clone https://github.com/DuckyMaster546/campus-poker.git
cd campus-poker
npm install
```

### 2. Run on iPhone Immediately (Expo Go — fastest)
```bash
npx expo start
```
Scan the QR code with the iOS Camera app (with **Expo Go** installed from the App Store).

### 3. Open & Run in Xcode / iOS Simulator
```bash
# Option A: Build & launch directly in iOS Simulator
npx expo run:ios

# Option B: Generate the native Xcode workspace and open it in Xcode
npx expo prebuild --platform ios
open ios/*.xcworkspace
```

### 4. Preview in Browser (Expo Web)
```bash
npx expo start --web
```

---

## Tests & Verification
```bash
npm test          # Vitest unit tests for settlement, awards & tournament logic
npm run typecheck # TypeScript strict check (tsc --noEmit)
npm run export:web # Production Expo Web bundle check
```
