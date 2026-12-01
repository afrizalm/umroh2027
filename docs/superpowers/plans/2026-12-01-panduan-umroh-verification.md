# Verifikasi End-to-End — Aplikasi Panduan Umroh

- **Tanggal verifikasi:** 1 Desember 2026, ~09:34–10:00 WIB
- **Cabang:** `feature/panduan-umroh`
- **Komit yang diverifikasi:** `59a878c` ("feat: Docker packaging and deployment guide")
- **Metode:** verifikasi dari VM workspace (bukan dari HP dan bukan dari container yang sudah di-deploy). Server release dijalankan dari binary `target/release/umrah-guide` dengan `ROOM_CODE=test-code` dan database scratch `CHAT_DB=/tmp/umrah-t12-chat.db` (dihapus setelah verifikasi). Tidak ada perubahan kode aplikasi; `CACHE_VERSION` tidak di-bump.
- **Arti verdict:**
  - **PASS** — item sepenuhnya terverifikasi dari VM.
  - **NOT-VERIFIABLE-HERE** — item (atau bagian intinya) membutuhkan HP/browser nyata, container yang sudah di-deploy, atau layanan eksternal yang sedang tidak tersedia; bagian yang *bisa* diverifikasi dari VM dicantumkan sebagai sub-check beserta buktinya. Item seperti ini **bukan** PASS.
  - **FAIL** — item terverifikasi gagal. Tidak ada item FAIL pada putaran ini.

## Ringkasan hasil

| Item | Verdict | Catatan |
|------|---------|---------|
| 1. URL publik + PWA di dua HP | NOT-VERIFIABLE-HERE | Binary release + manifest + SW terverifikasi dari VM; instalasi di HP belum |
| 2. Panduan: 5 rukun, Talbiyah, arti collapsed | NOT-VERIFIABLE-HERE | Konten API + wiring TTS + `<details>` terverifikasi; audio keluar dari speaker HP belum |
| 3. Peta 3D + penanda pintu | NOT-VERIFIABLE-HERE | Geometri (`buildModel`, y-datum) + posisi pintu terverifikasi lewat test; tampilan visual + ketuk penanda belum |
| 4. Itinerary | PASS | Semua nilai terverifikasi lewat `/api/itinerary` + test |
| 5. Countdown sama di dua HP | NOT-VERIFIABLE-HERE | Target tetap `2027-01-17T10:00:00+07:00` terverifikasi lewat test; kecocokan dua HP beda timezone belum |
| 6. Translator suara | NOT-VERIFIABLE-HERE | Wiring mic/TTS + proxy terverifikasi; MyMemory sedang 502 (kuota habis) sehingga terjemahan live tidak bisa didemonstrasikan saat ini |
| 7. GPS | NOT-VERIFIABLE-HERE | Haversine + pesan penolakan + wiring panel terverifikasi; posisi GPS nyata belum |
| 8. Chat | PASS | Dua klien, lokasi, restart/persistensi, kode salah — semuanya terverifikasi live |
| 9. Offline (airplane mode) | NOT-VERIFIABLE-HERE | Routing SW + precache + fallback terverifikasi statis + test; reload offline sungguhan belum |
| 10. Update (`CACHE_VERSION`) | NOT-VERIFIABLE-HERE | Wiring `controllerchange` → prompt terverifikasi; alur bump–redeploy–prompt live belum (dan sengaja tidak di-bump di sini) |
| Docker image build | Terbuka untuk deploy host | YAML parse + Dockerfile terverifikasi; `docker build`/`compose up` belum (Docker tidak ada di workspace) |

## Hasil test otomatis (dijalankan di sini, bukan mengutip laporan sebelumnya)

- **Rust — `cargo test` (server release berjalan, `ROOM_CODE=test-code`): 12 passed, 0 failed, 1 ignored.**
  - `chat_ws` 4/4 (dua klien bertukar pesan; lokasi di-broadcast + disimpan; kode salah ditolak di WS; riwayat kode salah 403)
  - `content` 4/4 (5 rukun berurutan; itinerary Dream Tour; 5 pintu utama; phrasebook ≥ 20)
  - `doors` 1/1, `geo` 2/2, `health` 1/1
  - `translate` 1 ignored (test `translates_indonesian_to_arabic`, lihat bagian "Status test translate" di bawah)
- **Node — `node --test static/js/*.test.js`: 29/29 passing, 0 fail.**
  Termasuk: countdown target, haversine JS, doa TTS `ar-SA`, scene tiap langkah, geometri `buildModel` (perbaikan y-datum Task 4), dan PWA (manifest, `sw.js` versi cache `umrah-v1`, precache ada di disk, routing network-first untuk API live, prompt update, pesan offline first-visit).
- **Build release:** `cargo build --release` — PASS (selesai 0,55 dtk, binary sudah ada dari Task 11; `target/release/umrah-guide`, 8.483.936 byte).

## Pemeriksaan server live (binary release, `ROOM_CODE=test-code`, DB scratch)

Semua curl di bawah terhadap server release yang dijalankan dari VM:

- `GET /health` → `{"status":"ok"}` (200).
- `GET /api/guide` → langkah `["niat-ihram", "tawaf", "sai", "cukur", "tertib"]`; Talbiyah Arab `لَبَّيْكَ اللَّهُمَّ…`, Latin `Labbaik Allahumma labbaik…`, `source` = "Sahih al-Bukhari 1549; Sahih Muslim 1184 (hadis Ibnu Umar); juga dalam buku Doa dan Zikir Manasik Haji dan Umrah, hlm. 112"; **semua** doa punya `source` tidak kosong.
- `GET /api/doors` → 5 pintu (King Abdulaziz, Al-Fath, Umrah, King Fahd, King Abdullah), masing-masing dengan `position {x, z}`; `notes`: 95 pintu bangunan lama + 79 bangunan baru, 4 lantai, Raudhah memakai tasreh sejak 2022.
- `GET /api/itinerary` → outbound SV 817 CGK→JED `2027-01-17T10:00+07:00`–`15:55+07:00`; return SV 826 JED→CGK `2027-01-25T09:05+07:00`–`22:45+07:00`; hotel Makkah Anjum 250 m, Madinah Nozol Royal Inn 200 m; 9 hari; hari ke-4 "Kereta Haramain ke Makkah dan Umrah"; hari ke-8 "Thawaf Wada' dan city tour Jeddah".
- `GET /api/phrasebook` → 24 frasa (contoh pertama: `السَّلَامُ عَلَيْكُمْ` / "Assalamu'alaikum").
- `GET /` → 200; semua marker seksi ada di `index.html`: `guide`, `map3d`, `translator`, `checklist`, `countdown`, `gps`, `chat`, `itinerary`, `update-prompt`/`update-message`, link `manifest`. Catatan: adegan 3D tiap langkah **tidak** punya `id="scenes"` — adegan di-render sebagai div `.scene-viewer` di dalam tiap langkah panduan (`static/app.js:56,83`, `showScene` dari `js/scenes3d.js`); itu sesuai desain Task 5, bukan kekurangan.
- `GET /manifest.json` → 200, parse OK: name "Panduan Umroh", short_name "Umroh", display "standalone", `start_url` "/", ikon 192 + 512.
- `GET /sw.js` → 200, `CACHE_VERSION = "v1"`, `CACHE_NAME = umrah-v1`.
- `GET /icons/icon-192.png` dan `/icons/icon-512.png` → 200, `image/png`.
- Modul JS → semua 200: `/app.js`, `/js/countdown.js`, `/js/distance.js`, `/js/tts.js`, `/js/map3d.js`, `/js/scenes3d.js`, `/js/pwa.js`, `/vendor/three.min.js`, `/style.css`.

## Item 1 — URL publik + PWA di dua HP

**Verdict: NOT-VERIFIABLE-HERE**

- **Alasan:** tidak ada container yang sudah di-deploy dan tidak ada URL publik di workspace ini; tidak ada HP. Instalasi PWA (Android Chrome / iPhone Safari) hanya bisa dilakukan dari browser HP sungguhan.
- **Sub-check yang terverifikasi dari VM (PASS):** binary release menyala dan melayani `/` + `/manifest.json` (lihat "Pemeriksaan server live"); test Node PWA (`pwa.test.js`, bagian dari 29/29) memastikan manifest punya field wajib + ikon asli, `sw.js` punya cache berversi `umrah-v1` dan precache yang ada di disk, dan `index.html` menautkan manifest + membawa prompt update.
- **Yang harus dilakukan parent/user untuk memverifikasi:** deploy container di host (lihat bagian Docker), buka URL publik lewat HTTPS di HP A dan HP B, pasang sebagai PWA di keduanya (Android: Chrome → "Tambahkan ke Layar utama"/"Instal aplikasi"; iPhone: Safari → Bagikan → "Tambahkan ke Layar Utama"), pastikan ikon "Umroh" muncul dan aplikasi terbuka standalone.

## Item 2 — Panduan: 5 rukun, Talbiyah, arti collapsed

**Verdict: NOT-VERIFIABLE-HERE** (konten + wiring PASS; pemutaran audio live belum)

- **Sub-check terverifikasi (PASS):**
  - `/api/guide` mengembalikan 5 rukun berurutan (`niat-ihram`, `tawaf`, `sai`, `cukur`, `tertib`) — juga dicakup test Rust `guide_has_five_rukun_in_order` (PASS).
  - Talbiyah ada dengan teks Arab, Latin, arti, dan `source` terverifikasi (lihat "Pemeriksaan server live").
  - Arti Indonesia di-render collapsed: `static/app.js:34-37` membungkus arti dalam elemen `<details>` dengan `<summary>` "Arti (Bahasa Indonesia)".
  - Tombol putar memanggil `playDoa(doa.arabic)` (`static/app.js:30`); `static/js/tts.js:4-7` membuat `SpeechSynthesisUtterance` dengan `lang = "ar-SA"` dan `speechSynthesis.speak` — dicakup test Node `doa.test.js` ("doa play uses Arabic TTS", bagian dari 29/29).
  - Teks Arab di-render RTL: kartu doa memakai `dir="rtl"` (`static/app.js`, kartu doa; frasa juga `dir="rtl"`).
  - Sumber ditampilkan di halaman: `static/app.js:75` mengisi `#guide-source` dari `guide.source`.
- **Yang harus dilakukan parent/user untuk memverifikasi:** buka Panduan di HP, periksa urutan 5 rukun, ketuk tombol putar pada kartu Talbiyah dan dengarkan audio Arab keluar dari speaker, pastikan arti tersembunyi sampai `<details>` dibuka, dan periksa teks Arab tampil RTL dengan shaping yang benar.

## Item 3 — Peta 3D + penanda pintu

**Verdict: NOT-VERIFIABLE-HERE** (geometri + data PASS; tampilan visual + ketuk belum)

- **Sub-check terverifikasi (PASS):**
  - Test Node `map3d.test.js` (bagian dari 29/29) mencakup geometri `buildModel`, termasuk perbaikan y-datum dari Task 4.
  - `static/js/map3d.js:112` membangun model: ground, platform masjid, Ka'bah, tawaf ring (Mataf), koridor sa'i Safa–Marwah, dan satu marker per pintu; `initMap3D` mengambil `/api/doors` dan menempatkan marker di `{x, z}` (`map3d.js:167-172`).
  - `/api/doors` mengembalikan 5 pintu dengan posisi model yang valid (lihat "Pemeriksaan server live"); test Rust `doors_have_model_positions` PASS.
  - `static/vendor/three.min.js` terlayani (200).
- **Yang harus dilakukan parent/user untuk memverifikasi:** buka seksi Peta 3D di HP/browser, pastikan Ka'bah, tawaf ring, dan koridor sa'i terlihat; orbit dan zoom berfungsi; ketuk tiap penanda pintu dan pastikan nama + keterangannya muncul.

## Item 4 — Itinerary

**Verdict: PASS**

- **Bukti:** `GET /api/itinerary` mengembalikan persis nilai yang dipatok spesifikasi (lihat "Pemeriksaan server live"): SV 817 17 Jan 2027 10:00–15:55 WIB, SV 826 25 Jan 2027 09:05–22:45 WIB, Anjum 250 m, Nozol Royal Inn 200 m, 9 hari, hari ke-4 kereta Haramain Madinah→Makkah, hari ke-8 Thawaf Wada' + city tour Jeddah. Test Rust `itinerary_matches_dream_tour_package` PASS.
- **Catatan:** yang terverifikasi adalah data + API-nya; tampilan halaman itinerary di HP belum dilihat (bagian dari verifikasi browser item 1 — halaman dirender dari endpoint yang sama, `static/app.js` itinerary page).

## Item 5 — Countdown sama di dua HP

**Verdict: NOT-VERIFIABLE-HERE** (matematika target tetap PASS; kecocokan dua HP belum)

- **Sub-check terverifikasi (PASS):** `static/js/countdown.js:5-6` — `countdownTarget()` mengembalikan `new Date("2027-01-17T10:00:00+07:00")`, yaitu target tetap 17 Jan 2027 10:00 WIB, bukan tanggal lokal HP. Test Node `countdown.test.js` memastikan `target.toISOString() === "2027-01-17T03:00:00.000Z"` (10:00 WIB = 03:00 UTC) — bagian dari 29/29. Karena targetnya absolut (dengan offset +07:00), hitung mundur yang dihitung dari target ini secara matematis sama di zona waktu mana pun.
- **Yang harus dilakukan parent/user untuk memverifikasi:** buka aplikasi di dua HP dengan zona waktu berbeda (mis. satu WIB, satu zona lain), bandingkan tanggal target dan sisa hari/jam yang ditampilkan — keduanya harus menunjukkan target 17 Jan 2027 dan hitung mundur yang sama.

## Item 6 — Translator suara

**Verdict: NOT-VERIFIABLE-HERE** (wiring + jalur 502 PASS; bicara live + terjemahan live belum — dan saat ini terhalang kuota MyMemory)

- **Sub-check terverifikasi (PASS):**
  - `static/app.js:134,196-210`: mic memakai `SpeechRecognition`/`webkitSpeechRecognition` dengan `SPEECH_LANG = { id: "id-ID", ar: "ar-SA" }`; bila tidak didukung browser, tombol mic dinonaktifkan dengan keterangan "Pengenalan suara tidak didukung browser ini."
  - Speak-out memakai `speechSynthesis` dengan `lang` yang sama (`speak()` di `app.js:137-141`); tiap kartu phrasebook punya tombol "▶ Dengarkan" yang membacakan teks Arab.
  - Proxy server `src/translate.rs`: memvalidasi input (400 bila kosong/bahasa tidak valid), memanggil MyMemory `https://api.mymemory.translated.net/get?q=…&langpair=id|ar`, dan mengembalikan 502 `{"error": "translation unavailable"}` bila provider gagal — termasuk bila body 200 provider membawa `responseStatus` 429 (kuota harian habis).
  - Jalur 502 terverifikasi live: `POST /api/translate {"text":"selamat pagi","from":"id","to":"ar"}` → **HTTP 502 `{"error":"translation unavailable"}`** (dijalankan 1 Des ~09:41 WIB).
  - Phrasebook 24 frasa terlayani sebagai fallback offline (`/api/phrasebook`).
- **Status test translate (penting):** test Rust `translates_indonesian_to_arabic` tetap `#[ignore]` (butuh internet) dan **GAGAL bila dijalankan eksplisit saat ini**: `cargo test --test translate -- --ignored` → `assertion left == right failed, left: 502, right: 200`. Ini **bukan** cacat kode aplikasi — server berperilaku sesuai spesifikasi (502 saat provider gagal); penyebabnya adalah kuota gratis MyMemory yang sedang habis (sesuai ruling Task 6). **Syarat re-run:** ulangi test ini setelah kuota MyMemory reset (biasanya harian); test harus PASS (200 + terjemahan Arab tidak kosong dan berbeda dari input) sebelum translator dinyatakan terverifikasi end-to-end.
- **Yang harus dilakukan parent/user untuk memverifikasi:** setelah kuota MyMemory pulih, di HP dengan internet: ketuk mic, ucapkan Bahasa Indonesia, pastikan hasil terjemahan Arab muncul dan dibacakan dalam bahasa Arab; coba arah sebaliknya (Arab → Indonesia); pastikan phrasebook bisa diketuk dan dibacakan.

## Item 7 — GPS

**Verdict: NOT-VERIFIABLE-HERE** (matematika + pesan penolakan + wiring PASS; posisi nyata belum)

- **Sub-check terverifikasi (PASS):**
  - Haversine Rust + JS: test `kaaba_to_masjid_nabawi_is_about_340km` (Rust `tests/geo.rs` dan Node `distance.test.js`) PASS — jarak Ka'bah → Masjid Nabawi ≈ 340 km (rentang 335–345 km); `same_point_is_zero` PASS.
  - Panel GPS (`static/app.js:540-617`, `initGps`): memakai `navigator.geolocation.getCurrentPosition` dengan timeout 10 dtk; saat berhasil menampilkan koordinat + jarak ke Ka'bah (21.422487, 39.826206), Masjidil Haram, dan hotel (dihitung client-side dari `distance.js`, jadi bekerja offline setelah halaman ter-cache); tombol "Bagikan lokasi" mengirim pesan `{sender, kind: "location", lat, lon}` ke chat.
  - Penolakan/ketidaktersediaan: callback error `getCurrentPosition` **dan** ketiadaan `navigator.geolocation` sama-sama memanggil `unavailable()`, yang menampilkan teks persis **"Lokasi tidak tersedia — periksa izin lokasi"** (`app.js:546-548,551-553,612-614`); tidak ada yang lain yang pecah oleh jalur ini (fungsi mengembalikan lebih awal).
- **Yang harus dilakukan parent/user untuk memverifikasi:** di HP, izinkan lokasi dan pastikan koordinat + jarak ke Ka'bah ditampilkan; lalu tolak izin lokasi (atau matikan layanan lokasi) dan pastikan panel menampilkan pesan "Lokasi tidak tersedia — periksa izin lokasi" sementara sisa aplikasi tetap berfungsi.

## Item 8 — Chat

**Verdict: PASS**

- **Bukti (dijalankan live terhadap server release, `ROOM_CODE=test-code`, DB scratch `/tmp/umrah-t12-chat.db`):**
  - Test Rust `tests/chat_ws.rs` 4/4 PASS melawan server yang sedang berjalan: `two_clients_exchange_messages` (A kirim "halo", B menerima), `location_message_is_broadcast_and_stored` (lokasi di-broadcast dan disimpan), `wrong_code_is_rejected` (WS handshake kode salah ditolak), `wrong_code_history_is_forbidden` (riwayat kode salah 403).
  - Verifikasi manual lewat curl setelah test: `GET /api/chat/messages?code=test-code` mengembalikan kedua pesan yang ditulis test — teks `{"sender":"Suami","kind":"text","text":"halo"}` dan lokasi `{"sender":"Istri","kind":"location","lat":21.422487,"lon":39.826206}`; `GET /api/chat/messages?code=wrong` → **403 `{"error":"wrong room code"}`**.
  - **Persistensi setelah restart (verifikasi bersih):** server dihentikan (port 8080 dipastikan bebas — `curl /health` gagal), lalu server **baru** (PID berbeda) dijalankan dengan DB scratch yang sama; `GET /api/chat/messages?code=test-code` mengembalikan **kedua pesan yang sama persis** (id `msg-1796092474379-0` dan `msg-1796092474380-1`). Riwayat bertahan melewati restart. Catatan kejujuran: percobaan restart pertama tidak valid — proses lama masih memegang port sehingga server kedua gagal bind (`Address already in use` di log) — dan tidak dipakai sebagai bukti; verifikasi di atas adalah pengulangan bersih setelah port dipastikan bebas.
  - Rendering di sisi penerima: `renderChatMessage` (`app.js:648-657`) menampilkan pesan lokasi sebagai `"<sender>: Lokasi dibagikan: <lat>, <lon>"`; pesan offline yang dikirim sebelum socket terbuka diantre di `pendingChatOutbox` dan dikirim saat socket terbuka; status chat menampilkan "Chat terhubung." / "Chat terputus — masuk kembali untuk menyambung." / "Chat tidak dapat terhubung — periksa kode ruangan dan koneksi."; riwayat kode salah menampilkan "Kode ruangan salah — periksa kode lalu coba lagi."
- **Yang tersisa di luar VM:** pertukaran pesan antara dua HP sungguhan lewat URL publik (membutuhkan deploy + dua HP); protokol dan penyimpanannya sudah terverifikasi di sini.

## Item 9 — Offline (airplane mode)

**Verdict: NOT-VERIFIABLE-HERE** (routing + precache + fallback PASS secara statis; reload offline sungguhan belum)

- **Sub-check terverifikasi (PASS):**
  - `static/sw.js`: cache-first untuk shell + konten + Three.js vendored; network-first untuk `/api/chat/*` dan `/api/translate` (fungsi `isLiveApi`), dengan respons 503 `{"error":"offline"}` bila fetch live gagal saat offline; navigasi dengan cache kosong + tanpa jaringan mengembalikan halaman inline 503 berisi **"Butuh internet saat pertama membuka aplikasi"**, bukan halaman kosong (`sw.js:41-58`).
  - `PRECACHE_URLS` (18 entri): `/`, `/index.html`, `/style.css`, `/app.js`, `/manifest.json`, kedua ikon, `/js/tts.js`, `/js/map3d.js`, `/js/scenes3d.js`, `/js/countdown.js`, `/js/distance.js`, `/js/pwa.js`, `/vendor/three.min.js`, `/api/guide`, `/api/itinerary`, `/api/doors`, `/api/phrasebook`. Test Node `pwa.test.js` memastikan setiap entri precache ada di disk (bagian dari 29/29). Semua 18 URL terlayani 200 dari server release (dicek via curl untuk modul JS/ikon; keempat endpoint `/api/*` dicek di atas).
  - Status offline chat: `app.js` menampilkan status "Chat terputus…" / "Chat tidak dapat terhubung…" saat socket gagal, dan pesan yang dikirim saat offline diantre (`pendingChatOutbox`) untuk dikirim saat terhubung kembali.
  - Checklist + nama tersimpan di `localStorage` (`umrah-checklist-*`, `umrah-names`) sehingga bekerja offline; jarak GPS dihitung client-side (`distance.js`).
- **Yang harus dilakukan parent/user untuk memverifikasi:** di HP, buka aplikasi sekali saat online (agar cache terisi), lalu aktifkan airplane mode dan muat ulang — panduan, doa, checklist, dan peta 3D harus tetap terbuka; chat harus menunjukkan status offline; lalu hapus data situs dan buka tanpa internet — harus muncul pesan "Butuh internet saat pertama membuka aplikasi", bukan halaman kosong.

## Item 10 — Update (`CACHE_VERSION`)

**Verdict: NOT-VERIFIABLE-HERE** (wiring prompt PASS; alur bump–redeploy–prompt live belum — sengaja tidak dilakukan di sini)

- **Sub-check terverifikasi (PASS):**
  - `CACHE_VERSION` saat ini `"v1"` (`static/sw.js:15`); `CACHE_NAME = umrah-v1`; saat aktivasi, cache lama berawalan `umrah-` yang bukan versi aktif dihapus (`sw.js:69-81`).
  - `static/js/pwa.js:5-8,28-33`: `registerServiceWorker` mendaftarkan `/sw.js` dan memasang listener `controllerchange` yang memanggil `showUpdatePrompt`, menampilkan banner `#update-prompt` dengan pesan persis **"Versi baru tersedia — muat ulang"** (`UPDATE_MESSAGE`, `pwa.js:8`). Elemen `#update-prompt` + `#update-message` ada di `static/index.html:32-33`.
  - Test Node `pwa.test.js` (bagian dari 29/29): "update prompt message is exact", "showUpdatePrompt reveals the banner with the exact message", dan "registerServiceWorker registers /sw.js and shows the prompt on controllerchange" — semuanya PASS.
  - **Tidak dilakukan:** `CACHE_VERSION` **tidak** di-bump untuk menguji item ini, karena itu akan mengubah versi yang dikirim — sesuai instruksi koordinator, verifikasi di sini statis saja.
- **Yang harus dilakukan parent/user untuk memverifikasi:** ubah `CACHE_VERSION` di `static/sw.js` (mis. `"v2"`), rebuild + redeploy container, buka aplikasi di HP yang sudah memasang versi lama — prompt "Versi baru tersedia — muat ulang" harus muncul; setelah muat ulang, konten baru harus tampil dan cache lama terhapus.

## Docker image build

**Status: TERBUKA untuk deploy host (belum terverifikasi live).**

- **Bukti yang terverifikasi dari VM:**
  - `docker-compose.yml` ter-parse dengan PyYAML: service `umrah-guide`, `build: .`, `image: umrah-guide`, `container_name: umrah-guide`, `ports: ["8080:8080"]`, `volumes: ["./data:/app/data"]`, `env_file: [".env"]`, `restart: unless-stopped`.
  - `Dockerfile` dibaca instruksi demi instruksi — masing-masing beralasan: multi-stage `rust:1-bookworm` builder (`cargo build --release`) → `debian:bookworm-slim` runtime; `COPY Cargo.toml Cargo.lock` + `COPY src` dulu (layer cache); runtime menginstal `libssl3` + `ca-certificates` (dibuktikan `ldd` Task 11: binary me-link OpenSSL dinamis; sertifikat root untuk HTTPS ke MyMemory); `COPY` binary `umrah-guide` + `static/`; `RUN mkdir -p /app/data`; `EXPOSE 8080`; `CMD ["./umrah-guide"]`. rusqlite `bundled` sehingga image slim tidak butuh libsqlite3.
  - `cargo build --release` PASS (binary yang sama dengan yang dipakai image); `CHAT_DB`/`DATABASE_PATH` override dan default relatif `data/app.db` cocok dengan `WORKDIR /app` + volume compose `./data:/app/data`.
- **Belum terverifikasi:** `docker build -t umrah-guide .` dan `docker compose up -d` **tidak bisa** dijalankan di workspace ini — `command -v docker` → `docker NOT FOUND`. Ini sesuai catatan komit Task 11.
- **Yang harus dilakukan di deploy host:** dari `app/`, jalankan `docker build -t umrah-guide .` lalu `docker compose up -d` (dengan `.env` berisi `ROOM_CODE` rahasia), kemudian `curl http://127.0.0.1:8080/health` harus mengembalikan `{"status":"ok"}` sebelum URL publik diumumkan.

## Status test translate (MyMemory)

- Test `translates_indonesian_to_arabic` (`tests/translate.rs`) bersifat `#[ignore]` karena butuh internet.
- Dijalankan eksplisit 1 Des ~09:41 WIB melawan server release: **FAIL — HTTP 502, bukan 200** (`assertion left == right failed, left: 502, right: 200`). Respons live: `POST /api/translate` → 502 `{"error":"translation unavailable"}`.
- Penyebab: kuota gratis harian MyMemory sedang habis (provider mengembalikan `responseStatus` 429 di dalam body 200; `src/translate.rs` memperlakukannya sebagai gagal, sesuai spesifikasi Task 6). Kode aplikasi berperilaku benar; layanan eksternalnya yang sedang tidak tersedia.
- **Syarat re-run:** jalankan `cargo test --test translate -- --ignored` lagi setelah kuota MyMemory reset (biasanya harian). Harus PASS sebelum translator dinyatakan terverifikasi end-to-end.

## Pembersihan setelah verifikasi

- Server test dihentikan; port 8080 bebas (dicek dengan `curl /health` yang gagal setelah stop).
- Database scratch `/tmp/umrah-t12-chat.db` dan log server dihapus.
- Working tree bersih kecuali file verifikasi ini (satu komit baru, lihat laporan Task 12).
