# Desain: Aplikasi Panduan Umroh (Pasangan) + Guide 3D + Voice Translator

- **Tanggal:** 1 Desember 2026
- **Status:** Disetujui user 1 Des 08:15 WIB — pembangunan berjalan (Subagent-driven, dipilih user 08:20 WIB)
- **Pemilik:** pasangan suami istri, berangkat umroh **Minggu, 17 Januari 2027**
- **Bentuk:** aplikasi web PWA (Rust, container Docker), dibuka lewat browser di HP/komputer dan bisa dipasang sebagai aplikasi

## Maksud dan alasan

Panduan umroh pribadi untuk pasangan yang berangkat 17 Jan 2027. Bukan
untuk publik atau travel — menemani mereka berdua dari persiapan sampai
pelaksanaan di sana: paham urutan ritualnya, tahu harus ke mana di
lapangan, bisa berkomunikasi dalam bahasa Arab saat dibutuhkan, saling
tahu posisi satu sama lain, bisa saling berkirim pesan, dan
tampilannya personal atas nama mereka berdua.

## Tujuan (goals)

1. Panduan langkah demi langkah tiap tahapan umroh (ihram, tawaf, sa'i,
   tahallul, ziarah Makkah & Madinah) dalam Bahasa Indonesia, disesuaikan
   dengan panduan resmi dari sumber Kemenag (lihat "Sumber konten"),
   lengkap dengan doa (teks Arab + transliterasi Latin
   + arti Indonesia yang tampil collapsed/tertutup dan bisa dibuka);
   setiap doa bisa diputar suaranya (audio ayat). Urutan umroh mengikuti
   buku: rukun umroh ada 5 (niat ihram, tawaf, sa'i, cukur, tertib) dan
   wajibnya berihram dari miqat.
2. Peta 3D interaktif Masjidil Haram — model Ka'bah dan area tawaf, rute
   sa'i Safa–Marwah, penanda titik penting; bisa diputar dan di-zoom.
   **Pintu masuk Masjidil Haram ditandai pada posisinya di model 3D**
   — tiap pintu bisa diketuk untuk melihat nama dan keterangannya,
   supaya terlihat di mana letak pintu tersebut dari Ka'bah dan area
   tawaf.
3. Adegan 3D langkah-demi-langkah tiap ritual — visualisasi berurutan
   tata cara tiap tahapan.
4. Voice translator Indonesia ↔ Arab — bicara dalam Bahasa Indonesia,
   diterjemahkan dan dibacakan dalam bahasa Arab, dan sebaliknya; plus
   phrasebook frasa umum umroh/perjalanan sebagai cadangan.
5. Personalisasi: nama suami-istri bisa diedit langsung di aplikasi;
   hitung mundur ke 17 Jan 2027.
6. Checklist: persiapan/packing sebelum berangkat + checklist progres
   ritual saat pelaksanaan.
7. Informasi pintu masuk masjid — daftar pintu (bab) Masjidil Haram dan
   Masjid Nabawi beserta lokasi dan kegunaannya, supaya mudah menemukan
   jalan masuk dan keluar. Pintu Masjidil Haram juga ditandai di peta
   3D (lihat tujuan 2). Acuan dari buku: Masjidil Haram 4 lantai,
   95 pintu di bangunan lama + 79 di bangunan baru; masuk Raudhah di
   Masjid Nabawi memakai izin (tasreh) sejak 2022.
8. Itinerary detail perjalanan sesuai paket Dream Tour 9 hari (Alfa,
   Saudia Airlines, via Jeddah): SV 817 CGK–JED 17 Jan 2027 10:00–15:55
   WIB, SV 826 JED–CGK 25 Jan 2027 09:05–22:45 WIB; hotel Makkah Anjum
   (250 m) dan Madinah Nozol Royal Inn (200 m); rencana hari-per-hari
   17–25 Jan 2027, termasuk kereta cepat Haramain Madinah–Makkah
   (hari ke-4) dan Thawaf Wada' (hari ke-8).
9. PWA offline: aplikasi bisa dipasang di HP (installable) dan konten
   yang sudah di-cache — panduan, doa, checklist, peta 3D — tetap bisa
   dibuka saat internet terputus.
10. GPS: menampilkan lokasi pengguna saat ini (koordinat + jarak ke
    titik penting: Ka'bah, Masjidil Haram, hotel) dan bisa membagikan
    lokasi ke pasangan lewat live chat.
11. Live chat: ruang chat untuk pasangan berdua (2 orang) agar bisa
    saling berkirim pesan teks; pesan tersimpan di server dan
    tersinkron ke kedua HP.

## Sumber konten

- **Panduan umroh:** "TUNTUNAN MANASIK HAJI DAN UMRAH — MERAIH HAJI
  MABRUR", Direktorat Jenderal Bina Penyelenggaraan Haji dan Umrah,
  Kementerian Haji dan Umrah RI (2026), dari
  https://cloud.haji.go.id/index.php/s/eLxFE4fsSikTFot (satu file PDF,
  510 halaman, dibaca 1 Des 2026). **Koreksi penting: ini buku Haji DAN
  Umrah edisi 1447 H / 2026 M, bukan panduan Umroh 2027 saja.** Untuk
  aplikasi ini dipakai bagian Umrohnya: Bab III.A Umrah (rukun, wajib,
  miqat, ihram, talbiyah, tawaf, sa'i, tahallul), Bab VI tempat-tempat
  ziarah (Masjid Nabawi, Masjidil Haram), dan Bab VIII tanya jawab.
  Bagian khusus Haji (wukuf, mabit, melontar jamrah, dam, nafar) tidak
  dipakai. Buku pendamping "Doa dan Zikir Manasik Haji dan Umrah"
  disebut di kata pengantar sebagai sumber doa — teks doa di aplikasi
  harus diverifikasi ke buku pendamping itu atau sumber tepercaya lain,
  karena PDF ini hasil pindaian tanpa lapisan teks (tidak bisa disalin
  verbatim). Talbiyah tercantum lengkap di buku (hlm. 112).
- **Itinerary & paket:** https://dreamtour.co/paketumroh/1238_Alfa_09Hari_SV_Jed
  (Dream Tour, paket 9 hari Alfa, Saudia, via Jeddah; keberangkatan
  17 Jan 2027 — status "Penuh"; rincian hari 1–9, hotel, penerbangan,
  dan yang termasuk/tidak termasuk sudah dicatat dari halaman ini
  1 Des 2026).

## Bukan tujuan (non-goals)

- Aplikasi mobile native (Android/iOS) — tidak dibuat.
- Booking, pembayaran, hotel, tiket — tidak ada.
- Fitur sosial / berbagi ke publik — tidak ada.

## Anti-goals (yang membuat ini gagal meski teknisnya jalan)

- Doa atau tata cara ritual yang tidak akurat. Semua teks doa harus
  diverifikasi dari sumber yang dapat dipercaya sebelum dipakai.
- Panduan 3D yang menyesatkan soal arah/rute di lapangan.
- Aplikasi yang membingungkan dipakai saat sedang beribadah — navigasi
  harus sederhana, satu tangan, cepat dibuka.

## Batasan (constraints)

- Buku panduan Kemenag yang dipakai adalah edisi 1447 H / 2026 M dan
  mencakup Haji dan Umrah — aplikasi memakai bagian Umrohnya saja dan
  mencantumkan sumber + edisinya; tata cara umroh tidak berubah per tahun.
- Teknologi: dibangun dengan **Rust** dan dikemas sebagai **container
  Docker** (Dockerfile + docker-compose); bentuknya **web PWA** yang
  dibuka dari browser HP dan bisa dipasang sebagai aplikasi. Ini BUKAN
  Space — butuh host dengan Docker dan URL HTTPS publik (mis. VPS user
  atau InstaBox) agar bisa dibuka dari HP di Arab Saudi; host
  deployment belum diputuskan.
- Offline (PWA): hanya konten yang sudah di-cache yang bisa dibuka
  tanpa internet — panduan, doa, checklist, peta 3D. Live chat,
  voice translator, dan nama tempat dari GPS butuh koneksi internet.
  Pesan chat yang dikirim saat offline diserahkan ke builder
  (antre lalu terkirim saat online, atau tidak).
- GPS memakai Geolocation API browser — perlu izin lokasi dari
  pengguna; koordinat dan jarak bisa dihitung offline, nama tempat
  butuh internet.
- 3D adalah model interaktif bergaya sederhana (Three.js), bukan replika
  fotorealistis Masjidil Haram dan bukan peta resmi.
- Voice translator memakai kemampuan suara browser (Web Speech API) —
  kualitas pengenalan suara dan TTS bergantung pada browser/HP dan
  koneksi; terjemahan butuh layanan terjemahan online. Bukan penerjemah
  profesional — untuk percakapan sehari-hari, bukan untuk urusan hukum
  atau medis.
- Nama pasangan belum diberikan user — kolom nama memakai placeholder
  sampai user mengisi atau mengeditnya di aplikasi.

## Pendekatan (approaches)

Cara membangun yang dipertimbangkan:

1. **Satu aplikasi web PWA lengkap sekaligus (DIPILIH).** Semua fitur di
   atas dalam satu aplikasi Rust dalam container Docker, sekali jadi.
   Alasan: masih ada waktu ~6 minggu sampai berangkat, dan satu aplikasi
   utuh lebih enak dipakai daripada dua versi.
2. **Dua tahap** — versi inti dulu tanpa 3D, lalu 3D menyusul. Ditolak:
   lebih cepat ada yang bisa dipakai, tapi 3D datang belakangan dan
   aplikasi terasa belum selesai.
3. **Aplikasi mobile native.** Tidak memungkinkan — dari workspace ini
   hanya aplikasi web yang bisa dibuat dan dibagikan.

Pendekatan 3D: 3D interaktif real-time (Three.js) untuk peta dan adegan,
bukan gambar/video pra-render — supaya bisa diputar, di-zoom, dan
dijelajahi. Alternatif gambar pra-render ditolak karena kurang interaktif.

## Yang sudah diputuskan (hasil brainstorming)

- Bahasa: Indonesia, doa dalam teks Arab + Latin + arti.
- Kedua fitur 3D masuk (peta interaktif + adegan langkah-demi-langkah).
- Voice translator ID ↔ AR + phrasebook masuk (tambahan user 1 Des).
- Nama pasangan bisa diedit di aplikasi; hitung mundur ke 17 Jan 2027.
- Dibangun sekaligus, bukan bertahap.
- Teknologi: Rust + container Docker + web PWA (bisa offline untuk
  konten yang sudah di-cache); GPS untuk lokasi + jarak; live chat
  untuk pasangan berdua (tambahan user 1 Des).

## Diserahkan ke builder

- Desain visual (warna, layout, tipografi) dan struktur navigasi.
- Komposisi detail tiap adegan 3D dan penanda di peta 3D.
- Isi checklist persiapan dan progres ritual.
- Sumber verifikasi teks doa dan daftar frasa phrasebook.
- Pilihan mesin terjemahan untuk voice translator dan penanganan saat
  pengenalan suara tidak didukung browser.
- Pilihan sumber audio doa (rekaman, TTS browser, atau file audio yang
  disiapkan) dan daftar pintu masjid yang ditampilkan di peta/informasi
  beserta posisinya di model 3D (nama dan lokasi tiap pintu utama
  diverifikasi dari sumber tepercaya).
- Pilihan framework Rust (mis. backend Axum + frontend web/Three.js,
  atau full Rust ke WASM seperti Leptos/Yew/Dioxus) dan struktur
  proyeknya.
- Desain live chat: satu ruang untuk pasangan (2 orang), cara masuk
  (tanpa akun / kode ruangan / akun sederhana), penyimpanan pesan, dan
  perilaku saat offline (antre atau tidak).
- Strategi cache PWA: konten apa saja yang di-cache untuk offline,
  dan cara memperbarui cache.
- Tampilan GPS: posisi di peta 3D dan/atau daftar jarak ke titik
  penting; cara berbagi lokasi di chat.
- Host deployment container (VPS user, InstaBox, atau server sewa)
  dan cara penerbitan URL HTTPS-nya.
