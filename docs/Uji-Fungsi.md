# Uji fungsi RekaCitra

Pengujian dilakukan pada build produksi lokal menggunakan Chromium. Pasangan TIFF valid dan acuan bebas awan berasal dari split Test Indonesia_Urban_MSCR dengan identitas Sentinel2_Mosaic_Palembang_8. Inferensi memakai ECRformer + MS-SAR-DRC varian C pada CPU.

| Kasus | Tindakan | Hasil yang diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- | --- |
| U-01 | Unggah Sentinel-2 berawan dan Sentinel-1 untuk cuplikan Palembang_8 | Model berjalan dan menampilkan dua pratinjau berdampingan | API merespons 200. Kedua pratinjau 256 × 256 tampil. Objek metrik kosong. Model menghitung 13 kanal | Lulus |
| U-02 | Unggah hanya satu TIFF Sentinel-2 | Tombol rekonstruksi dinonaktifkan | Tombol tetap dinonaktifkan ketika berkas radar belum tersedia | Lulus |
| U-03 | Pilih berkas .jpg pada masukan Sentinel-2 | Tampilkan pesan format dan nonaktifkan aksi rekonstruksi | Pesan pemilihan TIFF muncul dan tombol tetap dinonaktifkan | Lulus |
| U-04 | Unggah TIFF rusak dan pasangan radar valid | Tolak masukan dan tampilkan pesan kegagalan | API merespons 422 dan dasbor menyebut bahwa berkas Sentinel-2 tidak dapat dibaca sebagai TIFF yang valid | Lulus |
| U-05 | Tambahkan cuplikan bebas awan yang sesuai, lalu jalankan rekonstruksi | Tampilkan tiga pratinjau dan metrik masukan serta rekonstruksi terhadap acuan | Ketiga pratinjau tampil. MAE masukan 0,152761 dan rekonstruksi 0,011050. Tabel menampilkan enam metrik keseluruhan dan rincian 13 kanal TIFF | Lulus |
| U-06 | Klik Unduh TIFF setelah rekonstruksi | Simpan keluaran model 13 kanal | Berkas yang diunduh dapat dibuka kembali sebagai TIFF Float32 dengan sumbu CYX, ukuran (13, 256, 256), dan nilai berhingga | Lulus |
| U-07 | Klik Unduh CSV dalam mode evaluasi | Simpan ringkasan metrik dan MAE per kanal | Berkas CSV terunduh dan memuat MAE sampai kanal TIFF ke-13 | Lulus |
| U-08 | Tampilkan halaman evaluasi pada lebar 390 piksel | Tata letak dapat dibaca tanpa gulir horizontal | Lebar dokumen sesuai lebar layar. Pemeriksaan JavaScript tidak mencatat kesalahan halaman | Lulus |

[Tangkapan layar tanpa acuan](rekacitra-hasil-uji.png) mendokumentasikan U-01. [Tangkapan layar dengan acuan](rekacitra-evaluasi.png) mendokumentasikan U-05. Dalam pengujian tampilan terbaru, inferensi CPU pada U-01 memerlukan 7,283 detik, dengan waktu permintaan lengkap sekitar 15,5 detik. Pada U-05 inferensi memerlukan 6,816 detik.

Untuk kontrol terhadap arsip Notebook 01, MAE keluaran dasbor pada Palembang_8 adalah 0,0110499 dan MAE varian C pada arsip Test adalah 0,0110518. Angka ini berasal dari satu cuplikan untuk menguji alur aplikasi. Analisis kinerja antarmodel menggunakan evaluasi Test penelitian.

Pemeriksaan ESLint dan build produksi lulus.
