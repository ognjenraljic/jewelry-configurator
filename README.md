# Northline Jewelers, design studio

Two configurators in a fictional jewelry store, static site, no build step.

- `ring/` Ring configurator. 360 degree turntable from pre-rendered Blender frames; metal and stone colors are applied live in a WebGL shader through per-frame masks. Frames stream in progressively (every 16th frame first, then every 8th, 4th, 2nd, all) so it spins right away and never skips.
  A switch under the ring changes the view: 360, or the ring on a hand (one hand since 28.12.2026; the `hand-m` packs stay in assets but are not offered). The hand view is not a loop: when it loads, the camera moves once from the whole hand in to the ring (frames 0-70), then a hint asks to drag left or right and the user scrubs the angle of the hand in close-up (frames 71-143, stops at both ends). `tools/hand_view_check.py` checks this in a real browser. The hand is a dark digital hand drawn as a fine mesh, the ring stays photoreal and takes the same live colors. Hand frames exist only for models marked `hand: true` in `shared/ring-spin.js`.
- `watch/` Watch configurator. Procedural three.js watch (case, bezel, dial, hands, Jubilee bracelet). Metal, ice per part, stones and dial color change materials and visibility only, no geometry is rebuilt.
- Every choice is kept in the URL hash, so a link restores the same design.
- The quote form is a demo: nothing is sent.

## Run locally

    python3 -m http.server 8000

Open http://localhost:8000/

## Assets

`tools/build_assets.py` converts the Blender frames and masks to WebP (`python3 tools/build_assets.py SRC_DIR`, needs Pillow and `cwebp`). The ring frames are in `assets/rings/<n>/` (hand views in `assets/rings/<n>/hand-f/` and `hand-m/`, built with `tools/build_assets.py --hand=<n>`), the watch environment maps in `assets/env/`. three.js r160 loads from jsDelivr.
