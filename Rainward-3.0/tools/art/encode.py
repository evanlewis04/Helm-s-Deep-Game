"""Encode the studio RGBA buffers and generate an inspection contact sheet."""
import argparse
import json
from pathlib import Path
from PIL import Image

parser = argparse.ArgumentParser()
parser.add_argument("scratch", type=Path, help="Working directory from portraits.mjs")
parser.add_argument("--write", action="store_true", help="Replace the full-size playable portraits")
args = parser.parse_args()
manifest = json.loads((args.scratch / "gallery.json").read_text(encoding="utf-8"))
size = (manifest["width"], manifest["height"])
roles = ["warden", "raider", "pikeman", "climber", "serin", "kesh", "tor", "vela", "rider", "vark", "runner", "rusk", "gorv",
         "goblin", "hillman", "mauler", "bowman", "troll"]
if not manifest["roles"] or any(r not in roles for r in manifest["roles"]) or size not in [(240, 320), (480, 640)]:
    raise ValueError("Unexpected studio manifest")
if args.write and size != (480, 640):
    raise ValueError("Use full resolution for the game portraits")
roles = manifest["roles"]  # portraits.mjs --only=<look> renders one
dest = Path(__file__).resolve().parents[2] / "public" / "portraits" if args.write else args.scratch
dest.mkdir(parents=True, exist_ok=True)
cols = 4
rows = (len(roles)+cols-1)//cols
sheet = Image.new("RGB", (size[0]*cols, size[1]*rows), (20, 29, 35))
for i, role in enumerate(roles):
    rgba = (args.scratch / (role + ".rgba")).read_bytes()
    if len(rgba) != 4*size[0]*size[1]:
        raise ValueError(f"Incomplete studio buffer for {role}")
    image = Image.frombytes("RGBA", size, rgba)
    if image.getextrema()[3] != (0, 255):
        raise ValueError(f"Invalid transparency for {role}")
    sheet.paste(image, ((i % cols)*size[0], (i // cols)*size[1]), image)
    path = dest / (role + ".webp")
    image.save(path, "WEBP", method=6, lossless=True, exact=True)
    with Image.open(path) as check:
        if check.mode != "RGBA" or check.size != size or check.tobytes() != rgba:
            raise ValueError(f"Lossless round trip failed for {role}")
    print(role, path.stat().st_size, "bytes")
sheet.thumbnail((1080, 1440), Image.Resampling.LANCZOS)
sheet.save(args.scratch / "gallery.png")
