# Sore di Kampung — Portofolio Raif Fahmi

Portofolio interaktif 3D: jelajahi kampung kecil Indonesia, datangi pos ronda, warung, lapangan, dan kotak pos untuk melihat isi portofolio.

Live: https://zoowen.github.io/

## Jalankan lokal

```bash
npm install
npm run dev
```

## Struktur

- `src/content.js` — semua teks portofolio (profil, proyek, keahlian, kontak)
- `src/world.js` — tata letak kampung
- `src/props.js` — rumah, warung, pohon, bendera, dan prop lain
- `src/npc.js` — warga kampung dan ayam
- `src/time.js` — preset waktu pagi, siang, sore, malam
- `src/player.js`, `src/person.js` — karakter dan kontrol

Deploy otomatis ke GitHub Pages lewat `.github/workflows/deploy.yml` setiap push ke `master`.
