"use client";

import Image from "next/image";
import { translate, useLanguage } from "./language";
import MethodSection from "./method-section";
import Reconstruction from "./reconstruction";

export default function Home() {
  const { language, toggleLanguage } = useLanguage();
  const t = translate(language);
  return (
    <>
      <div className="opening-clouds" aria-hidden="true">
        <div className="opening-brand">
          <Image unoptimized loading="eager" src="/rekacitra-mark.png" width={50} height={50} alt="" />
          <span>RekaCitra</span>
        </div>
      </div>
      <a className="skip-link" href="#rekonstruksi">{t("Langsung ke unggahan", "Skip to uploads")}</a>
      <header className="site-header">
        <div className="shell topbar">
          <a className="brand" href="#" aria-label={t("RekaCitra, beranda", "RekaCitra, home")}>
            <Image src="/rekacitra-mark.png" width={36} height={36} alt="" />
            <span>RekaCitra</span>
          </a>
          <div className="topbar-actions">
            <nav aria-label={t("Navigasi utama", "Main navigation")}>
              <a href="#rekonstruksi">{t("Bersihkan citra", "Remove clouds")}</a>
              <a href="#metode">{t("Cara kerja", "How it works")}</a>
            </nav>
            <button type="button" className="language-toggle" role="switch" aria-label="English" aria-checked={language === "en"} onClick={toggleLanguage}>
              <span className={language === "id" ? "active-language" : ""} aria-hidden="true">ID</span>
              <span className={language === "en" ? "active-language" : ""} aria-hidden="true">EN</span>
            </button>
          </div>
        </div>
      </header>

      <main className="shell">
        <section className="intro" aria-labelledby="judul">
          <div className="intro-copy">
            <h1 id="judul">{t("Hilangkan awan dari", "Remove clouds from")} <span>{t("citra satelitmu.", "your satellite images.")}</span></h1>
            <p>{t("Unggah citra berawan dan citra radar dari lokasi yang sama. Lihat bagaimana permukaan di balik awan diperkirakan kembali.", "Upload a cloudy image and a radar image of the same location. See an estimate of the surface beneath the clouds.")}</p>
            <a className="intro-action" href="#rekonstruksi">{t("Coba dengan citramu", "Try your images")} <span aria-hidden="true">↓</span></a>
          </div>
          <figure className="intro-example">
            <div className="example-pair">
              <div>
                <Image unoptimized loading="eager" src="/palembang-optik.webp" width={256} height={256} alt={t("Cuplikan asli dengan tutupan awan di Palembang", "Cloud-covered satellite image of Palembang")} />
                <span>{t("Sebelum", "Before")}</span>
              </div>
              <div className="example-reveal">
                <Image unoptimized loading="eager" src="/palembang-hasil.webp" width={256} height={256} alt={t("Perkiraan permukaan pada cuplikan yang sama setelah diproses oleh RekaCitra", "RekaCitra's estimate of the surface in the same area")} />
                <span>{t("Sesudah", "After")}</span>
              </div>
            </div>
            <figcaption>{t("Contoh hasil dari citra satelit Palembang", "Reconstruction example from Palembang")}</figcaption>
          </figure>
        </section>

        <Reconstruction language={language} />

        <MethodSection language={language} />
      </main>

      <footer className="shell site-footer">
        <span>RekaCitra</span>
        <span>{t("Prototipe penelitian", "Research prototype")} · Universitas Hasanuddin</span>
      </footer>
    </>
  );
}
