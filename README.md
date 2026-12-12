# RekaCitra

Dasbor lokal untuk merekonstruksi cuplikan Sentinel-2 berawan dengan radar Sentinel-1. Aplikasi memakai ECRformer dan cabang koreksi detail MS-SAR-DRC dari varian C Notebook 01. Next.js menangani antarmuka dan unggahan, lalu menjalankan inferensi PyTorch melalui proses Python.

## Jalankan di Windows

Buka PowerShell di folder proyek.

~~~powershell
Set-Location 'C:/SKRIPSI/rekacitra-dashboard'
npm.cmd run dev -- --hostname 127.0.0.1
~~~

Buka [http://127.0.0.1:3000](http://127.0.0.1:3000). Pada workspace ini, dependensi Node, Python, dan bobot model tersedia. Untuk menyiapkan ulang lingkungan, gunakan Node.js 20.9 atau lebih baru dan Python 3.11 atau lebih baru, lalu jalankan perintah berikut.

~~~powershell
npm.cmd ci
python -m pip install -r inference/requirements.txt
~~~

Jika perlu menggunakan Python dari lingkungan tertentu, isi variabel REKACITRA_PYTHON dengan path lengkap executable tersebut sebelum memulai Next.js.

## Masukan dan hasil

Unggah dua TIFF berukuran 256 × 256 piksel dari cuplikan yang sama. Sentinel-2 berawan memerlukan 13 kanal dengan nilai DN bilangan bulat. Sentinel-1 memerlukan dua kanal dengan nilai desimal dalam dB. Aplikasi menerima tata letak kanal di depan atau di belakang dan ukuran maksimum 20 MiB per berkas. Gunakan TIFF yang sudah sejajar secara spasial dengan urutan kanal seperti pada dataset penelitian.

Klik **Hilangkan awan**. PyTorch menggunakan CUDA jika tersedia atau CPU pada perangkat lain. Model menghitung 13 kanal keluaran. Dasbor menampilkan pratinjau tiga kanal masukan dan hasil dengan susunan serta penguatan tampilan yang sama. Pratinjau radar memakai kanal pertama. Waktu yang tampil di dasbor diukur selama inferensi model. Unggahan, pemuatan bobot, dan penyiapan pratinjau menambah waktu tunggu.

**Unduh TIFF** menyimpan keluaran model sebagai raster Float32 berukuran 13 × 256 × 256 dengan susunan kanal TIFF yang sama seperti penelitian. Berkas menyimpan prediksi mentah pada skala model, tanpa peregangan warna. TIFF keluaran berupa cuplikan tanpa metadata georeferensi.

## Evaluasi dengan citra acuan

Buka **Cek kualitas hasil**, pilih TIFF Sentinel-2 bebas awan dari cuplikan yang sama, lalu jalankan rekonstruksi. Dasbor menampilkan acuan, MAE 13 kanal, SAM, PSNR, SSIM, galat detail dan galat tepi RGB, serta MAE setiap posisi kanal TIFF. Kolom **Masukan** dan **Rekonstruksi** dibandingkan dengan acuan yang sama. Tombol **Unduh CSV** menyimpan metrik tersebut.

Perhitungan mengikuti Notebook 01 untuk seluruh cuplikan yang diunggah. Analisis area awan dan ringkasan lintas sampel mengikuti protokol pengujian penelitian. Gunakan cuplikan acuan yang sejajar dan sesuai dengan citra masukan karena dasbor memeriksa format dan dimensi raster.

## Bobot dan prapemrosesan

- Model dasar dan kode ECRformer diambil dari direktori ../ecrformer_assets/8143bd8c79a5122e0e565a05d75a421156d7d4df.
- Bobot penelitian best_B.pt dan best_C.pt dimuat dari ../HASIL/ecrformer_indonesia_detail_v3_cloudval_checkpoint. Program memeriksa identitas sumber, profil SAR, dan kecocokan bobot induk B sebelum menjalankan C.
- Prapemrosesan mengikuti profil official_code Notebook 01. Nilai optik dipotong ke 0–10.000 dan diskalakan ke 0–1. Nilai radar dipotong ke −25–0 dB dan diskalakan ke 0–1. Indikator validitas SAR dibentuk dari data untuk cabang koreksi.
- REKACITRA_ASSETS dan REKACITRA_CHECKPOINTS dapat diatur jika folder aset atau checkpoint dipindah.

## Bukti uji dan aset

Lihat [catatan pengujian](docs/Uji-Fungsi.md), [hasil rekonstruksi](docs/rekacitra-hasil-uji.png), dan [evaluasi dengan acuan](docs/rekacitra-evaluasi.png). [Artikel ECRformer](https://doi.org/10.1016/j.isprsjprs.2026.04.009) dan [kode sumber penulis](https://github.com/zzaiyan/ECRformer) menjelaskan model dasar.

Contoh sebelum dan sesudah pada halaman berasal dari TIFF Sentinel-2 Palembang_8 dan keluaran model varian C untuk cuplikan yang sama. Poppins tersedia lokal dengan [lisensi SIL OFL](public/fonts/OFL-Poppins.txt).
