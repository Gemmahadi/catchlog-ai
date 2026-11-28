/* CatchLog AI — offline-first fishing companion.
 *
 * ALL AI inference goes through the Firebase AI Logic SDK (@firebase/ai)
 * loaded from the Firebase JS CDN. No other model API is ever called.
 * The catch log itself is fully local (localStorage) and works with no
 * Firebase project at all.
 */

// ---------------------------------------------------------------------------
// Data — species + spots from the MancingCoy fish dex
// (~/workspace/mancingcoy/src/fish/dex.gd). min/max are length in cm;
// maxKg is a realistic typical maximum weight for the species.
// ---------------------------------------------------------------------------
const SPOTS = {
  danau: "Danau Hutan",
  rawa: "Rawa Kabut",
  kanal: "Kanal Kota Tua",
  palung: "Palung Kuil",
};

const FISH = [
  { id: "kepala_timah", name: "Kepala Timah", spots: ["danau"], maxKg: 0.01, minCm: 3, maxCm: 8 },
  { id: "wader_biru", name: "Wader Biru", spots: ["danau", "rawa"], maxKg: 0.03, minCm: 6, maxCm: 14 },
  { id: "rencong", name: "Rencong", spots: ["danau"], maxKg: 0.05, minCm: 8, maxCm: 17 },
  { id: "sinyonya", name: "Sinyonya", spots: ["danau", "kanal"], maxKg: 0.15, minCm: 10, maxCm: 22 },
  { id: "nilem", name: "Nilem", spots: ["danau", "kanal"], maxKg: 0.5, minCm: 15, maxCm: 34 },
  { id: "tawes_karang", name: "Tawes Karang", spots: ["rawa"], maxKg: 0.3, minCm: 10, maxCm: 24 },
  { id: "tawes", name: "Tawes", spots: ["rawa", "kanal"], maxKg: 0.4, minCm: 12, maxCm: 26 },
  { id: "masmasan", name: "Mas-Masan", spots: ["kanal"], maxKg: 0.6, minCm: 12, maxCm: 30 },
  { id: "dora", name: "Dora", spots: ["rawa", "kanal", "palung"], maxKg: 0.2, minCm: 10, maxCm: 23 },
  { id: "cupang", name: "Cupang Muara", spots: ["danau", "rawa"], maxKg: 0.01, minCm: 5, maxCm: 12 },
  { id: "cupang_merah", name: "Cupang Api", spots: ["danau", "rawa"], maxKg: 0.01, minCm: 6, maxCm: 13 },
  { id: "sapu_zebra", name: "Sapu Zebra", spots: ["rawa"], maxKg: 0.3, minCm: 12, maxCm: 26 },
  { id: "baung", name: "Baung", spots: ["rawa", "kanal", "palung"], maxKg: 4.0, minCm: 35, maxCm: 85 },
  { id: "sapu", name: "Sapu-Sapu", spots: ["kanal", "palung"], maxKg: 1.0, minCm: 20, maxCm: 48 },
  { id: "gurami", name: "Gurami Anggrek", spots: ["rawa", "palung"], maxKg: 2.0, minCm: 20, maxCm: 52 },
  { id: "sangkuriang", name: "Sangkuriang", spots: ["palung"], maxKg: 3.0, minCm: 25, maxCm: 58 },
  { id: "toman", name: "Toman", spots: ["rawa", "palung"], maxKg: 5.0, minCm: 30, maxCm: 75 },
  { id: "sebel", name: "Sebel", spots: ["kanal", "rawa"], maxKg: 6.0, minCm: 40, maxCm: 95 },
  { id: "arwana", name: "Arwana Silver", spots: ["palung"], maxKg: 4.0, minCm: 45, maxCm: 115 },
  { id: "arwana_super", name: "Arwana Super Red", spots: ["palung"], maxKg: 4.5, minCm: 50, maxCm: 120 },
];

const fishById = Object.fromEntries(FISH.map((f) => [f.id, f]));
const STORE_KEY = "catchlog.catches.v1";
const PLACEHOLDER = "FIREBASE_CONFIG_TBD";
const DEBUG_TOKEN_PLACEHOLDER = "APP_CHECK_DEBUG_TOKEN_PLACEHOLDER";

// ---------------------------------------------------------------------------
// Small DOM helpers
// ---------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const el = (tag, text) => {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  return n;
};

function todayLocal() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function fmtWeight(kg) {
  return kg < 1 ? `${Math.round(kg * 1000)} g` : `${kg.toFixed(kg < 10 ? 2 : 1).replace(/0$/, "")} kg`;
}

// ---------------------------------------------------------------------------
// Catch store (localStorage only — no backend)
// ---------------------------------------------------------------------------
function loadCatches() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveCatches(list) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(list));
  } catch {
    /* storage full/blocked: log keeps working in memory only */
  }
}

let catches = loadCatches();

function personalBests(list) {
  const best = {};
  for (const c of list) {
    if (!best[c.species] || c.weight > best[c.species]) best[c.species] = c.weight;
  }
  return best;
}

// ---------------------------------------------------------------------------
// Rendering: species dropdown, list, stats
// ---------------------------------------------------------------------------
function refreshSpeciesOptions() {
  const spot = $("f-spot").value;
  const sel = $("f-species");
  const prev = sel.value;
  sel.innerHTML = "";
  const available = FISH.filter((f) => f.spots.includes(spot));
  for (const f of available) {
    const opt = el("option", `${f.name} (up to ${fmtWeight(f.maxKg)})`);
    opt.value = f.id;
    sel.appendChild(opt);
  }
  if (available.some((f) => f.id === prev)) sel.value = prev;
  const f = fishById[sel.value];
  $("species-hint").textContent = f
    ? `${f.name} is found at ${f.spots.map((s) => SPOTS[s]).join(", ")} · typical length ${f.minCm}–${f.maxCm} cm.`
    : "";
}

function renderStats() {
  const total = catches.length;
  const weight = catches.reduce((s, c) => s + c.weight, 0);
  const species = new Set(catches.map((c) => c.species)).size;
  const pb = catches.reduce((m, c) => (c.weight > (m?.weight ?? 0) ? c : m), null);
  $("stat-total").textContent = total;
  $("stat-weight").textContent = total ? fmtWeight(Math.round(weight * 100) / 100) : "0 kg";
  $("stat-species").textContent = species;
  $("stat-pb").textContent = pb ? `${fishById[pb.species]?.name ?? pb.species} ${fmtWeight(pb.weight)}` : "—";
}

function renderList() {
  const list = $("catch-list");
  list.innerHTML = "";
  const best = personalBests(catches);
  const sorted = [...catches].sort((a, b) => `${b.date} ${b.id}`.localeCompare(`${a.date} ${a.id}`));
  for (const c of sorted) {
    const li = el("li");
    const main = el("div");
    main.className = "catch-main";
    const title = el("strong", fishById[c.species]?.name ?? c.species);
    main.appendChild(title);
    if (best[c.species] === c.weight) {
      const pb = el("span", "PERSONAL BEST");
      pb.className = "pb-badge";
      main.appendChild(pb);
    }
    const meta = el("div", `${SPOTS[c.spot] ?? c.spot} · ${c.date} · ${fmtWeight(c.weight)}`);
    meta.className = "catch-meta";
    main.appendChild(meta);
    if (c.notes) {
      const notes = el("div", `“${c.notes}”`);
      notes.className = "catch-notes";
      main.appendChild(notes);
    }
    const right = el("div");
    const del = el("button", "✕");
    del.className = "catch-del";
    del.type = "button";
    del.title = "Delete this catch";
    del.setAttribute("aria-label", `Delete ${fishById[c.species]?.name ?? c.species} catch`);
    del.addEventListener("click", () => {
      catches = catches.filter((x) => x.id !== c.id);
      saveCatches(catches);
      renderAll();
    });
    right.appendChild(del);
    li.appendChild(main);
    li.appendChild(right);
    list.appendChild(li);
  }
  $("empty-msg").hidden = sorted.length > 0;
}

function renderAll() {
  refreshSpeciesOptions();
  renderStats();
  renderList();
}

// ---------------------------------------------------------------------------
// Form + seed data
// ---------------------------------------------------------------------------
$("catch-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const species = $("f-species").value;
  const weight = parseFloat($("f-weight").value);
  const spot = $("f-spot").value;
  const date = $("f-date").value || todayLocal();
  const notes = $("f-notes").value.trim();
  if (!species || !(weight > 0) || !spot) return;
  catches.push({
    id: `c_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`,
    species, weight, spot, date, notes,
  });
  saveCatches(catches);
  $("f-weight").value = "";
  $("f-notes").value = "";
  renderAll();
});

$("f-spot").addEventListener("change", refreshSpeciesOptions);
$("f-species").addEventListener("change", refreshSpeciesOptions);

$("btn-seed").addEventListener("click", () => {
  const today = todayLocal();
  const demo = [
    { species: "toman", weight: 4.2, spot: "rawa", date: today, notes: "Topwater frog at dawn, explosive strike." },
    { species: "baung", weight: 2.8, spot: "kanal", date: today, notes: "Night session, chicken liver bait." },
    { species: "wader_biru", weight: 0.02, spot: "danau", date: today, notes: "Light tackle fun while waiting." },
    { species: "gurami", weight: 1.6, spot: "palung", date: today, notes: "Slow retrieve near the temple pillars." },
    { species: "nilem", weight: 0.45, spot: "danau", date: today, notes: "Corn bait, midday bite." },
  ];
  for (const d of demo) {
    catches.push({ ...d, id: `c_seed_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}` });
  }
  saveCatches(catches);
  renderAll();
});

$("btn-clear").addEventListener("click", () => {
  if (!catches.length) return;
  if (window.confirm(`Delete all ${catches.length} catches? This cannot be undone.`)) {
    catches = [];
    saveCatches(catches);
    renderAll();
  }
});

// ---------------------------------------------------------------------------
// Connectivity indicator
// ---------------------------------------------------------------------------
function renderNet() {
  const online = navigator.onLine;
  const pill = $("net-pill");
  pill.textContent = online ? "● Online" : "● Offline";
  pill.classList.toggle("pill-online", online);
  pill.classList.toggle("pill-offline", !online);
}
window.addEventListener("online", renderNet);
window.addEventListener("offline", renderNet);
renderNet();
$("f-date").value = todayLocal();
renderAll();

// ---------------------------------------------------------------------------
// Firebase AI Logic — hybrid inference (on-device Gemini Nano + cloud Gemini)
// All AI calls go through @firebase/ai only. Nothing else is ever called.
// SDK loaded from the Firebase JS CDN (v12.5.0+) via dynamic import, so the
// catch log keeps working even if the CDN is unreachable.
// ---------------------------------------------------------------------------
const FIREBASE_SDK_VERSION = "12.5.0";
const CDN = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}`;
const CLOUD_MODEL = "gemini-3.5-flash";

let ai = null;                 // Firebase AI service (getAI)
let InferenceMode = null;      // InferenceMode enum from firebase/ai
let getGenerativeModelFn = null; // getGenerativeModel from firebase/ai
let models = {};               // modeKey -> GenerativeModel
let firebaseState = "checking"; // checking | ready | not-configured | unavailable
let nanoProbe = null;          // last LanguageModel.availability() result

function setAiPill(text, cls) {
  const pill = $("ai-pill");
  pill.textContent = `AI: ${text}`;
  pill.className = `pill ${cls}`;
}

function setFirebaseState(state, note) {
  firebaseState = state;
  if (state === "ready") {
    setAiPill("ready", "pill-ready");
    $("config-banner").hidden = true;
    $("btn-summary").disabled = false;
    $("btn-ask").disabled = false;
    $("summary-note").textContent = "";
    $("ask-note").textContent = "";
  } else if (state === "not-configured") {
    setAiPill("not configured", "pill-warn");
    $("config-banner").hidden = false;
    $("btn-summary").disabled = true;
    $("btn-ask").disabled = true;
    $("summary-note").textContent = "Disabled — Firebase is not configured.";
    $("ask-note").textContent = "Disabled — Firebase is not configured.";
  } else {
    // unavailable: CDN blocked, init failed, etc.
    setAiPill("unavailable", "pill-warn");
    $("config-banner").hidden = false;
    $("config-banner-text").textContent =
      note || "Firebase AI could not be initialised (SDK unreachable or project error). The catch log below works fully offline.";
    $("btn-summary").disabled = true;
    $("btn-ask").disabled = true;
    $("summary-note").textContent = "Disabled — Firebase AI is unavailable.";
    $("ask-note").textContent = "Disabled — Firebase AI is unavailable.";
  }
}

async function loadFirebaseConfig() {
  try {
    const mod = await import("./firebase-config.js?v=20261128f");
    return mod.firebaseConfig ?? null;
  } catch {
    return null; // file missing (e.g. fresh clone): offline-only mode
  }
}

async function initFirebase() {
  const config = await loadFirebaseConfig();
  if (!config || !config.apiKey || config.apiKey === PLACEHOLDER) {
    setFirebaseState("not-configured");
    $("nano-status").textContent = "On-device model: unknown — Firebase is not configured.";
    return;
  }
  try {
    const { initializeApp } = await import(`${CDN}/firebase-app.js`);
    const { initializeAppCheck, ReCaptchaV3Provider } = await import(`${CDN}/firebase-app-check.js`);
    const aiMod = await import(`${CDN}/firebase-ai.js`);
    const { getAI, GoogleAIBackend } = aiMod;
    getGenerativeModelFn = aiMod.getGenerativeModel;
    InferenceMode = aiMod.InferenceMode;

    const app = initializeApp(config);

    // App Check is REQUIRED for AI Logic. The debug provider is selected
    // automatically when self.FIREBASE_APPCHECK_DEBUG_TOKEN is set
    // (app-check-debug.js, local development only). Replace the placeholder
    // reCAPTCHA site key with your own for production.
    try {
      initializeAppCheck(app, {
        provider: new ReCaptchaV3Provider("RECAPTCHA_V3_SITE_KEY_PLACEHOLDER"),
        isTokenAutoRefreshEnabled: true,
      });
    } catch (e) {
      console.warn("App Check init failed (continuing without it):", e);
    }

    ai = getAI(app, { backend: new GoogleAIBackend() });
    setFirebaseState("ready");
    await probeNano(true);
  } catch (e) {
    console.warn("Firebase init failed:", e);
    setFirebaseState("unavailable", `Firebase AI could not be initialised: ${e.message}. The catch log below works fully offline.`);
    $("nano-status").textContent = "On-device model: unknown — Firebase AI is unavailable.";
  }
}

// ---------------------------------------------------------------------------
// On-device availability probe (Chrome Prompt API, read-only)
// ---------------------------------------------------------------------------
async function probeNano(updateUi = false) {
  if (typeof LanguageModel === "undefined") {
    nanoProbe = { available: false, detail: "No on-device model API in this browser (needs Chrome 139+ on desktop)." };
  } else {
    try {
      const status = await LanguageModel.availability(); // available | downloading | downloadable | unavailable
      nanoProbe = {
        available: status !== "unavailable",
        detail: `Chrome reports on-device model: ${status}.`,
      };
    } catch (e) {
      nanoProbe = { available: false, detail: `On-device probe failed: ${e.message}` };
    }
  }
  if (updateUi) {
    $("nano-status").textContent = nanoProbe.available
      ? `On-device model: available — ${nanoProbe.detail}`
      : `On-device model: unavailable — ${nanoProbe.detail}`;
  }
  return nanoProbe;
}

// ---------------------------------------------------------------------------
// Hybrid routing — decides which model serves a request, and says why.
// Modes (Firebase AI Logic InferenceMode):
//   auto   -> PREFER_ON_DEVICE (Nano if available, else cloud fallback)
//   device -> ONLY_ON_DEVICE   (Nano or an error — never cloud)
//   cloud  -> ONLY_IN_CLOUD   (Gemini Flash, always)
// ---------------------------------------------------------------------------
const MODE_LABEL = {
  auto: "Auto (prefer on-device)",
  device: "On-device only",
  cloud: "Cloud only",
};

function selectedMode() {
  return document.querySelector('input[name="aimode"]:checked')?.value ?? "auto";
}

function getModel(modeKey) {
  if (!models[modeKey]) {
    const mode =
      modeKey === "device" ? InferenceMode.ONLY_ON_DEVICE :
      modeKey === "cloud" ? InferenceMode.ONLY_IN_CLOUD :
      InferenceMode.PREFER_ON_DEVICE;
    // SDK 12.5.0: when `mode` is set, the cloud model MUST come from
    // `inCloudParams` — a top-level `model` is ignored and the SDK silently
    // falls back to its default "gemini-2.0-flash-lite" (proven by the live
    // test 28 Nov 18:54, which called that model instead of CLOUD_MODEL).
    models[modeKey] = getGenerativeModelFn(ai, {
      mode,
      inCloudParams: {
        model: CLOUD_MODEL,
        // Fix 28 Nov 19:33 (diag: finish=MAX_TOKENS outTok=15): gemini-3.5-flash
        // spends its output budget on internal thinking, so a 400-token cap
        // left ~15 tokens for the visible answer. Disable thinking (short Q&A
        // answers don't need it) and raise the cap so the answer always fits.
        generationConfig: { maxOutputTokens: 2048, thinkingConfig: { thinkingBudget: 0 } },
      },
    });
  }
  return models[modeKey];
}

async function routeFor(modeKey) {
  if (modeKey === "cloud") {
    return { served: "cloud", reason: "Mode is Cloud only — sent straight to Gemini Flash." };
  }
  const probe = await probeNano(false);
  if (modeKey === "device") {
    if (!probe.available) {
      return { served: "none", reason: `On-device model unavailable — ${probe.detail} Switch to Auto or Cloud only.` };
    }
    return { served: "on-device", reason: "Mode is On-device only and Gemini Nano is available in this browser." };
  }
  // auto / PREFER_ON_DEVICE
  if (probe.available) {
    return { served: "on-device", reason: "Mode is Auto (prefer on-device) and Gemini Nano is available — served on-device, no cloud call." };
  }
  return { served: "cloud", reason: `Mode is Auto, but Gemini Nano is unavailable here (${probe.detail}) — automatic fallback to Gemini Flash.` };
}

function addRouteLog({ feature, modeKey, served, reason, ms, error }) {
  const li = el("li");
  const time = new Date().toLocaleTimeString("en-GB");
  const servedText = served === "on-device" ? "On-device · Gemini Nano"
    : served === "cloud" ? "Cloud · Gemini Flash"
    : "Not served";
  li.appendChild(el("strong", `${feature} — ${servedText}`));
  li.appendChild(el("div", `${MODE_LABEL[modeKey]} · ${reason}`, ));
  const meta = el("div", `${time}${ms != null ? ` · ${Math.round(ms)} ms` : ""}${error ? ` · Error: ${error}` : ""}`);
  meta.className = "route-time";
  li.appendChild(meta);
  const log = $("route-log");
  log.prepend(li);
  $("route-empty").hidden = true;
}

function showAiResult(kind, { served, text, reason, ms }) {
  const badge = $(`${kind}-badge`);
  const textEl = $(`${kind}-text`);
  const routeEl = $(`${kind}-route`);
  $(`${kind}-result`).hidden = false;
  if (served === "on-device") {
    badge.textContent = "On-device · Gemini Nano";
    badge.className = "badge";
  } else if (served === "cloud") {
    badge.textContent = "Cloud · Gemini Flash";
    badge.className = "badge badge-cloud";
  } else {
    badge.textContent = "AI unavailable";
    badge.className = "badge badge-error";
  }
  textEl.textContent = text;
  routeEl.textContent = ms != null
    ? `Routed to ${served === "on-device" ? "Gemini Nano (on-device)" : served === "cloud" ? "Gemini Flash (cloud)" : "—"} — ${reason} · ${Math.round(ms)} ms`
    : reason;
}

async function runAi({ feature, modeKey, prompt, kind }) {
  const t0 = performance.now();
  const route = await routeFor(modeKey);
  if (route.served === "none") {
    const ms = performance.now() - t0;
    addRouteLog({ feature, modeKey, served: "none", reason: route.reason, ms, error: "on-device unavailable" });
    showAiResult(kind, { served: "none", text: route.reason, reason: route.reason, ms });
    return;
  }
  if (route.served === "cloud" && !navigator.onLine) {
    const ms = performance.now() - t0;
    const reason = "You are offline and this request needs the cloud model. Reconnect, or switch the Trip Summary to On-device only.";
    addRouteLog({ feature, modeKey, served: "none", reason, ms, error: "offline" });
    showAiResult(kind, { served: "none", text: reason, reason, ms });
    return;
  }
  const model = getModel(route.served === "on-device" ? (modeKey === "device" ? "device" : "auto") : "cloud");
  try {
    // initializeDeviceModel() must run on a user gesture, before the first
    // on-device request. Await it for On-device only; fire-and-forget for
    // Auto so a slow model download never blocks the cloud fallback.
    if (route.served === "on-device" && typeof model.initializeDeviceModel === "function") {
      const onProgress = (v) => {
        $(`${kind}-note`).textContent = `Preparing on-device model… ${Math.round(v * 100)}%`;
      };
      if (modeKey === "device") {
        await model.initializeDeviceModel(onProgress);
      } else {
        model.initializeDeviceModel(onProgress).catch(() => {});
      }
    }
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const ms = performance.now() - t0;
    // Diagnostic (test 28 Nov 19:17: answers come back cut off mid-sentence):
    // show finish reason, output tokens and part count so the next test can
    // tell whether the model stopped early or the SDK dropped parts.
    const cand = result.response.candidates && result.response.candidates[0];
    const diag = `finish=${cand ? cand.finishReason : "?"} outTok=${result.response.usageMetadata ? result.response.usageMetadata.candidatesTokenCount : "?"} parts=${cand && cand.content && cand.content.parts ? cand.content.parts.length : "?"}`;
    $(`${kind}-note`).textContent = "";
    addRouteLog({ feature, modeKey, served: route.served, reason: `${route.reason} [${diag}]`, ms });
    showAiResult(kind, { served: route.served, text, reason: `${route.reason} [${diag}]`, ms });
  } catch (e) {
    const ms = performance.now() - t0;
    const message = `AI request failed: ${e.message || e}`;
    addRouteLog({ feature, modeKey, served: "none", reason: route.reason, ms, error: e.message || String(e) });
    showAiResult(kind, { served: "none", text: message, reason: route.reason, ms });
  }
}

// ---------------------------------------------------------------------------
// Feature 2 — Trip summary (hybrid, follows the mode selector)
// ---------------------------------------------------------------------------
$("btn-summary").addEventListener("click", async () => {
  if (firebaseState !== "ready") return;
  const today = todayLocal();
  const todays = catches.filter((c) => c.date === today);
  if (!todays.length) {
    $("summary-note").textContent = "No catches logged today yet — add one or seed demo data first.";
    return;
  }
  const lines = todays.map((c) => {
    const f = fishById[c.species];
    return `- ${f?.name ?? c.species}, ${fmtWeight(c.weight)}, ${SPOTS[c.spot]}${c.notes ? ` (${c.notes})` : ""}`;
  }).join("\n");
  const prompt =
    "You are a friendly fishing companion for Indonesian anglers. " +
    "Summarise today's fishing trip in at most 80 words based on these catches, " +
    "then give exactly one practical tip for tomorrow. Be specific to the fish and spots.\n" +
    `Today's catches:\n${lines}`;
  $("summary-note").textContent = "Thinking…";
  await runAi({ feature: "Trip summary", modeKey: selectedMode(), prompt, kind: "summary" });
});

// ---------------------------------------------------------------------------
// Feature 3 — Ask the expert (cloud only)
// ---------------------------------------------------------------------------
$("btn-ask").addEventListener("click", async () => {
  if (firebaseState !== "ready") return;
  const q = $("q-text").value.trim();
  if (!q) {
    $("ask-note").textContent = "Type a question first.";
    return;
  }
  const recent = [...catches]
    .sort((a, b) => `${b.date} ${b.id}`.localeCompare(`${a.date} ${a.id}`))
    .slice(0, 5)
    .map((c) => `- ${fishById[c.species]?.name ?? c.species}, ${fmtWeight(c.weight)}, ${SPOTS[c.spot]}, ${c.date}`)
    .join("\n");
  const prompt =
    "You are an expert on Indonesian freshwater fishing. Answer concisely (at most 120 words). " +
    "If the question is about market price, give a realistic IDR range and say it is an estimate. " +
    "If it is about spots or timing, use the angler's recent catches below as context.\n" +
    `Question: ${q}\n` +
    (recent ? `Recent catches:\n${recent}` : "No catches logged yet.");
  $("ask-note").textContent = "Asking the cloud model…";
  await runAi({ feature: "Ask the expert", modeKey: "cloud", prompt, kind: "ask" });
});

document.querySelectorAll('input[name="aimode"]').forEach((r) =>
  r.addEventListener("change", () => probeNano(true)),
);

// Boot: local UI is already rendered above; Firebase initialises async.
initFirebase();
