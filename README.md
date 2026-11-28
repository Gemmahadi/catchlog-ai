# CatchLog AI — Offline-first fishing companion

An offline-first fishing companion for Indonesian anglers, built for the
**#BuildHybridAI 2026** hackathon (Devpost × Google/Firebase).

Log your catches, get a trip summary, and ask a fishing expert — with every
AI call routed visibly through **Firebase AI Logic hybrid inference**:
on-device **Gemini Nano** when it is available, cloud **Gemini Flash** as
automatic fallback or on request.

## What it does

- **Catch log** — add a catch (20 Indonesian freshwater species from the
  MancingCoy fish dex, weight, one of 4 spots, date, notes). List, delete,
  personal-best badges, totals. Everything is stored in `localStorage`;
  no account, no backend.
- **Trip summary (hybrid)** — summarises today's catches + one tip. Uses
  the selected inference mode: Auto (prefer on-device), On-device only,
  or Cloud only.
- **Ask the expert (cloud)** — free-text questions (market prices, best
  next spot/time, local rules), answered by the cloud model with your
  recent catches as context.
- **Visible hybrid routing** — every AI answer carries a badge
  (“On-device · Gemini Nano” or “Cloud · Gemini Flash”) plus a routing-log
  entry saying which model served it, why, and how long it took.
- **Offline indicator** — shows online/offline status; the on-device
  summary keeps working offline when Gemini Nano is available.
- **Seed demo data** — loads 5 sample catches so the AI can be tried
  instantly.

## Hybrid architecture

```
User click ──▶ mode selector ──▶ Firebase AI Logic SDK (@firebase/ai)
                                        │
                     getAI(app, { backend: new GoogleAIBackend() })
                                        │
              getGenerativeModel(ai, { model: "gemini-2.5-flash",
                                       mode: InferenceMode.X })
                                        │
              ┌─────────────────────────┼─────────────────────────┐
              │ PREFER_ON_DEVICE        │ ONLY_ON_DEVICE          │ ONLY_IN_CLOUD
              │ Nano if available,      │ Nano or error           │ Gemini Flash
              │ else cloud fallback     │ (never cloud)           │ (always)
              └─────────────────────────┴─────────────────────────┘
```

- **All AI inference goes through the Firebase AI Logic SDK only.**
  No other model API is called anywhere in the code.
- The app probes on-device availability first
  (`LanguageModel.availability()`, Chrome Prompt API) and records the
  routing decision in the on-screen routing log, so judges can see
  *why* each answer came from Nano or Flash.
- `initializeDeviceModel()` is called on the user's button click (user
  activation, as required) before the first on-device request.
- **Firebase App Check is initialised** (required for AI Logic).
  For local development the App Check debug provider is used via
  `self.FIREBASE_APPCHECK_DEBUG_TOKEN` (see `app-check-debug.js`).

## Run it

No build step. Any static server works:

```bash
cd catchlog-ai
python3 -m http.server 8000
# open http://localhost:8000
```

Requires Chrome 139+ on desktop for on-device inference (Gemini Nano).
On other browsers the app still works — AI calls fall back to cloud.

## Enable AI (fill in your Firebase project)

1. Create a project at https://console.firebase.google.com
2. Go to **AI Services → AI Logic → Get started**, choose the
   **Gemini Developer API**, and complete the setup (this enforces
   App Check automatically).
3. Register a web app and copy its config into `firebase-config.js`,
   replacing every `"FIREBASE_CONFIG_TBD"` value.
4. For local development, get an App Check debug token: run the app,
   copy the token printed in the browser console, register it in
   **App Check → Apps → Manage debug tokens**, and paste it into
   `app-check-debug.js` (replacing the placeholder).
5. For production, replace the placeholder reCAPTCHA v3 site key in
   `app.js` (`initializeAppCheck`) with your own key.

`firebase-config.js` and `app-check-debug.js` are gitignored — real
credentials never belong in the repo. Without a real config the app runs
in offline-only mode: the catch log works fully, and the AI buttons show
a clear “Firebase not configured” state instead of crashing.

## Files

| File | Purpose |
|---|---|
| `index.html` | Single-page UI (English) |
| `app.js` | All logic: catch log + Firebase AI Logic hybrid routing |
| `styles.css` | Mobile-first styles, no external assets |
| `firebase-config.js` | Firebase config — **placeholders only**, gitignored |
| `app-check-debug.js` | App Check debug token — **placeholder only**, gitignored |
| `README.md` | This file |
| `DEMO-SCRIPT.md` | 60-second demo flow for judges |
| `LICENSE` | Apache-2.0 |

## Data sources

Species, spots and length ranges come from the MancingCoy fish dex
(`mancingcoy/src/fish/dex.gd`, GEMMA WORKS). Max weights are realistic
typical values for each species.

## License

Apache-2.0 — Copyright 2026 GEMMA WORKS. See `LICENSE`.
