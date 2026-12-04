#!/usr/bin/env python3
"""Convert the Blender spin renders into web assets (run with /usr/bin/python3, needs Pillow and cwebp).

  frames  NNN.jpg  1080x1350 -> assets/rings/<n>/NNN.webp   (lossy q86)
  masks   mNNN.*   -> assets/rings/<n>/mNNN.webp            (540x675, lossy q85 with sharp YUV so channel colors stay clean)
  thumb   frame 137 -> assets/rings/<n>/thumb.webp          (240 px wide)

Usage: build_assets.py [SRC_DIR]   (SRC_DIR holds spin-hd, spin-hd-2 ... spin-hd-8)
"""
import os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser("~/Documents/Ignis/projects/jewelrylead/cad-biblioteka/renders/lux")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "rings")
MODELS = ["spin-hd"] + [f"spin-hd-{i}" for i in range(2, 9)]


def cwebp(args):
    subprocess.run(["cwebp", "-quiet", "-m", "6"] + args, check=True)


def jobs():
    for n, d in enumerate(MODELS, 1):
        out = os.path.join(OUT, str(n))
        os.makedirs(out, exist_ok=True)
        for i in range(144):
            f = f"{i:03d}"
            src = os.path.join(SRC, d, f + ".jpg")
            yield ["-q", "86", src, "-o", os.path.join(out, f + ".webp")]
            m = os.path.join(SRC, d, "m" + f + ".png")
            if not os.path.exists(m):
                m = os.path.join(SRC, d, "m" + f + ".jpg")
            yield ["-q", "85", "-sharp_yuv", "-resize", "540", "675", m, "-o", os.path.join(out, "m" + f + ".webp")]
        im = Image.open(os.path.join(SRC, d, "137.jpg")).convert("RGB")
        im.thumbnail((240, 300), Image.LANCZOS)
        im.save(os.path.join(out, "thumb.webp"), quality=84, method=6)


if __name__ == "__main__":
    with ThreadPoolExecutor(8) as ex:
        list(ex.map(cwebp, jobs()))
    for n in range(1, 9):
        p = os.path.join(OUT, str(n))
        tot = sum(os.path.getsize(os.path.join(p, f)) for f in os.listdir(p))
        print(n, MODELS[n - 1], f"{tot/1e6:.1f} MB", len(os.listdir(p)), "files")
