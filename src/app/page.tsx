import Image from "next/image";
import MethodSection from "./method-section";
import Reconstruction from "./reconstruction";

export default function Home() {
  return (
    <>
      <a className="skip-link" href="#rekonstruksi">Langsung ke unggahan</a>
      <header className="site-header">
        <div className="shell topbar">
          <a className="brand" href="#" aria-label="RekaCitra, beranda">
            <Image src="/rekacitra-mark.png" width={36} height={36} alt="" />
            <span>RekaCitra</span>
          </a>
          <nav aria-label="Navigasi utama">
            <a href="#rekonstruksi">Bersihkan citra</a>
            <a href="#metode">Cara kerja</a>
          </nav>
        </div>
      </header>

      <main className="shell">
        <section className="intro" aria-labelledby="judul">
          <div className="intro-copy">
            <h1 id="judul">Hilangkan awan dari <span>citra satelitmu.</span></h1>
            <p>Unggah citra berawan dan citra radar dari lokasi yang sama. Lihat bagaimana permukaan di balik awan diperkirakan kembali.</p>
            <a className="intro-action" href="#rekonstruksi">Coba dengan citramu <span aria-hidden="true">↓</span></a>
          </div>
          <figure className="intro-example">
            <div className="example-pair">
              <div>
                <Image unoptimized src="/palembang-optik.webp" width={256} height={256} alt="Cuplikan asli dengan tutupan awan di Palembang" />
                <span>Sebelum</span>
              </div>
              <div>
                <Image unoptimized src="/palembang-hasil.webp" width={256} height={256} alt="Perkiraan permukaan pada cuplikan yang sama setelah diproses oleh RekaCitra" />
                <span>Sesudah</span>
              </div>
            </div>
            <figcaption>Contoh hasil dari citra satelit Palembang</figcaption>
          </figure>
        </section>

        <Reconstruction />

        <MethodSection />
      </main>

      <footer className="shell site-footer">
        <span>RekaCitra</span>
        <span>Prototipe penelitian · Universitas Hasanuddin</span>
      </footer>
    </>
  );
}
