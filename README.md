# Northline Jewelers, design studio

Two configurators in a fictional jewelry store, static site, no build step.

- `ring/` Ring configurator. 360 degree turntable from pre-rendered Blender frames; metal and stone colors are applied live in a WebGL shader through per-frame masks. Frames stream in progressively (every 16th frame first, then every 8th, 4th, 2nd, all) so it spins right away and never skips.
- `watch/` Watch configurator. Procedural three.js watch (case, bezel, dial, hands, Jubilee bracelet). Metal, ice per part, stones and dial color change materials and visibility only, no geometry is rebuilt.
- Every choice is kept in the URL hash, so a link restores the same design.
- The quote form is a demo: nothing is sent.

## Run locally

    python3 -m http.server 8000

Open http://localhost:8000/

## Assets

`tools/build_assets.py` converts the Blender frames and masks to WebP (`python3 tools/build_assets.py SRC_DIR`, needs Pillow and `cwebp`). The ring frames are in `assets/rings/<n>/`, the watch environment maps in `assets/env/`. three.js r160 loads from jsDelivr.
