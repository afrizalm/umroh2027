import { playDoa } from "./js/tts.js";
import { initMap3D } from "./js/map3d.js";
import { showScene } from "./js/scenes3d.js";
import { countdownTarget, countdownParts } from "./js/countdown.js";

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
    input.value = output.textContent;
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
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, from, to }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const result = await response.json();
      output.textContent = result.translated;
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
    for (const leg of [itinerary.outbound, itinerary.return]) {
      if (!leg) continue;
      flights.appendChild(
        el(
          "p",
          `${leg.flight} ${leg.from} → ${leg.to}: berangkat ${leg.depart}, tiba ${leg.arrive}`,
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
