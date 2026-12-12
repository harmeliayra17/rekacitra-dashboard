"use client";

import Image from "next/image";
import { useRef, useState, type FormEvent } from "react";
import QualityReport, { type Metrics } from "./quality-report";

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
const sensorNames = { optical: "Citra berawan", sar: "Citra radar", reference: "Citra bebas awan" };
const sensorDetails = {
  optical: "Citra yang ingin kamu bersihkan",
  sar: "Dari lokasi yang sama",
  reference: "Dari lokasi yang sama",
};

function UploadField({ sensor, file, busy, preview, onSelect, onRemove }: {
  sensor: Sensor;
  file: File | null;
  busy: boolean;
  preview?: string;
  onSelect: (sensor: Sensor, file: File) => void;
  onRemove: (sensor: Sensor) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const inputId = "upload-" + sensor;
  const captionId = inputId + "-meta";

  return (
    <div className="upload-field">
      <div className="upload-caption">
        {preview && <Image unoptimized className="mini-preview" src={preview} width={30} height={30} alt="Pratinjau radar" />}
        <div>
          <label className="field-title" htmlFor={inputId}>{sensorNames[sensor]}</label>
          <span className="field-meta" id={captionId}>{sensorDetails[sensor]}</span>
        </div>
        {file && <button className="remove-file" type="button" disabled={busy} onClick={() => onRemove(sensor)} aria-label={"Hapus " + sensorNames[sensor]}>Hapus</button>}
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
          aria-label={"Unggah " + sensorNames[sensor]}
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
              <span className="file-hint">{(file.size / 1024 / 1024).toLocaleString("id-ID", { maximumFractionDigits: 2 })} MiB · Klik untuk mengganti</span>
            </>
          ) : (
            <>
              <span className="file-name">Pilih berkas TIFF</span>
              <span className="file-hint">atau seret ke area ini</span>
            </>
          )}
        </span>
      </label>
    </div>
  );
}

export default function Reconstruction() {
  const [files, setFiles] = useState<Record<Sensor, File | null>>({ optical: null, sar: null, reference: null });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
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
      setError("Pilih TIFF yang berisi data untuk " + sensorNames[sensor] + " (maksimal 20 MiB).");
      return;
    }
    setError("");
    setFiles((current) => ({ ...current, [sensor]: file }));
  }

  function removeFile(sensor: Sensor) {
    setFiles((current) => ({ ...current, [sensor]: null }));
    setError("");
    setResult(null);
  }

  async function reconstruct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!files.optical || !files.sar || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setResult(null);

    const body = new FormData();
    body.append("optical", files.optical);
    body.append("sar", files.sar);
    if (files.reference) body.append("reference", files.reference);

    try {
      const response = await fetch("/api/reconstruct", { method: "POST", body });
      const data = await response.json() as Result & { error?: string };
      if (!response.ok) throw new Error(data.error || "Rekonstruksi gagal. Periksa pasangan citra dan coba lagi.");
      setResult(data);
      window.requestAnimationFrame(() => resultsHeading.current?.focus({ preventScroll: true }));
    } catch (cause) {
      setError(cause instanceof SyntaxError || cause instanceof TypeError
        ? "Sambungan ke aplikasi terputus. Coba lagi."
        : cause instanceof Error ? cause.message : "Citra belum bisa diproses. Coba lagi.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="workspace" id="rekonstruksi" aria-label="Bersihkan citra berawan">
      <form className="panel source-panel" onSubmit={reconstruct} aria-labelledby="judul-input">
        <div className="panel-heading">
          <h2 id="judul-input">Unggah citramu</h2>
          <p>Pilih dua berkas TIFF berukuran 256 × 256 piksel.</p>
        </div>
        <div className="uploads">
          <UploadField sensor="optical" file={files.optical} busy={busy} onSelect={selectFile} onRemove={removeFile} />
          <UploadField sensor="sar" file={files.sar} busy={busy} preview={result?.sar} onSelect={selectFile} onRemove={removeFile} />
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="run-button" type="submit" disabled={!files.optical || !files.sar || busy}>
          {busy ? <span className="spinner" aria-hidden="true" /> : <span className="play-mark" aria-hidden="true" />}
          {busy ? "Sedang memproses citra…" : "Hilangkan awan"}
        </button>
        <details className="reference-control" ref={referenceDetails}>
          <summary>Cek kualitas hasil <span>Opsional</span></summary>
          <p>Jika punya citra bebas awan dari cuplikan yang sama, unggah di sini untuk melihat seberapa dekat hasilnya.</p>
          <UploadField sensor="reference" file={files.reference} busy={busy} onSelect={selectFile} onRemove={removeFile} />
        </details>
      </form>

      <section className="panel result-panel" aria-labelledby="judul-hasil" aria-busy={busy}>
        <div className="panel-heading result-heading">
          <div>
            <h2 id="judul-hasil" ref={resultsHeading} tabIndex={-1}>Lihat hasil</h2>
            {result && <p>Bandingkan citramu sebelum dan sesudah diproses.</p>}
          </div>
          {result && <span className="success-tag">Selesai</span>}
        </div>
        {result ? (
          <>
            <div className={"comparison" + (result.reference ? " has-reference" : "")}>
              <figure>
                <div className="image-frame">
                  <Image unoptimized src={result.cloudy} width={result.width} height={result.height} alt="Citra berawan yang kamu unggah" />
                </div>
                <figcaption>Sebelum · Citra berawan</figcaption>
              </figure>
              <figure>
                <div className="image-frame">
                  <Image unoptimized src={result.reconstructed} width={result.width} height={result.height} alt="Perkiraan permukaan setelah citra diproses" />
                </div>
                <figcaption>Sesudah · Hasil</figcaption>
              </figure>
              {result.reference && (
                <figure>
                  <div className="image-frame">
                    <Image unoptimized src={result.reference} width={result.width} height={result.height} alt="Citra bebas awan yang kamu unggah sebagai pembanding" />
                  </div>
                  <figcaption>Acuan bebas awan</figcaption>
                </figure>
              )}
            </div>
            <div className="result-actions">
              <p className="result-meta">
                <span>{result.width} × {result.height} piksel</span>
              <span>{result.elapsedSeconds.toLocaleString("id-ID", { maximumFractionDigits: 1 })} detik untuk proses model</span>
              </p>
              <a className="download-button" href={result.downloadTiff} download={filename + "-rekonstruksi.tif"}>Unduh TIFF · {result.bands} kanal</a>
            </div>
            {result.metrics && result.baselineMetrics ? (
              <QualityReport metrics={result.metrics} baseline={result.baselineMetrics} filename={filename} />
            ) : (
              <div className="evaluation-prompt">
                <div><h3>Seberapa dekat hasilnya?</h3><p>Tambahkan citra bebas awan dan proses kembali untuk melihat angka perbandingan.</p></div>
                <button type="button" className="text-action" onClick={() => {
                  if (referenceDetails.current) referenceDetails.current.open = true;
                  document.getElementById("upload-reference")?.focus();
                }}>Tambah pembanding</button>
              </div>
            )}
          </>
        ) : (
          <div className="empty-result" role="status" aria-live="polite">
            <div className="empty-content">
              {busy ? <span className="spinner large" aria-hidden="true" /> : <div className="preview-mark" aria-hidden="true"><i /><i /></div>}
              <strong>{busy ? "Citra sedang diproses" : "Hasil citramu akan tampil di sini"}</strong>
              <span>{busy ? "Tunggu sebentar. Kamu bisa membandingkan hasilnya setelah proses selesai." : "Unggah dua citra, lalu pilih Hilangkan awan."}</span>
            </div>
          </div>
        )}
      </section>
    </section>
  );
}
