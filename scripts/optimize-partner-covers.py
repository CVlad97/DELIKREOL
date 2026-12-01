"""Generate faithful, bounded WebP derivatives. Originals are never overwritten."""
from pathlib import Path
from PIL import Image, ImageOps
ROOT = Path(__file__).resolve().parents[1] / "public"
SOURCES = {
    "cocos-food": "vendors/coco/drive-reimport/IMG-20260526-WA0066.jpg",
    "les-delices-de-ninice": "vendors/ninice/drive-reimport/IMG-20260521-WA0071.jpg",
    "snack-save-peyia": "vendors/save-peyia/drive-reimport/IMG-20260710-WA0005.jpg",
    "saveurs-dafrique": "vendors/saveurs-afrique/drive-reimport/IMG-20260526-WA0156.jpg",
    "sweet-family-traiteur-orianne": "vendors/sweet-family/landfood-solo.jpg",
    "goute-mwen": "vendors/goute-mwen/supplied-ai-20260722/goute-mwen-mangue-ai.jpg",
    "langouste-house": "vendors/langouste-house/bisque-maison.jpg",
}
out = ROOT / "vendors" / "optimized-covers"
out.mkdir(exist_ok=True)
for slug, source in SOURCES.items():
    with Image.open(ROOT / source) as original:
        image = ImageOps.exif_transpose(original).convert("RGB")
        image.thumbnail((1200, 900), Image.Resampling.LANCZOS)
        target = out / (slug + ".webp")
        image.save(target, "WEBP", quality=86, method=6)
        with Image.open(target) as result:
            result.verify()
        print(slug, original.size, image.size, (ROOT / source).stat().st_size, target.stat().st_size)
