# Panduan Deploy — Aplikasi Panduan Umroh

Panduan ini menjelaskan cara menjalankan aplikasi Panduan Umroh di sebuah
host Docker, lalu membukanya dari HP sebagai PWA (aplikasi yang bisa
dipasang). Semua perintah Docker di bawah dijalankan **dari dalam
direktori `app/`** (direktori yang berisi `Dockerfile` dan
`docker-compose.yml`).

## Prasyarat

1. **Sebuah host Docker** — server/VPS/komputer yang sudah terpasang
   Docker dan Docker Compose, dan bisa diakses dari internet.
2. **URL HTTPS publik** untuk aplikasi ini, misalnya
   `https://umroh.contoh.com`. HTTPS **wajib**, karena:
   - PWA hanya bisa dipasang dari situs HTTPS;
   - geolokasi (GPS) di HP hanya diizinkan browser pada situs HTTPS
     (atau `localhost`).
3. **Reverse proxy** di host yang meneruskan URL HTTPS tersebut ke
   `http://127.0.0.1:8080` di host yang sama (contoh: Caddy atau
   Nginx). Aplikasi di dalam container hanya mendengarkan port 8080;
   TLS/HTTPS ditangani oleh reverse proxy host, bukan oleh aplikasi.

> Host dan URL di atas belum ditentukan — isi dengan host dan domain
> yang dipakai saat deploy.

## Menjalankan aplikasi

```bash
cd app

# 1. Siapkan kode rahasia ruang chat (WAJIB diganti di produksi!)
cp .env.example .env
# lalu edit .env dan isi ROOM_CODE dengan kode rahasia yang kuat,
# misalnya: ROOM_CODE=kode-rahasia-pasangan-2027
# Nilai default dev "umrah-2027" TIDAK BOLEH dipakai di produksi.

# 2. Build image dan jalankan container di latar belakang
docker compose up -d

# 3. Periksa aplikasi sudah hidup
curl http://127.0.0.1:8080/health
# Harus menjawab: {"status":"ok"}
```

Melihat log dan menghentikan:

```bash
docker compose logs -f        # lihat log
docker compose down           # hentikan container (data chat tetap ada)
```

## Membuka dari HP

1. Buka URL HTTPS publik di browser HP (Chrome di Android, Safari di
   iPhone).
2. **Memasang sebagai PWA:**
   - Android (Chrome): ketuk menu ⋮ → **"Tambahkan ke Layar utama"**
     atau **"Instal aplikasi"**.
   - iPhone (Safari): ketuk tombol Bagikan → **"Tambah ke Layar Utama"**.
   - Setelah dipasang, aplikasi terbuka layar penuh seperti aplikasi
     biasa dan bisa dibuka tanpa mengetik URL lagi.
3. **Kunjungan pertama butuh internet.** Panduan, doa, checklist, dan
   peta 3D di-cache sesudah kunjungan pertama, jadi bisa dibuka offline
   setelahnya. Chat, penerjemah suara, dan nama tempat GPS tetap butuh
   internet.
4. Bila muncul pesan "Butuh internet saat pertama membuka aplikasi",
   berarti cache masih kosong — sambungkan internet lalu buka lagi.

## Mengatur kode ruang (chat) di kedua HP

1. Pastikan file `.env` di host sudah berisi `ROOM_CODE` yang sama
   (lihat langkah deploy di atas), lalu restart container bila
   `.env` diubah: `docker compose up -d`.
2. Di aplikasi, buka bagian **Chat** di kedua HP dan masukkan **kode
   ruang yang sama** persis seperti di `.env`.
3. Kode yang salah ditolak (403) — pesan tidak akan terkirim dan
   riwayat tidak akan tampil. Periksa ejaan dan huruf besar/kecilnya.
4. Jangan bagikan kode ini ke orang lain: siapa pun yang tahu kode
   dan URL aplikasi bisa masuk ke ruang chat pasangan.

## Penerjemah suara (MyMemory)

Penerjemah memakai layanan gratis MyMemory. Tanpa email kontak,
kuotanya hanya **5.000 karakter/hari per alamat IP** — di host bersama
(VPS/Colab) kuota ini bisa sudah habis sebelum dipakai, sehingga
penerjemah menjawab *"translation unavailable"*.

Supaya kuota naik menjadi **50.000 karakter/hari**, isi email kontak di
`.env` (tanpa daftar akun, tanpa kunci API):

```bash
MYMEMORY_EMAIL=alamat@email.com
```

Lalu restart container: `docker compose up -d`. Email ini dikirim ke
MyMemory di setiap request penerjemahan, hanya sebagai alamat kontak.

## Di mana riwayat chat tersimpan

Riwayat chat tersimpan di database SQLite **`./data/app.db`** di
direktori `app/` pada host (volume `./data:/app/data` di
`docker-compose.yml`).

- Riwayat **bertahan** saat container di-restart (`docker compose
  restart`) atau di-rebuild (`docker compose up -d --build`).
- Riwayat **hilang** bila direktori `data/` di host dihapus — cadangkan
  berkala bila riwayat dianggap penting, misalnya:
  `cp data/app.db data/app.db.bak`
- File `data/app.db` tidak masuk git.

## Memperbarui aplikasi (update)

1. Ambil kode terbaru, lalu dari direktori `app/`:
   ```bash
   docker compose up -d --build
   ```
2. **Bila ada perubahan konten/panduan:** naikkan `CACHE_VERSION` di
   `static/sw.js` sebelum build (misalnya `"v1"` → `"v2"`). Saat
   aplikasi dibuka lagi di HP, akan muncul prompt **"Versi baru
   tersedia — muat ulang"**; ketuk muat ulang agar konten terbaru
   dipakai, bukan cache lama.
3. Periksa lagi setelah update: `curl http://127.0.0.1:8080/health`
   harus menjawab `{"status":"ok"}`.
