# Agentic OS — Papan Pemuka Orkestrasi Ejen AI

Papan pemuka simulasi untuk memantau dan mengurus berbilang ejen AI dalam satu antara muka bersatu. Dibina dengan **React 19 + Vite + Tailwind CSS v4**, dijana dari **Google AI Studio**.

🔗 [Lihat projek di AI Studio](https://ai.studio/apps/6d66a1ff-d607-496d-a9ca-3f10c3c73ded)

---

## ⚡ Ciri-ciri Utama

| Ruang Kerja | Penerangan |
|---|---|
| **Mission Control** | Papan pemuka utama — pantau status, binaan, isu, matlamat aktif, dan kos semua ejen |
| **Paperclip DB** | Simulasi pangkalan pengetahuan kekal untuk log, skrip & pembolehubah |
| **Agent Mastermind** | Konsol orkestrasi global — lihat keseluruhan pelaksanaan tugas berbilang ejen |
| **Agent Playground** | Klik ejen di bar sisi kiri untuk ruang kerja khusus — konfigurasi & ujian interaktif |
| **Goldie Labs** | Bar sisi projek dengan penapis (AI SEO Engine v2, 2026 Launch Campaign, dll.) |

### Tab Dalam Mission Control

| Tab | Fungsi |
|---|---|
| **Org Chart** | Carta hierarki dan perhubungan antara ejen |
| **Graph View** | Paparan graf rangkaian ejen |
| **Builds** | Log binaan kontena & deployment |
| **Issues** | Senarai isu / tiket yang boleh ditanda selesai |
| **Active** | Matlamat aktif & gelung tugasan semasa |
| **Dashboard** | Carta dan metrik prestasi ejen |
| **Costs** | Penjejakan perbelanjaan token & kos setiap ejen |

---

## 📦 Timbunan Teknologi

| Teknologi | Versi |
|---|---|
| React | ^19.0 |
| Vite | ^6.2 |
| Tailwind CSS | ^4.1 |
| TypeScript | ~5.8 |
| Recharts | ^3.8 |
| D3.js | ^7.9 |
| Motion (Framer) | ^12.23 |
| Lucide React | ^0.546 |
| Google GenAI SDK | ^2.4 |

---

## 🚀 Menjalankan Secara Setempat

**Prasyarat:** Node.js

```bash
# 1. Pasang kebergantungan
npm install

# 2. Tetapkan kunci Gemini API dalam .env.local
echo 'GEMINI_API_KEY=your_key_here' > .env.local

# 3. Jalankan pelayan pembangunan
npm run dev
```

Pelayan akan bermula di `http://localhost:3000`.

---

## 📜 Skrip Tersedia

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Pelayan pembangunan di port 3000 |
| `npm run build` | Binaan pengeluaran ke `dist/` |
| `npm run preview` | Pratonton binaan pengeluaran |
| `npm run lint` | Semakan jenis TypeScript (`tsc --noEmit`) |
| `npm run clean` | Buang `dist/` dan `server.js` |

---

## 📂 Struktur Projek

```
src/
├── components/       # Komponen UI (OrgChart, GraphView, BuildsPane, dll.)
├── data/             # Data olok-olok (mockData.ts)
├── types/            # Takrifan jenis TypeScript
├── App.tsx           # Komponen utama aplikasi
├── main.tsx          # Titik masuk
└── index.css         # Gaya sejagat
```

---

## 🧪 Data Simulasi

Semua data ejen, binaan, isu, dan gelung aktif adalah **data olok-olok** yang dimuatkan dari `src/data/mockData.ts`. Tiada ejen AI sebenar berjalan. Skor kesihatan dan CPU ejen diperbaharui setiap 3 saat untuk simulasi langsung.

---

## 📄 Lesen

Apache-2.0 — lihat pengepala lesen dalam fail sumber.
