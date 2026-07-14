from __future__ import annotations

import argparse
import shutil
from pathlib import Path


def main() -> None:
    parser = argparse.ArgumentParser(description="Copy the LaoA-Card starter app.")
    parser.add_argument("--target", type=Path, required=True)
    args = parser.parse_args()

    source = Path(__file__).resolve().parents[1] / "assets" / "starter"
    target = args.target.expanduser().resolve()
    if target.exists() and any(target.iterdir()):
        raise SystemExit(f"Target is not empty: {target}")
    target.mkdir(parents=True, exist_ok=True)
    shutil.copytree(source, target, dirs_exist_ok=True)
    print(target)


if __name__ == "__main__":
    main()
