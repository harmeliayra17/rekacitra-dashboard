import Image from "next/image";

const examples = [
  {
    image: "/palembang-optik.webp",
    alt: "Citra optik Palembang dengan tutupan awan putih",
    name: "Citra berawan",
    description: "Memberi warna dan informasi permukaan yang masih terlihat.",
  },
  {
    image: "/palembang-radar.webp",
    alt: "Pratinjau hitam putih sinyal radar dari cuplikan Palembang yang sama",
    name: "Citra radar",
    description: "Memberi petunjuk tentang pola permukaan di area yang tertutup awan.",
  },
  {
    image: "/palembang-hasil.webp",
    alt: "Hasil model pada cuplikan Palembang, memperlihatkan pola permukaan yang sebelumnya tertutup",
    name: "Hasil RekaCitra",
    description: "Perkiraan citra optik dari gabungan kedua masukan.",
  },
];

export default function MethodSection() {
  return (
    <section className="method" id="metode" aria-labelledby="judul-metode">
      <div className="method-heading">
        <h2 id="judul-metode">Cara kerja RekaCitra</h2>
        <p>Awan menghalangi pandangan kamera satelit. Radar memberi petunjuk tambahan yang digunakan model untuk memperkirakan permukaan di balik awan.</p>
      </div>

      <div className="method-overview">
        <figure className="method-example">
          <figcaption>Dua masukan, satu hasil <span>Palembang · cuplikan uji</span></figcaption>
          <div className="method-images">
            {examples.map((example, index) => (
              <div key={example.name} className="method-image">
                {index > 0 && <span className="method-symbol" aria-hidden="true">{index === 1 ? "+" : "→"}</span>}
                <Image unoptimized src={example.image} width={256} height={256} alt={example.alt} />
                <h3>{example.name}</h3>
                <p>{example.description}</p>
              </div>
            ))}
          </div>
        </figure>
        <div className="method-flow">
          <h3>Dari unggahan hingga hasil</h3>
          <ol>
            <li><span aria-hidden="true">1</span><div><strong>Siapkan citramu</strong><p>RekaCitra membaca kedua TIFF dan menyiapkan nilai pikselnya untuk model.</p></div></li>
            <li><span aria-hidden="true">2</span><div><strong>Perkirakan permukaan</strong><p>ECRformer menggabungkan informasi warna dari citra optik dengan pola permukaan dari radar.</p></div></li>
            <li><span aria-hidden="true">3</span><div><strong>Perbaiki detail</strong><p>MS-SAR-DRC menambahkan koreksi halus pada hasil model dasar. Kamu bisa melihat hasilnya atau mengunduh TIFF 13 kanal.</p></div></li>
          </ol>
        </div>
      </div>

      <div className="method-notes">
        <h3>Lebih dekat dengan metodenya</h3>
        <details>
          <summary>Bagaimana ECRformer memakai dua citra?</summary>
          <div>
            <p>Model menerima satu cuplikan Sentinel-2 berawan dengan 13 kanal dan satu cuplikan Sentinel-1 dengan dua kanal, masing-masing berukuran 256 × 256 piksel dan mencakup lokasi yang sama. Nilai kedua citra dinormalisasi mengikuti prapemrosesan penelitian. Validitas piksel radar dihitung dari data radar untuk cabang koreksi.</p>
            <p>ECRformer membentuk fitur optik dan radar secara terpisah, lalu menggabungkannya. Bagian penyandi meringkas pola pada beberapa ukuran, dan bagian penyandi balik menyusun kembali citra pada ukuran semula. RekaCitra menggunakan bobot pralatih dengan adaptasi pada dua blok penyempurnaan terakhir dan konvolusi keluaran.</p>
          </div>
        </details>
        <details>
          <summary>Apa yang ditambahkan MS-SAR-DRC?</summary>
          <div>
            <p>Cabang ini memakai selisih rerata lokal radar pada tiga ukuran jendela. Selisih 3 × 3 dengan 7 × 7 menjadi petunjuk skala halus, sedangkan selisih 7 × 7 dengan 15 × 15 menjadi petunjuk skala menengah. Rerata dihitung dengan memperhitungkan piksel radar yang valid.</p>
            <p>Model menggabungkan petunjuk tersebut dengan fitur lapisan penyandi balik, hasil awal, dan tiga kanal warna dari masukan optik. Cabang mempelajari koreksi yang ditambahkan ke perkiraan awal pada 13 kanal. Dasbor memakai varian C, yaitu konfigurasi dengan kedua petunjuk radar yang dipilih pada tahap validasi.</p>
          </div>
        </details>
        <details>
          <summary>Bagaimana cara membaca hasil dan angka kualitas?</summary>
          <div>
            <p>Pratinjau menampilkan tiga kanal warna dengan skala tampilan yang sama untuk masukan dan hasil. TIFF yang dapat diunduh menyimpan nilai estimasi untuk seluruh 13 kanal.</p>
            <p>Unggah citra bebas awan yang sejajar untuk membandingkan masukan dan hasil terhadap acuan yang sama. MAE mengukur selisih nilai piksel, SAM mengukur selisih pola spektrum, sedangkan PSNR dan SSIM merangkum kualitas sinyal dan kemiripan struktur. Galat detail dan tepi mengukur kesesuaian pola lokal pada tiga kanal warna. Angka yang tampil berlaku untuk seluruh cuplikan yang diunggah.</p>
          </div>
        </details>
      </div>
    </section>
  );
}
