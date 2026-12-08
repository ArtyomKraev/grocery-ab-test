"""Validate the static catalog. Pass --build to regenerate WebP previews with Pillow."""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "src"


def check_unique(items, label):
    seen = set()
    for item in items:
        key = str(item["id"])
        if key in seen:
            raise ValueError(f"Duplicate {label} ID {key}: {item['name']}")
        seen.add(key)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build", action="store_true")
    args = parser.parse_args()
    data = json.loads((ROOT / "data/products.json").read_text(encoding="utf-8"))
    groups = [s for c in data["categories"] for s in c["subCategories"]]
    products = [p for s in groups for t in s["types"] for p in t["products"]]
    check_unique(groups, "subcategory")
    check_unique(products, "product")
    for item in groups + products:
        source = ROOT / item["img"].removeprefix(".../")
        preview = ROOT / "img/preview" / source.relative_to(ROOT / "img").with_suffix(".webp")
        if not source.is_file():
            raise FileNotFoundError(source)
        if args.build:
            from PIL import Image, ImageOps
            preview.parent.mkdir(parents=True, exist_ok=True)
            with Image.open(source) as original:
                image = ImageOps.exif_transpose(original)
                image.thumbnail((480, 480), Image.Resampling.LANCZOS)
                image.save(preview, quality=84, method=5, icc_profile=original.info.get("icc_profile"))
        if not preview.is_file() or preview.read_bytes()[8:12] != b"WEBP":
            raise ValueError(f"Missing or invalid preview: {preview}")
    print(f"OK: {len(groups)} subcategories, {len(products)} products")


if __name__ == "__main__":
    main()
