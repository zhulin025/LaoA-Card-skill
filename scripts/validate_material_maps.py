from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image


KINDS = ("albedo", "height", "normal", "roughness", "foil")


def inspect_side(root: Path, side: str) -> tuple[dict[str, object], list[str]]:
    report: dict[str, object] = {}
    errors: list[str] = []
    sizes: set[tuple[int, int]] = set()
    for kind in KINDS:
        suffix = "webp" if kind == "albedo" else "png"
        path = root / f"{side}-{kind}.{suffix}"
        if not path.exists():
            errors.append(f"missing {path.name}")
            continue
        image = Image.open(path)
        sizes.add(image.size)
        entry: dict[str, object] = {"size": image.size, "mode": image.mode}
        if kind == "normal":
            values = np.asarray(image.convert("RGB"), dtype=np.float32) / 255.0
            xy_std = float(values[..., :2].std())
            entry.update({"xy_std": round(xy_std, 4), "mean_blue": round(float(values[..., 2].mean()), 4)})
            if xy_std < 0.005:
                errors.append(f"{path.name} has insufficient normal variation")
        elif kind != "albedo":
            values = np.asarray(image.convert("L"), dtype=np.float32) / 255.0
            entry.update({"min": round(float(values.min()), 4), "max": round(float(values.max()), 4), "std": round(float(values.std()), 4)})
            if values.std() < 0.01:
                errors.append(f"{path.name} has insufficient dynamic range")
        if kind == "normal" and image.mode != "RGB":
            errors.append(f"{path.name} must be RGB")
        report[kind] = entry
    if len(sizes) > 1:
        errors.append(f"{side} maps have mismatched dimensions: {sorted(sizes)}")
    return report, errors


def main() -> None:
    parser = argparse.ArgumentParser(description="Validate LaoA-Card material maps.")
    parser.add_argument("--input", type=Path, required=True)
    parser.add_argument("--require-back", action="store_true")
    args = parser.parse_args()

    root = args.input.expanduser().resolve()
    sides = ["front"]
    if args.require_back or any(root.glob("back-*")):
        sides.append("back")
    output: dict[str, object] = {"ok": True, "input": str(root), "sides": {}}
    errors: list[str] = []
    for side in sides:
        report, side_errors = inspect_side(root, side)
        output["sides"][side] = report  # type: ignore[index]
        errors.extend(side_errors)
    output["ok"] = not errors
    output["errors"] = errors
    print(json.dumps(output, ensure_ascii=False, indent=2))
    raise SystemExit(0 if not errors else 1)


if __name__ == "__main__":
    main()
