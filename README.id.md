# PayloadDiff

**[Coba demo langsung](https://devardw.github.io/payloaddiff/)** · [v0.3.0](https://github.com/devardw/payloaddiff/releases/tag/v0.3.0)

[English](README.md) · [Unduh ZIP](https://github.com/devardw/payloaddiff/archive/refs/heads/main.zip)

Cek perubahan struktur respons API secara lokal. Harga dari 95 menjadi 125 tetap bertipe angka. Harga dari 95 menjadi "125" berubah tipe, sehingga aplikasi yang melakukan perkalian atau penjumlahan perlu diperiksa.

[Unduh aplikasi offline](https://github.com/devardw/payloaddiff/releases/download/v0.3.0/payloaddiff-offline.zip) · [Panduan GitHub Action](README.md#reusable-github-action) · [Kirim masukan](https://github.com/devardw/payloaddiff/issues/new/choose)

## Coba tanpa instalasi

1. Ekstrak ZIP dan buka **index.html**. Biarkan app.js serta engine.js di folder yang sama.
2. Masukkan respons lama di **Baseline** dan respons baru di **Candidate**, lalu klik **Compare shapes**.
3. Pilih **Risks** untuk melihat risiko. Pada contoh bawaan, field currency hilang, sebagian item kehilangan qty, dan total berubah menjadi teks.
4. Klik **Export all** untuk mengunduh semua temuan. Filter hanya memengaruhi tampilan.

| Status | Arti |
| --- | --- |
| Risk | Ada tipe baru atau field yang tadinya selalu muncul kini hilang di sebagian atau semua objek. |
| Review | Bukti belum cukup atau variasi data berkurang. Contohnya array berubah menjadi kosong. |
| Added | Ada field baru. Periksa jika aplikasi menolak field tambahan. |

Aplikasi memeriksa sampel. Field yang hilang mungkin memang opsional. Periksa kontrak API sebelum memutuskan. Simbol `[*]` menggabungkan elemen array di jalur yang sama. Urutan, isi teks, batas nilai, format tanggal, dan hubungan antarfield tidak diuji.

## Setujui perubahan tertentu

Centang **Allow** hanya pada perubahan yang disepakati lalu klik **Save approvals**. Pilihan tetap ada saat filter diganti. Mengedit input, menukar sampel, atau menjalankan ulang perbandingan akan menghapus pilihan.

Dengan Node.js 20 atau lebih baru, jalankan dari folder proyek.

```sh
node cli.js examples/before.json examples/after.json
node cli.js examples/before.json examples/after.json --allow examples/approved.json --fail-stale
```

Perintah pertama sengaja mengembalikan kode 1 karena tiga risiko. Contoh kedua menyetujui ketiganya dan mengembalikan kode 0. Dua temuan lain masih menunggu tinjauan. Tambahkan `--strict` untuk menggagalkan pemeriksaan bila masih ada temuan apa pun. Kode 2 berarti ada masalah pada argumen atau file.

Gunakan file persetujuan berbeda untuk setiap endpoint. Persetujuan mencocokkan jalur, tingkat, alasan, dan kedua label perubahan. Gunakan `--fail-stale` untuk menemukan persetujuan yang sudah tidak cocok. Jangan pakai seluruh laporan sebagai file persetujuan.

Data diproses lokal. Nama field ikut tersimpan dalam laporan dan bisa memuat informasi pribadi. Gunakan data fiktif saat berbagi contoh. Lihat [panduan integrasi](README.md#github-actions-summary) untuk laporan Markdown di GitHub Actions.
