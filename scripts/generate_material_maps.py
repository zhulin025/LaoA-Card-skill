from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter, ImageOps


def normalize(field: np.ndarray, low: float = 1.0, high: float = 99.0) -> np.ndarray:
    lo, hi = np.percentile(field, [low, high])
    if hi <= lo:
        return np.zeros_like(field, dtype=np.float32)
    return np.clip((field - lo) / (hi - lo), 0.0, 1.0).astype(np.float32)


def blur(field: np.ndarray, radius: float) -> np.ndarray:
    image = Image.fromarray(np.round(np.clip(field, 0, 1) * 255).astype(np.uint8))
    return np.asarray(image.filter(ImageFilter.GaussianBlur(radius)), dtype=np.float32) / 255.0


def load_image(path: Path, width: int | None) -> Image.Image:
    image = Image.open(path).convert("RGB")
    if width and image.width != width:
        height = max(1, round(image.height * width / image.width))
        image = image.resize((width, height), Image.Resampling.LANCZOS)
    return image


def build_maps(image: Image.Image) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    rgb = np.asarray(image, dtype=np.float32) / 255.0
    linear = np.power(rgb, 2.2)
    luma = linear[..., 0] * 0.2126 + linear[..., 1] * 0.7152 + linear[..., 2] * 0.0722
    broad = blur(luma, 18)
    medium = blur(luma, 4)
    fine = luma - blur(luma, 1.4)
    relief = medium - blur(medium, 11)
    gy, gx = np.gradient(medium)
    edge = normalize(np.hypot(gx, gy), 4, 99.5)
    warm = np.clip((rgb[..., 0] * 0.56 + rgb[..., 1] * 0.44 - rgb[..., 2]) * 1.8, 0, 1)
    warm = blur(warm, 1.2)

    height = 0.5 + 0.12 * (normalize(broad) - 0.5) + 0.34 * relief + 0.11 * fine + 0.035 * edge
    height = np.clip(0.31 + normalize(height, 1.5, 98.5) * 0.40, 0, 1)
    height = blur(height, 0.45)

    hy, hx = np.gradient(height)
    nx = -hx * 2.2
    ny = hy * 2.2
    nz = np.ones_like(height)
    length = np.sqrt(nx * nx + ny * ny + nz * nz)
    normal = np.stack([nx / length, ny / length, nz / length], axis=-1) * 0.5 + 0.5

    detail = normalize(np.abs(fine), 3, 99)
    roughness = 0.72 - warm * 0.18 - edge * 0.05 + detail * 0.04
    roughness = np.clip(roughness, 0.38, 0.90)

    foil = normalize(warm * 0.72 + edge * 0.24 + np.clip(luma - 0.58, 0, 1) * 0.18, 60, 99.5)
    foil = np.clip((foil - 0.22) / 0.78, 0, 1)
    foil = blur(foil, 0.8)
    return height, normal, roughness, foil


def save_gray(field: np.ndarray, path: Path) -> None:
    Image.fromarray(np.round(np.clip(field, 0, 1) * 255).astype(np.uint8)).save(path, optimize=True)


def save_rgb(field: np.ndarray, path: Path) -> None:
    Image.fromarray(np.round(np.clip(field, 0, 1) * 255).astype(np.uint8)).save(path, optimize=True)


def process(path: Path, output: Path, side: str, width: int | None) -> None:
    image = load_image(path, width)
    image.save(output / f"{side}-albedo.webp", "WEBP", quality=94, method=6)
    height, normal, roughness, foil = build_maps(image)
    save_gray(height, output / f"{side}-height.png")
    save_rgb(normal, output / f"{side}-normal.png")
    save_gray(roughness, output / f"{side}-roughness.png")
    save_gray(foil, output / f"{side}-foil.png")


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate aligned LaoA-Card PBR texture maps.")
    parser.add_argument("--front", type=Path, required=True)
    parser.add_argument("--back", type=Path)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--width", type=int, default=1024)
    args = parser.parse_args()

    output = args.output.expanduser().resolve()
    output.mkdir(parents=True, exist_ok=True)
    process(args.front.expanduser().resolve(), output, "front", args.width)
    if args.back:
        process(args.back.expanduser().resolve(), output, "back", args.width)
    print(output)


if __name__ == "__main__":
    main()
