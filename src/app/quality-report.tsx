import { translate, type Language } from "./language";

export type Metrics = {
  mae: number;
  samDegrees: number | null;
  psnrDb: number | null;
  psnrExact: boolean;
  ssim: number;
  edgeMae: number | null;
  detailMae: number;
  perBandMae: number[];
};

function qualityMeasures(language: Language) {
  const t = translate(language);
  return [
    { key: "mae", label: t("MAE 13 kanal", "13-band MAE"), note: t("Rerata selisih nilai piksel", "Mean pixel-value difference"), digits: 5, direction: "↓" },
    { key: "samDegrees", label: "SAM (°)", note: t("Perbedaan bentuk spektrum", "Difference in spectral shape"), digits: 2, direction: "↓" },
    { key: "psnrDb", label: "PSNR (dB)", note: t("Rasio sinyal terhadap galat", "Signal-to-error ratio"), digits: 2, direction: "↑" },
    { key: "ssim", label: t("SSIM 13 kanal", "13-band SSIM"), note: t("Kemiripan struktur citra", "Structural similarity"), digits: 4, direction: "↑" },
    { key: "detailMae", label: t("Galat detail RGB", "RGB detail error"), note: t("Selisih detail halus", "Difference in fine detail"), digits: 5, direction: "↓" },
    { key: "edgeMae", label: t("Galat tepi RGB", "RGB edge error"), note: t("Selisih pada tepi kuat citra acuan", "Difference at strong reference edges"), digits: 5, direction: "↓" },
  ] as const;
}

function localNumber(value: number | null, digits: number, language: Language) {
  return value === null ? "—" : value.toLocaleString(language, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export default function QualityReport({ metrics, baseline, filename, language }: {
  language: Language;
  metrics: Metrics;
  baseline: Metrics;
  filename: string;
}) {
  const t = translate(language);
  const measures = qualityMeasures(language);
  const rows = [
    t("metrik,masukan_vs_acuan,rekonstruksi_vs_acuan", "metric,input_vs_reference,result_vs_reference"),
    ...measures.map(({ key }) => [
      key,
      key === "psnrDb" && baseline.psnrExact ? "Infinity" : baseline[key] ?? "",
      key === "psnrDb" && metrics.psnrExact ? "Infinity" : metrics[key] ?? "",
    ].join(",")),
    ...metrics.perBandMae.map((value, index) => ["mae_tiff_" + (index + 1), baseline.perBandMae[index], value].join(",")),
  ];

  return (
    <section className="quality-report" aria-labelledby="judul-metrik">
      <div className="quality-heading">
        <div>
          <h3 id="judul-metrik">{t("Evaluasi terhadap acuan", "Evaluation against the reference")}</h3>
          <p>{t("Metrik dihitung untuk satu cuplikan penuh. ↓ lebih rendah lebih baik, ↑ lebih tinggi lebih baik.", "Scores cover the full image patch. ↓ Lower is better, ↑ higher is better.")}</p>
        </div>
        <a className="text-action" href={"data:text/csv;charset=utf-8," + encodeURIComponent(rows.join("\r\n"))} download={filename + "-metrik.csv"}>{t("Unduh CSV", "Download CSV")}</a>
      </div>
      <table className="metric-table">
        <thead><tr><th scope="col">{t("Metrik", "Metric")}</th><th scope="col">{t("Masukan", "Input")}</th><th scope="col">{t("Rekonstruksi", "Result")}</th></tr></thead>
        <tbody>
          {measures.map(({ key, label, note, digits, direction }) => (
            <tr key={key}>
              <th scope="row">{label} <span className="metric-direction">{direction}</span><small>{note}</small></th>
              <td>{key === "psnrDb" && baseline.psnrExact ? "∞" : localNumber(baseline[key], digits, language)}</td>
              <td>{key === "psnrDb" && metrics.psnrExact ? "∞" : localNumber(metrics[key], digits, language)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <details className="bands">
        <summary>{t("MAE per kanal TIFF", "MAE by TIFF band")}</summary>
        <table className="metric-table">
          <thead><tr><th scope="col">{t("Kanal", "Band")}</th><th scope="col">{t("Masukan", "Input")}</th><th scope="col">{t("Rekonstruksi", "Result")}</th></tr></thead>
          <tbody>
            {metrics.perBandMae.map((value, index) => (
              <tr key={index}>
                <th scope="row">TIFF {index + 1}</th>
                <td>{localNumber(baseline.perBandMae[index], 5, language)}</td>
                <td>{localNumber(value, 5, language)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
