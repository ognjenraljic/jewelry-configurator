#!/usr/bin/env python3
"""Convert the Blender spin renders into web assets (run with /usr/bin/python3, needs Pillow and cwebp).

  two size tiers, so nobody downloads pixels the screen never shows (5.12.2026: ~9 MB -> ~4 MB desktop, ~2 MB phone):
  frames  NNN.jpg  1080x1350 -> assets/rings/<n>/{l,s}/NNN.webp   (l 900x1125, s 540x675, lossy q80)
  masks   mNNN.*   -> assets/rings/<n>/{l,s}/mNNN.webp            (half of the tier, q85 with sharp YUV so channel colors stay clean)
  thumb   frame 137 -> assets/rings/<n>/thumb.webp          (240 px wide)

Usage: build_assets.py [SRC_DIR]   (SRC_DIR holds spin-hd, spin-hd-2 ... spin-hd-8)

Ring on a hand (view switch in the configurator, ring_hand.py renders): only those packs are built with
  build_assets.py --hand=1,5 [--hand-src=DIR]    DIR/female-<n>/ and DIR/male-<n>/ -> assets/rings/<n>/hand-f|hand-m/{l,s}.pack
Frames 0-70 are the intro move in to the ring, 71-143 the drag range (see HAND_INTRO).
The same hands as a self-playing loop (ring_hand.py --seq loop): build_assets.py --hand-loop=1 [--hand-loop-src=DIR] -> hand-f-loop|hand-m-loop. Mark the model with hand: true in shared/ring-spin.js.
"""
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

SRC = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else os.path.expanduser("~/Documents/Ignis/projects/jewelrylead/cad-biblioteka/renders/lux")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "rings")
TIERS = {"l": 900, "s": 540}
MODELS = ["spin-hd"] + [f"spin-hd-{i}" for i in range(2, 31)]
# --models 9,10 encodes only those (packs and fronts are always rebuilt for all, they are quick)
ONLY = next((set(int(x) for x in a.split("=", 1)[1].split(",")) for a in sys.argv if a.startswith("--models=")), None)
HAND = next((sorted(int(x) for x in a.split("=", 1)[1].split(",")) for a in sys.argv if a.startswith("--hand=")), None)
HAND_SRC = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--hand-src=")), os.path.expanduser("~/Documents/Ignis/projects/jewelrylead/cad-biblioteka/renders/hand"))
HAND_VIEWS = {"hand-f": "female", "hand-m": "male"}
# the same hands as a loop (ring_hand.py --seq loop): --hand-loop=1 [--hand-loop-src=DIR] -> hand-f-loop|hand-m-loop, frames in play order from 0
LOOP = next((sorted(int(x) for x in a.split("=", 1)[1].split(",")) for a in sys.argv if a.startswith("--hand-loop=")), None)
LOOP_SRC = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--hand-loop-src=")), os.path.expanduser("~/Documents/Ignis/projects/jewelrylead/cad-biblioteka/renders/hand-loop"))
LOOP_VIEWS = {"hand-f-loop": "female", "hand-m-loop": "male"}
# hand frames: 0..HAND_INTRO-1 = cinematic move in to the ring (played once), the rest = close-up turned left to right (dragged).
# Must match intro in RING_VIEWS (shared/ring-spin.js) and --intro-frames in ring_hand.py. The pack stores the intro first,
# then the drag range from its middle outwards, so the view can rest on the middle as soon as the intro ends.
HAND_INTRO = 71
_mid = (HAND_INTRO + 143) // 2
HAND_ORDER = list(range(HAND_INTRO)) + sorted(range(HAND_INTRO, 144), key=lambda i: (abs(i - _mid), i))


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


def hand_jobs(models, root, views):
    for n in models:
        for view, who in views.items():
            src = os.path.join(root, f"{who}-{n}")
            if not os.path.isdir(src):
                print("skip, no frames:", src); continue
            for tier, w in TIERS.items():
                to = os.path.join(OUT, str(n), view, tier)
                os.makedirs(to, exist_ok=True)
                for i in range(144):
                    f = f"{i:03d}"
                    yield ["-q", "80", "-resize", str(w), str(w * 5 // 4), os.path.join(src, f + ".jpg"), "-o", os.path.join(to, f + ".webp")]
                    yield ["-q", "85", "-sharp_yuv", "-resize", str(w // 2), str(w * 5 // 8), os.path.join(src, "m" + f + ".png"), "-o", os.path.join(to, "m" + f + ".webp")]


FRONT = 137


def pack(n, tier, sub="", front=None, order=None):
    """One file per model and tier: [4-byte header length][JSON index][webp bytes...]. Frames in spin order starting at the
    front view (137, 138 ... 143, 0 ... 136), like a video stream: the ring can start turning while the rest still downloads,
    every frame it shows is already full quality. 1 request instead of 288, each frame decoded as soon as its bytes arrive."""
    front = FRONT if front is None else front
    d = os.path.join(OUT, str(n), sub, tier)
    order = order or [(front + k) % 144 for k in range(144)]
    idx, blobs, off = [], [], 0
    for i in order:
        for kind, name in (("b", f"{i:03d}.webp"), ("m", f"m{i:03d}.webp")):
            data = open(os.path.join(d, name), "rb").read()
            idx.append([i, kind, off, len(data)]); blobs.append(data); off += len(data)
    head = json.dumps(idx, separators=(",", ":")).encode()
    with open(os.path.join(OUT, str(n), sub, tier + ".pack"), "wb") as f:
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
    if HAND or LOOP:
        for models, root, views, order in ((HAND, HAND_SRC, HAND_VIEWS, HAND_ORDER), (LOOP, LOOP_SRC, LOOP_VIEWS, None)):
            if not models: continue
            with ThreadPoolExecutor(8) as ex:
                list(ex.map(cwebp, hand_jobs(models, root, views)))
            for n in models:
                for view in views:
                    if os.path.isdir(os.path.join(OUT, str(n), view)):
                        for tier in TIERS:
                            pack(n, tier, view, 0, order)
                            print(n, view, tier, f"pack {os.path.getsize(os.path.join(OUT, str(n), view, tier + '.pack'))/1e6:.1f} MB")
        sys.exit(0)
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
