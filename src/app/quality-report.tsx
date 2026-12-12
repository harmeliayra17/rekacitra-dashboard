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

const measures = [
  { key: "mae", label: "MAE 13 kanal", note: "Rerata selisih nilai piksel", digits: 5, direction: "↓" },
  { key: "samDegrees", label: "SAM (°)", note: "Perbedaan bentuk spektrum", digits: 2, direction: "↓" },
  { key: "psnrDb", label: "PSNR (dB)", note: "Rasio sinyal terhadap galat", digits: 2, direction: "↑" },
  { key: "ssim", label: "SSIM 13 kanal", note: "Kemiripan struktur citra", digits: 4, direction: "↑" },
  { key: "detailMae", label: "Galat detail RGB", note: "Selisih detail halus", digits: 5, direction: "↓" },
  { key: "edgeMae", label: "Galat tepi RGB", note: "Selisih pada tepi kuat citra acuan", digits: 5, direction: "↓" },
] as const;

function localNumber(value: number | null, digits: number) {
  return value === null ? "—" : value.toLocaleString("id-ID", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export default function QualityReport({ metrics, baseline, filename }: {
  metrics: Metrics;
  baseline: Metrics;
  filename: string;
}) {
  const rows = [
    "metrik,masukan_vs_acuan,rekonstruksi_vs_acuan",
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
          <h3 id="judul-metrik">Evaluasi terhadap acuan</h3>
          <p>Metrik dihitung untuk satu cuplikan penuh. ↓ lebih rendah lebih baik, ↑ lebih tinggi lebih baik.</p>
        </div>
        <a className="text-action" href={"data:text/csv;charset=utf-8," + encodeURIComponent(rows.join("\r\n"))} download={filename + "-metrik.csv"}>Unduh CSV</a>
      </div>
      <table className="metric-table">
        <thead><tr><th scope="col">Metrik</th><th scope="col">Masukan</th><th scope="col">Rekonstruksi</th></tr></thead>
        <tbody>
          {measures.map(({ key, label, note, digits, direction }) => (
            <tr key={key}>
              <th scope="row">{label} <span className="metric-direction">{direction}</span><small>{note}</small></th>
              <td>{key === "psnrDb" && baseline.psnrExact ? "∞" : localNumber(baseline[key], digits)}</td>
              <td>{key === "psnrDb" && metrics.psnrExact ? "∞" : localNumber(metrics[key], digits)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <details className="bands">
        <summary>MAE per kanal TIFF</summary>
        <table className="metric-table">
          <thead><tr><th scope="col">Kanal</th><th scope="col">Masukan</th><th scope="col">Rekonstruksi</th></tr></thead>
          <tbody>
            {metrics.perBandMae.map((value, index) => (
              <tr key={index}>
                <th scope="row">TIFF {index + 1}</th>
                <td>{localNumber(baseline.perBandMae[index], 5)}</td>
                <td>{localNumber(value, 5)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
