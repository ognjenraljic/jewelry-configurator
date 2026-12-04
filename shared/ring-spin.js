// Ring spin: 360 degree turntable from pre-rendered Blender frames. Metal and stone colors are applied live in a WebGL
// shader using a per-frame mask (R band, G head, B center stone, magenta pave stones).
//
//   const spin = createRingSpin(canvas, { base: "../assets/rings/" });
//   spin.set({ band: 0, head: -1, gem: 0, pave: -1 });   // indexes into SPIN_METALS / SPIN_GEMS; head -1 = same as band; pave -1 = same as center
//   spin.loadModel(i);                                    // progressive: every 16th frame first, then 8th, 4th, 2nd, all
//   spin.onProgress = (p) => ...; spin.onReady = () => ...;
//
// Smoothness: frames decode off the main thread (createImageBitmap), textures upload one per animation frame, the shader
// cross-fades the two nearest LOADED frames (so spinning starts after the first 9 frames and never skips), switching models
// keeps the old ring turning until the new one has its first level, then cross-fades. The loop stops when off screen.

export const RING_MODELS = [
  { dir: "1/", title: "Round brilliant, six prongs, pavé band", short: "Six prongs, pavé", ct: "1.5 ct", pave: true },
  { dir: "2/", title: "Round brilliant, four prongs, pavé band", short: "Four prongs, pavé", ct: "2 ct", pave: true },
  { dir: "3/", title: "Round solitaire, six prongs", short: "Solitaire, six prongs", ct: "1 ct", pave: false },
  { dir: "4/", title: "Round solitaire, four prongs", short: "Solitaire, four prongs", ct: "1.5 ct", pave: false },
  { dir: "5/", title: "Round brilliant, six prongs, pavé band", short: "Six prongs, pavé", ct: "2.5 ct", pave: true },
  { dir: "6/", title: "Round solitaire, six prongs", short: "Solitaire, six prongs", ct: "2 ct", pave: false },
  { dir: "7/", title: "Oval halo, pavé band", short: "Oval halo, pavé", ct: "2 ct", pave: true },
  { dir: "8/", title: "Emerald cut, bezel, plain band", short: "Emerald cut, bezel", ct: "2 ct", pave: false },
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
const FRONT = 137; // frame that looks straight at the ring

export function createRingSpin(cv, opts = {}) {
  const base = opts.base || "../assets/rings/";
  const coarse = matchMedia("(pointer: coarse)").matches || Math.min(screen.width, screen.height) < 700;
  const step = Math.max(1, opts.step || 1); // phones too get all 144 frames (72 looked choppy), smaller textures instead
  const N = Math.floor(FRAMES / step);
  const ROT_MS = opts.rotMs || 4800; // 144 frames at exactly 30 per second (2 refreshes each at 60 Hz)
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const st = { band: 0, head: -1, gem: 0, pave: -1, spin: opts.spin !== false && !reduced, frame: FRONT / step, ...(opts.state || {}) };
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
  cv.setAttribute("aria-label", "360 degree view of the ring");

  const mkTex = (img) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); return t;
  };
  // Texture width follows the on-screen canvas (GPU memory: 144 frames at full 1080 would be over 1 GB). Masks are half size.
  const cssW = () => (cv.clientHeight ? Math.min(cv.clientWidth, cv.clientHeight * 0.8) : cv.clientWidth) || 800;
  const SZ = Math.min(coarse ? 540 : 900, Math.max(540, Math.ceil(cssW() * Math.min(1.5, window.devicePixelRatio || 1) / 60) * 60));
  const loadImg = async (src, w) => {
    const r = await fetch(src); if (!r.ok) throw new Error(src);
    const blob = await r.blob();
    try { return await createImageBitmap(blob, { resizeWidth: w, resizeQuality: "high" }); } catch { return await createImageBitmap(blob); }
  };
  const pad = (i) => String(i).padStart(3, "0");
  // upload queue: one texture per animation frame so the main thread never stalls
  const upq = [];
  let sized = false;
  const api = { state: st, onProgress: null, onReady: null, model: -1 };

  // texture deletion is spread over frames (deleting 288 at once stalls the GPU process for a few frames)
  const delq = [];
  const freeBank = (bk) => { if (!bk) return; bk.dead = true; bk.frames.forEach((f) => f && delq.push(f.b, f.m)); bk.frames = []; };
  const drainDel = (n) => { for (let i = 0; i < n && delq.length; i++) gl.deleteTexture(delq.pop()); };
  let cur = null, inc = null, fade = 0, fadeStart = 0, fadeDur = 300;

  function loadModel(idx) {
    if (inc && inc.ready) { freeBank(cur); cur = inc; inc = null; } // switching again mid-fade: finish the swap instantly
    if (inc) freeBank(inc);
    const bk = inc = { waitFull: !!cur, full: false, idx, dir: base + RING_MODELS[idx].dir, frames: new Array(N), part: new Array(N), loaded: 0, ready: false, dead: false };
    api.model = idx;
    const lvl = (i) => { const k = i * step; return k % 16 === 0 ? 0 : k % 8 === 0 ? 1 : k % 4 === 0 ? 2 : k % 2 === 0 ? 3 : 4; };
    const order = [...Array(N).keys()].sort((a, b) => lvl(a) - lvl(b) || a - b);
    const first = order.filter((i) => lvl(i) === 0).length;
    let next = 0, firstDone = 0;
    const commit = (i, key, tex) => {
      if (bk.dead) { gl.deleteTexture(tex); return; }
      const p = bk.part[i] || (bk.part[i] = {}); p[key] = tex;
      if (p.b && p.m) {
        bk.frames[i] = p; bk.part[i] = null; bk.loaded++;
        if (lvl(i) === 0 && ++firstDone === first && !bk.waitFull) onFirstLevel(bk);
        if (bk.loaded === N) { bk.full = true; if (bk.waitFull) onFirstLevel(bk); }
        api.onProgress && api.onProgress(bk.loaded / N, bk.idx);
      }
    };
    const up = (i, key, img) => new Promise((res) => upq.push(() => {
      if (!bk.dead) {
        if (!sized) { sized = true; cv.width = img.width; cv.height = Math.round(img.width * 1.25); gl.viewport(0, 0, cv.width, cv.height); }
        commit(i, key, mkTex(img));
      }
      img.close?.(); res();
    }));
    const one = async (i) => {
      try {
        const k = i * step;
        const [b, m] = await Promise.all([loadImg(bk.dir + pad(k) + ".webp", SZ), loadImg(bk.dir + "m" + pad(k) + ".webp", SZ / 2)]);
        if (bk.dead) { b.close?.(); m.close?.(); return; }
        await Promise.all([up(i, "b", b), up(i, "m", m)]);
      } catch (e) { bk.errors = (bk.errors || 0) + 1; }
    };
    const worker = async () => { while (next < order.length && !bk.dead) await one(order[next++]); };
    return Promise.all(Array.from({ length: 6 }, worker));
  }
  function onFirstLevel(bk) {
    if (bk.dead || bk !== inc) return;
    bk.ready = true; fade = 0; fadeStart = performance.now(); fadeDur = cur ? 300 : 450;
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
  const ease = (t, span) => {
    if (span > 1 || (Math.abs(vel) > AUTO_V * 0.5 && !dragging)) return t;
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
      if (cur) drawBank(cur, pos, 1);
      drawBank(inc, pos, cur ? e : e);
      if (f >= 1) { freeBank(cur); cur = inc; inc = null; }
    } else if (cur) drawBank(cur, pos, 1);
  }
  function loop(now) {
    const dt = Math.min(now - last, 50); last = now;
    if (dt > 4 && dt < 40) vsync += (dt - vsync) * 0.05; // display refresh estimate (60/90/120 Hz)
    // the ring only auto-spins once every frame is loaded (before that: crisp still, drag works)
    const full = inc && inc.ready ? inc.full : !!(cur && cur.full);
    if (dragging) { cadence = false; if (target !== null) st.frame += (target - st.frame) * (1 - Math.exp(-dt / 45)); }
    else if (cadence && st.spin && full) {
      // steady spin: each rendered frame shown crisp for the same number of screen refreshes (even 30 fps cadence),
      // no cross-fade ghosting, no uneven 2-3-2-3 holds
      if (++tick >= Math.max(1, Math.round(1000 / 30 / vsync))) { tick = 0; st.frame = Math.round(st.frame) + 1; }
    } else {
      cadence = false;
      const goal = st.spin && full ? AUTO_V : 0; vel = goal + (vel - goal) * Math.exp(-dt / 500); st.frame += vel * dt;
      if (goal && Math.abs(vel - goal) < goal * 0.04) { cadence = true; tick = 0; st.frame = Math.round(st.frame); vel = goal; }
    }
    drainDel(6);
    // at most 2 texture uploads per frame (4 before the first ring is on screen): each is 3-4 MB of GPU copy work
    for (let n = cur ? 2 : 4; n > 0 && upq.length; n--) upq.shift()();
    st.frame = ((st.frame % N) + N) % N;
    if (target !== null) target = st.frame + ((target - st.frame + N / 2) % N + N) % N - N / 2;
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
  const move = (e) => { if (!dragging) return; const now = performance.now(), df = -(e.clientX - lastX) / pxPerFrame(); target += df; dragV = dragV * 0.6 + (df / Math.max(1, now - lastT)) * 0.4; lastX = e.clientX; lastT = now; };
  const up = () => { if (!dragging) return; dragging = false; cv.style.cursor = "grab"; if (performance.now() - lastT > 120) dragV = 0; vel = Math.max(-0.08, Math.min(0.08, dragV)); target = null; };
  if (opts.drag !== false) { cv.addEventListener("pointerdown", down); cv.addEventListener("pointermove", move); cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up); cv.style.touchAction = "pan-y"; cv.style.cursor = "grab"; }

  tween(-1);
  Object.assign(api, {
    loadModel,
    set(p) { Object.assign(st, p); if (!running) { tween(-1); draw(); } },
    setSpin(on) { st.spin = !!on && !reduced; },
    setFrame(f) { st.frame = f; vel = 0; if (!running) draw(); },
    frameCount: () => N,
    textureWidth: SZ,
    destroy() { halt(); clearInterval(pump); io.disconnect(); document.removeEventListener("visibilitychange", onVis); freeBank(cur); freeBank(inc); drainDel(1e6); },
  });
  kick();
  loadModel(opts.model || 0);
  return api;
}
