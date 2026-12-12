"""Entry point untuk satu permintaan inferensi RekaCitra."""

import argparse
import base64
from io import BytesIO
import json
from pathlib import Path
import sys
from time import perf_counter
import traceback


class InvalidImage(Exception):
    def __init__(self, message, field):
        super().__init__(message)
        self.field = field


def read_image(path, bands, field):
    import numpy as np
    import tifffile
    from model import PATCH_SIZE

    label = {
        "optical": "Sentinel-2 berawan",
        "sar": "Sentinel-1",
        "reference": "acuan Sentinel-2 bebas awan",
    }[field]
    channel_first = (bands, PATCH_SIZE, PATCH_SIZE)
    channel_last = (PATCH_SIZE, PATCH_SIZE, bands)
    try:
        with tifffile.TiffFile(path, is_ome=False, _multifile=False) as dataset:
            raster = dataset.series[0]
            if raster.shape not in (channel_first, channel_last):
                raise InvalidImage(
                    f"Citra {label} harus berukuran {PATCH_SIZE} × {PATCH_SIZE} piksel dengan {bands} kanal.",
                    field,
                )
            if field != "sar" and not np.issubdtype(raster.dtype, np.integer):
                raise InvalidImage(f"Citra {label} harus berisi nilai DN bilangan bulat.", field)
            if field == "sar" and not np.issubdtype(raster.dtype, np.floating):
                raise InvalidImage("Citra Sentinel-1 harus berisi nilai desimal dalam dB.", field)
            array = raster.asarray(maxworkers=1)
    except (OSError, IndexError, TypeError, ValueError, RuntimeError) as exc:
        if "imagecodecs" in str(exc).lower():
            raise InvalidImage(
                f"Kompresi TIFF {label} memerlukan paket imagecodecs. Coba gunakan TIFF tanpa kompresi.",
                field,
            ) from exc
        raise InvalidImage(f"Berkas {label} tidak dapat dibaca sebagai TIFF yang valid.", field) from exc

    if array.shape == channel_last:
        array = array.transpose(2, 0, 1)
    return np.ascontiguousarray(array, dtype=np.float32)


def png_url(values):
    import numpy as np
    from PIL import Image

    pixels = np.rint(np.clip(values, 0, 1) * 255).astype(np.uint8)
    with BytesIO() as buffer:
        Image.fromarray(pixels).save(buffer, format="PNG")
        return "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode("ascii")


def tiff_url(prediction):
    import tifffile

    with BytesIO() as buffer:
        tifffile.imwrite(
            buffer, prediction.numpy(), photometric="minisblack",
            metadata={"axes": "CYX", "model": "ECRformer + MS-SAR-DRC (C)",
                      "scale": "optical DN / 10000, raw model output"},
        )
        return "data:image/tiff;base64," + base64.b64encode(buffer.getvalue()).decode("ascii")


def run(args):
    import numpy as np
    import torch
    from evaluate import patch_metrics
    from model import OPTICAL_BANDS, RADAR_BANDS, RGB_BANDS, RGB_GAIN, load_model, make_input

    optical = read_image(args.optical, OPTICAL_BANDS, "optical")
    radar = read_image(args.sar, RADAR_BANDS, "sar")
    reference = read_image(args.reference, OPTICAL_BANDS, "reference") if args.reference else None
    inputs = make_input(optical, radar)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    if device.type == "cpu":
        torch.set_num_threads(min(4, torch.get_num_threads()))
    else:
        torch.backends.cuda.matmul.allow_tf32 = True

    model = load_model(device)
    start = perf_counter()
    with torch.inference_mode():
        prediction = model(inputs.to(device))[0].cpu()
    elapsed = perf_counter() - start
    if prediction.shape != optical.shape or not torch.isfinite(prediction).all():
        raise RuntimeError("Keluaran model memiliki bentuk atau nilai yang tidak valid.")

    raw_optical = inputs[0, RADAR_BANDS:RADAR_BANDS + OPTICAL_BANDS]
    previews = {
        "cloudy": png_url(raw_optical[list(RGB_BANDS)].permute(1, 2, 0).numpy() * RGB_GAIN),
        "sar": png_url(inputs[0, 0].numpy()),
        "reconstructed": png_url(prediction[list(RGB_BANDS)].permute(1, 2, 0).numpy() * RGB_GAIN),
        "width": int(prediction.shape[2]),
        "height": int(prediction.shape[1]),
        "bands": int(prediction.shape[0]),
        "device": device.type,
        "elapsedSeconds": round(elapsed, 3),
        "downloadTiff": tiff_url(prediction),
        "reference": None,
        "metrics": None,
        "baselineMetrics": None,
    }
    if reference is not None:
        target = torch.from_numpy(np.clip(reference, 0, 10000) / 10000)
        previews["reference"] = png_url(target[list(RGB_BANDS)].permute(1, 2, 0).numpy() * RGB_GAIN)
        previews["metrics"] = patch_metrics(target, prediction)
        previews["baselineMetrics"] = patch_metrics(target, raw_optical)
    args.output.write_text(json.dumps(previews, allow_nan=False), encoding="utf-8")


def report_error(message, field=None):
    response = {"message": message}
    if field:
        response["field"] = field
    print(json.dumps(response), file=sys.stderr)


def main():
    parser = argparse.ArgumentParser(description="Inferensi satu pasangan citra RekaCitra.")
    parser.add_argument("--optical", type=Path, required=True)
    parser.add_argument("--sar", type=Path, required=True)
    parser.add_argument("--reference", type=Path)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    try:
        from model import ModelAssetsError
    except ImportError as exc:
        report_error(f"Dependensi inferensi belum siap: {exc.name}.")
        return 3
    try:
        run(args)
    except InvalidImage as exc:
        report_error(str(exc), exc.field)
        return 2
    except ModelAssetsError as exc:
        report_error(str(exc))
        return 3
    except ImportError as exc:
        report_error(f"Dependensi inferensi belum siap: {exc.name}.")
        return 3
    except Exception:
        traceback.print_exc()
        report_error("Inferensi gagal. Periksa log server dan kesesuaian aset model.")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
