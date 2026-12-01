# Aplikasi Panduan Umroh (Pasangan) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the couple's personal Umrah guide as a Rust web PWA in a Docker container — guide, 3D map and ritual scenes, voice translator, itinerary, checklist, GPS, and live chat for the two of them.

**Architecture:** One Axum (Rust) server serves a static PWA frontend (HTML/CSS/JS + Three.js, vendored for offline use) and a small JSON/WebSocket API. Content (guide, itinerary, doors, phrasebook) lives in JSON data files served by the API. Chat is a single WebSocket room backed by SQLite. The whole app ships as a multi-stage Docker image.

**Tech Stack:** Rust stable (edition 2021), Axum 0.8 + Tokio, sqlx (SQLite), Three.js 0.160.0 (vendored), Web Speech API (browser), MyMemory translation API (no key), service worker (hand-written), Docker + docker-compose.

**Spec:** `~/workspace/umrah-guide/docs/superpowers/specs/2026-12-01-panduan-umroh-design.md`

## Global Constraints

- Language: Indonesian UI; doa in Arabic text + Latin transliteration + Indonesian meaning shown collapsed by default.
- Content source: "TUNTUNAN MANASIK HAJI DAN UMRAH — MERAIH HAJI MABRUR", Kemenag RI, 1447 H / 2026 M — Umrah sections only (Bab III.A, Bab VI, Bab VIII); source + edition cited in the app. Every doa's Arabic text must be verified against the companion book "Doa dan Zikir Manasik Haji dan Umrah" or another trusted source before use, and its source recorded.
- Umrah order per the book: rukun are niat ihram, tawaf, sa'i, cukur, tertib (in that order); wajib is entering ihram from the miqat.
- Departure: Sunday 17 Jan 2027, SV 817 CGK→JED 10:00–15:55 WIB; return SV 826 JED→CGK 25 Jan 2027 09:05–22:45 WIB. Hotels: Makkah Anjum (250 m), Madinah Nozol Royal Inn (200 m). Haramain train Madinah–Makkah day 4; Thawaf Wada' day 8.
- Doors: Masjidil Haram 95 doors (old building) + 79 (new building), 4 floors; Raudhah entry by tasreh (permit) since 2022.
- 3D is a stylized interactive model (Three.js), not photorealistic and not an official map.
- PWA: installable; guide, doa, checklist, and 3D map work offline from cache. Live chat, voice translator, and GPS place names need internet.
- Names of the couple are editable placeholders until the user fills them in.
- Server port 8080. Chat room protected by a shared room code from env `ROOM_CODE`.
- No native mobile app, no booking/payment features, no public/social features.

## Review Focus

- Geolocation denied or unavailable: the GPS panel must show a clear message and the rest of the app must keep working.
- Arabic doa text must render correctly (RTL, proper shaping) on both phones.
- A service worker update must not leave the couple on stale guide content: cache is versioned and the app prompts to reload on update.
- The public URL must not let a stranger into the couple's chat: joining the room requires the shared room code.
- First visit with no internet and an empty cache must show a clear "needs internet on first open" message, not a blank page.
- The countdown must target 17 Jan 2027 10:00 WIB regardless of the phone's timezone.

## File Structure

```
~/workspace/umrah-guide/app/
  Cargo.toml                  # axum, tokio, tower-http, sqlx (sqlite, runtime-tokio), serde, serde_json, reqwest
                            # dev-dependencies: tokio-tungstenite, futures-util (chat tests)
  Cargo.lock
  src/lib.rs                  # exposes geo (and other shared modules) to integration tests
  src/main.rs                 # server bootstrap, routes, static serving
  src/content.rs              # loads static/data/*.json, serves /api/*
  src/geo.rs                  # haversine_meters(lat1, lon1, lat2, lon2) -> f64
  src/translate.rs            # POST /api/translate via MyMemory
  src/chat.rs                 # WebSocket room, SQLite message store
  src/db.rs                   # SQLite init (data/app.db)
  static/index.html           # app shell, navigation (Panduan, Peta 3D, Chat, Itinerary, Checklist, Translator)
  static/app.js               # UI logic, PWA registration, GPS, chat client, TTS
  static/js/distance.js       # client-side haversine (offline use)
  static/js/distance.test.js  # node --test
  static/style.css
  static/manifest.json
  static/sw.js                # versioned cache, cache-first for shell+content, network-first for /api/chat
  static/vendor/three.min.js  # Three.js 0.160.0 vendored
  static/data/guide.json      # Umrah steps + doa (arabic, latin, id, audio?, source)
  static/data/itinerary.json  # 9-day Dream Tour plan, flights, hotels
  static/data/doors.json      # main gates: id, name, side, model position {x, z}, description
  static/data/phrasebook.json # common ID↔AR phrases
  tests/chat_ws.rs            # two-client WebSocket test
  Dockerfile                  # multi-stage: rust builder -> debian slim
  docker-compose.yml          # service umrah-guide, port 8080, volume ./data
  .env.example                # ROOM_CODE=
  PANDUAN.md                  # Indonesian deploy + use guide
```

---

### Task 1: Project scaffolding — server boots, health endpoint, git

**Files:**
- Create: `~/workspace/umrah-guide/app/Cargo.toml`, `src/main.rs`
- Create: `~/workspace/umrah-guide/app/.gitignore` (target/, data/app.db)

**Interfaces:**
- Consumes: nothing
- Produces: `GET /health -> {"status":"ok"}`; binary `umrah-guide` listening on `0.0.0.0:8080`

- [ ] **Step 1: Write the failing test**

```rust
// tests/health.rs
#[tokio::test]
async fn health_returns_ok() {
    let client = reqwest::Client::new();
    let res = client.get("http://127.0.0.1:8080/health").send().await.unwrap();
    assert_eq!(res.status(), 200);
    assert_eq!(res.json::<serde_json::Value>().await.unwrap()["status"], "ok");
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cargo test --test health`
Expected: FAIL (connection refused / binary not running)

- [ ] **Step 3: Implement `main()` in `src/main.rs` (Axum, Tokio)**

`cargo init --bin` in `~/workspace/umrah-guide/app/`; add axum, tokio, tower-http, serde, serde_json; route `GET /health`; `git init` + first commit of scaffolding.

- [ ] **Step 4: Run test to verify it passes**

Run: `cargo run` in one terminal, then `cargo test --test health` in another
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add Cargo.toml Cargo.lock src/main.rs tests/health.rs .gitignore
git commit -m "feat: axum server skeleton with /health"
```

---

### Task 2: Content data — guide, itinerary, doors, phrasebook + content API

**Files:**
- Create: `static/data/guide.json`, `static/data/itinerary.json`, `static/data/doors.json`, `static/data/phrasebook.json`
- Create: `src/content.rs`
- Modify: `src/main.rs` (mount content routes)
- Test: `tests/content.rs`

**Interfaces:**
- Consumes: Task 1 server
- Produces: `GET /api/guide`, `GET /api/itinerary`, `GET /api/doors`, `GET /api/phrasebook` — each returns its JSON file verbatim

Content values pinned from the spec (do not invent others):

- `guide.json`: steps in order — niat ihram, tawaf, sa'i, cukur, tertib; wajib: ihram from miqat. Talbiyah entry: arabic text verified from the book (p. 112), latin `"Labbaik Allahumma labbaik, labbaika la syarika laka labbaik, innal hamda wan ni'mata laka wal mulk, la syarika lak"`, indonesian meaning, `source` field naming the verifying source for every doa.
- `itinerary.json`: 9 days 17–25 Jan 2027; flights `SV 817` CGK→JED `2027-01-17T10:00+07:00`–`15:55+07:00` and `SV 826` JED→CGK `2027-01-25T09:05+07:00`–`22:45+07:00`; hotels `Anjum` 250 m Makkah, `Nozol Royal Inn` 200 m Madinah; day 4 Haramain train Madinah–Makkah; day 8 Thawaf Wada' + Jeddah city tour.
- `doors.json`: main gates of Masjidil Haram, each with `id`, `name`, `side`, model position `{x, z}`, `description`; plus a note entry: 95 doors old building + 79 new building, 4 floors; Raudhah tasreh permit since 2022.
- `phrasebook.json`: at least 20 common Umrah/travel phrases, each `{id, arabic, latin, meaning}`.

- [ ] **Step 1: Write the failing test**

```rust
// tests/content.rs
#[tokio::test]
async fn guide_has_five_rukun_in_order() {
    let guide: serde_json::Value = reqwest::get("http://127.0.0.1:8080/api/guide")
        .await.unwrap().json().await.unwrap();
    let steps: Vec<&str> = guide["steps"].as_array().unwrap().iter()
        .map(|s| s["id"].as_str().unwrap()).collect();
    assert_eq!(steps, ["niat-ihram", "tawaf", "sai", "cukur", "tertib"]);
    assert!(guide["steps"].as_array().unwrap().iter()
        .flat_map(|s| s.get("doa").and_then(|d| d.as_array()).unwrap_or(&vec![]))
        .all(|d| d["source"].as_str().map(|s| !s.is_empty()).unwrap_or(false)));
}

#[tokio::test]
async fn itinerary_matches_dream_tour_package() {
    let it: serde_json::Value = reqwest::get("http://127.0.0.1:8080/api/itinerary")
        .await.unwrap().json().await.unwrap();
    assert_eq!(it["outbound"]["flight"], "SV 817");
    assert_eq!(it["outbound"]["depart"], "2027-01-17T10:00+07:00");
    assert_eq!(it["return"]["flight"], "SV 826");
    assert_eq!(it["hotels"]["makkah"]["name"], "Anjum");
    assert_eq!(it["hotels"]["makkah"]["distance_m"], 250);
    assert_eq!(it["hotels"]["madinah"]["name"], "Nozol Royal Inn");
    assert_eq!(it["days"].as_array().unwrap().len(), 9);
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cargo test --test content` (server running)
Expected: FAIL with 404

- [ ] **Step 3: Write the four JSON files and `content.rs`**

Verify every doa's Arabic text against the companion book "Doa dan Zikir Manasik Haji dan Umrah" or another trusted source; record the source in each doa's `source` field. Serve the files at `/api/guide`, `/api/itinerary`, `/api/doors`, `/api/phrasebook`.

- [ ] **Step 4: Run test to verify it passes**

Run: `cargo test --test content`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add static/data src/content.rs src/main.rs tests/content.rs
git commit -m "feat: umrah content data and content API"
```

---

### Task 3: Guide UI — steps, doa with audio, collapsed translation

**Files:**
- Create: `static/index.html`, `static/app.js`, `static/style.css`
- Test: manual browser verification (see Step 4)

**Interfaces:**
- Consumes: Task 2 `GET /api/guide`
- Produces: guide page rendering steps in order; each doa shows Arabic (RTL) + Latin, Indonesian meaning collapsed behind a toggle, and a play button that reads the Arabic aloud via `speechSynthesis` with `lang: "ar-SA"`

- [ ] **Step 1: Write the failing check**

```js
// static/js/doa.test.js (run with node --test)
test("doa play uses Arabic TTS", () => {
  const calls = [];
  global.speechSynthesis = { speak: (u) => calls.push(u) };
  global.SpeechSynthesisUtterance = function (t) { this.text = t; };
  playDoa("لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ");
  assert.equal(calls[0].lang, "ar-SA");
});
```

(Extract `playDoa` into a testable module first; the test file imports it from `static/js/tts.js`.)

- [ ] **Step 2: Run check to verify it fails**

Run: `node --test static/js/doa.test.js` (install Node.js LTS if missing)
Expected: FAIL (module not found)

- [ ] **Step 3: Implement the guide page + `tts.js`**

Fetch `/api/guide`; render steps; doa cards with `dir="rtl"` Arabic, Latin, collapsed Indonesian (`<details>`), play button calling `playDoa(arabic)` via `speechSynthesis`. Navigation between the app's sections (Panduan, Peta 3D, Chat, Itinerary, Checklist, Translator).

- [ ] **Step 4: Verify in the browser**

Run: `cargo run`, open `http://127.0.0.1:8080/` — guide shows the 5 rukun in order; Talbiyah card shows Arabic rendered right-to-left + Latin, meaning hidden until opened, play button speaks Arabic.
Expected: all observed

- [ ] **Step 5: Commit**

```bash
git add static/index.html static/app.js static/style.css static/js/tts.js static/js/doa.test.js
git commit -m "feat: guide UI with doa audio and collapsed translation"
```

---

### Task 4: 3D map of Masjidil Haram with door markers

**Files:**
- Create: `static/js/map3d.js`, `static/vendor/three.min.js` (Three.js 0.160.0 vendored)
- Modify: `static/index.html`, `static/app.js` (Peta 3D section)
- Test: `tests/doors.rs`

**Interfaces:**
- Consumes: Task 2 `GET /api/doors`
- Produces: `initMap3D(container, doors)` — stylized model (Ka'bah cube, tawaf area ring, sa'i corridor Safa–Marwah), orbit + zoom controls, one marker per door in `doors.json` placed at its `{x, z}`, tapping a marker shows name + description

- [ ] **Step 1: Write the failing test**

```rust
// tests/doors.rs
#[tokio::test]
async fn doors_have_model_positions() {
    let doors: serde_json::Value = reqwest::get("http://127.0.0.1:8080/api/doors")
        .await.unwrap().json().await.unwrap();
    let list = doors["gates"].as_array().unwrap();
    assert!(!list.is_empty());
    assert!(list.iter().all(|g|
        g["position"]["x"].is_number() && g["position"]["z"].is_number()
        && !g["name"].as_str().unwrap().is_empty()));
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cargo test --test doors`
Expected: FAIL (route or positions missing)

- [ ] **Step 3: Implement `map3d.js`**

Vendor `three.min.js` 0.160.0 into `static/vendor/`; build the stylized model; fetch `/api/doors` and place markers at `{x, z}`; marker tap opens a popup with name + description; orbit/zoom via OrbitControls (vendored or implemented inline).

- [ ] **Step 4: Verify in the browser**

Run: `cargo run`, open the Peta 3D section — Ka'bah, tawaf ring, and sa'i corridor visible; door markers appear at the model's edges; tapping one shows its name; orbit and zoom work.
Expected: all observed

- [ ] **Step 5: Commit**

```bash
git add static/js/map3d.js static/vendor/three.min.js static/index.html static/app.js tests/doors.rs
git commit -m "feat: 3D map of Masjidil Haram with door markers"
```

---

### Task 5: 3D ritual scenes, step by step

**Files:**
- Create: `static/js/scenes3d.js`
- Modify: `static/index.html`, `static/app.js` (scene viewer inside each guide step)
- Test: manual browser verification (see Step 4)

**Interfaces:**
- Consumes: Task 2 `GET /api/guide`, Task 4 model helpers
- Produces: `showScene(stepId)` — a small 3D scene per ritual step (ihram, tawaf, sa'i, cukur, tahallul) with a caption; scenes reuse the Task 4 model pieces

- [ ] **Step 1: Write the failing check**

```js
// static/js/scenes.test.js (run with node --test)
import { SCENES } from "./scenes3d.js";
import assert from "node:assert/strict";

test("every guide step has a scene", () => {
  const steps = ["niat-ihram", "tawaf", "sai", "cukur", "tertib"];
  for (const id of steps) assert.equal(typeof SCENES[id], "function", id);
});
```

- [ ] **Step 2: Run check to verify it fails**

Run: `node --test static/js/scenes.test.js`
Expected: FAIL (module not found)

- [ ] **Step 3: Implement `scenes3d.js`**

One scene function per step id, each rendering a simple staged view (e.g. tawaf: circling markers around the Ka'bah; sa'i: moving marker along the corridor) plus a one-line caption.

- [ ] **Step 4: Verify in the browser**

Run: `cargo run`, open each guide step — its 3D scene renders with the caption; scenes change when moving between steps.
Expected: all observed

- [ ] **Step 5: Commit**

```bash
git add static/js/scenes3d.js static/js/scenes.test.js static/index.html static/app.js
git commit -m "feat: step-by-step 3D ritual scenes"
```

---

### Task 6: Voice translator + phrasebook

**Files:**
- Create: `src/translate.rs`
- Modify: `src/main.rs` (mount `POST /api/translate`), `static/app.js` (Translator section)
- Test: `tests/translate.rs`

**Interfaces:**
- Consumes: Task 2 `GET /api/phrasebook`
- Produces: `POST /api/translate {text, from: "id"|"ar", to: "ar"|"id"} -> {translated: String}` via the MyMemory API (`https://api.mymemory.translated.net/get?q=<text>&langpair=id|ar`); browser speech recognition (`SpeechRecognition`, `lang` `id-ID` / `ar-SA`) + `speechSynthesis` for speak-out; phrasebook list as fallback

- [ ] **Step 1: Write the failing test**

```rust
// tests/translate.rs
#[tokio::test]
#[ignore] // needs internet; run explicitly
async fn translates_indonesian_to_arabic() {
    let res = reqwest::Client::new().post("http://127.0.0.1:8080/api/translate")
        .json(&serde_json::json!({"text": "selamat pagi", "from": "id", "to": "ar"}))
        .send().await.unwrap();
    assert_eq!(res.status(), 200);
    let out = res.json::<serde_json::Value>().await.unwrap()["translated"].as_str().unwrap().to_string();
    assert!(!out.is_empty() && out != "selamat pagi");
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cargo test --test translate -- --ignored`
Expected: FAIL with 404

- [ ] **Step 3: Implement `translate.rs` + Translator UI**

Server proxies MyMemory and returns `{translated}`; on provider error return HTTP 502 with `{"error": "translation unavailable"}`. UI: mic button (SpeechRecognition), text input, swap direction, speak-out button (speechSynthesis), phrasebook list below with tap-to-speak.

- [ ] **Step 4: Run test to verify it passes**

Run: `cargo test --test translate -- --ignored`
Expected: PASS (needs internet)

- [ ] **Step 5: Commit**

```bash
git add src/translate.rs src/main.rs static/app.js tests/translate.rs
git commit -m "feat: voice translator ID-AR with phrasebook"
```

---

### Task 7: Checklist + personalization (names, countdown)

**Files:**
- Modify: `static/app.js`, `static/index.html` (Checklist section, header with names + countdown)
- Test: manual browser verification (see Step 4)

**Interfaces:**
- Consumes: nothing (localStorage only, works offline)
- Produces: preparation/packing checklist + ritual-progress checklist, state persisted in `localStorage` under keys `umrah-checklist-*`; editable couple names in `localStorage` key `umrah-names` shown in the header; countdown to `2027-01-17T10:00:00+07:00` computed from a fixed target (not the phone's local date)

- [ ] **Step 1: Write the failing check**

```js
// static/js/countdown.test.js (run with node --test)
test("countdown targets 17 Jan 2027 10:00 WIB", () => {
  const target = countdownTarget();
  assert.equal(target.toISOString(), "2027-01-17T03:00:00.000Z"); // 10:00 WIB = 03:00 UTC
});
```

- [ ] **Step 2: Run check to verify it fails**

Run: `node --test static/js/countdown.test.js`
Expected: FAIL (module not found)

- [ ] **Step 3: Implement checklist + names + countdown + itinerary page**

Checklist items (preparation/packing + per-ritual progress) with checkboxes persisted in localStorage; names editable inline in the header; countdown element updated every second from the fixed target. Itinerary page: fetch `/api/itinerary` and render flights (SV 817 / SV 826 with times), hotels (Anjum 250 m, Nozol Royal Inn 200 m), and the 9-day day-by-day plan.

- [ ] **Step 4: Verify in the browser**

Run: `cargo run`, open the app — countdown shows days/hours to 17 Jan 2027 10:00 WIB and matches on a second phone with a different timezone; checking an item, reloading, and the check persists; editing a name updates the header; the itinerary page shows both flights, both hotels, and all 9 days.
Expected: all observed

- [ ] **Step 5: Commit**

```bash
git add static/app.js static/index.html static/js/countdown.test.js
git commit -m "feat: checklist, editable names, countdown, itinerary page"
```

---

### Task 8: GPS — position, distances, share location

**Files:**
- Create: `src/geo.rs`, `static/js/distance.js`, `static/js/distance.test.js`
- Modify: `static/app.js` (GPS panel), `static/index.html`
- Test: `tests/geo.rs`, `node --test static/js/distance.test.js`

**Interfaces:**
- Consumes: Task 2 `GET /api/doors` (hotel + Ka'bah coordinates come from `itinerary.json`/`doors.json` as `{lat, lon}`)
- Produces: `haversine_meters(lat1: f64, lon1: f64, lat2: f64, lon2: f64) -> f64` in Rust, mirrored in JS as `haversineMeters(...)` in `static/js/distance.js`; GPS panel shows current coordinates + distance to Ka'bah (21.422487, 39.826206), Masjidil Haram, and the hotel; "share location" sends a location message into the chat (Task 9) as `{sender, kind: "location", lat, lon}`

- [ ] **Step 1: Write the failing tests**

```rust
// tests/geo.rs
#[test]
fn kaaba_to_masjid_nabawi_is_about_340km() {
    let d = umrah_guide::geo::haversine_meters(21.422487, 39.826206, 24.4672, 39.6111);
    assert!((335_000.0..345_000.0).contains(&d), "got {d}");
}

#[test]
fn same_point_is_zero() {
    assert_eq!(umrah_guide::geo::haversine_meters(21.422487, 39.826206, 21.422487, 39.826206), 0.0);
}
```

```js
// static/js/distance.test.js
test("kaaba to masjid nabawi is about 340km", () => {
  const d = haversineMeters(21.422487, 39.826206, 24.4672, 39.6111);
  assert.ok(d > 335000 && d < 345000, `got ${d}`);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cargo test --test geo` and `node --test static/js/distance.test.js`
Expected: FAIL (function not defined)

- [ ] **Step 3: Implement `geo.rs` + `distance.js` + GPS panel**

Haversine with Earth radius 6,371,000 m, in `src/geo.rs` exposed via `src/lib.rs` (so integration tests can call `umrah_guide::geo::haversine_meters`). Panel uses `navigator.geolocation.getCurrentPosition`; on denial or unavailability it shows "Lokasi tidak tersedia — periksa izin lokasi" and nothing else breaks (verified by Task 12 item 7). Distances computed client-side from `distance.js` so they work offline. "Bagikan lokasi" posts a `{sender, kind: "location", lat, lon}` message to the chat.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cargo test --test geo` and `node --test static/js/distance.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/geo.rs static/js/distance.js static/js/distance.test.js static/app.js static/index.html tests/geo.rs
git commit -m "feat: GPS position, distances, share location"
```

---

### Task 9: Live chat — one room for the couple

**Files:**
- Create: `src/chat.rs`, `src/db.rs`
- Modify: `src/main.rs` (mount `GET /ws/chat`, `GET /api/chat/messages`), `static/app.js` (Chat section)
- Test: `tests/chat_ws.rs`

**Interfaces:**
- Consumes: Task 8 location-message shape `{type: "location", lat, lon}`
- Produces: `GET /ws/chat?code=<ROOM_CODE>` WebSocket; message `{id, sender, kind: "text"|"location", text?, lat?, lon?, sent_at}`; `GET /api/chat/messages?code=<ROOM_CODE>` returns history from SQLite; wrong code -> 403; messages persist across server restarts in `data/app.db`

- [ ] **Step 1: Write the failing test**

```rust
// tests/chat_ws.rs (server running with ROOM_CODE=test-code)
use futures_util::{SinkExt, StreamExt};
use tokio_tungstenite::{connect_async, tungstenite::Message};

#[tokio::test]
async fn two_clients_exchange_messages() {
    let (mut a, _) = connect_async("ws://127.0.0.1:8080/ws/chat?code=test-code").await.unwrap();
    let (mut b, _) = connect_async("ws://127.0.0.1:8080/ws/chat?code=test-code").await.unwrap();
    a.send(Message::Text(r#"{"sender":"Suami","kind":"text","text":"halo"}"#.into())).await.unwrap();
    let msg = b.next().await.unwrap().unwrap().into_text().unwrap();
    assert!(msg.contains("halo"));
    let history: serde_json::Value = reqwest::get("http://127.0.0.1:8080/api/chat/messages?code=test-code")
        .await.unwrap().json().await.unwrap();
    assert!(history.as_array().unwrap().iter().any(|m| m["text"] == "halo"));
}

#[tokio::test]
async fn wrong_code_is_rejected() {
    let res = connect_async("ws://127.0.0.1:8080/ws/chat?code=wrong").await;
    assert!(res.is_err());
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cargo test --test chat_ws`
Expected: FAIL (routes missing)

- [ ] **Step 3: Implement `chat.rs` + `db.rs`**

SQLite table `messages(id TEXT PRIMARY KEY, sender TEXT, kind TEXT, text TEXT, lat REAL, lon REAL, sent_at TEXT)`; broadcast to all connected clients in the room; store every message before broadcasting; room code from env `ROOM_CODE` (default `umrah-2027` for local dev only — production must set it).

- [ ] **Step 4: Run test to verify it passes**

Run: `cargo test --test chat_ws`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/chat.rs src/db.rs src/main.rs static/app.js tests/chat_ws.rs
git commit -m "feat: live chat room for the couple"
```

---

### Task 10: PWA — manifest, service worker, offline

**Files:**
- Create: `static/manifest.json`, `static/sw.js`
- Modify: `static/index.html` (manifest link, service worker registration, update prompt)
- Test: manual browser verification (see Step 4)

**Interfaces:**
- Consumes: Tasks 1–9 (the whole app shell + content)
- Produces: installable PWA; versioned cache `umrah-v1`; cache-first for app shell, content JSON, and vendored Three.js; network-first for `/api/chat/*` and `/api/translate`; on new service worker version, show "Versi baru tersedia — muat ulang" prompt; first visit with no internet and empty cache shows "Butuh internet saat pertama membuka aplikasi" instead of a blank page

- [ ] **Step 1: Write the failing check**

Open the app in a browser with DevTools: Application → Manifest must show name/icons; Service Workers must show an active worker.
Expected: FAIL (no manifest, no worker)

- [ ] **Step 2: Implement `manifest.json` + `sw.js`**

Manifest: name "Panduan Umroh", short name "Umroh", display standalone, icons (generate a simple 192/512 PNG — e.g. a green Ka'bah-square icon — and place in `static/icons/`). Service worker precaches shell + content + vendor files on install; `CACHE_VERSION` constant bumped on each release; update prompt on `controllerchange`.

- [ ] **Step 3: Verify in the browser**

Run: `cargo run`, open the app, install it as PWA; then stop the server (or go offline in DevTools) and reload — guide, doa, checklist, and 3D map still open; chat shows its offline state; with a new `CACHE_VERSION`, the update prompt appears. Clear site data and open with no internet — the "Butuh internet saat pertama membuka aplikasi" message appears instead of a blank page.
Expected: all observed

- [ ] **Step 4: Commit**

```bash
git add static/manifest.json static/sw.js static/index.html static/icons
git commit -m "feat: PWA manifest and offline service worker"
```

---

### Task 11: Docker packaging + deployment guide

**Files:**
- Create: `Dockerfile`, `docker-compose.yml`, `.env.example`, `PANDUAN.md`
- Test: build + run verification (see Step 3)

**Interfaces:**
- Consumes: Tasks 1–10 (the finished app)
- Produces: multi-stage Docker image (`rust:1-bookworm` builder → `debian:bookworm-slim` runtime, binary + `static/` + `data/` volume, port 8080); `docker compose up -d` starts it with `ROOM_CODE` from `.env`; `PANDUAN.md` (Indonesian) explains deploy on a Docker host and opening the PWA from a phone

- [ ] **Step 1: Write the failing check**

Run: `docker build -t umrah-guide .`
Expected: FAIL (no Dockerfile)

- [ ] **Step 2: Implement `Dockerfile` + `docker-compose.yml` + `.env.example` + `PANDUAN.md`**

Dockerfile: `cargo build --release`, copy binary + `static/` into slim image, `EXPOSE 8080`, `CMD ["./umrah-guide"]`. Compose: service `umrah-guide`, `ports: ["8080:8080"]`, `volumes: ["./data:/app/data"]`, `env_file: .env`. `.env.example` contains `ROOM_CODE=isi-kode-rahasia-di-sini`. PANDUAN.md covers: prerequisites (Docker host + public HTTPS URL), `docker compose up -d`, opening from the phone, installing the PWA, setting the room code on both phones.

- [ ] **Step 3: Verify the build**

Run: `docker build -t umrah-guide .` then `docker compose up -d` and `curl http://127.0.0.1:8080/health`
Expected: build succeeds, health returns `{"status":"ok"}`
(If Docker is unavailable in this workspace, run `cargo build --release` and `docker compose config` to validate, and note in the commit message that the image build must be verified on the deploy host.)

- [ ] **Step 4: Commit**

```bash
git add Dockerfile docker-compose.yml .env.example PANDUAN.md
git commit -m "feat: Docker packaging and deployment guide"
```

---

### Task 12: End-to-end verification

**Files:** none (verification only)
- Test: full manual pass on two phones (or two browsers)

- [ ] **Step 1: Run the whole checklist against the deployed container**

1. Open the public URL on phone A and phone B; install as PWA on both.
2. Guide: 5 rukun in order; Talbiyah plays Arabic audio; Indonesian meaning collapsed until opened.
3. Peta 3D: Ka'bah, tawaf ring, sa'i corridor visible; door markers tappable, names shown.
4. Itinerary: flights SV 817 / SV 826, hotels Anjum / Nozol Royal Inn, day 4 Haramain, day 8 Thawaf Wada'.
5. Countdown shows the same target date on both phones.
6. Translator: speak Indonesian, get Arabic read aloud (needs internet).
7. GPS: grant permission, position + distance to Ka'bah shown; deny permission, panel shows the unavailable message and nothing breaks.
8. Chat: A sends text, B receives it; A shares location, B sees it; restart the container, history is still there; wrong room code is rejected.
9. Offline: enable airplane mode, reload — guide, doa, checklist, and 3D map open; chat shows offline state.
10. Update: bump `CACHE_VERSION`, redeploy, the update prompt appears.

- [ ] **Step 2: Record the result**

Write the pass/fail of each item into `~/workspace/umrah-guide/docs/superpowers/plans/2026-12-01-panduan-umroh-verification.md` and fix any failure as a follow-up task before calling the app done.

- [ ] **Step 3: Commit**

```bash
git add docs/superpowers/plans/2026-12-01-panduan-umroh-verification.md
git commit -m "test: end-to-end verification of the Umrah app"
```
