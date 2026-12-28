// Ring spin: 360 degree turntable from pre-rendered Blender frames. Metal and stone colors are applied live in a WebGL
// shader using a per-frame mask (R band, G head, B center stone, magenta pave stones). A second kind of view shows the
// ring on a hand (her or his) that turns as when trying it on: same frames + masks format, see RING_VIEWS.
//
//   const spin = createRingSpin(canvas, { base: "../assets/rings/" });
//   spin.set({ band: 0, head: -1, gem: 0, pave: -1 });   // indexes into SPIN_METALS / SPIN_GEMS; head -1 = same as band; pave -1 = same as center
//   spin.loadModel(i);                                    // streamed: one pack per model, frames in spin order from the front
//   spin.onProgress = (p) => ...; spin.onReady = () => ...;
//
// Smoothness: frames decode off the main thread (createImageBitmap) and are shown crisp at an even 30 fps cadence. The pack
// streams in spin order from the front view, so the first ring starts turning as soon as the download is sure to stay ahead
// (never a missing or blurred frame). Switching models keeps the old ring turning until the new one is complete, then
// cross-fades. The loop stops when off screen.

// dir = folder in assets/rings (not in order: 35, 24 and 28 came last). The position in this list is the #m= link, so append only.
export const RING_MODELS = [
  { dir: "1/", title: "Round brilliant, six prongs, pavé band", short: "Six prongs, pavé", ct: "1.5 ct", pave: true, hand: true, loop: true },
  { dir: "2/", title: "Round brilliant, four prongs, pavé band", short: "Four prongs, pavé", ct: "2 ct", pave: true, hand: true },
  { dir: "3/", title: "Round solitaire, six prongs", short: "Solitaire, six prongs", ct: "1 ct", pave: false, hand: true },
  { dir: "4/", title: "Round solitaire, four prongs", short: "Solitaire, four prongs", ct: "1.5 ct", pave: false, hand: true },
  { dir: "5/", title: "Round brilliant, six prongs, pavé band", short: "Six prongs, pavé", ct: "2.5 ct", pave: true, hand: true },
  { dir: "6/", title: "Round solitaire, six prongs", short: "Solitaire, six prongs", ct: "2 ct", pave: false, hand: true },
  { dir: "7/", title: "Oval halo, pavé band", short: "Oval halo, pavé", ct: "2 ct", pave: true, hand: true },
  { dir: "8/", title: "Emerald cut, bezel, plain band", short: "Emerald cut, bezel", ct: "2 ct", pave: false, hand: true },
  { dir: "9/", title: "Princess cut, four prongs, pavé band", short: "Princess, pavé", ct: "1.5 ct", pave: true, hand: true },
  { dir: "10/", title: "Pear cut, six prongs, plain band", short: "Pear, six prongs", ct: "1.5 ct", pave: false, hand: true },
  { dir: "11/", title: "Cushion halo, pavé band", short: "Cushion halo, pavé", ct: "2 ct", pave: true, hand: true },
  { dir: "12/", title: "Radiant cut, four prongs, plain band", short: "Radiant, four prongs", ct: "2 ct", pave: false, hand: true },
  { dir: "13/", title: "Marquise cut, six prongs, pavé band", short: "Marquise, pavé", ct: "1.5 ct", pave: true, hand: true },
  { dir: "14/", title: "Heart cut, six prongs, plain band", short: "Heart, six prongs", ct: "1.5 ct", pave: false, hand: true },
  { dir: "15/", title: "Asscher cut, four prongs, pavé band", short: "Asscher, pavé", ct: "2 ct", pave: true, hand: true },
  { dir: "16/", title: "Oval cut, four prongs, plain band", short: "Oval, four prongs", ct: "1.5 ct", pave: false, hand: true },
  { dir: "17/", title: "Pear halo, pavé band", short: "Pear halo, pavé", ct: "2 ct", pave: true, hand: true },
  { dir: "18/", title: "Round bezel, plain band", short: "Round bezel", ct: "1.5 ct", pave: false, hand: true },
  { dir: "19/", title: "Round halo, pavé band", short: "Round halo, pavé", ct: "2 ct", pave: true, hand: true },
  { dir: "20/", title: "Emerald cut, four prongs, pavé band", short: "Emerald cut, pavé", ct: "2 ct", pave: true, hand: true },
  { dir: "21/", title: "Radiant halo, pavé band", short: "Radiant halo, pavé", ct: "2 ct", pave: true, hand: true },
  { dir: "22/", title: "Oval cut, four prongs, pavé band", short: "Oval, pavé", ct: "2 ct", pave: true, hand: true },
  { dir: "23/", title: "Cushion cut, four prongs, plain band", short: "Cushion, four prongs", ct: "2 ct", pave: false, hand: true },
  { dir: "25/", title: "Princess cut, four prongs, plain band", short: "Princess, four prongs", ct: "1.5 ct", pave: false, hand: true },
  { dir: "26/", title: "Pear cut, six prongs, pavé band", short: "Pear, pavé", ct: "1.5 ct", pave: true, hand: true },
  { dir: "27/", title: "Emerald halo, pavé band", short: "Emerald halo, pavé", ct: "2 ct", pave: true, hand: true },
  { dir: "29/", title: "Oval bezel, plain band", short: "Oval bezel", ct: "1.5 ct", pave: false, hand: true },
  { dir: "30/", title: "Asscher halo, pavé band", short: "Asscher halo, pavé", ct: "2 ct", pave: true, hand: true },
  { dir: "31/", title: "Emerald cut, four prongs, plain band", short: "Emerald cut, four prongs", ct: "2 ct", pave: false, hand: true },
  { dir: "32/", title: "Cushion cut, four prongs, pavé band", short: "Cushion, pavé", ct: "2 ct", pave: true, hand: true },
  { dir: "33/", title: "Radiant cut, four prongs, pavé band", short: "Radiant, pavé", ct: "2 ct", pave: true, hand: true },
  { dir: "34/", title: "Asscher cut, four prongs, plain band", short: "Asscher, four prongs", ct: "2 ct", pave: false, hand: true },
  { dir: "36/", title: "Princess halo, pavé band", short: "Princess halo, pavé", ct: "1.5 ct", pave: true, hand: true },
  { dir: "37/", title: "Heart cut, six prongs, pavé band", short: "Heart, pavé", ct: "1.5 ct", pave: true, hand: true },
  { dir: "38/", title: "Round bezel, pavé band", short: "Round bezel, pavé", ct: "1.5 ct", pave: true, hand: true },
  { dir: "39/", title: "Oval halo, plain band", short: "Oval halo, plain band", ct: "2 ct", pave: true, hand: true },
  { dir: "40/", title: "Round halo, plain band", short: "Round halo, plain band", ct: "2 ct", pave: true, hand: true },
  { dir: "35/", title: "Marquise cut, six prongs, plain band", short: "Marquise, six prongs", ct: "1.5 ct", pave: false, hand: true },
  { dir: "24/", title: "Marquise halo, pavé band", short: "Marquise halo, pavé", ct: "1.5 ct", pave: true, hand: true },
  { dir: "28/", title: "Heart halo, pavé band", short: "Heart halo, pavé", ct: "1.5 ct", pave: true, hand: true },
];
// color multiplier in linear space: metal F0 / chrome F0 (0.97), same as the render script
export const SPIN_METALS = [
  { key: "yellow-gold", name: "Yellow gold", mul: [0.944, 0.776, 0.373], css: "#e8c26d" },
  { key: "white-gold", name: "White gold", mul: [0.80, 0.79, 0.76], css: "#e3e2df" },
  { key: "rose-gold", name: "Rose gold", mul: [0.93, 0.62, 0.50], css: "#e7a98f" },
  { key: "platinum", name: "Platinum", mul: [0.673, 0.637, 0.585], css: "#c9c5bf" },
].map((m) => ({ ...m, mul: m.mul.map((v) => v / 0.97) }));
export const SPIN_GEMS = [
  { key: "diamond", name: "Diamond", mul: [1, 1, 1], css: "#eef3f8" },
  { key: "sapphire", name: "Sapphire", mul: [0.10, 0.24, 1.0], css: "#1c43b8" },
  { key: "ruby", name: "Ruby", mul: [1.0, 0.07, 0.14], css: "#b3102a" },
  { key: "emerald", name: "Emerald", mul: [0.09, 0.72, 0.30], css: "#11804a" },
  { key: "pink", name: "Pink sapphire", mul: [1.0, 0.45, 0.66], css: "#e86a98" },
  { key: "morganite", name: "Morganite", mul: [1.0, 0.72, 0.62], css: "#efb39f" },
  { key: "black", name: "Black diamond", mul: [0.07, 0.07, 0.08], css: "#1b1b1d" },
];

const VS = `attribute vec2 p; varying vec2 uv; void main(){ uv = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }`;
const FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 uv; uniform sampler2D B0, M0, B1, M1; uniform float t, alpha;
uniform vec3 bandMul, headMul, gemMul, paveMul;
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); } vec3 enc(vec3 c){ return pow(max(c, 0.), vec3(1./2.2)); }
vec3 paint(sampler2D B, sampler2D M){
  vec3 b = lin(texture2D(B, uv).rgb);
  vec3 m = lin(texture2D(M, uv).rgb);
  float p = min(m.r, m.b);
  vec3 q = vec3(m.r - p, m.g, m.b - p);
  float s = q.r + q.g + q.b + p;
  vec3 w = q / max(s, 1e-4); float wp = p / max(s, 1e-4);
  float direct = smoothstep(0.25, 0.75, s);
  vec3 gem = mix(vec3(1.), gemMul, mix(0.28, 1., direct));
  vec3 pave = mix(vec3(1.), paveMul, mix(0.28, 1., direct));
  vec3 mul = w.r * bandMul + w.g * headMul + w.b * gem + wp * pave;
  return b * mix(vec3(1.), mul, smoothstep(0.002, 0.02, s));
}
void main(){ gl_FragColor = vec4(enc(mix(paint(B0, M0), paint(B1, M1), t)), alpha); }`;

const FRAMES = 144;
// loop: true = the model also has the hand loop packs (hand-f-loop, hand-m-loop), only then the "Try-on motion" switch shows.
// Views of a ring: the 360 turntable, or the ring on a hand (same pack format in <model>/<key>/). front = the frame a view
// starts on. Hand views exist only for models marked hand: true and are not a loop: frames 0..intro-1 are a cinematic
// camera move from the whole hand in to the ring, played once when the view loads; frames intro..143 are the close-up with
// the hand turned from left to right, which the user scrubs by dragging. The last intro frame equals the middle frame of
// that range, so the hand-over is seamless. intro must match HAND_INTRO in tools/build_assets.py and --intro-frames in
// ring_hand.py.
export const RING_VIEWS = [
  { key: "", name: "360°", label: "360 degree view of the ring", front: 137 },
  { key: "hand-f", name: "Hand", label: "The ring on a hand, drag left or right to change the angle", front: 0, intro: 71, hand: 1 },
  { key: "hand-m", name: "Hand", label: "The ring on a hand, drag left or right to change the angle", front: 0, intro: 71, hand: 2 },
  // the same hands as a loop: the hand turns by itself as when trying the ring on while the camera moves in to the ring
  // and back out (no intro, plays and drags like the 360 view). hand = which views share one tab in the page.
  { key: "hand-f-loop", name: "Hand", label: "The ring on a hand, turning as when trying it on", front: 0, hand: 1, loop: true },
  { key: "hand-m-loop", name: "Hand", label: "The ring on a hand, turning as when trying it on", front: 0, hand: 2, loop: true },
];
const FRONT = RING_VIEWS[0].front; // 360 frame that looks straight at the ring

export function createRingSpin(cv, opts = {}) {
  const base = opts.base || "../assets/rings/";
  const coarse = matchMedia("(pointer: coarse)").matches || Math.min(screen.width, screen.height) < 700;
  const step = Math.max(1, opts.step || 1); // phones too get all 144 frames (72 looked choppy), smaller textures instead
  const N = Math.floor(FRAMES / step);
  const ROT_MS = opts.rotMs || 4800; // 144 frames at exactly 30 per second (2 refreshes each at 60 Hz)
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const viewOk = (idx, v) => (v > 0 && RING_VIEWS[v] && RING_MODELS[idx] && RING_MODELS[idx].hand ? v : 0);
  const st = { band: 0, head: -1, gem: 0, pave: -1, view: viewOk(opts.model || 0, opts.view || 0), spin: opts.spin !== false && !reduced, frame: 0, ...(opts.state || {}) };
  st.frame = RING_VIEWS[st.view].front / step;
  const gl = cv.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: !!opts.preserve });
  const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  ["B0", "M0", "B1", "M1"].forEach((n, i) => gl.uniform1i(gl.getUniformLocation(pr, n), i));
  const U = {}; ["t", "alpha", "bandMul", "headMul", "gemMul", "paveMul"].forEach((n) => (U[n] = gl.getUniformLocation(pr, n)));
  gl.clearColor(8 / 255, 8 / 255, 8 / 255, 1);
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  cv.setAttribute("role", "img");
  cv.setAttribute("aria-label", RING_VIEWS[st.view].label);

  const mkTex = (img) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); return t;
  };
  // Texture width follows the on-screen canvas (GPU memory: 144 frames at full 1080 would be over 1 GB). Masks are half size.
  const cssW = () => (cv.clientHeight ? Math.min(cv.clientWidth, cv.clientHeight * 0.8) : cv.clientWidth) || 800;
  const SZ = Math.min(coarse ? 540 : 900, Math.max(540, Math.ceil(cssW() * Math.min(1.5, window.devicePixelRatio || 1) / 60) * 60));
  // two pre-sized tiers on disk (l 900, s 540): download only what the screen shows, resize only when smaller still
  const TIER = SZ > 600 ? "l" : "s", TW = TIER === "l" ? 900 : 540;
  const loadImg = async (src, w) => {
    const r = await fetch(src); if (!r.ok) throw new Error(src);
    const blob = await r.blob();
    if (!w) return await createImageBitmap(blob);
    try { return await createImageBitmap(blob, { resizeWidth: w, resizeQuality: "high" }); } catch { return await createImageBitmap(blob); }
  };
  const fw = SZ < TW ? SZ : 0, mw = SZ < TW ? SZ / 2 : 0;
  // quiet prefetch of the neighbouring models (two on each side; the rest when hovered) into the HTTP cache (desktop only, not on
  // Save-Data), so switching is near instant. Not all of them: with ~40 models that would be ~190 MB per visit.
  const prefetched = new Set();
  const lowData = coarse || navigator.connection?.saveData;
  const packUrl = (idx, v = 0) => base + RING_MODELS[idx].dir + (v ? RING_VIEWS[v].key + "/" : "") + TIER + ".pack";
  const pkey = (idx, v = 0) => v * 1000 + idx; // packs and prefetches are per model and view
  // idx -> { started, p: Promise<Uint8Array> } (whole pack prefetched in the background, one at a time, lowest priority).
  // The queue pauses while the ring on screen is still streaming, so prefetch never competes with what the user looks at.
  const packs = new Map();
  const pq = []; let pActive = 0, pPaused = false;
  const pump2 = () => { while (!pPaused && pActive < 1 && pq.length) { pActive++; pq.shift()().finally(() => { pActive--; pump2(); }); } };
  // A prefetch keeps its chunks as they arrive; if the user picks that ring meanwhile, loadModel replays the chunks it has
  // and follows the rest live (no waiting for the whole file). A prefetch of some other ring is cancelled and re-queued.
  function prefetchModel(idx, v = st.view) {
    if (!RING_MODELS[idx] || viewOk(idx, v) !== v) return;
    const key = pkey(idx, v);
    if (prefetched.has(key)) return; prefetched.add(key);
    const ent = { idx, started: false, done: false, chunks: [], subs: new Set(), ctl: new AbortController() };
    ent.job = () => {
      ent.started = true;
      return fetch(packUrl(idx, v), { priority: "low", signal: ent.ctl.signal }).then(async (r) => {
        if (!r.ok) throw new Error("pack " + r.status);
        const rd = r.body.getReader();
        for (;;) { const { done, value } = await rd.read(); if (done) break; ent.chunks.push(value); ent.subs.forEach((f) => f(value)); }
        ent.done = true; ent.subs.forEach((f) => f(null));
      }).catch(() => { ent.failed = true; ent.subs.forEach((f) => f(null)); if (!ent.claimed) { packs.delete(key); prefetched.delete(key); } });
    };
    packs.set(key, ent); pq.push(ent.job); pump2();
  }
  function cancelPrefetchExcept(key) {
    packs.forEach((ent, k) => {
      if (k === key || !ent.started || ent.done) return;
      ent.ctl.abort(); packs.delete(k); prefetched.delete(k); // re-queued later by prefetchModel
    });
  }
  const pad = (i) => String(i).padStart(3, "0");
  // front views of all models in one small file (~340 KB desktop, ~170 KB phone): picking another ring shows it at once
  let fronts = null, frontsP = null;
  function loadFronts() {
    if (frontsP) return frontsP;
    frontsP = fetch(base + "fronts-" + TIER + ".pack").then((r) => (r.ok ? r.arrayBuffer() : null)).then((ab) => {
      if (!ab) return;
      const u = new Uint8Array(ab), hl = u[0] | (u[1] << 8) | (u[2] << 16) | (u[3] << 24);
      const ix = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + hl))), m = new Map();
      for (const [k, kind, off, n] of ix) { const o = m.get(k) || {}; o[kind] = u.subarray(4 + hl + off, 4 + hl + off + n); m.set(k, o); }
      fronts = m;
    }).catch(() => {});
    return frontsP;
  }
  // upload queue: one texture per animation frame so the main thread never stalls
  const upq = [];
  let sized = false;
  const api = { state: st, onProgress: null, onReady: null, onViewFail: null, onIntroEnd: null, model: -1 };

  // texture deletion is spread over frames (deleting 288 at once stalls the GPU process for a few frames)
  const delq = [];
  const freeBank = (bk) => { if (!bk) return; bk.dead = true; bk.frames.forEach((f) => f && delq.push(f.b, f.m)); bk.frames = []; };
  const drainDel = (n) => { for (let i = 0; i < n && delq.length; i++) gl.deleteTexture(delq.pop()); };
  let cur = null, inc = null, fade = 0, fadeStart = 0, fadeDur = 300, fromPos = 0;

  function loadModel(idx, view = st.view) {
    if (inc && inc.ready) { freeBank(cur); cur = inc; inc = null; } // switching again mid-fade: finish the swap instantly
    if (inc) freeBank(inc);
    const v = viewOk(idx, view), key = pkey(idx, v); // a model without hand frames falls back to the 360 view
    const bk = inc = { waitFull: false, full: false, seen: new Set(), idx, view: v, intro: RING_VIEWS[v].intro || 0, phase: "intro", dir: base + RING_MODELS[idx].dir, frames: new Array(N), part: new Array(N), loaded: 0, ready: false, dead: false };
    api.model = idx; st.view = v;
    cv.setAttribute("aria-label", RING_VIEWS[v].label);
    // the pack streams frames in spin order from the front view (like a video): bk.run = frames ready in a row from F0,
    // bk.t0 = when the first one arrived (to measure how fast frames keep coming)
    const F0 = Math.round(RING_VIEWS[v].front / step);
    bk.F0 = F0; bk.run = 0; bk.t0 = 0;
    const commit = (i, key, tex) => {
      if (bk.dead) { gl.deleteTexture(tex); return; }
      const p = bk.part[i] || (bk.part[i] = {}); p[key] = tex;
      if (p.b && p.m) {
        bk.frames[i] = p; bk.part[i] = null; bk.loaded++;
        if (!bk.t0) bk.t0 = performance.now();
        while (bk.run < N && bk.frames[(F0 + bk.run) % N]) bk.run++;
        if (i === F0 && !bk.waitFull) onFirstLevel(bk);
        if (bk.loaded === N) { bk.full = true; prefetched.add(key); loadFronts(); if (bk.waitFull) onFirstLevel(bk); if (!lowData) setTimeout(() => [1, -1, 2, -2].forEach((d) => prefetchModel(idx + d, v)), 400); }
        api.onProgress && api.onProgress(bk.loaded / N, bk.idx);
      }
    };
    const up = (i, key, img) => new Promise((res) => upq.push(() => {
      if (!bk.dead) {
        if (!sized && key === "b") { sized = true; cv.width = img.width;  // size from a frame, never from a (half size) mask
          cv.height = Math.round(img.width * 1.25); gl.viewport(0, 0, cv.width, cv.height); }
        commit(i, key, mkTex(img));
      }
      img.close?.(); res();
    }));
    // One request per model: [u32 header length][JSON [frame, "b"|"m", offset, length]...][webp bytes], front view first.
    // Each frame is decoded the moment its bytes have arrived (streaming), at most 8 decodes at a time.
    let active = 0; const waiting = [];
    const slot = () => (active < 8 ? (active++, Promise.resolve()) : new Promise((r) => waiting.push(r)));
    const free = () => { const w = waiting.shift(); w ? w() : active--; };
    const emit = async (bytes, i, kind) => {
      if (i % step || bk.dead || bk.seen.has(kind + i)) return;
      bk.seen.add(kind + i);
      await slot();
      try {
        if (bk.dead) return;
        const blob = new Blob([bytes], { type: "image/webp" }), w = kind === "b" ? fw : mw;
        const img = w ? await createImageBitmap(blob, { resizeWidth: w, resizeQuality: "high" }).catch(() => createImageBitmap(blob)) : await createImageBitmap(blob);
        if (bk.dead) { img.close?.(); return; }
        await up(i / step, kind, img);
      } catch (e) { bk.errors = (bk.errors || 0) + 1; } finally { free(); }
    };
    let buf = new Uint8Array(1 << 20), len = 0, index = null, start = 0, e = 0;
    const jobs = [];
    // switching: the new ring's front view is already in memory, show it right away while its pack streams in
    const fr = v === 0 && cur && fronts && fronts.get(parseInt(RING_MODELS[idx].dir, 10) - 1);
    if (fr) jobs.push(emit(fr.b, FRONT, "b"), emit(fr.m, FRONT, "m"));
    const feed = () => {
      if (!index && len >= 4) {
        const hl = buf[0] | (buf[1] << 8) | (buf[2] << 16) | (buf[3] << 24);
        if (len >= 4 + hl) { index = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + hl))); start = 4 + hl; }
      }
      while (index && e < index.length && start + index[e][2] + index[e][3] <= len) {
        const [i, kind, off, n] = index[e++];
        jobs.push(emit(buf.slice(start + off, start + off + n), i, kind));
      }
    };
    const push = (chunk) => {
      if (len + chunk.length > buf.length) { const nb = new Uint8Array(Math.max(buf.length * 2, len + chunk.length)); nb.set(buf.subarray(0, len)); buf = nb; }
      buf.set(chunk, len); len += chunk.length; feed();
    };
    return (async () => {
      try {
        // prefetched or in flight: replay its chunks and follow the rest live; still queued: drop it and stream it now
        let ent = packs.get(key);
        if (ent && !ent.started) { const q = pq.indexOf(ent.job); if (q >= 0) pq.splice(q, 1); packs.delete(key); ent = null; }
        pPaused = true; cancelPrefetchExcept(key);
        if (ent && !ent.failed) {
          ent.claimed = true;
          await new Promise((res) => {
            const on = (c) => { if (bk.dead || c === null) { ent.subs.delete(on); res(); } else push(c); };
            ent.chunks.forEach((c) => push(c));
            if (ent.done || ent.failed) res(); else ent.subs.add(on);
          });
          if (ent.failed && !bk.dead) throw new Error("prefetch failed");
        } else {
          const early = window.__ringPack && window.__ringPack.url === new URL(packUrl(idx, v), location.href).href ? window.__ringPack.res : null;
          if (early) window.__ringPack = null;
          const r = await (early || fetch(packUrl(idx, v))); if (!r.ok) throw new Error("pack " + r.status);
          prefetched.add(key);
          const rd = r.body.getReader();
          for (;;) { const { done, value } = await rd.read(); if (done || bk.dead) { if (bk.dead) rd.cancel(); break; } push(value); }
        }
        await Promise.all(jobs);
        packs.delete(key); // decoded textures are on the GPU now; keep no second copy
        if (!bk.dead) { pPaused = false; pump2(); }
      } catch (err) {
        bk.errors = (bk.errors || 0) + 1;
        // a hand view whose pack is missing or broken: back to the 360 view, the page is told so its switch follows
        if (v > 0 && !bk.dead && !bk.loaded) {
          pPaused = false;
          if (cur && cur.idx === idx && !cur.view) { freeBank(bk); if (inc === bk) inc = null; st.view = 0; cv.setAttribute("aria-label", RING_VIEWS[0].label); pump2(); }
          else loadModel(idx, 0);
          api.onViewFail && api.onViewFail(v);
        }
      }
    })();
  }
  function onFirstLevel(bk) {
    if (bk.dead || bk !== inc) return;
    bk.ready = true; fade = 0; fadeStart = performance.now(); fadeDur = cur ? 350 : 450;
    // the old ring holds where it is and fades out, the new one fades in facing the front, still; it starts turning on
    // its own as soon as its stream is safely ahead
    if (cur) { fromPos = ((st.frame % N) + N) % N; st.frame = bk.F0; vel = 0; cadence = false; target = null; tick = 0; }
    api.onReady && api.onReady(bk.idx);
    if (!running) { kick(); }
  }

  // nearest loaded frames on each side of pos, with the blend fraction between them
  function pair(bk, pos) {
    const f = bk.frames;
    const i0 = Math.floor(pos);
    let a = -1, b = -1;
    for (let d = 0; d < N; d++) { const k = (i0 - d + N) % N; if (f[k]) { a = d; break; } }
    for (let d = 1; d <= N; d++) { const k = (i0 + d) % N; if (f[k]) { b = d; break; } }
    if (a < 0) return null;
    const ia = (i0 - a + N) % N, ib = (i0 + b) % N;
    const span = a + b, t = (a + (pos - i0)) / span;
    return [f[ia], f[ib], t, span];
  }

  const AUTO_V = N / ROT_MS;
  let vel = 0, tick = 0, vsync = 1000 / 60, cadence = false, dragging = false, target = null, lastX = 0, lastT = 0, dragV = 0, raf = 0, last = performance.now(), running = false;
  const cm = { band: null, head: null, gem: null, pave: null }; // current (tweened) multipliers
  const want = () => ({
    band: SPIN_METALS[st.band].mul,
    head: st.head < 0 ? SPIN_METALS[st.band].mul : SPIN_METALS[st.head].mul,
    gem: SPIN_GEMS[st.gem].mul,
    pave: SPIN_GEMS[st.pave < 0 ? st.gem : st.pave].mul,
  });
  const tween = (dt) => {
    const w = want(), k = dt < 0 ? 1 : 1 - Math.exp(-dt / 70);
    let moving = false;
    for (const key in w) {
      if (!cm[key]) cm[key] = w[key].slice();
      for (let c = 0; c < 3; c++) { const d = w[key][c] - cm[key][c]; if (Math.abs(d) > 0.002) { cm[key][c] += d * k; moving = true; } else cm[key][c] = w[key][c]; }
    }
    return moving;
  };
  // While spinning: even cross-fade of neighbouring frames (no hold on a frame, that looked like stutter).
  // At rest or dragged slowly: crisp, so two frames are not visible on top of each other.
  const handView = () => !!(cur && cur.view);
  const ease = (t, span) => {
    if (span > 1 || (Math.abs(vel) > AUTO_V * 0.5 && !dragging && !handView())) return t;
    const w = 0.16, x = Math.min(1, Math.max(0, (t - 0.5 + w / 2) / w)); return x * x * (3 - 2 * x);
  };
  function drawBank(bk, pos, alpha) {
    const p = pair(bk, pos); if (!p) return false;
    const [fa, fb, t, span] = p;
    [fa.b, fa.m, fb.b, fb.m].forEach((tx, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx); });
    gl.uniform1f(U.t, ease(t, span));
    gl.uniform1f(U.alpha, alpha);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  }
  function draw(now = performance.now()) {
    if (!sized) return;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform3fv(U.bandMul, cm.band); gl.uniform3fv(U.headMul, cm.head); gl.uniform3fv(U.gemMul, cm.gem); gl.uniform3fv(U.paveMul, cm.pave);
    const pos = ((st.frame % N) + N) % N;
    if (inc && inc.ready) {
      const f = Math.min(1, (now - fadeStart) / fadeDur), e = f * f * (3 - 2 * f);
      if (cur) drawBank(cur, fromPos, 1);
      drawBank(inc, pos, e);
      if (f >= 1) { freeBank(cur); cur = inc; inc = null; }
    } else if (cur) drawBank(cur, pos, 1);
  }
  // Start turning before the download ends only when it is safe: frames arrive faster than the spin uses them, or what is
  // still missing arrives before the spin gets there. 30 frames per second are shown; keep a 10 frame safety margin.
  function streamOk(bk, now) {
    if (bk.streamOk) return true;
    if (!bk.t0 || bk.run < 16) return false;
    const rate = bk.run / Math.max(1, now - bk.t0), show = 30 / 1000; // frames per ms
    const ok = (N - bk.run) / rate <= (bk.run - 10) / show;
    if (ok) bk.streamOk = true;
    return ok;
  }
  // Hand view: the intro (frames 0..intro-1) plays once at 30 per second, then the view rests on the middle of the drag
  // range and the user scrubs it. Nothing wraps around and nothing spins on its own.
  function handStep(bk, dt, now) {
    const lo = bk.intro, hi = N - 1, mid = Math.round((lo + hi) / 2);
    cadence = false;
    if (bk.phase === "intro") {
      const f = Math.round(st.frame);
      // done at the last intro frame, or at once on a press or with reduced motion; the middle frame must be on the GPU
      if ((reduced || dragging || f >= lo - 1) && bk.frames[mid]) {
        bk.phase = "drag"; bk.dlo = bk.dhi = mid; st.frame = mid; vel = 0; tick = 0; if (dragging) target = mid;
        api.onIntroEnd && api.onIntroEnd(bk.view);
        return;
      }
      if (reduced || f >= lo - 1) return;
      // start once the intro frames arrive faster than they are shown, after a short hold on the wide shot
      if (!bk.go) {
        const rate = bk.run / Math.max(1, now - bk.t0);
        if (bk.t0 && (bk.run >= lo || (bk.run >= 16 && (lo - bk.run) / rate <= (bk.run - 10) / 0.03))) bk.go = now + 450;
        return;
      }
      if (now < bk.go) return;
      if (++tick >= Math.max(1, Math.round(1000 / 30 / vsync))) { tick = 0; if (bk.frames[f + 1]) st.frame = f + 1; }
      return;
    }
    // the drag range grows from the middle as its frames arrive (the pack stores them middle first)
    while (bk.dlo > lo && bk.frames[bk.dlo - 1]) bk.dlo--;
    while (bk.dhi < hi && bk.frames[bk.dhi + 1]) bk.dhi++;
    if (dragging) { if (target !== null) { target = Math.min(bk.dhi, Math.max(bk.dlo, target)); st.frame += (target - st.frame) * (1 - Math.exp(-dt / 45)); } }
    else if (vel) { st.frame += vel * dt; vel *= Math.exp(-dt / 260); if (Math.abs(vel) < 0.0004) vel = 0; }
    if (st.frame <= bk.dlo) { st.frame = bk.dlo; vel = 0; } else if (st.frame >= bk.dhi) { st.frame = bk.dhi; vel = 0; }
  }
  const active = () => (inc && inc.ready ? inc : cur);
  function loop(now) {
    const dt = Math.min(now - last, 50); last = now;
    if (dt > 4 && dt < 40) vsync += (dt - vsync) * 0.05; // display refresh estimate (60/90/120 Hz)
    // the ring only auto-spins once every frame is loaded (before that: crisp still, drag works)
    const full = inc && inc.ready ? inc.full : !!(cur && (cur.full || streamOk(cur, now)));
    const act = active(), hv = !!(act && act.intro);
    if (hv) handStep(act, dt, now);
    else if (dragging) { cadence = false; if (target !== null) st.frame += (target - st.frame) * (1 - Math.exp(-dt / 45)); }
    else if (cadence && st.spin && full) {
      // steady spin: each rendered frame shown crisp for the same number of screen refreshes (even 30 fps cadence),
      // no cross-fade ghosting, no uneven 2-3-2-3 holds
      // while still streaming, the next frame must already be on the GPU; if the network stalls, hold the crisp frame
      if (++tick >= Math.max(1, Math.round(1000 / 30 / vsync))) {
        const nx = (Math.round(st.frame) + 1) % N;
        if (cur.full || cur.frames[nx]) { tick = 0; st.frame = Math.round(st.frame) + 1; }
      }
    } else {
      cadence = false;
      const goal = st.spin && full ? AUTO_V : 0; vel = goal + (vel - goal) * Math.exp(-dt / 500);
      // while streaming, never run onto frames that have not arrived yet
      const ahead = cur && !cur.full ? ((cur.F0 + cur.run - 1 - st.frame) % N + N) % N : N;
      const d = vel * dt;
      st.frame += cur && !cur.full ? Math.max(0, Math.min(d, ahead - 1)) : d;
      if (goal && (handView() || Math.abs(vel - goal) < goal * 0.04)) { cadence = true; tick = 0; st.frame = Math.round(st.frame); vel = goal; }
    }
    drainDel(6);
    // while the first ring loads it stands still, so upload fast; while a ring spins, at most 3 per frame
    for (let n = cur && (cur.full || vel !== 0) ? 3 : 12; n > 0 && upq.length; n--) upq.shift()();
    st.frame = ((st.frame % N) + N) % N;
    if (target !== null && !hv) target = st.frame + ((target - st.frame + N / 2) % N + N) % N - N / 2;
    tween(dt);
    draw(now);
    raf = requestAnimationFrame(loop);
  }
  let onScreen = true;
  function kick() {
    if (running || !onScreen || document.hidden) return;
    running = true; last = performance.now(); raf = requestAnimationFrame(loop);
  }
  function halt() { running = false; cancelAnimationFrame(raf); }
  const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; onScreen ? kick() : halt(); }, { rootMargin: "100px" });
  io.observe(cv);
  const onVis = () => (document.hidden ? halt() : kick());
  document.addEventListener("visibilitychange", onVis);
  // keep decoding uploads while paused off screen (low rate, never blocks)
  const pump = setInterval(() => { if (!running) { drainDel(20); if (upq.length) upq.shift()(); } }, 60);

  const pxPerFrame = () => cv.clientWidth / N * 1.6 * step;
  const down = (e) => { dragging = true; target = st.frame; lastX = e.clientX; lastT = performance.now(); dragV = 0; cv.setPointerCapture?.(e.pointerId); cv.style.cursor = "grabbing"; };
  // hand view: the whole left to right range fits in most of the canvas width, and the ring follows the finger
  const dragFrames = (dx) => { const a = active(); return a && a.intro ? dx / (cv.clientWidth * 0.85 / (N - 1 - a.intro)) : -dx / pxPerFrame(); };
  const move = (e) => { if (!dragging) return; const now = performance.now(), df = dragFrames(e.clientX - lastX); target += df; dragV = dragV * 0.6 + (df / Math.max(1, now - lastT)) * 0.4; lastX = e.clientX; lastT = now; };
  const up = () => { if (!dragging) return; dragging = false; cv.style.cursor = "grab"; if (performance.now() - lastT > 120) dragV = 0; vel = Math.max(-0.08, Math.min(0.08, dragV)); target = null; };
  if (opts.drag !== false) { cv.addEventListener("pointerdown", down); cv.addEventListener("pointermove", move); cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up); cv.style.touchAction = "pan-y"; cv.style.cursor = "grab"; }

  tween(-1);
  Object.assign(api, {
    loadModel,
    prefetch: (i) => { loadFronts(); prefetchModel(i); },
    // index into RING_VIEWS (0 = 360, 1-2 = hand with intro and drag, 3-4 = hand as a loop); cross-fades like a model switch
    setView(v) { v = viewOk(api.model, v); if (v !== st.view) loadModel(api.model, v); return v; },
    prefetchView: (v) => prefetchModel(api.model, v),
    set(p) { Object.assign(st, p); if (!running) { tween(-1); draw(); } },
    setSpin(on) { st.spin = !!on && !reduced; },
    setFrame(f) { st.frame = f; vel = 0; if (!running) draw(); },
    frameCount: () => N,
    textureWidth: SZ,
    destroy() { halt(); clearInterval(pump); io.disconnect(); document.removeEventListener("visibilitychange", onVis); freeBank(cur); freeBank(inc); drainDel(1e6); },
  });
  kick();
  loadModel(opts.model || 0, st.view);
  return api;
}
