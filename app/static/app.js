import { playDoa } from "./js/tts.js";
import { initMap3D } from "./js/map3d.js";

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
