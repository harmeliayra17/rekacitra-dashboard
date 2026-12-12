import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_REQUEST_BYTES = 3 * MAX_FILE_BYTES + 1024 * 1024;
// The result includes a 13-band Float32 TIFF and a few PNG previews as base64.
const MAX_RESULT_BYTES = 8 * 1024 * 1024;
const INFERENCE_TIMEOUT_MS = 180_000;

type InputField = "optical" | "sar" | "reference";

class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly field?: InputField,
  ) {
    super(message);
  }
}

function tooLarge() {
  return new RequestError("Ukuran unggahan melebihi batas 20 MiB per berkas.", 413);
}

async function readUploads(request: Request): Promise<FormData> {
  const contentType = request.headers.get("content-type");
  if (!contentType?.toLowerCase().startsWith("multipart/form-data") || !request.body) {
    throw new RequestError("Unggah citra menggunakan formulir rekonstruksi.", 400);
  }
  if (Number(request.headers.get("content-length")) > MAX_REQUEST_BYTES) {
    throw tooLarge();
  }

  let receivedBytes = 0;
  const limited = request.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        receivedBytes += chunk.byteLength;
        if (receivedBytes > MAX_REQUEST_BYTES) {
          controller.error(tooLarge());
          return;
        }
        controller.enqueue(chunk);
      },
    }),
  );

  try {
    return await new Response(limited, { headers: { "content-type": contentType } }).formData();
  } catch (error) {
    if (error instanceof RequestError) throw error;
    throw new RequestError("Unggahan tidak dapat dibaca. Pilih kembali berkas citra.", 400);
  }
}

function requireTiff(form: FormData, field: InputField, label: string): File {
  const uploads = form.getAll(field);
  const file = uploads[0];
  if (uploads.length !== 1 || typeof file === "string" || file.size === 0) {
    throw new RequestError(`Pilih satu berkas ${label}.`, 400, field);
  }
  if (!/\.tiff?$/i.test(file.name)) {
    throw new RequestError(`Berkas ${label} harus berformat TIFF (.tif atau .tiff).`, 415, field);
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new RequestError(`Ukuran berkas ${label} melebihi batas 20 MiB.`, 413, field);
  }
  return file;
}

function readPythonError(stderr: string): { message?: string; field?: InputField } {
  try {
    const line = stderr.trim().split(/\r?\n/).at(-1) ?? "";
    const result = JSON.parse(line);
    const field = result?.field;
    return {
      message: typeof result?.message === "string" ? result.message : undefined,
      field: field === "optical" || field === "sar" || field === "reference" ? field : undefined,
    };
  } catch {
    return {};
  }
}

function runInference(workDir: string, hasReference: boolean, signal: AbortSignal) {
  const root = process.cwd();
  const python = process.env.REKACITRA_PYTHON?.trim() || "python";
  const args = [
    join(root, "inference", "reconstruct.py"),
    "--optical", join(workDir, "optical.tif"),
    "--sar", join(workDir, "sar.tif"),
    "--output", join(workDir, "result.json"),
  ];
  if (hasReference) args.push("--reference", join(workDir, "reference.tif"));

  return new Promise<void>((resolve, reject) => {
    execFile(
      /* turbopackIgnore: true */ python,
      args,
      {
        cwd: root,
        env: { ...process.env, PYTHONIOENCODING: "utf-8", PYTHONDONTWRITEBYTECODE: "1" },
        shell: false,
        windowsHide: true,
        encoding: "utf8",
        maxBuffer: 64 * 1024,
        timeout: INFERENCE_TIMEOUT_MS,
        signal,
      },
      (error, _stdout, stderr) => {
        if (!error) {
          resolve();
          return;
        }

        const details = readPythonError(stderr);
        if (signal.aborted) {
          reject(new RequestError("Permintaan rekonstruksi dibatalkan.", 408));
        } else if (error.killed) {
          reject(new RequestError("Rekonstruksi melebihi batas waktu tiga menit. Coba lagi.", 504));
        } else if (error.code === 2 && details.message) {
          reject(new RequestError(details.message, 422, details.field));
        } else if (error.code === "ENOENT") {
          reject(new RequestError("Python tidak ditemukan. Atur REKACITRA_PYTHON ke lokasi executable Python.", 503));
        } else if (error.code === 3) {
          reject(new RequestError(details.message || "Bobot atau dependensi model belum tersedia.", 503));
        } else {
          console.error("Inferensi RekaCitra gagal:", details.message || stderr.trim() || error.message);
          reject(new RequestError("Model gagal menjalankan rekonstruksi. Periksa log server untuk rinciannya.", 500));
        }
      },
    );
  });
}

export async function POST(request: Request) {
  let workDir: string | undefined;
  try {
    const form = await readUploads(request);
    const optical = requireTiff(form, "optical", "Sentinel-2 berawan");
    const sar = requireTiff(form, "sar", "radar Sentinel-1");
    const reference = form.has("reference")
      ? requireTiff(form, "reference", "acuan Sentinel-2 bebas awan")
      : null;
    workDir = await mkdtemp(join(tmpdir(), "rekacitra-"));
    await writeFile(join(workDir, "optical.tif"), Buffer.from(await optical.arrayBuffer()));
    await writeFile(join(workDir, "sar.tif"), Buffer.from(await sar.arrayBuffer()));
    if (reference) {
      await writeFile(join(workDir, "reference.tif"), Buffer.from(await reference.arrayBuffer()));
    }

    await runInference(workDir, reference !== null, request.signal);
    const outputPath = join(workDir, "result.json");
    if ((await stat(outputPath)).size > MAX_RESULT_BYTES) {
      throw new RequestError("Keluaran rekonstruksi melebihi batas ukuran respons.", 500);
    }
    const result = JSON.parse(await readFile(outputPath, "utf8"));
    return Response.json(result, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    if (error instanceof RequestError) {
      return Response.json({ error: error.message, field: error.field }, { status: error.status });
    }
    console.error("Server RekaCitra gagal memproses permintaan:", error);
    return Response.json({ error: "Server gagal memproses citra. Periksa log server untuk rinciannya." }, { status: 500 });
  } finally {
    if (workDir) {
      await rm(workDir, { recursive: true, force: true, maxRetries: 3 }).catch((error) => {
        console.error("Berkas sementara RekaCitra gagal dibersihkan:", error);
      });
    }
  }
}
