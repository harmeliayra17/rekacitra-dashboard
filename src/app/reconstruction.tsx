"use client";

import Image from "next/image";
import { useRef, useState, type FormEvent } from "react";
import QualityReport, { type Metrics } from "./quality-report";
import { translate, type Language } from "./language";

type Sensor = "optical" | "sar" | "reference";
type Result = {
  cloudy: string;
  reconstructed: string;
  sar: string;
  width: number;
  height: number;
  bands: number;
  device: string;
  elapsedSeconds: number;
  downloadTiff: string;
  reference: string | null;
  metrics: Metrics | null;
  baselineMetrics: Metrics | null;
};

const maxBytes = 20 * 1024 * 1024;
function sensorName(sensor: Sensor, language: Language) {
  const t = translate(language);
  return {
    optical: t("Citra berawan", "Cloudy image"),
    sar: t("Citra radar", "Radar image"),
    reference: t("Citra bebas awan", "Cloud-free image"),
  }[sensor];
}

function UploadField({ sensor, language, file, busy, preview, onSelect, onRemove }: {
  sensor: Sensor;
  language: Language;
  file: File | null;
  busy: boolean;
  preview?: string;
  onSelect: (sensor: Sensor, file: File) => void;
  onRemove: (sensor: Sensor) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const inputId = "upload-" + sensor;
  const captionId = inputId + "-meta";
  const t = translate(language);
  const name = sensorName(sensor, language);
  const details = sensor === "optical"
    ? t("Citra yang ingin kamu bersihkan", "The image you want to clear")
    : t("Dari lokasi yang sama", "From the same location");

  return (
    <div className="upload-field">
      <div className="upload-caption">
        {preview && <Image unoptimized className="mini-preview" src={preview} width={30} height={30} alt={t("Pratinjau radar", "Radar preview")} />}
        <div>
          <label className="field-title" htmlFor={inputId}>{name}</label>
          <span className="field-meta" id={captionId}>{details}</span>
        </div>
        {file && <button className="remove-file" type="button" disabled={busy} onClick={() => onRemove(sensor)} aria-label={t("Hapus ", "Remove ") + name}>{t("Hapus", "Remove")}</button>}
      </div>
      <label
        className={"dropzone" + (dragging ? " is-dragging" : "") + (file ? " has-file" : "") + (busy ? " is-busy" : "")}
        htmlFor={inputId}
        onDragOver={(event) => {
          event.preventDefault();
          if (!busy) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          const dropped = event.dataTransfer.files[0];
          if (!busy && dropped) onSelect(sensor, dropped);
        }}
      >
        <input
          id={inputId}
          className="file-input"
          type="file"
          accept=".tif,.tiff,image/tiff"
          aria-label={t("Unggah ", "Upload ") + name}
          aria-describedby={captionId}
          disabled={busy}
          onChange={(event) => {
            const selected = event.currentTarget.files?.[0];
            if (selected) onSelect(sensor, selected);
            event.currentTarget.value = "";
          }}
        />
        <span className="upload-symbol" aria-hidden="true">{file ? "✓" : "↑"}</span>
        <span className="file-info">
          {file ? (
            <>
              <span className="file-name" title={file.name}>{file.name}</span>
              <span className="file-hint">{(file.size / 1024 / 1024).toLocaleString(language, { maximumFractionDigits: 2 })} MiB · {t("Klik untuk mengganti", "Click to replace")}</span>
            </>
          ) : (
            <>
              <span className="file-name">{t("Pilih berkas TIFF", "Choose TIFF file")}</span>
              <span className="file-hint">{t("atau seret ke area ini", "or drop it here")}</span>
            </>
          )}
        </span>
      </label>
    </div>
  );
}

export default function Reconstruction({ language }: { language: Language }) {
  const t = translate(language);
  const [files, setFiles] = useState<Record<Sensor, File | null>>({ optical: null, sar: null, reference: null });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<[string, string] | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const pending = useRef(false);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const referenceDetails = useRef<HTMLDetailsElement>(null);
  const filename = files.optical?.name.replace(/\.tiff?$/i, "").replace(/[^\w-]/g, "_") || "rekacitra";

  function selectFile(sensor: Sensor, file: File) {
    if (pending.current) return;
    setResult(null);
    if (!/\.tiff?$/i.test(file.name) || file.size > maxBytes || file.size === 0) {
      setFiles((current) => ({ ...current, [sensor]: null }));
      setError([
        "Pilih TIFF yang berisi data untuk " + sensorName(sensor, "id") + " (maksimal 20 MiB).",
        "Choose a nonempty TIFF for the " + sensorName(sensor, "en").toLowerCase() + " (up to 20 MiB).",
      ]);
      return;
    }
    setError(null);
    setFiles((current) => ({ ...current, [sensor]: file }));
  }

  function removeFile(sensor: Sensor) {
    setFiles((current) => ({ ...current, [sensor]: null }));
    setError(null);
    setResult(null);
  }

  async function reconstruct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!files.optical || !files.sar || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(null);
    setResult(null);

    const body = new FormData();
    body.append("optical", files.optical);
    body.append("sar", files.sar);
    if (files.reference) body.append("reference", files.reference);

    try {
      const response = await fetch("/api/reconstruct", { method: "POST", body });
      const data = await response.json() as Result & { error?: string; field?: Sensor };
      if (!response.ok) {
        const englishError = data.field
          ? "Check the " + sensorName(data.field, "en").toLowerCase() + ". Use a readable 256 × 256 TIFF with the expected bands (up to 20 MiB)."
          : response.status === 504 ? "Processing timed out. Please try again."
          : response.status === 503 ? "The reconstruction model is unavailable. Check the local server setup."
          : response.status === 413 ? "The upload is too large. Each file can be up to 20 MiB."
          : "Unable to process the images. Check the files and try again.";
        setError([data.error || "Citra belum bisa diproses. Coba lagi.", englishError]);
        return;
      }
      setResult(data);
      window.requestAnimationFrame(() => resultsHeading.current?.focus({ preventScroll: true }));
    } catch {
      setError(["Sambungan ke aplikasi terputus. Coba lagi.", "Could not connect to the app. Please try again."]);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="workspace" id="rekonstruksi" aria-label={t("Bersihkan citra berawan", "Clear a cloudy image")}>
      <form className="panel source-panel" onSubmit={reconstruct} aria-labelledby="judul-input">
        <div className="panel-heading">
          <h2 id="judul-input">{t("Unggah citramu", "Upload your images")}</h2>
          <p>{t("Pilih dua berkas TIFF berukuran 256 × 256 piksel.", "Choose two 256 × 256 pixel TIFF files.")}</p>
        </div>
        <div className="uploads">
          <UploadField sensor="optical" language={language} file={files.optical} busy={busy} onSelect={selectFile} onRemove={removeFile} />
          <UploadField sensor="sar" language={language} file={files.sar} busy={busy} preview={result?.sar} onSelect={selectFile} onRemove={removeFile} />
        </div>
        {error && <p className="form-error" role="alert">{t(...error)}</p>}
        <button className="run-button" type="submit" disabled={!files.optical || !files.sar || busy}>
          {busy ? <span className="spinner" aria-hidden="true" /> : <span className="play-mark" aria-hidden="true" />}
          {busy ? t("Sedang memproses citra…", "Processing images…") : t("Hilangkan awan", "Remove clouds")}
        </button>
        <details className="reference-control" ref={referenceDetails}>
          <summary>{t("Cek kualitas hasil", "Check result quality")} <span>{t("Opsional", "Optional")}</span></summary>
          <p>{t("Jika punya citra bebas awan dari cuplikan yang sama, unggah di sini untuk melihat seberapa dekat hasilnya.", "If you have a cloud-free image of the same area, upload it here to see how closely the result matches.")}</p>
          <UploadField sensor="reference" language={language} file={files.reference} busy={busy} onSelect={selectFile} onRemove={removeFile} />
        </details>
      </form>

      <section className="panel result-panel" aria-labelledby="judul-hasil" aria-busy={busy}>
        <div className="panel-heading result-heading">
          <div>
            <h2 id="judul-hasil" ref={resultsHeading} tabIndex={-1}>{t("Lihat hasil", "View results")}</h2>
            {result && <p>{t("Bandingkan citramu sebelum dan sesudah diproses.", "Compare your image before and after processing.")}</p>}
          </div>
          {result && <span className="success-tag">{t("Selesai", "Complete")}</span>}
        </div>
        {result ? (
          <>
            <div className={"comparison" + (result.reference ? " has-reference" : "")}>
              <figure>
                <div className="image-frame">
                  <Image unoptimized src={result.cloudy} width={result.width} height={result.height} alt={t("Citra berawan yang kamu unggah", "The cloudy image you uploaded")} />
                </div>
                <figcaption>{t("Sebelum · Citra berawan", "Before · Cloudy image")}</figcaption>
              </figure>
              <figure>
                <div className="image-frame">
                  <Image unoptimized src={result.reconstructed} width={result.width} height={result.height} alt={t("Perkiraan permukaan setelah citra diproses", "Estimated surface after processing")} />
                </div>
                <figcaption>{t("Sesudah · Hasil", "After · Result")}</figcaption>
              </figure>
              {result.reference && (
                <figure>
                  <div className="image-frame">
                    <Image unoptimized src={result.reference} width={result.width} height={result.height} alt={t("Citra bebas awan yang kamu unggah sebagai pembanding", "The cloud-free reference you uploaded")} />
                  </div>
                  <figcaption>{t("Acuan bebas awan", "Cloud-free reference")}</figcaption>
                </figure>
              )}
            </div>
            <div className="result-actions">
              <p className="result-meta">
                <span>{result.width} × {result.height} {t("piksel", "pixels")}</span>
                <span>{result.elapsedSeconds.toLocaleString(language, { maximumFractionDigits: 1 })} {t("detik untuk proses model", "seconds of model processing")}</span>
              </p>
              <a className="download-button" href={result.downloadTiff} download={filename + "-rekonstruksi.tif"}>{t("Unduh TIFF", "Download TIFF")} · {result.bands} {t("kanal", "bands")}</a>
            </div>
            {result.metrics && result.baselineMetrics ? (
              <QualityReport language={language} metrics={result.metrics} baseline={result.baselineMetrics} filename={filename} />
            ) : (
              <div className="evaluation-prompt">
                <div><h3>{t("Seberapa dekat hasilnya?", "How closely does it match?")}</h3><p>{t("Tambahkan citra bebas awan dan proses kembali untuk melihat angka perbandingan.", "Add a cloud-free image and run again to compare quality scores.")}</p></div>
                <button type="button" className="text-action" onClick={() => {
                  if (referenceDetails.current) referenceDetails.current.open = true;
                  document.getElementById("upload-reference")?.focus();
                }}>{t("Tambah pembanding", "Add a reference")}</button>
              </div>
            )}
          </>
        ) : (
          <div className={"empty-result" + (busy ? " is-processing" : "")} role="status" aria-live="polite">
            <div className="empty-content">
              {busy ? <span className="spinner large" aria-hidden="true" /> : <div className="preview-mark" aria-hidden="true"><i /><i /></div>}
              <strong>{busy ? t("Citra sedang diproses", "Processing your images") : t("Hasil citramu akan tampil di sini", "Your result will appear here")}</strong>
              <span>{busy ? t("Tunggu sebentar. Kamu bisa membandingkan hasilnya setelah proses selesai.", "This takes a moment. You can compare the images when processing finishes.") : t("Unggah dua citra, lalu pilih Hilangkan awan.", "Upload two images, then select Remove clouds.")}</span>
            </div>
          </div>
        )}
      </section>
    </section>
  );
}
