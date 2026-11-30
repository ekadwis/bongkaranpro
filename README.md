# BongkaranPro — Jasa Bongkar Bangunan & Jual - Beli Material Bekas Terpercaya

Website Landing Page & Panel Admin **Tanpa Database (Static JSON + GitHub API Cloud Sync)** yang siap di-hosting langsung di **GitHub Pages**, **Vercel**, **Netlify**, maupun hosting statis/cPanel biasa.

## Struktur Halaman
- `index.html` — Landing Page Utama
- `artikel.html` — Halaman Detail Berita / Artikel
- `admin/index.html` — Panel Admin (CRUD Proyek Mendatang/Berjalan/Selesai, CRUD Berita, Upload Galeri, & Pengaturan)
- `data/*.json` — Penyimpanan data ringan tanpa database SQL
- `img/` — Koleksi foto dokumentasi proyek & folder `img/uploads/`

## Cara Hosting Gratis di GitHub Pages (2 Menit)
1. Buat repository baru di GitHub (misalnya bernama `bongkaranpro`, pilih **Public** agar GitHub Pages gratis).
2. Jalankan perintah berikut di terminal folder `e:\Joki\bongkaranpro`:
   ```powershell
   git remote add origin https://github.com/USERNAME_ANDA/bongkaranpro.git
   git push -u origin main
   ```
3. Di halaman repository GitHub Anda, buka menu **Settings → Pages**.
4. Pada bagian **Build and deployment → Source**, pilih **Deploy from a branch**, lalu pilih branch **`main`** dan folder **`/ (root)`**, klik **Save**.
5. Tunggu sekitar 1 menit, website langsung online di:
   - Landing Page: `https://USERNAME_ANDA.github.io/bongkaranpro/`
   - Panel Admin: `https://USERNAME_ANDA.github.io/bongkaranpro/admin/` (Login default: `admin` / `admin123`)

## Cara Kerja Panel Admin di GitHub Pages
- **Mode Preview Instan (Tanpa Setup Token):** Login ke `/admin/` lalu tambah/edit proyek atau upload foto — perubahan langsung tersimpan di browser Anda untuk keperluan demo cepat.
- **Mode Simpan Permanen Publik (GitHub Sync):** Buka tab **Sinkronisasi GitHub** di dalam Panel Admin, masukkan `USERNAME_ANDA/bongkaranpro` dan *Personal Access Token* GitHub (izin `Contents: Read and write`). Setiap kali Anda simpan proyek/artikel atau upload gambar, sistem otomatis melakukan commit ke repository sehingga langsung tampil permanen untuk seluruh pengunjung!
