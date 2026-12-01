# Panduan Umroh — Dockerfile
#
# Image multi-stage:
#   1. builder  — rust:1-bookworm, kompilasi release (cargo build --release)
#   2. runtime  — debian:bookworm-slim, hanya binary + static/
#
# Build context adalah direktori app/ (direktori proyek Rust ini):
#   cd app && docker build -t umrah-guide .
#
# Catatan dependensi runtime:
#   - rusqlite dipakai dengan fitur "bundled" (lihat Cargo.toml), jadi
#     SQLite ter-link statis ke dalam binary dan image slim TIDAK butuh
#     libsqlite3 — diverifikasi dengan `ldd target/release/umrah-guide`
#     (tidak ada libsqlite3).
#   - `ldd` pada binary release menunjukkan binary me-link OpenSSL
#     secara dinamis (libssl.so.3, libcrypto.so.3 — reqwest memakai
#     native-tls), jadi paket libssl3 WAJIB ada di image runtime.
#   - ca-certificates dipasang agar sertifikat root tersedia untuk
#     HTTPS keluar (API terjemahan MyMemory).

# ---- Tahap 1: builder ----
FROM rust:1-bookworm AS builder

WORKDIR /app

# Salin manifest dulu agar layer dependensi ter-cache saat src/ berubah.
COPY Cargo.toml Cargo.lock ./
COPY src ./src

RUN cargo build --release

# ---- Tahap 2: runtime ----
FROM debian:bookworm-slim

# libssl3 (binary me-link OpenSSL dinamis — lihat ldd) + sertifikat
# root untuk HTTPS keluar (API terjemahan MyMemory).
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates libssl3 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Binary hasil build (nama binary = nama package di Cargo.toml: umrah-guide).
COPY --from=builder /app/target/release/umrah-guide ./umrah-guide

# Frontend PWA (index.html, app.js, style.css, js/, data/, vendor/, icons/).
COPY static ./static

# Direktori data untuk SQLite chat (data/app.db). Server membuat
# direktori ini saat start bila belum ada; di compose ia di-mount
# sebagai volume ./data:/app/data agar riwayat chat bertahan.
RUN mkdir -p /app/data

EXPOSE 8080

CMD ["./umrah-guide"]
