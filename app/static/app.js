import { playDoa } from "./js/tts.js";
import { initMap3D } from "./js/map3d.js";
import { showScene } from "./js/scenes3d.js";
import { countdownTarget, countdownParts } from "./js/countdown.js";
import { haversineMeters, formatDistance } from "./js/distance.js";
import { registerServiceWorker } from "./js/pwa.js";
import { resolveSender, SENDER_KEY } from "./js/sender.js";

function el(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function doaCard(doa) {
  const card = el("article");
  card.className = "doa-card";

  const arabic = el("p", doa.arabic);
  arabic.className = "doa-arabic";
  arabic.setAttribute("dir", "rtl");
  arabic.setAttribute("lang", "ar");
  card.appendChild(arabic);

  card.appendChild(el("p", doa.latin)).className = "doa-latin";

  const play = el("button", "▶ Dengarkan");
  play.type = "button";
  play.className = "doa-play";
  play.setAttribute("aria-label", `Dengarkan doa: ${doa.latin}`);
  play.addEventListener("click", () => playDoa(doa.arabic));
  card.appendChild(play);

  // Indonesian meaning stays collapsed until the user opens it.
  const details = el("details");
  details.appendChild(el("summary", "Arti (Bahasa Indonesia)"));
  details.appendChild(el("p", doa.meaning));
  card.appendChild(details);

  card.appendChild(el("p", `Sumber: ${doa.source}`)).className = "doa-source";

  return card;
}

function stepSection(step, index) {
  const section = el("section");
  section.className = "guide-step";
  section.id = step.id;

  const heading = el("h3", `${index + 1}. ${step.title}`);
  section.appendChild(heading);
  section.appendChild(el("p", step.description));

  // Small 3D scene for this step (rendered after the section is in the
  // DOM, so the viewer has a size); see renderGuide below.
  const viewer = el("div");
  viewer.className = "scene-viewer";
  viewer.dataset.step = step.id;
  viewer.setAttribute("role", "application");
  viewer.setAttribute("aria-label", `Adegan 3D: ${step.title}`);
  section.appendChild(viewer);

  for (const doa of step.doa ?? []) {
    section.appendChild(doaCard(doa));
  }
  return section;
}

async function renderGuide() {
  const container = document.getElementById("guide");
  try {
    const response = await fetch("/api/guide");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const guide = await response.json();

    document.getElementById("guide-source").textContent =
      `Sumber: ${guide.source}`;
    container.replaceChildren();
    guide.steps.forEach((step, index) => {
      container.appendChild(stepSection(step, index));
    });
    // Render each step's 3D scene now that the viewers are in the DOM.
    // A failed scene must not break the rest of the guide.
    for (const viewer of container.querySelectorAll(".scene-viewer")) {
      try {
        showScene(viewer, viewer.dataset.step);
      } catch (error) {
        viewer.replaceChildren(
          el("p", "Adegan 3D gagal dimuat."),
        );
        console.error("Failed to load 3D scene:", error);
      }
    }
  } catch (error) {
    container.replaceChildren(
      el("p", "Panduan gagal dimuat. Periksa koneksi lalu muat ulang halaman."),
    );
    console.error("Failed to load guide:", error);
  }
}

// ---- PWA — service worker registration + update prompt (Task 10) ----
// The prompt text itself lives in js/pwa.js (UPDATE_MESSAGE) and is
// shown when a new worker takes control (CACHE_VERSION bumped).
registerServiceWorker().catch((error) => {
  console.error("Failed to register service worker:", error);
});
document.getElementById("update-reload")?.addEventListener("click", () => {
  window.location.reload();
});

renderGuide();

async function renderMap() {
  const container = document.getElementById("map3d");
  if (!container) return;
  try {
    const response = await fetch("/api/doors");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const doors = await response.json();
    await initMap3D(container, doors.gates);
  } catch (error) {
    container.replaceChildren(
      el("p", "Peta 3D gagal dimuat. Periksa koneksi lalu muat ulang halaman."),
    );
    console.error("Failed to load 3D map:", error);
  }
}

renderMap();

// ---- Translator (Indonesia <-> Arab) ----

const LANG_LABEL = { id: "Indonesia", ar: "Arab" };
const SPEECH_LANG = { id: "id-ID", ar: "ar-SA" };

// Reads text aloud, following the same speechSynthesis approach as
// playDoa in js/tts.js.
function speak(text, lang) {
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = SPEECH_LANG[lang];
  speechSynthesis.speak(utterance);
}

function phraseCard(phrase) {
  const card = el("article");
  card.className = "phrase-card";

  const arabic = el("p", phrase.arabic);
  arabic.className = "doa-arabic";
  arabic.setAttribute("dir", "rtl");
  arabic.setAttribute("lang", "ar");
  card.appendChild(arabic);

  card.appendChild(el("p", phrase.latin)).className = "doa-latin";
  card.appendChild(el("p", phrase.meaning));

  const play = el("button", "▶ Dengarkan");
  play.type = "button";
  play.className = "doa-play";
  play.setAttribute("aria-label", `Dengarkan frasa: ${phrase.latin}`);
  play.addEventListener("click", () => speak(phrase.arabic, "ar"));
  card.appendChild(play);

  return card;
}

async function renderTranslator() {
  const section = document.getElementById("translator");
  if (!section) return;
  const heading = section.querySelector("h2");
  section.replaceChildren(heading);

  // Direction state: Indonesia -> Arab by default.
  let from = "id";
  let to = "ar";

  // Last successful translation: the swap button copies only this,
  // never the "Menerjemahkan…" / error status text in the output.
  let lastTranslation = "";

  const direction = el("p", `${LANG_LABEL[from]} → ${LANG_LABEL[to]}`);
  direction.className = "translator-direction";
  section.appendChild(direction);

  const input = el("input");
  input.type = "text";
  input.id = "translator-input";
  input.setAttribute("aria-label", "Teks untuk diterjemahkan");
  input.placeholder = "Ketik atau ucapkan teks…";
  section.appendChild(input);

  const controls = el("div");
  controls.className = "translator-controls";

  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  const mic = el("button", "🎤 Ucapkan");
  mic.type = "button";
  mic.id = "translator-mic";
  if (!SpeechRecognition) {
    mic.disabled = true;
    mic.title = "Pengenalan suara tidak didukung browser ini.";
  }
  mic.addEventListener("click", () => {
    const recognition = new SpeechRecognition();
    recognition.lang = SPEECH_LANG[from];
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      input.value = event.results[0][0].transcript;
      translate();
    };
    recognition.onerror = () => {
      output.textContent = "Pengenalan suara gagal. Coba ketik teksnya.";
    };
    recognition.start();
  });
  controls.appendChild(mic);

  const swap = el("button", "⇄ Tukar arah");
  swap.type = "button";
  swap.id = "translator-swap";
  swap.addEventListener("click", () => {
    [from, to] = [to, from];
    direction.textContent = `${LANG_LABEL[from]} → ${LANG_LABEL[to]}`;
    input.setAttribute(
      "dir",
      from === "ar" ? "rtl" : "ltr",
    );
    input.value = lastTranslation;
    output.textContent = "";
  });
  controls.appendChild(swap);

  const go = el("button", "Terjemahkan");
  go.type = "button";
  go.id = "translator-go";
  go.addEventListener("click", translate);
  controls.appendChild(go);

  section.appendChild(controls);

  const output = el("p", "");
  output.id = "translator-output";
  output.className = "translator-output";
  output.setAttribute("dir", "rtl");
  output.setAttribute("lang", "ar");
  section.appendChild(output);

  const speakOut = el("button", "🔊 Dengarkan hasil");
  speakOut.type = "button";
  speakOut.id = "translator-speak";
  speakOut.addEventListener("click", () => {
    if (output.textContent) speak(output.textContent, to);
  });
  section.appendChild(speakOut);

  async function translate() {
    const text = input.value.trim();
    if (!text) return;
    output.textContent = "Menerjemahkan…";
    try {
      const response = await fetch(`/api/translate?code=${encodeURIComponent(loadRoomCode())}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, from, to }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const result = await response.json();
      output.textContent = result.translated;
      lastTranslation = result.translated;
      output.setAttribute("dir", to === "ar" ? "rtl" : "ltr");
      output.setAttribute("lang", to);
    } catch (error) {
      output.textContent = "Terjemahan tidak tersedia. Coba lagi nanti.";
      console.error("Failed to translate:", error);
    }
  }

  // Phrasebook below the translator, as an offline fallback: tap a
  // phrase to hear it spoken in Arabic.
  const list = el("div");
  list.id = "phrasebook";
  section.appendChild(list);
  try {
    const response = await fetch("/api/phrasebook");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const book = await response.json();
    list.appendChild(el("h3", book.title ?? "Frasa Umum"));
    for (const phrase of book.phrases ?? []) {
      list.appendChild(phraseCard(phrase));
    }
  } catch (error) {
    list.replaceChildren(
      el("p", "Frasa gagal dimuat. Periksa koneksi lalu muat ulang halaman."),
    );
    console.error("Failed to load phrasebook:", error);
  }
}

renderTranslator();

// ---- Names (editable in the header, persisted in localStorage) ----

const NAMES_KEY = "umrah-names";
const DEFAULT_NAMES = { name1: "Suami", name2: "Istri" };

function loadNames() {
  try {
    const saved = JSON.parse(localStorage.getItem(NAMES_KEY) ?? "null");
    if (saved && typeof saved.name1 === "string" && typeof saved.name2 === "string") {
      return saved;
    }
  } catch {
    // Corrupt stored value: fall back to defaults.
  }
  return { ...DEFAULT_NAMES };
}

function initNames() {
  const name1 = document.getElementById("name-1");
  const name2 = document.getElementById("name-2");
  if (!name1 || !name2) return;
  const names = loadNames();
  name1.textContent = names.name1;
  name2.textContent = names.name2;
  const save = () => {
    localStorage.setItem(
      NAMES_KEY,
      JSON.stringify({
        name1: name1.textContent.trim() || DEFAULT_NAMES.name1,
        name2: name2.textContent.trim() || DEFAULT_NAMES.name2,
      }),
    );
    // A renamed jemaah renames the "Saya adalah" options too.
    updateChatSenderOptions();
  };
  // Save on every edit and on blur (blur also restores a default if
  // the user emptied a name).
  for (const span of [name1, name2]) {
    span.addEventListener("input", save);
    span.addEventListener("blur", () => {
      if (!span.textContent.trim()) {
        span.textContent = span === name1 ? DEFAULT_NAMES.name1 : DEFAULT_NAMES.name2;
      }
      save();
    });
  }
}

initNames();

// ---- Chat sender identity (per-device, fix wave I1) ----
// Which editable name this device sends as. Stored as "name1" |
// "name2" under SENDER_KEY; anything else (or nothing stored) means
// name1, so an install without a stored choice behaves as before.
function loadSenderKey() {
  try {
    const saved = localStorage.getItem(SENDER_KEY);
    if (saved === "name1" || saved === "name2") return saved;
  } catch {
    // Storage unavailable: fall back to the first name.
  }
  return "name1";
}

function currentSender() {
  return resolveSender(loadNames(), loadSenderKey());
}

// Refresh the "Saya adalah" option labels from the editable names;
// called on load and whenever a name is edited.
function updateChatSenderOptions() {
  const select = document.getElementById("chat-sender");
  if (!select) return;
  const names = loadNames();
  for (const option of select.options) {
    if (option.value === "name1") option.textContent = names.name1;
    if (option.value === "name2") option.textContent = names.name2;
  }
}

// ---- Countdown to departure (fixed target, updated every second) ----

function initCountdown() {
  const element = document.getElementById("countdown");
  if (!element) return;
  const target = countdownTarget();
  const tick = () => {
    const now = new Date();
    if (now >= target) {
      element.textContent = "Sudah berangkat — semoga umrahnya mabrur.";
      return;
    }
    const { days, hours, minutes, seconds } = countdownParts(target, now);
    element.textContent =
      `Berangkat dalam ${days} hari ${hours} jam ${minutes} menit ${seconds} detik ` +
      `(17 Jan 2027, 10:00 WIB)`;
  };
  tick();
  setInterval(tick, 1000);
}

initCountdown();

// ---- Checklist (persisted in localStorage, works offline) ----

function initChecklist() {
  const boxes = document.querySelectorAll("input[type='checkbox'][data-checklist-key]");
  if (!boxes.length) return;
  const progress = document.getElementById("checklist-progress");
  const updateProgress = () => {
    if (!progress) return;
    const done = [...boxes].filter((box) => box.checked).length;
    progress.textContent = `${done} dari ${boxes.length} selesai`;
  };
  for (const box of boxes) {
    const key = `umrah-checklist-${box.dataset.checklistKey}`;
    box.checked = localStorage.getItem(key) === "1";
    box.addEventListener("change", () => {
      localStorage.setItem(key, box.checked ? "1" : "0");
      updateProgress();
    });
  }
  updateProgress();
}

initChecklist();

// ---- Itinerary (fetched from /api/itinerary) ----

function itineraryDay(day) {
  const section = el("section");
  section.className = "itinerary-day";
  const date = new Date(`${day.date}T00:00:00+07:00`);
  const dateText = date.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
  section.appendChild(el("h3", `Hari ${day.day} — ${day.title} (${dateText})`));
  if (day.hotel) section.appendChild(el("p", `Menginap: ${day.hotel}`));
  const list = el("ul");
  for (const activity of day.activities ?? []) {
    list.appendChild(el("li", activity));
  }
  section.appendChild(list);
  return section;
}

async function renderItinerary() {
  const container = document.getElementById("itinerary-content");
  if (!container) return;
  try {
    const response = await fetch("/api/itinerary");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const itinerary = await response.json();
    container.replaceChildren();

    container.appendChild(el("p", `${itinerary.title} — ${itinerary.package}`));

    const flights = el("div");
    flights.appendChild(el("h3", "Penerbangan"));
    const formatFlightTime = (iso) =>
      new Date(iso).toLocaleString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Jakarta",
      });
    for (const leg of [itinerary.outbound, itinerary.return]) {
      if (!leg) continue;
      flights.appendChild(
        el(
          "p",
          `${leg.flight} ${leg.from} → ${leg.to}: berangkat ${formatFlightTime(leg.depart)}, tiba ${formatFlightTime(leg.arrive)}`,
        ),
      );
    }
    container.appendChild(flights);

    const hotels = el("div");
    hotels.appendChild(el("h3", "Hotel"));
    for (const [city, hotel] of [
      ["Makkah", itinerary.hotels?.makkah],
      ["Madinah", itinerary.hotels?.madinah],
    ]) {
      if (!hotel) continue;
      hotels.appendChild(el("p", `${city}: ${hotel.name} — ${hotel.distance_m} m`));
    }
    container.appendChild(hotels);

    const days = el("div");
    days.appendChild(el("h3", "Rencana harian"));
    for (const day of itinerary.days ?? []) {
      days.appendChild(itineraryDay(day));
    }
    container.appendChild(days);
  } catch (error) {
    container.replaceChildren(
      el("p", "Itinerary gagal dimuat. Periksa koneksi lalu muat ulang halaman."),
    );
    console.error("Failed to load itinerary:", error);
  }
}

renderItinerary();

// ---- GPS — position, distances, share location ----

const KAABA = { lat: 21.422487, lon: 39.826206 };
// Masjidil Haram reference point = the Ka'bah coordinates: the Haram
// encloses the Ka'bah, so the distance to the Ka'bah IS the meaningful
// Haram distance.
const MASJIDIL_HARAM = KAABA;

// Fallback hotel pins (approximate map pins, corroborated per hotel)
// used only if /api/itinerary cannot be fetched; the API values —
// lat/lon plus the published distance_m — take precedence.
const FALLBACK_HOTELS = [
  { city: "Makkah", name: "Anjum", lat: 21.424674, lon: 39.819645, distance_m: 250 },
  { city: "Madinah", name: "Nozol Royal Inn", lat: 24.472755, lon: 39.610553, distance_m: 200 },
];

// ---- Share location into the chat (Task 9) ----
// The chat is a WebSocket (GET /ws/chat?code=<ROOM_CODE>): sendChatMessage
// sends {sender, kind: "location", lat, lon} over the chat socket if one
// is open, and otherwise queues the message in pendingChatOutbox, which
// the chat module flushes by calling setChatSocket from the socket's
// `open` event (only then is the socket guaranteed OPEN — see Task 9).
// The GPS panel never breaks because the chat isn't there yet.
let chatSocket = null;
const pendingChatOutbox = [];

export function setChatSocket(socket) {
  chatSocket = socket;
  while (
    chatSocket &&
    chatSocket.readyState === WebSocket.OPEN &&
    pendingChatOutbox.length
  ) {
    chatSocket.send(JSON.stringify(pendingChatOutbox.shift()));
  }
}

export function sendChatMessage(message) {
  if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
    chatSocket.send(JSON.stringify(message));
    return "sent";
  }
  pendingChatOutbox.push(message);
  return "queued";
}

async function loadHotels() {
  try {
    const response = await fetch("/api/itinerary");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const itinerary = await response.json();
    const hotels = [];
    for (const [city, hotel] of [
      ["Makkah", itinerary.hotels?.makkah],
      ["Madinah", itinerary.hotels?.madinah],
    ]) {
      if (hotel && typeof hotel.lat === "number" && typeof hotel.lon === "number") {
        hotels.push({
          city,
          name: hotel.name,
          lat: hotel.lat,
          lon: hotel.lon,
          distance_m: hotel.distance_m,
        });
      }
    }
    if (hotels.length) return hotels;
  } catch (error) {
    console.error("Failed to load hotel coordinates:", error);
  }
  return FALLBACK_HOTELS;
}

function initGps() {
  const status = document.getElementById("gps-status");
  const coordsEl = document.getElementById("gps-coords");
  const distancesEl = document.getElementById("gps-distances");
  const shareButton = document.getElementById("gps-share");
  const shareStatus = document.getElementById("gps-share-status");
  if (!status || !coordsEl || !distancesEl || !shareButton || !shareStatus) return;

  const unavailable = () => {
    status.textContent = "Lokasi tidak tersedia — periksa izin lokasi";
  };

  if (!("geolocation" in navigator)) {
    unavailable();
    return;
  }

  let currentPosition = null;

  shareButton.addEventListener("click", () => {
    if (!currentPosition) return;
    // Sender is this device's chosen identity (see currentSender).
    const message = {
      sender: currentSender(),
      kind: "location",
      lat: currentPosition.coords.latitude,
      lon: currentPosition.coords.longitude,
    };
    const result = sendChatMessage(message);
    shareStatus.textContent =
      result === "sent"
        ? "Lokasi dibagikan ke chat."
        : "Lokasi tersimpan — akan dikirim saat chat terhubung";
  });

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      currentPosition = position;
      const { latitude, longitude } = position.coords;
      status.textContent = "Posisi ditemukan.";
      coordsEl.textContent = `Posisi saya: ${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;

      const targets = [
        { label: "Ka'bah", lat: KAABA.lat, lon: KAABA.lon },
        { label: "Masjidil Haram (diukur ke Ka'bah)", lat: MASJIDIL_HARAM.lat, lon: MASJIDIL_HARAM.lon },
      ];
      for (const hotel of await loadHotels()) {
        targets.push({
          label: `Hotel ${hotel.name} (${hotel.city})`,
          lat: hotel.lat,
          lon: hotel.lon,
          walking_m: hotel.distance_m,
        });
      }

      // Distances are computed client-side from distance.js, so they
      // work offline once the page is cached.
      distancesEl.replaceChildren();
      for (const target of targets) {
        const live = haversineMeters(latitude, longitude, target.lat, target.lon);
        let text = `${target.label}: ${formatDistance(live)}`;
        if (typeof target.walking_m === "number") {
          // The published figure is the walking distance to the nearest
          // mosque gate, not the straight line to the centre, so it is
          // smaller than the live straight-line distance above.
          text += ` (jalan kaki ke pintu masjid terdekat: ${target.walking_m} m)`;
        }
        distancesEl.appendChild(el("li", text));
      }
      shareButton.disabled = false;
    },
    () => {
      unavailable();
    },
    { timeout: 10000 },
  );
}

initGps();

// ---- Chat — one WebSocket room for the couple (Task 9) ----
// History is loaded from GET /api/chat/messages on join; new messages
// arrive over GET /ws/chat?code=<ROOM_CODE> and are broadcast by the
// server to both phones. Text is sent through sendChatMessage, the same
// path the GPS "share location" button uses, so a location shared
// before the socket opens is queued in pendingChatOutbox and flushed
// once the socket is open (see setChatSocket).

const ROOM_CODE_KEY = "umrah-room-code";
const DEFAULT_ROOM_CODE = "umrah-2027";

function loadRoomCode() {
  try {
    const saved = localStorage.getItem(ROOM_CODE_KEY);
    if (saved) return saved;
  } catch {
    // Storage unavailable: fall back to the default code.
  }
  return DEFAULT_ROOM_CODE;
}

function saveRoomCode(code) {
  try {
    localStorage.setItem(ROOM_CODE_KEY, code);
  } catch {
    // Storage unavailable: the code still works for this session.
  }
}

function renderChatMessage(message) {
  const item = el("li");
  item.className = "chat-message";
  if (message.kind === "location" && typeof message.lat === "number" && typeof message.lon === "number") {
    item.textContent = `${message.sender}: Lokasi dibagikan: ${message.lat}, ${message.lon}`;
  } else {
    item.textContent = `${message.sender}: ${message.text ?? ""}`;
  }
  return item;
}

function initChat() {
  const status = document.getElementById("chat-status");
  const codeForm = document.getElementById("chat-code-form");
  const codeInput = document.getElementById("chat-code");
  const messagesEl = document.getElementById("chat-messages");
  const form = document.getElementById("chat-form");
  const input = document.getElementById("chat-input");
  const sendStatus = document.getElementById("chat-send-status");
  if (!status || !codeForm || !codeInput || !messagesEl || !form || !input || !sendStatus) return;

  codeInput.value = loadRoomCode();
  let socket = null;

  // Per-device sender identity: label the options from the editable
  // names, restore this device's stored choice, persist changes.
  const senderSelect = document.getElementById("chat-sender");
  if (senderSelect) {
    updateChatSenderOptions();
    senderSelect.value = loadSenderKey();
    senderSelect.addEventListener("change", () => {
      try {
        localStorage.setItem(SENDER_KEY, senderSelect.value);
      } catch {
        // Storage unavailable: the choice still applies this session.
      }
    });
  }

  async function loadHistory(code) {
    try {
      const response = await fetch(`/api/chat/messages?code=${encodeURIComponent(code)}`);
      if (response.status === 403) {
        status.textContent = "Kode ruangan salah — periksa kode lalu coba lagi.";
        return false;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const history = await response.json();
      messagesEl.replaceChildren();
      for (const message of history) {
        messagesEl.appendChild(renderChatMessage(message));
      }
      return true;
    } catch (error) {
      status.textContent = "Riwayat chat gagal dimuat. Periksa koneksi lalu muat ulang halaman.";
      console.error("Failed to load chat history:", error);
      return false;
    }
  }

  function connect(code) {
    if (socket) socket.close();
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    socket = new WebSocket(
      `${protocol}//${window.location.host}/ws/chat?code=${encodeURIComponent(code)}`,
    );
    socket.addEventListener("open", () => {
      status.textContent = "Chat terhubung.";
      // Flush queued messages (e.g. a location shared before the
      // socket opened) — only now is the socket guaranteed OPEN.
      setChatSocket(socket);
    });
    socket.addEventListener("message", (event) => {
      try {
        messagesEl.appendChild(renderChatMessage(JSON.parse(event.data)));
      } catch (error) {
        console.error("Failed to parse chat message:", error);
      }
    });
    socket.addEventListener("close", () => {
      status.textContent = "Chat terputus — masuk kembali untuk menyambung.";
    });
    socket.addEventListener("error", () => {
      status.textContent = "Chat tidak dapat terhubung — periksa kode ruangan dan koneksi.";
    });
  }

  codeForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const code = codeInput.value.trim();
    if (!code) return;
    saveRoomCode(code);
    if (await loadHistory(code)) connect(code);
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    const result = sendChatMessage({
      sender: currentSender(),
      kind: "text",
      text,
    });
    sendStatus.textContent =
      result === "sent"
        ? ""
        : "Pesan tersimpan — akan dikirim saat chat terhubung.";
    input.value = "";
  });

  // Join automatically with the saved (or default) code.
  loadHistory(loadRoomCode()).then((ok) => {
    if (ok) connect(loadRoomCode());
  });
}

initChat();
