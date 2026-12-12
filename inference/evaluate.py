"""Metrik seluruh cuplikan sesuai evaluasi Notebook 01."""

import math

import torch
from torch.nn import functional as F

from model import OPTICAL_BANDS, RGB_BANDS, smooth


def patch_metrics(target, prediction):
    delta = (prediction - target).abs()
    mse = delta.double().square().mean().item()
    target_spectrum, predicted_spectrum = target.double(), prediction.double()
    target_norm = torch.linalg.vector_norm(target_spectrum, dim=0)
    predicted_norm = torch.linalg.vector_norm(predicted_spectrum, dim=0)
    valid = (target_norm > 1e-12) & (predicted_norm > 1e-12)
    cosine = (target_spectrum * predicted_spectrum).sum(0)
    cosine = cosine / (target_norm * predicted_norm).clamp_min(1e-24)
    sam = (
        math.degrees(cosine[valid].clamp(-1, 1).acos().mean().item())
        if valid.any() else None
    )

    axis = torch.arange(11, dtype=target.dtype, device=target.device) - 5
    gaussian = torch.exp(-axis.square() / (2 * 1.5**2))
    gaussian /= gaussian.sum()
    kernel = torch.outer(gaussian, gaussian)[None, None].expand(OPTICAL_BANDS, 1, 11, 11).contiguous()

    def gaussian_mean(image):
        return F.conv2d(image[None], kernel, padding=5, groups=OPTICAL_BANDS)[0]

    target_mean, predicted_mean = gaussian_mean(target), gaussian_mean(prediction)
    target_var = gaussian_mean(target.square()) - target_mean.square()
    predicted_var = gaussian_mean(prediction.square()) - predicted_mean.square()
    covariance = gaussian_mean(target * prediction) - target_mean * predicted_mean
    ssim = (
        (2 * target_mean * predicted_mean + 0.01**2) * (2 * covariance + 0.03**2)
        / ((target_mean.square() + predicted_mean.square() + 0.01**2) * (target_var + predicted_var + 0.03**2))
    ).mean().item()

    target_rgb, predicted_rgb = target[list(RGB_BANDS)], prediction[list(RGB_BANDS)]
    target_detail = target_rgb - smooth(target_rgb, 5)
    predicted_detail = predicted_rgb - smooth(predicted_rgb, 5)
    edge_errors = []
    for dim in (-1, -2):
        gradient = target_rgb.diff(dim=dim)
        strength = gradient.abs().mean(0)
        strongest = (strength > 0) & (strength >= torch.quantile(strength.flatten(), 0.9))
        if strongest.any():
            error = (predicted_rgb.diff(dim=dim) - gradient).abs().mean(0)
            edge_errors.append(error[strongest].mean().item())

    return {
        "mae": delta.mean().item(),
        "samDegrees": sam,
        "psnrDb": -10 * math.log10(mse) if mse else None,
        "psnrExact": mse == 0,
        "ssim": ssim,
        "edgeMae": sum(edge_errors) / len(edge_errors) if edge_errors else None,
        "detailMae": (target_detail - predicted_detail).abs().mean().item(),
        "perBandMae": delta.mean(dim=(1, 2)).tolist(),
    }
