# CatchLog AI — 60-second demo script

Goal: show hybrid routing (on-device vs cloud) as early as possible.
Assumes the app is running with a real `firebase-config.js` and a
registered App Check debug token (see README.md).

## 0:00–0:10 — Open + seed
1. Open the app. Point at the header: **Online** pill + **AI: ready** pill.
2. Click **“Seed demo data”**. Five catches appear (Toman, Baung, Wader
   Biru, Gurami Anggrek, Nilem) with a PERSONAL BEST badge on the Toman.

## 0:10–0:30 — Trip summary, Auto mode (the hybrid moment)
3. The inference mode is already on **Auto · prefer on-device**. Say:
   “Auto tries Gemini Nano on this device first, and falls back to the
   cloud by itself.”
4. Click **“✨ Summarise today’s trip”**.
5. Read the badge out loud: **“On-device · Gemini Nano”** (on Chrome
   139+ with Nano downloaded) or **“Cloud · Gemini Flash”** (fallback —
   point at the routing log line that says why).
6. Point at the routing log: mode, reason, milliseconds.

## 0:30–0:45 — Switch modes, show all three
7. Switch the selector to **On-device only** and click the summary again:
   same summary, served by Nano — or a clean error if Nano is absent
   (that error is the correct behaviour for ONLY_ON_DEVICE).
8. Switch to **Cloud only** and click again: badge flips to
   **“Cloud · Gemini Flash”**. Three modes, three visible routings.

## 0:45–0:55 — Ask the expert (cloud)
9. Type: *“What is a 4 kg Toman worth at the market?”*
10. Click **“Ask the expert”**. Answer arrives with the
    **“Cloud · Gemini Flash”** badge and a routing-log entry.

## 0:55–1:00 — Offline + local-first close
11. Add one catch by hand (pick a spot → the species list filters to
    fish found at that spot; weight + date auto-filled with today).
12. Close: “Catches live in localStorage — no account, no backend.
    AI is Firebase AI Logic only, App Check enforced.”

## If Nano is not available on the demo machine
The Auto summary will show the **Cloud · Gemini Flash** badge and the
routing log will say *“Gemini Nano is unavailable here — automatic
fallback to Gemini Flash”*. That is the hybrid fallback working as
designed — narrate it as a feature, not a failure. On-device only mode
will show the clean “unavailable” error card.
