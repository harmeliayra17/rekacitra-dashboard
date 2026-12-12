"""Varian C dari Notebook 01, dengan petunjuk SAR halus dan menengah."""

import hashlib
import os
from pathlib import Path
import sys

import numpy as np
import torch
from torch import nn
from torch.nn import functional as F


WORKSPACE = Path(__file__).resolve().parents[2]
REVISION = "8143bd8c79a5122e0e565a05d75a421156d7d4df"
SOURCE_FILES = (
    "models/__init__.py",
    "models/ecrformer_model.py",
    "models/module.py",
    "models/module_util.py",
    "config/__init__.py",
    "config/base_config.py",
    "config/ecrformer_config.py",
)
PATCH_SIZE = 256
OPTICAL_BANDS = 13
RADAR_BANDS = 2
RGB_BANDS = (3, 2, 1)
RGB_GAIN = 4.0
SAR_MIN_DB = -25.0


class ModelAssetsError(Exception):
    """The configured source or model checkpoint cannot be loaded."""


def make_input(optical, radar):
    """Notebook 01's official_code profile in SAR, optical, validity order."""
    radar_valid = np.isfinite(radar)
    radar = np.where(radar_valid, radar, SAR_MIN_DB)
    radar = (np.clip(radar, SAR_MIN_DB, 0) - SAR_MIN_DB) / -SAR_MIN_DB
    optical = np.clip(optical, 0, 10000) / 10000
    return torch.from_numpy(
        np.concatenate((radar, optical, radar_valid.astype(np.float32)))
    ).unsqueeze(0)


def smooth(image, size):
    return F.avg_pool2d(image, size, stride=1, padding=size // 2, count_include_pad=False)


def detail_bands(image):
    local = smooth(image, 3)
    return image - local, local - smooth(image, 7)


def sar_structure(radar, valid):
    # Rata-rata berbobot mempertahankan perlakuan atas nilai SAR invalid.
    valid = valid.to(radar.dtype)
    signal = radar * valid
    fine, medium, broad = (
        smooth(signal, size) / smooth(valid, size).clamp_min(1e-6)
        for size in (3, 7, 15)
    )
    return torch.cat(((fine - medium) * valid, (medium - broad) * valid), dim=1)


class DetailAdapter(nn.Module):
    def __init__(self, channels, residual_limit):
        super().__init__()
        self.residual_limit = residual_limit
        width = 48
        self.sar = nn.Sequential(
            nn.Conv2d(4, 16, 3, padding=1),
            nn.GELU(),
            nn.Conv2d(16, 16, 3, padding=1),
            nn.GELU(),
        )
        self.embed = nn.Conv2d(channels + OPTICAL_BANDS + 3 + 16, width, 1)
        self.context = nn.Sequential(
            nn.Conv2d(width, width, 3, padding=1),
            nn.GELU(),
            nn.Conv2d(width, width, 3, padding=2, dilation=2),
            nn.GELU(),
            nn.Conv2d(width, width, 3, padding=1),
            nn.GELU(),
        )
        self.delta = nn.Conv2d(width, 2 * OPTICAL_BANDS, 1)
        self.gate = nn.Conv2d(width, 2, 1)

    def forward(self, features, base, inputs):
        optical_rgb = inputs[:, [RADAR_BANDS + i for i in RGB_BANDS]]
        radar_features = self.sar(sar_structure(inputs[:, :RADAR_BANDS], inputs[:, -RADAR_BANDS:]))
        hidden = self.embed(torch.cat((features, base, optical_rgb, radar_features), dim=1))
        hidden = hidden + self.context(hidden)
        gate_fine, gate_medium = smooth(self.gate(hidden).sigmoid(), 5).split(1, dim=1)
        fine, medium = self.delta(hidden).tanh().chunk(2, dim=1)
        fine_band, _ = detail_bands(fine * gate_fine)
        _, medium_band = detail_bands(medium * gate_medium)
        return (self.residual_limit / 4) * (fine_band + medium_band)


class ReconstructionModel(nn.Module):
    def __init__(self, backbone, adapter):
        super().__init__()
        self.backbone = backbone
        self.adapter = adapter

    def forward(self, inputs):
        model_input = inputs[:, :RADAR_BANDS + OPTICAL_BANDS]
        base, _, _, decoder_maps = self.backbone(model_input, return_map=True)
        return base + self.adapter(decoder_maps[-1], base, inputs)


def load_model(device):
    assets = Path(os.environ.get("REKACITRA_ASSETS") or WORKSPACE / "ecrformer_assets" / REVISION).resolve()
    checkpoints = Path(
        os.environ.get("REKACITRA_CHECKPOINTS")
        or WORKSPACE / "HASIL" / "ecrformer_indonesia_detail_v3_cloudval_checkpoint"
    ).resolve()
    pretrained = assets / "pretrained" / "full.ckpt"
    path_b = checkpoints / "best_B.pt"
    path_c = checkpoints / "best_C.pt"
    source_paths = [assets / name for name in SOURCE_FILES]
    for path in (pretrained, path_b, path_c, *source_paths):
        if not path.is_file():
            raise ModelAssetsError(f"Aset model belum tersedia: {path.name}. Periksa folder ECRformer dan bobot penelitian.")

    state_b = torch.load(path_b, map_location="cpu", weights_only=True)
    state_c = torch.load(path_c, map_location="cpu", weights_only=True)
    source_hash = hashlib.sha256(b"".join(path.read_bytes() for path in source_paths)).hexdigest()
    with pretrained.open("rb") as source:
        checkpoint_hash = hashlib.file_digest(source, "sha256").hexdigest()
    for variant, state in (("B", state_b), ("C", state_c)):
        config = state["config"]
        expected = {
            "variant": variant,
            "checkpoint": checkpoint_hash,
            "code": source_hash,
            "sar_profile": "official_code",
        }
        if any(config.get(key) != value for key, value in expected.items()):
            raise ModelAssetsError(f"Bobot {path_b.name if variant == 'B' else path_c.name} tidak cocok dengan aset dan profil SAR.")

    # Gunakan sidik bobot induk dari Notebook 01 untuk menjamin C berasal dari B yang dimuat.
    parent_hash = hashlib.sha256()
    for group, weights in sorted(state_b["weights"].items()):
        for name, tensor in sorted(weights.items()):
            parent_hash.update(f"{group}/{name}:".encode())
            parent_hash.update(tensor.contiguous().flatten().view(torch.uint8).numpy().tobytes())
    if parent_hash.hexdigest() != state_c["config"].get("parent_sha"):
        raise ModelAssetsError("Bobot best_C.pt memerlukan best_B.pt dari pelatihan yang sama.")

    sys.path.insert(0, str(assets))
    from config.ecrformer_config import ECRformerConfig
    from models.ecrformer_model import ECRformerModel

    backbone = ECRformerModel(**ECRformerConfig().net.cfg)
    payload = torch.load(pretrained, map_location="cpu", weights_only=True)
    weights = payload.get("state_dict", payload)
    if any(name.startswith("net.") for name in weights):
        weights = {
            name.removeprefix("net."): tensor for name, tensor in weights.items()
            if name.startswith("net.")
        }
    backbone.load_state_dict(weights, strict=True)
    for name, layer in (
        ("refine_prev", backbone.refine[-2]),
        ("refine_last", backbone.refine[-1]),
        ("final_conv", backbone.final_conv),
    ):
        layer.load_state_dict(state_b["weights"][name], strict=True)

    adapter = DetailAdapter(backbone.final_conv.in_channels, float(state_c["config"]["residual_limit"]))
    adapter.load_state_dict(state_c["weights"]["adapter"], strict=True)
    return ReconstructionModel(backbone, adapter).requires_grad_(False).to(device).eval()
