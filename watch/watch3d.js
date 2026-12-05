// Watch scene: procedural iced watch (PBR metal with studio environment, faceted stones with gem environment).
// Unit = 10 mm (40 mm case = 4). The watch lies flat, dial toward +Y, 12 o'clock at -Z, crown at +X; it is tilted toward the camera
// and turned around the vertical axis. All variants are built once; the configurator only flips visibility and material values.
import * as THREE from "three";

export const METALS = [
  { key: "yellow", name: "Yellow gold", c: [1.0, 0.74, 0.36], css: "#e8c26d" },
  { key: "white", name: "White gold", c: [0.86, 0.85, 0.82], css: "#e3e2df" },
  { key: "rose", name: "Rose gold", c: [0.97, 0.66, 0.55], css: "#e7a98f" },
];
export const STONES = [
  { key: "diamond", name: "Diamond", c: [1, 1, 1], env: 1.0, irid: 0.35, css: "#eef3f8" },
  { key: "sapphire", name: "Sapphire", c: [0.03, 0.13, 1.0], env: 0.17, irid: 0.2, css: "#1c43b8" },
  { key: "ruby", name: "Ruby", c: [0.9, 0.02, 0.07], env: 0.17, irid: 0.2, css: "#b3102a" },
  { key: "emerald", name: "Emerald", c: [0.03, 0.66, 0.2], env: 0.17, irid: 0.2, css: "#11804a" },
  { key: "black", name: "Black diamond", c: [0.1, 0.1, 0.115], env: 0.16, irid: 0.1, css: "#1b1b1d" },
];
export const DIALS = [
  { key: "black", name: "Black", c: 0x17171a, rough: 0.42, metal: 0.2, css: "#17171a" },
  { key: "champagne", name: "Champagne", c: 0xd9bf8f, rough: 0.36, metal: 0.55, css: "#d9bf8f" },
  { key: "white", name: "White", c: 0xeeebe3, rough: 0.45, metal: 0.1, css: "#eeebe3" },
  { key: "blue", name: "Blue", c: 0x27487f, rough: 0.4, metal: 0.3, css: "#27487f" },
];
const TAU = Math.PI * 2;

function rrect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
const lathe = (pts, seg = 180) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

function sunburst(base) {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const x = c.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, 512, 512);
  const g = x.createConicGradient(0, 256, 256);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const n = 120, vals = Array.from({ length: n }, () => 205 + Math.round(rnd() * 50)); vals.push(vals[0]);
  vals.forEach((v, i) => g.addColorStop(i / n, `rgb(${v},${v},${v})`));
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  const r = x.createRadialGradient(256, 256, 40, 256, 256, 256);
  r.addColorStop(0, "rgba(255,255,255,0.16)"); r.addColorStop(0.7, "rgba(255,255,255,0)"); r.addColorStop(1, "rgba(0,0,0,0.22)");
  x.fillStyle = r; x.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const nextFrame = () => new Promise((r) => { let done = false; const f = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 60); });

// Procedural light rooms, rendered once through PMREM (no texture downloads).
// metal: big soft boxes with a gradient falloff on a near-black room; gem: black room full of small hard white panels.
function lightRoom(kind) {
  const sc = new THREE.Scene();
  sc.background = new THREE.Color(kind === "gem" ? 0x000000 : 0x070606);
  const gc = document.createElement("canvas"); gc.width = gc.height = 128;
  const gx = gc.getContext("2d"), g = gx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, "#fff"); g.addColorStop(0.55, "#d8d8d8"); g.addColorStop(1, "#2a2a2a");
  gx.fillStyle = g; gx.fillRect(0, 0, 128, 128);
  const soft = new THREE.CanvasTexture(gc);
  const panel = (w, h, pos, k, tint = [1, 1, 1], tex = soft, roll = 0) => {
    const m = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false });
    m.color.setRGB(tint[0] * k, tint[1] * k, tint[2] * k);
    const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); me.position.set(...pos); me.lookAt(0, 0, 0); me.rotateZ(roll); sc.add(me);
  };
  if (kind === "metal") {
    panel(16, 10, [0, 11, -2], 2.6, [1, 0.97, 0.93]);       // overhead
    panel(4, 14, [-11, 4, 2], 4.2, [1, 0.98, 0.95]);        // left strip
    panel(3.2, 14, [11, 3, -4], 3.0, [0.9, 0.95, 1]);       // right strip, slightly cool
    panel(22, 9, [0, 6, -13], 1.5, [1, 0.96, 0.9]);         // far gradient: lights flat tops seen from the front
    panel(12, 3.5, [0, 2.2, 11], 0.7, [1, 0.96, 0.9]);      // front low fill
    panel(2.2, 2.2, [-6, 10, 6], 12, [1, 0.98, 0.95]);      // small hot spot for sharp glints
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.04, 0.035) }));
    fl.rotation.x = -Math.PI / 2; fl.position.y = -7; sc.add(fl);
  } else {
    const c = document.createElement("canvas"); c.width = c.height = 4; c.getContext("2d").fillStyle = "#fff"; c.getContext("2d").fillRect(0, 0, 4, 4);
    const flat = new THREE.CanvasTexture(c);
    let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const N = 52;
    for (let i = 0; i < N; i++) {
      const y = 0.04 + (i + 0.5) / N * 0.96, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996;
      const warm = rnd() > 0.5, t = warm ? [1, 0.94, 0.86] : [0.86, 0.94, 1];
      const big = i % 6 === 0;
      panel((big ? 4 : 1.4) + rnd() * 2, (big ? 3.4 : 1.1) + rnd() * 2.6, [Math.cos(a) * r * 10, y * 10, Math.sin(a) * r * 10], big ? 5 : 9 + rnd() * 14, t, flat, rnd() * 3);
    }
  }
  return sc;
}

export async function createWatch(canvas, opts = {}) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: !!opts.preserve });
  let DPR = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(DPR);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x080808, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);

  await nextFrame();
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileCubemapShader();
  await nextFrame();
  const roomA = lightRoom("metal");
  await nextFrame();
  const studio = pmrem.fromScene(roomA, 0, 0.1, 100).texture;
  await nextFrame();
  const roomB = lightRoom("gem");
  await nextFrame();
  const gemEnv = pmrem.fromScene(roomB, 0, 0.1, 100).texture;
  pmrem.dispose();
  await nextFrame();

  // ---- materials: case set and bracelet set are separate so two-tone is just two colors
  const metal = (rough, env) => new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: rough, envMap: studio, envMapIntensity: env });
  const cPolished = metal(0.1, 1.2), cSatin = metal(0.28, 1.1), cSeat = metal(0.2, 0.95);
  const bPolished = metal(0.1, 1.2), bSeat = metal(0.2, 0.95), bezelMat = metal(0.12, 1.3);
  const handMat = new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.22, envMap: studio, envMapIntensity: 2.2 });
  // rehaut + dial seat: brushed, so the ring around the dial reads as one even tone instead of glinting segment by segment
  const cRehaut = metal(0.55, 0.75);
  const caseMats = [cPolished, cSatin, cSeat, cRehaut, bezelMat, handMat], braceMats = [bPolished, bSeat];
  const enamel = new THREE.MeshStandardMaterial({ color: 0x14110d, roughness: 0.35, metalness: 0.2, envMap: studio, envMapIntensity: 0.6 });
  const gemOpts = { color: 0xffffff, metalness: 1, roughness: 0.07, flatShading: true, envMap: gemEnv, envMapIntensity: 1, iridescence: 0.3, iridescenceIOR: 1.8, iridescenceThicknessRange: [200, 480] };
  const stoneMats = { bezel: new THREE.MeshPhysicalMaterial(gemOpts), dial: new THREE.MeshPhysicalMaterial(gemOpts), bracelet: new THREE.MeshPhysicalMaterial(gemOpts) };
  const dialMat = new THREE.MeshPhysicalMaterial({ color: DIALS[0].c, roughness: 0.4, metalness: 0.2, map: sunburst(), envMap: studio, envMapIntensity: 0.9, clearcoat: 0.5, clearcoatRoughness: 0.25 });
  const glass = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {},
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec3 vP;
      void main(){
        float r = length(vP.xz) / 1.632;
        float edge = smoothstep(.9, 1., r) * .55 + smoothstep(.985, 1., r) * .5;
        float d = vP.x * .72 + vP.z * .69;
        float streak = smoothstep(.18, 0., abs(d - .55)) * .16 + smoothstep(.05, 0., abs(d - .92)) * .22;
        streak *= smoothstep(1., .75, r);
        gl_FragColor = vec4(vec3(1., .97, .9) * (edge * .45 + streak), 1.);
      }`,
  });
  await nextFrame();

  // ---- stone: round brilliant, flat faceted
  const stoneGeo = (() => {
    const P = (r, a, y) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    const s8 = TAU / 8, s16 = TAU / 16;
    const T = [], C = [], G = [], Gb = [], Pv = [];
    for (let i = 0; i < 8; i++) { T.push(P(0.56, i * s8, 0.17)); C.push(P(0.84, i * s8 + s16, 0.085)); Pv.push(P(0.5, i * s8, -0.26)); }
    for (let j = 0; j < 16; j++) { G.push(P(1, j * s16, 0.012)); Gb.push(P(1, j * s16, -0.012)); }
    const top = new THREE.Vector3(0, 0.17, 0), K = new THREE.Vector3(0, -0.43, 0);
    const tris = [];
    const t = (a, b, c) => tris.push(a, b, c);
    for (let i = 0; i < 8; i++) {
      const n = (i + 1) % 8, pm = (i + 7) % 8;
      t(top, T[i], T[n]); t(T[i], T[n], C[i]);
      t(T[i], C[pm], G[2 * i]); t(T[i], G[2 * i], C[i]);
      t(C[i], G[2 * i], G[2 * i + 1]); t(C[i], G[2 * i + 1], G[(2 * i + 2) % 16]);
      t(Pv[i], Pv[n], K);
      t(Gb[2 * i], Gb[2 * i + 1], Pv[i]); t(Gb[2 * i + 1], Gb[(2 * i + 2) % 16], Pv[n]); t(Gb[2 * i + 1], Pv[n], Pv[i]);
    }
    for (let j = 0; j < 16; j++) { const k = (j + 1) % 16; t(G[j], G[k], Gb[k]); t(G[j], Gb[k], Gb[j]); }
    const pos = new Float32Array(tris.length * 3), ab = new THREE.Vector3(), ac = new THREE.Vector3(), nn = new THREE.Vector3(), cen = new THREE.Vector3();
    for (let i = 0; i < tris.length; i += 3) {
      let [a, b, c] = [tris[i], tris[i + 1], tris[i + 2]];
      nn.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a));
      cen.copy(a).add(b).add(c).divideScalar(3);
      if (nn.dot(cen) < 0) [b, c] = [c, b];
      [a, b, c].forEach((v, k) => pos.set([v.x, v.y, v.z], (i + k) * 3));
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.scale(0.07, 0.07, 0.07); g.computeVertexNormals(); return g;
  })();
  const beadGeo = new THREE.SphereGeometry(0.019, 10, 8);
  const UP = new THREE.Vector3(0, 1, 0);
  const tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3();
  let tseed = 5; const trnd = () => ((tseed = (tseed * 16807) % 2147483647) / 2147483647);
  const instanced = (geo, mat, list, tint) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    const tc = new THREE.Color();
    list.forEach((mx, i) => {
      m.setMatrixAt(i, mx);
      if (tint) { const t = 0.8 + trnd() * 0.2, wm = trnd(); m.setColorAt(i, tc.setRGB(t * (0.9 + 0.1 * wm), t * 0.97, t * (1 - 0.1 * wm))); }
    });
    m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); m.frustumCulled = false;
    return m;
  };
  const place = (pos, normal, s = 1, spin = 0) => {
    tmpQ.setFromUnitVectors(UP, normal);
    if (spin) tmpQ.multiply(new THREE.Quaternion().setFromAxisAngle(UP, spin));
    return new THREE.Matrix4().compose(pos, tmpQ, tmpS.setScalar(s));
  };

  const watch = new THREE.Group();
  const pivot = new THREE.Group();
  pivot.add(watch); scene.add(pivot);
  const parts = { case: [], bezel: [], dial: [], bracelet: [] }; // pickable meshes per part
  const ice = { bezel: [], dial: [], bracelet: [] };              // stone + bead meshes toggled by ice
  const pick = (part, ...meshes) => { meshes.forEach((m) => { m.userData.part = part; parts[part].push(m); }); return meshes[0]; };
  const iceAdd = (part, group, stones, beads) => { group.add(stones, beads); ice[part].push(stones, beads); };

  // CASE
  const caseG = new THREE.Group(); watch.add(caseG);
  pick("case", ...[
    new THREE.Mesh(lathe([
      [0, -0.47], [1.2, -0.47], [1.42, -0.455], [1.6, -0.42], [1.74, -0.37], [1.82, -0.33], [1.84, -0.28],
      [1.95, -0.26], [2.01, -0.2], [2.04, -0.1], [2.045, 0.0], [2.035, 0.1], [2.0, 0.17], [1.95, 0.215], [1.9, 0.225],
      [1.66, 0.225], [1.645, 0.2], [1.645, 0.05], [1.6, 0.03], [0, 0.03],
    ]), cPolished),
  ]); caseG.add(parts.case[0]);
  const groove = new THREE.Mesh(new THREE.TorusGeometry(1.875, 0.012, 8, 180), enamel);
  groove.rotation.x = Math.PI / 2; groove.position.y = -0.265; caseG.add(groove);
  for (const r of [0.6, 0.9, 1.2]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 6, 160), cSatin); t.rotation.x = Math.PI / 2; t.position.y = -0.47; caseG.add(t); }
  const lugGeo = new THREE.ExtrudeGeometry((() => {
    const s = new THREE.Shape();
    s.moveTo(-1.45, 0.14); s.bezierCurveTo(-1.85, 0.15, -2.15, 0.08, -2.36, -0.06);
    s.quadraticCurveTo(-2.46, -0.13, -2.42, -0.22); s.quadraticCurveTo(-2.38, -0.3, -2.26, -0.29);
    s.bezierCurveTo(-2.1, -0.27, -1.9, -0.25, -1.6, -0.27); s.lineTo(-1.45, -0.27); s.closePath(); return s;
  })(), { depth: 0.24, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.045, bevelSegments: 5, curveSegments: 20 });
  lugGeo.rotateY(Math.PI / 2); lugGeo.translate(-0.12, 0, 0);
  for (const [x, flip] of [[1.08, 0], [-1.08, 0], [1.08, 1], [-1.08, 1]]) {
    const m = new THREE.Mesh(lugGeo, cPolished); m.position.x = flip ? -x : x; m.rotation.y = flip ? Math.PI : 0; caseG.add(m); pick("case", m);
  }
  const crownGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.2, 144, 1, false);
  { const p = crownGeo.attributes.position; const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const r = Math.hypot(v.x, v.z); if (r < 0.01) continue; const a = Math.atan2(v.z, v.x); const k = 1 - 0.06 * Math.pow(0.5 + 0.5 * Math.cos(a * 28), 2); p.setXYZ(i, v.x * k, v.y, v.z * k); }
    crownGeo.computeVertexNormals(); }
  const crown = new THREE.Group();
  crown.add(new THREE.Mesh(crownGeo, cPolished));
  const cCap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.03, 64), cPolished); cCap.position.y = 0.115; crown.add(cCap);
  const cTube = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 32), cSatin); cTube.position.y = -0.15; crown.add(cTube);
  crown.rotation.z = -Math.PI / 2; crown.position.set(2.2, -0.02, 0); caseG.add(crown);
  crown.children.forEach((m) => pick("case", m));
  for (const s of [1, -1]) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.1, 16), cSatin); bar.rotation.z = Math.PI / 2; bar.position.set(0, -0.16, s * 2.28); caseG.add(bar); }

  function ringRow(list, beads, r, y, normal, step, phase = 0, skip = null, scale = 1) {
    const n = Math.floor((TAU * r) / step);
    for (let i = 0; i < n; i++) {
      const a = (i + phase) / n * TAU;
      if (skip && skip(a, r)) continue;
      const nrm = new THREE.Vector3(normal.x * Math.cos(a), normal.y, normal.x * Math.sin(a)).normalize();
      list.push(place(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), nrm, scale, a));
      if (beads) { const b = (i + phase + 0.5) / n * TAU; beads.push(place(new THREE.Vector3(Math.cos(b) * r, y + 0.012, Math.sin(b) * r), nrm)); }
    }
  }

  // BEZEL
  const bezelG = new THREE.Group(); watch.add(bezelG);
  const bezelBody = new THREE.Mesh(lathe([[1.635, 0.225], [1.635, 0.33], [1.65, 0.365], [1.675, 0.382], [1.95, 0.345], [1.995, 0.31], [2.0, 0.26], [1.975, 0.225]]), bezelMat);
  bezelG.add(bezelBody); pick("bezel", bezelBody);
  { const st = [], bd = [];
    const nrm = new THREE.Vector2(0.037, 0.275).normalize();
    const yAt = (r) => 0.382 - 0.037 * (r - 1.675) / 0.275;
    ringRow(st, bd, 1.745, yAt(1.745) + 0.004, new THREE.Vector3(nrm.x, nrm.y, 0), 0.142, 0);
    ringRow(st, bd, 1.885, yAt(1.885) + 0.004, new THREE.Vector3(nrm.x, nrm.y, 0), 0.142, 0.5);
    iceAdd("bezel", bezelG, instanced(stoneGeo, stoneMats.bezel, st, true), instanced(beadGeo, cPolished, bd));
    const lip = new THREE.Mesh(new THREE.TorusGeometry(1.655, 0.016, 10, 180), cPolished); lip.rotation.x = Math.PI / 2; lip.position.y = 0.372; bezelG.add(lip);
    const lip2 = new THREE.Mesh(new THREE.TorusGeometry(1.975, 0.02, 10, 180), cPolished); lip2.rotation.x = Math.PI / 2; lip2.position.y = 0.335; bezelG.add(lip2);
    pick("bezel", lip, lip2);
  }

  // DIAL
  const dialG = new THREE.Group(); watch.add(dialG);
  const dialDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.64, 1.64, 0.045, 160), cRehaut); dialDisc.position.y = 0.0225;
  const rehaut = new THREE.Mesh(lathe([[1.36, 0.04], [1.36, 0.075], [1.375, 0.08], [1.64, 0.15], [1.64, 0.04]]), cRehaut);
  const dialPlate = new THREE.Mesh(new THREE.CylinderGeometry(1.372, 1.372, 0.048, 160), dialMat); dialPlate.position.y = 0.024;
  dialG.add(dialDisc, rehaut, dialPlate); pick("dial", dialDisc, rehaut, dialPlate);
  // Minute track as a mipmapped texture on the rehaut slope, not 60 tiny boxes: on a phone the ticks are under a pixel
  // wide and geometry blinked in and out while turning (5.12.2026); a filtered texture stays smooth at any size.
  { const W = 4096, H = 64, c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d"), slope = Math.hypot(0.265, 0.07), circ = TAU * 1.5;
    const vOf = (r) => (r - 1.375) / 0.265; // lathe v runs along the slope from r 1.375 (v 0) to 1.64 (v 1)
    x.fillStyle = "#000"; x.fillRect(0, 0, W, H); x.fillStyle = "#fff"; // alphaMap reads the green channel
    for (let i = 0; i < 60; i++) {
      const major = i % 5 === 0, len = (major ? 0.12 : 0.075) / slope, wPx = (major ? 0.018 : 0.012) / circ * W;
      const v0 = vOf(1.5) - len / 2;
      x.fillRect(i / 60 * W - wPx / 2, (1 - v0 - len) * H, wPx, len * H); // canvas top = v 1 (texture flipY)
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = renderer.capabilities.getMaxAnisotropy(); tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    const n = new THREE.Vector2(-0.07, 0.265).normalize().multiplyScalar(0.003); // lift along the slope normal
    const track = new THREE.Mesh(lathe([[1.375 + n.x, 0.08 + n.y], [1.64 + n.x, 0.15 + n.y]]),
      new THREE.MeshBasicMaterial({ color: enamel.color, alphaMap: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    track.renderOrder = 1; dialG.add(track); pick("dial", track);
  }
  const batonGeo = new THREE.ExtrudeGeometry(rrect(0.07, 0.27, 0.025), { depth: 0.03, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelSegments: 4, curveSegments: 6 });
  batonGeo.rotateX(-Math.PI / 2);
  for (let hh = 0; hh < 12; hh++) {
    const a = hh / 12 * TAU, r = 1.17;
    for (const off of hh === 0 ? [-0.06, 0.06] : [0]) {
      const m = new THREE.Mesh(batonGeo, cPolished);
      m.position.set(Math.sin(a) * r + Math.cos(a) * off, 0.06, -Math.cos(a) * r + Math.sin(a) * off);
      m.rotation.y = -a; dialG.add(m); pick("dial", m);
    }
  }
  { const st = [], bd = [];
    const skip = (a, r) => {
      if (r < 0.98) return false;
      const ang = ((Math.atan2(Math.cos(a), -Math.sin(a)) % TAU) + TAU) % TAU;
      const near = Math.round(ang / (TAU / 12)) % 12;
      const d = Math.abs(((ang - near * TAU / 12 + Math.PI) % TAU) - Math.PI) * r;
      return d < (near === 0 ? 0.17 : 0.095);
    };
    for (let k = 0; k < 9; k++) ringRow(st, bd, 0.2 + k * 0.137, 0.05, UP, 0.14, k % 2 ? 0.5 : 0, skip, 0.95);
    iceAdd("dial", dialG, instanced(stoneGeo, stoneMats.dial, st, true), instanced(beadGeo, cPolished, bd));
  }
  const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.04, 48), cPolished); boss.position.y = 0.06; dialG.add(boss); pick("dial", boss);

  // HANDS
  const handsG = new THREE.Group(); watch.add(handsG);
  const dauphine = (len, w, tail) => { const s = new THREE.Shape(); s.moveTo(0, -tail); s.lineTo(w, 0); s.lineTo(0, len); s.lineTo(-w, 0); s.closePath(); return s; };
  const handGeo = (shape, d = 0.018) => { const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 12 }); g.rotateX(-Math.PI / 2); return g; };
  const hour = new THREE.Mesh(handGeo(dauphine(0.92, 0.11, 0.18), 0.03), handMat);
  const minute = new THREE.Mesh(handGeo(dauphine(1.38, 0.095, 0.22), 0.03), handMat);
  const secShape = rrect(0.022, 1.82, 0.011);
  const secGeo = handGeo(secShape, 0.01); secGeo.translate(0, 0, -0.5);
  const second = new THREE.Group();
  second.add(new THREE.Mesh(secGeo, handMat));
  const cw = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 32), handMat); cw.position.set(0, 0.012, 0.3); second.add(cw);
  hour.position.y = 0.2; minute.position.y = 0.225; second.position.y = 0.252;
  const setTime = (hr, m, s) => { hour.rotation.y = -((hr % 12) + m / 60) / 12 * TAU; minute.rotation.y = -(m + s / 60) / 60 * TAU; second.rotation.y = -s / 60 * TAU; };
  setTime(10, 9, 36);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.07, 32, 16, 0, TAU, 0, Math.PI / 2), handMat); cap.position.y = 0.27;
  handsG.add(hour, minute, second, cap);
  pick("dial", hour, minute, cap);

  // CRYSTAL
  const cr = new THREE.Mesh(lathe([[0, 0.405], [1.5, 0.402], [1.615, 0.39], [1.632, 0.36], [1.632, 0.345], [0, 0.345]], 160), glass);
  cr.renderOrder = 2; watch.add(cr); pick("dial", cr);

  await nextFrame();
  // BRACELET: Jubilee links lying on the stage: a short S-curve from the lugs down to the floor, then flat
  const braceG = new THREE.Group(); watch.add(braceG);
  {
    const pill = (w, l, r, bt = 0.045, bs = 0.032) => { const g = new THREE.ExtrudeGeometry(rrect(w - 2 * bs, l - 2 * bs, r), { depth: 0.14 - 2 * bt, bevelEnabled: true, bevelThickness: bt, bevelSize: bs, bevelSegments: 5, curveSegments: 10 }); g.rotateX(-Math.PI / 2); g.translate(0, -0.045 + bt, 0); return g; };
    const OUT_W = 0.4, OUT_L = 0.36, IN_W = 0.19, IN_L = 0.165, PITCH = 0.385;
    const outerGeo = pill(OUT_W - 0.012, OUT_L, 0.07, 0.035, 0.03), innerGeo = pill(IN_W - 0.012, IN_L - 0.006, 0.035, 0.02, 0.016);
    const outer = [], inner = [], stones = [], beads = [], rows = 6;
    const spin = (k) => new THREE.Quaternion().setFromAxisAngle(UP, (k * 2.399) % TAU);
    let k = 0;
    const addStone = (M, x, z, sc) => stones.push(M.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, 0.098, z), spin(k++), new THREE.Vector3().setScalar(sc))));
    // path from the lug: heading phi falls from 0 to TH over the first half of the bend and back to 0 over the second, then straight
    const TH = 0.38, DROP = 0.225, Rb = DROP / (2 * (1 - Math.cos(TH))), LH = Rb * TH;
    const pathAt = (u) => {
      if (u <= LH) { const f = u / Rb; return [Rb * Math.sin(f), -Rb * (1 - Math.cos(f)), f]; }
      if (u <= 2 * LH) { const f = TH - (u - LH) / Rb; return [Rb * Math.sin(TH) + Rb * (Math.sin(TH) - Math.sin(f)), -Rb * (1 - Math.cos(TH)) - Rb * (Math.cos(f) - Math.cos(TH)), f]; }
      return [2 * Rb * Math.sin(TH) + (u - 2 * LH), -DROP, 0];
    };
    for (const s of [1, -1]) for (let i = 0; i < rows; i++) {
      const u = 0.16 + i * PITCH, [dz, dy, phi] = pathAt(u);
      const pos = new THREE.Vector3(0, -0.2 + dy, s * (2.26 + dz));
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), s * phi);
      const M = new THREE.Matrix4().compose(pos, q, new THREE.Vector3(1, 1, 1));
      for (const x of [-0.7, 0.7]) {
        outer.push(M.clone().multiply(new THREE.Matrix4().makeTranslation(x, 0, 0)));
        for (let c = -1; c <= 1; c++) for (let r = -1; r <= 1; r++) addStone(M, x + c * 0.106, r * 0.098, 0.74);
        for (const c of [-0.5, 0.5]) for (const r of [-0.5, 0.5]) beads.push(M.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x + c * 0.106, 0.108, r * 0.098), new THREE.Quaternion(), new THREE.Vector3(0.7, 0.7, 0.7))));
      }
      for (const [dz2, xs] of [[-0.093, [-0.4, -0.2, 0, 0.2, 0.4]], [0.093, [-0.3, -0.1, 0.1, 0.3]]]) for (const x of xs) {
        inner.push(M.clone().multiply(new THREE.Matrix4().makeTranslation(x, 0.006, dz2)));
        for (const ox of [-0.043, 0.043]) for (const oz of [-0.038, 0.038]) addStone(M, x + ox, dz2 + oz, 0.53);
      }
      for (const x of [-0.45, 0.45]) { inner.push(M.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, 0.006, 0.093), new THREE.Quaternion(), new THREE.Vector3(0.55, 1, 1)))); addStone(M, x, 0.055, 0.5); addStone(M, x, 0.131, 0.5); }
    }
    const o = instanced(outerGeo, bSeat, outer), n = instanced(innerGeo, bSeat, inner);
    braceG.add(o, n); pick("bracelet", o, n);
    iceAdd("bracelet", braceG, instanced(stoneGeo, stoneMats.bracelet, stones, true), instanced(beadGeo, bPolished, beads));
  }
  await nextFrame();

  // ---- stage: near-black satin floor with a faint pool of light, and a baked soft contact shadow that turns with the watch
  const FLOOR = -0.47;
  const canv = (n) => { const c = document.createElement("canvas"); c.width = c.height = n; return c; };
  const floorTex = (() => {
    const c = canv(512), x = c.getContext("2d"), g = x.createRadialGradient(256, 256, 0, 256, 256, 256);
    g.addColorStop(0, "rgba(56,53,49,0.95)"); g.addColorStop(0.3, "rgba(38,36,33,0.8)"); g.addColorStop(0.65, "rgba(15,14,14,0.4)"); g.addColorStop(1, "rgba(8,8,8,0)");
    x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false, toneMapped: false }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR - 0.004; floor.renderOrder = -3; scene.add(floor);
  const shadowTex = (() => {
    const N = 1024, S = N / 14, c = canv(N), x = c.getContext("2d"), OFF = 4000;
    const blob = (blur, alpha, draw) => { x.save(); x.shadowColor = `rgba(0,0,0,${alpha})`; x.shadowBlur = blur; x.shadowOffsetX = OFF; x.fillStyle = "#000"; x.beginPath(); draw(); x.fill(); x.restore(); };
    const px = (v) => N / 2 + v * S - OFF * 0, rr = (cx, cz, w, h) => x.rect(N / 2 + cx * S - w * S / 2 - OFF, N / 2 + cz * S - h * S / 2, w * S, h * S);
    for (const [blur, alpha] of [[220, 1], [220, 1], [110, 1], [50, 1], [14, 1]]) {
      blob(blur * (N / 1024), alpha, () => {
        x.arc(N / 2 - OFF, N / 2, 2.03 * S, 0, TAU);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) rr(sx * 1.08, sz * 2.2, 0.4, 0.5);
        for (const sz of [-1, 1]) rr(0, sz * 3.4, 1.85, 2.3);
      });
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = FLOOR + 0.002; shadow.renderOrder = -2; pivot.add(shadow);
  await nextFrame();

  // ---- configuration API (material and visibility only, no geometry work)
  const state = { case: 0, bracelet: 0, ice: { bezel: true, dial: true, bracelet: true }, stone: 0, bezelStone: -1, dial: 0 };
  const paint = (mats, i) => { const c = METALS[i].c; mats.forEach((m) => m.color.setRGB(c[0], c[1], c[2])); };
  function applyStone(mat, i) {
    const g = STONES[i];
    mat.color.setRGB(g.c[0], g.c[1], g.c[2]); mat.envMapIntensity = g.env; mat.iridescence = g.irid;
  }
  function apply() {
    paint(caseMats, state.case); paint(braceMats, state.bracelet < 0 ? state.case : state.bracelet);
    for (const part of ["bezel", "dial", "bracelet"]) ice[part].forEach((m) => (m.visible = !!state.ice[part]));
    dialPlate.visible = !state.ice.dial;
    // plain links get a satin, brighter top (a mirror top reflects the dark studio and looks black)
    bSeat.roughness = state.ice.bracelet ? 0.2 : 0.26; bSeat.envMapIntensity = state.ice.bracelet ? 0.95 : 0.72;
    const d = DIALS[state.dial]; dialMat.color.setHex(d.c); dialMat.roughness = d.rough; dialMat.metalness = d.metal;
    applyStone(stoneMats.dial, state.stone); applyStone(stoneMats.bracelet, state.stone);
    applyStone(stoneMats.bezel, state.bezelStone < 0 ? state.stone : state.bezelStone);
    dirty = true;
  }

  // ---- view: fixed camera looking down at the watch lying on the stage; distance is fitted once for the worst turn angle
  let w = 1, h = 1, visible = true, running = false, dirty = true;
  const ELEV = 0.98, MARGIN = 0.93;
  const target = new THREE.Vector3(0, -0.45, 0);
  const camDir = new THREE.Vector3(0, Math.sin(ELEV), Math.cos(ELEV));
  const camRight = new THREE.Vector3(1, 0, 0), camUp = new THREE.Vector3().crossVectors(camRight, camDir.clone().negate()).normalize();
  const extent = [];
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; extent.push(new THREE.Vector3(Math.cos(a) * 2.45, 0.2, Math.sin(a) * 2.45)); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { extent.push(new THREE.Vector3(sx * 0.95, -0.45, sz * 4.75)); extent.push(new THREE.Vector3(sx * 1.35, -0.3, sz * 2.45)); }
  let dist = 18;
  const tv = new THREE.Vector3(), yawM = new THREE.Matrix4();
  function fitDist(tanH, tanV) {
    let d = 0;
    for (let k = 0; k < 24; k++) {
      yawM.makeRotationY(k / 24 * TAU);
      for (const p of extent) {
        tv.copy(p).applyMatrix4(yawM).sub(target);
        const x = Math.abs(tv.dot(camRight)), y = Math.abs(tv.dot(camUp)), z = -tv.dot(camDir);
        d = Math.max(d, x / (tanH * MARGIN) - z, y / (tanV * MARGIN) - z);
      }
    }
    return d;
  }
  function layout() {
    w = canvas.clientWidth || 1; h = canvas.clientHeight || 1;
    renderer.setPixelRatio(DPR);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), tanH = tanV * camera.aspect;
    camera.updateProjectionMatrix();
    dist = Math.max(6, fitDist(tanH, tanV));
    camera.position.copy(target).addScaledVector(camDir, dist);
    camera.lookAt(target);
    // depth range hugs the watch: near 0.1 with the camera ~20-30 units away left almost no depth precision on the watch,
    // and iPhone Safari's coarser depth buffer showed it as flickering radial wedges on the dial (5.12.2026)
    camera.near = Math.max(0.5, dist - 8); camera.far = dist * 2 + 20;
    camera.updateProjectionMatrix();
    dirty = true;
  }
  layout();
  const ro = new ResizeObserver(layout); ro.observe(canvas);

  // ---- rotation: auto spin (full turn in 12 s), drag with inertia, soft return to auto
  const AUTO = TAU / 12; // rad per second
  let angle = -0.6, vel = reduced ? 0 : AUTO, dragging = false, dragTarget = 0, lastX = 0, lastT = 0, dragV = 0, spinOn = !reduced;
  let down = null;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const pickables = () => Object.values(parts).flat();
  function hit(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(pickables(), false);
    return hits.length ? hits[0].object.userData.part : null;
  }
  const pxToRad = () => TAU / (Math.min(w, h) * 1.1);
  canvas.addEventListener("pointerdown", (e) => {
    dragging = true; dragTarget = angle; lastX = e.clientX; lastT = performance.now(); dragV = 0;
    down = { x: e.clientX, y: e.clientY, t: lastT, moved: false };
    canvas.setPointerCapture?.(e.pointerId); canvas.style.cursor = "grabbing"; opts.onInteract && opts.onInteract();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (dragging) {
      const now = performance.now(), d = (e.clientX - lastX) * pxToRad();
      dragTarget += d; dragV = dragV * 0.6 + (d / Math.max(1, now - lastT) * 1000) * 0.4; lastX = e.clientX; lastT = now;
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) down.moved = true;
    } else if (e.pointerType === "mouse") {
      const now = performance.now(); if (now - (canvas._hv || 0) < 60) return; canvas._hv = now;
      const p = hit(e); canvas.style.cursor = p && p !== "case" ? "pointer" : "grab";
    }
  });
  const end = (e) => {
    if (!dragging) return; dragging = false; canvas.style.cursor = "grab";
    if (performance.now() - lastT > 120) dragV = 0;
    vel = Math.max(-5, Math.min(5, dragV));
    if (down && !down.moved && performance.now() - down.t < 450 && e.type === "pointerup") { const p = hit(e); opts.onPick && opts.onPick(p); }
    down = null;
  };
  canvas.addEventListener("pointerup", end); canvas.addEventListener("pointercancel", end);
  canvas.style.touchAction = "pan-y"; canvas.style.cursor = "grab";

  let last = performance.now(), nF = 0, acc = 0, windows = 0;
  function frame(now) {
    if (!running) return;
    const raw = now - last, dt = Math.min(raw / 1000, 0.05); last = now;
    if (dragging) angle += (dragTarget - angle) * (1 - Math.exp(-dt * 1000 / 45));
    else { const goal = spinOn ? AUTO : 0; vel = goal + (vel - goal) * Math.exp(-dt / 0.65); angle += vel * dt; if (Math.abs(vel) > 1e-3) dirty = true; }
    pivot.rotation.y = angle;
    if (!reduced) { setTime(10, 9, (now / 1000) % 60); dirty = true; }
    if (dirty) { renderer.render(scene, camera); dirty = false; }
    api.frames = (api.frames || 0) + 1;
    // adaptive sharpness: if the first seconds cannot hold ~50 fps, lower the pixel ratio a step (at most twice)
    if (windows < 2 && raw < 100 && ++nF > 20) { acc += raw; if (nF === 80) { if (acc / 60 > 20 && DPR > 1.25) { DPR = Math.max(1.25, DPR * 0.8); layout(); } nF = 0; acc = 0; windows++; } }
    requestAnimationFrame(frame);
  }
  const start = () => { if (running || !visible || document.hidden) return; running = true; last = performance.now(); requestAnimationFrame(frame); };
  const stop = () => { running = false; };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }, { rootMargin: "80px" }).observe(canvas);
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));

  const api = {
    state,
    set(p) { Object.assign(state, p); if (p.ice) state.ice = { ...state.ice, ...p.ice }; apply(); },
    setSpin(on) { spinOn = !!on && !reduced; },
    setAngle(a) { angle = a; vel = 0; spinOn = false; pivot.rotation.y = a; dirty = true; },
    frames: 0,
  };
  apply();
  // warm up: show every hidden variant once through a 1 px scissor so programs and buffers are ready before the first real frame
  { const hid = [...ice.bezel, ...ice.dial, ...ice.bracelet, dialPlate], was = hid.map((m) => m.visible);
    hid.forEach((m) => (m.visible = true));
    try { await renderer.compileAsync(scene, camera); } catch (e) { renderer.compile(scene, camera); }
    await nextFrame();
    renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1); renderer.render(scene, camera); renderer.setScissorTest(false);
    hid.forEach((m, i) => (m.visible = was[i])); }
  await nextFrame();
  start();
  return api;
}
