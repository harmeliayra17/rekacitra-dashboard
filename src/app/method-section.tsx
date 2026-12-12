import Image from "next/image";
import { translate, type Language } from "./language";

export default function MethodSection({ language }: { language: Language }) {
  const t = translate(language);
  const examples = [
    { image: "/palembang-optik.webp", alt: t("Citra optik berawan dari Palembang", "Cloudy optical image of Palembang"), name: t("Citra berawan", "Cloudy image"), description: t("Memberi warna dan informasi permukaan yang masih terlihat.", "Provides color and information about the visible surface.") },
    { image: "/palembang-radar.webp", alt: t("Citra radar hitam putih di lokasi yang sama", "Grayscale radar image of the same area"), name: t("Citra radar", "Radar image"), description: t("Memberi petunjuk tentang pola permukaan di area yang tertutup awan.", "Provides clues about surface patterns beneath the clouds.") },
    { image: "/palembang-hasil.webp", alt: t("Hasil model pada cuplikan Palembang", "Model output for the Palembang image"), name: t("Hasil RekaCitra", "RekaCitra result"), description: t("Perkiraan citra optik dari gabungan kedua masukan.", "Estimated optical image from both inputs.") },
  ];
  const steps = [
    [t("Siapkan citramu", "Prepare your images"), t("RekaCitra membaca kedua TIFF dan menyiapkan nilai pikselnya untuk model.", "RekaCitra reads both TIFF files and prepares their pixel values for the model.")],
    [t("Perkirakan permukaan", "Estimate the surface"), t("ECRformer menggabungkan informasi warna dari citra optik dengan pola permukaan dari radar.", "ECRformer combines optical information with surface patterns from radar.")],
    [t("Perbaiki detail", "Refine the details"), t("MS-SAR-DRC menambahkan koreksi halus pada hasil model dasar. Kamu bisa melihat hasilnya atau mengunduh TIFF 13 kanal.", "MS-SAR-DRC adds detail corrections to the base estimate. View the result or download the 13-band TIFF.")],
  ];

  return (
    <section className="method" id="metode" aria-labelledby="judul-metode">
      <div className="method-heading">
        <h2 id="judul-metode">{t("Cara kerja RekaCitra", "How RekaCitra works")}</h2>
        <p>{t("Awan menghalangi pandangan kamera satelit. Radar memberi petunjuk tambahan yang digunakan model untuk memperkirakan permukaan di balik awan.", "Clouds block the satellite camera’s view. Radar provides extra clues that the model uses to estimate the surface beneath them.")}</p>
      </div>

      <div className="method-overview">
        <figure className="method-example">
          <figcaption>{t("Dua masukan, satu hasil", "Two inputs, one result")} <span>{t("Palembang · cuplikan uji", "Palembang · test image")}</span></figcaption>
          <div className="method-images">
            {examples.map((example, index) => (
              <div key={example.image} className="method-image">
                {index > 0 && <span className="method-symbol" aria-hidden="true">{index === 1 ? "+" : "→"}</span>}
                <Image unoptimized src={example.image} width={256} height={256} alt={example.alt} />
                <h3>{example.name}</h3>
                <p>{example.description}</p>
              </div>
            ))}
          </div>
        </figure>
        <div className="method-flow">
          <h3>{t("Dari unggahan hingga hasil", "From upload to result")}</h3>
          <ol>
            {steps.map(([title, description], index) => <li key={index}><span aria-hidden="true">{index + 1}</span><div><strong>{title}</strong><p>{description}</p></div></li>)}
          </ol>
        </div>
      </div>

      <div className="method-notes">
        <h3>{t("Lebih dekat dengan metodenya", "A closer look at the method")}</h3>
        <details>
          <summary>{t("Bagaimana ECRformer memakai dua citra?", "How does ECRformer use both images?")}</summary>
          <div>
            <p>{t("Model menerima satu cuplikan Sentinel-2 berawan dengan 13 kanal dan satu cuplikan Sentinel-1 dengan dua kanal. Keduanya berukuran 256 × 256 piksel dan mencakup lokasi yang sama. Nilai piksel dinormalisasi mengikuti prapemrosesan penelitian. Cabang koreksi menggunakan indikator validitas radar yang dihitung dari data masukan.", "The model takes a cloudy 13-band Sentinel-2 image and a two-band Sentinel-1 radar image. Both are 256 × 256 pixels and cover the same area. Pixel values are normalized using the research pipeline. The refinement branch uses a radar validity mask derived from the input.")}</p>
            <p>{t("ECRformer membentuk fitur optik dan radar secara terpisah, lalu menggabungkannya. Penyandi meringkas pola pada beberapa skala dan dekoder menyusun kembali citra pada ukuran semula. RekaCitra menggunakan bobot pralatih dengan adaptasi pada dua blok penyempurnaan terakhir dan konvolusi keluaran.", "ECRformer extracts optical and radar features separately, then combines them. The encoder summarizes patterns at several scales, and the decoder reconstructs the image at its original size. RekaCitra uses pretrained weights with the final two refinement blocks and output convolution adapted to the research dataset.")}</p>
          </div>
        </details>
        <details>
          <summary>{t("Apa yang ditambahkan MS-SAR-DRC?", "What does MS-SAR-DRC add?")}</summary>
          <div>
            <p>{t("Cabang ini memakai selisih rerata lokal radar pada tiga ukuran jendela. Selisih 3 × 3 dengan 7 × 7 menjadi petunjuk skala halus, sedangkan selisih 7 × 7 dengan 15 × 15 menjadi petunjuk skala menengah. Rerata dihitung dengan memperhitungkan piksel radar yang valid.", "This branch compares local radar averages at three window sizes. The difference between 3 × 3 and 7 × 7 produces a fine-scale cue, while 7 × 7 and 15 × 15 produce a medium-scale cue. The averages account for valid radar pixels.")}</p>
            <p>{t("Model menggabungkan petunjuk radar dengan fitur dekoder, hasil awal, dan tiga kanal warna masukan optik. Koreksi ditambahkan ke perkiraan awal pada 13 kanal. Dasbor memakai varian C dengan kedua petunjuk radar, sesuai hasil pemilihan pada data validasi.", "The model combines these cues with decoder features, the initial estimate, and three color bands from the optical input. The correction is added to the initial 13-band estimate. The dashboard uses variant C, which includes both radar cues and was selected on validation data.")}</p>
          </div>
        </details>
        <details>
          <summary>{t("Bagaimana cara membaca hasil dan angka kualitas?", "How do I read the result and quality scores?")}</summary>
          <div>
            <p>{t("Pratinjau menampilkan tiga kanal warna dengan skala tampilan yang sama untuk masukan dan hasil. TIFF yang dapat diunduh menyimpan nilai estimasi untuk seluruh 13 kanal.", "The preview shows three color bands on the same display scale for the input and result. The downloadable TIFF contains estimated values for all 13 bands.")}</p>
            <p>{t("Unggah citra bebas awan yang sejajar untuk membandingkan masukan dan hasil terhadap acuan yang sama. MAE mengukur selisih nilai piksel, SAM mengukur selisih pola spektrum, sedangkan PSNR dan SSIM merangkum kualitas sinyal dan kemiripan struktur. Galat detail dan tepi mengukur kesesuaian pola lokal pada tiga kanal warna. Angka berlaku untuk seluruh cuplikan.", "Upload an aligned cloud-free image to compare the input and result against the same reference. MAE measures pixel-value differences, SAM measures differences between spectral patterns, and PSNR and SSIM summarize signal quality and structural similarity. Detail and edge errors measure local agreement across three color bands. The scores cover the full uploaded patch.")}</p>
          </div>
        </details>
      </div>
    </section>
  );
}
