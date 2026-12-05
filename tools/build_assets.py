#!/usr/bin/env python3
"""Convert the Blender spin renders into web assets (run with /usr/bin/python3, needs Pillow and cwebp).

  two size tiers, so nobody downloads pixels the screen never shows (5.12.2026: ~9 MB -> ~4 MB desktop, ~2 MB phone):
  frames  NNN.jpg  1080x1350 -> assets/rings/<n>/{l,s}/NNN.webp   (l 900x1125, s 540x675, lossy q80)
  masks   mNNN.*   -> assets/rings/<n>/{l,s}/mNNN.webp            (half of the tier, q85 with sharp YUV so channel colors stay clean)
  thumb   frame 137 -> assets/rings/<n>/thumb.webp          (240 px wide)

Usage: build_assets.py [SRC_DIR]   (SRC_DIR holds spin-hd, spin-hd-2 ... spin-hd-8)
"""
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

SRC = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else os.path.expanduser("~/Documents/Ignis/projects/jewelrylead/cad-biblioteka/renders/lux")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "rings")
TIERS = {"l": 900, "s": 540}
MODELS = ["spin-hd"] + [f"spin-hd-{i}" for i in range(2, 13)]
# --models 9,10 encodes only those (packs and fronts are always rebuilt for all, they are quick)
ONLY = next((set(int(x) for x in a.split("=", 1)[1].split(",")) for a in sys.argv if a.startswith("--models=")), None)


def cwebp(args):
    subprocess.run(["cwebp", "-quiet", "-m", "6"] + args, check=True)


def jobs():
    for n, d in enumerate(MODELS, 1):
        if ONLY and n not in ONLY: continue
        out = os.path.join(OUT, str(n))
        os.makedirs(out, exist_ok=True)
        for tier, w in TIERS.items():
            to = os.path.join(out, tier)
            os.makedirs(to, exist_ok=True)
            for i in range(144):
                f = f"{i:03d}"
                src = os.path.join(SRC, d, f + ".jpg")
                yield ["-q", "80", "-resize", str(w), str(w * 5 // 4), src, "-o", os.path.join(to, f + ".webp")]
                m = os.path.join(SRC, d, "m" + f + ".png")
                if not os.path.exists(m):
                    m = os.path.join(SRC, d, "m" + f + ".jpg")
                yield ["-q", "85", "-sharp_yuv", "-resize", str(w // 2), str(w * 5 // 8), m, "-o", os.path.join(to, "m" + f + ".webp")]
        im = Image.open(os.path.join(SRC, d, "137.jpg")).convert("RGB")
        im.thumbnail((240, 300), Image.LANCZOS)
        im.save(os.path.join(out, "thumb.webp"), quality=84, method=6)


FRONT = 137


def pack(n, tier):
    """One file per model and tier: [4-byte header length][JSON index][webp bytes...]. Frames in spin order starting at the
    front view (137, 138 ... 143, 0 ... 136), like a video stream: the ring can start turning while the rest still downloads,
    every frame it shows is already full quality. 1 request instead of 288, each frame decoded as soon as its bytes arrive."""
    d = os.path.join(OUT, str(n), tier)
    order = [(FRONT + k) % 144 for k in range(144)]
    idx, blobs, off = [], [], 0
    for i in order:
        for kind, name in (("b", f"{i:03d}.webp"), ("m", f"m{i:03d}.webp")):
            data = open(os.path.join(d, name), "rb").read()
            idx.append([i, kind, off, len(data)]); blobs.append(data); off += len(data)
    head = json.dumps(idx, separators=(",", ":")).encode()
    with open(os.path.join(OUT, str(n), tier + ".pack"), "wb") as f:
        f.write(len(head).to_bytes(4, "little")); f.write(head); [f.write(b) for b in blobs]


def fronts(tier):
    """Front view (frame 137) of every model in one small file, same pack format, index entries [model, kind, off, len]."""
    idx, blobs, off = [], [], 0
    for n in range(1, len(MODELS) + 1):
        for kind, name in (("b", f"{FRONT:03d}.webp"), ("m", f"m{FRONT:03d}.webp")):
            data = open(os.path.join(OUT, str(n), tier, name), "rb").read()
            idx.append([n - 1, kind, off, len(data)]); blobs.append(data); off += len(data)
    head = json.dumps(idx, separators=(",", ":")).encode()
    with open(os.path.join(OUT, f"fronts-{tier}.pack"), "wb") as f:
        f.write(len(head).to_bytes(4, "little")); f.write(head); [f.write(b) for b in blobs]


if __name__ == "__main__":
    if "--pack-only" not in sys.argv:
        with ThreadPoolExecutor(8) as ex:
            list(ex.map(cwebp, jobs()))
    for n in range(1, len(MODELS) + 1):
        for tier in TIERS:
            pack(n, tier)
    for tier in TIERS:
        fronts(tier)
    for n in range(1, len(MODELS) + 1):
        p = os.path.join(OUT, str(n))
        for tier in TIERS:
            q = os.path.join(p, tier)
            tot = sum(os.path.getsize(os.path.join(q, f)) for f in os.listdir(q))
            print(n, tier, MODELS[n - 1], f"{tot/1e6:.1f} MB", len(os.listdir(q)), "files,", f"pack {os.path.getsize(q + '.pack')/1e6:.1f} MB")
