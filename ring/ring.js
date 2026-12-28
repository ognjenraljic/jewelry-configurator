import { createRingSpin, RING_MODELS, RING_VIEWS, SPIN_METALS, SPIN_GEMS } from "../shared/ring-spin.js";
import { h, hashState, createStepper, radioGroup, toggle, quoteForm, sceneHelpers } from "../shared/ui.js";

const DEFAULTS = { m: 0, band: 0, head: -1, gem: 0, pave: -1, size: 6, v: 0 }; // v: index into RING_VIEWS (0 = 360, 1-2 = hand with intro and drag, 3-4 = hand as a loop)
const LIMITS = { m: [0, RING_MODELS.length - 1], band: [0, SPIN_METALS.length - 1], head: [-1, SPIN_METALS.length - 1], gem: [0, SPIN_GEMS.length - 1], pave: [-1, SPIN_GEMS.length - 1], size: [4, 10], v: [0, RING_VIEWS.length - 1] };
const S = hashState.read(DEFAULTS, LIMITS);
const model = () => RING_MODELS[S.m];
if (!model().pave) S.pave = -1;
if (RING_VIEWS[S.v].hand === 2) S.v = RING_VIEWS.findIndex((x) => x.hand === 1 && !!x.loop === !!RING_VIEWS[S.v].loop); // the page shows one hand (28.12.2026); old links to the second one open it
if (!model().hand) S.v = 0;
else if (!model().loop && RING_VIEWS[S.v].loop) S.v = RING_VIEWS.findIndex((x) => x.hand === RING_VIEWS[S.v].hand && !x.loop);

const scene = document.getElementById("scene");
const ui = sceneHelpers(scene);
const cv = document.getElementById("cv");
const sceneName = document.getElementById("sceneName");
const spin = createRingSpin(cv, { base: "../assets/rings/", model: S.m, view: S.v, state: { band: S.band, head: S.head, gem: S.gem, pave: S.pave } });
spin.onReady = () => cv.classList.add("on");
spin.onProgress = (p) => ui.progress(p);
spin.onViewFail = () => { S.v = 0; viewHint(); commit(); };
// hint under the ring: "Drag to turn" for the 360 view; on a hand it appears only after the intro move and asks for a
// left or right drag. Each is shown until the first drag in that kind of view.
const hintEl = document.getElementById("hint");
const hinted = { spin: false, hand: false };
const hint = (text, lr) => { hintEl.textContent = text; hintEl.classList.toggle("lr", !!lr); hintEl.classList.toggle("gone", !text); };
const viewHint = () => (S.v ? hint("") : hint(hinted.spin ? "" : "Drag to turn"));
spin.onIntroEnd = () => { if (S.v && !hinted.hand) hint("Drag left or right to change angle", true); };
cv.addEventListener("pointerdown", () => { hinted[S.v ? "hand" : "spin"] = true; hint(""); });
viewHint();

// view switch under the ring: 360 turntable, or the ring on a hand (only for settings that have hand frames).
// A hand has two ways of showing it, picked in the small switch above: "Try-on motion" (the hand turns by itself while the
// camera moves in to the ring and back) or "Your angle" (one move in, then the visitor drags left or right).
const viewsEl = document.getElementById("views");
const modesEl = document.getElementById("modes");
const tabOf = (v) => RING_VIEWS[v].hand || 0;                       // 0 = 360, 1 = hand (2 = the second hand, not offered)
const viewFor = (tab, loop) => (tab ? RING_VIEWS.findIndex((x) => x.hand === tab && !!x.loop === loop) : 0);
let loopMode = !!RING_VIEWS[S.v].loop;
const goView = (v) => { if (v === S.v) return; S.v = spin.setView(v); ui.progress(0); viewHint(); commit(); };
const viewGroup = radioGroup(viewsEl, [0, 1].map((tab) => ({ id: tab, node: h("button", { onpointerenter: () => spin.prefetchView(viewFor(tab, loopMode)) }, RING_VIEWS[viewFor(tab, false)].name) })), () => tabOf(S.v), (tab) => goView(viewFor(tab, loopMode)));
const modeGroup = radioGroup(modesEl, [["Your angle", false], ["Try-on motion", true]].map(([name, loop]) => ({ id: loop, node: h("button", { onpointerenter: () => spin.prefetchView(viewFor(tabOf(S.v), loop)) }, name) })), () => !!RING_VIEWS[S.v].loop, (loop) => { loopMode = loop; goView(viewFor(tabOf(S.v), loop)); });

const dot = (css, gem) => h("span", { class: "sw-dot" + (gem ? " gem" : ""), style: `background:radial-gradient(circle at 35% 30%, ${lighten(css)} 0%, ${css} 55%, ${darken(css)} 100%)` });
function lighten(c) { return mix(c, 255, 0.45); }
function darken(c) { return mix(c, 0, 0.45); }
function mix(hex, t, a) { const n = parseInt(hex.slice(1), 16); return "#" + [16, 8, 0].map((s) => Math.round(((n >> s) & 255) * (1 - a) + t * a).toString(16).padStart(2, "0")).join(""); }
const swatch = (item, gem) => h("button", { class: "opt sw" }, dot(item.css, gem), item.name);

function commit(opts = {}) {
  hashState.write(S);
  spin.set({ band: S.band, head: S.head, gem: S.gem, pave: S.pave });
  sceneName.replaceChildren(h("b", {}, model().short), `${model().ct} center, ${SPIN_METALS[S.band].name.toLowerCase()}`);
  viewsEl.hidden = !model().hand; viewGroup.sync();
  modesEl.hidden = !model().hand || !model().loop || !S.v; modeGroup.sync();
  stepper.refresh();
  summary.sync();
}

const metalName = (i) => SPIN_METALS[i].name;
const gemName = (i) => SPIN_GEMS[i].name;
const headLabel = () => (S.head < 0 ? metalName(S.band) : S.head === S.band ? metalName(S.band) : `${metalName(S.band)}, ${metalName(S.head).toLowerCase()} head`);
const paveLabel = () => (S.pave < 0 ? "Same as center" : gemName(S.pave));

let matchToggle, headBlock;
const specRows = () => [
  ["Setting", `${model().title}`],
  ["Center stone", `${gemName(S.gem)}, ${model().ct}`],
  ["Band metal", metalName(S.band)],
  ["Head metal", S.head < 0 ? metalName(S.band) : metalName(S.head)],
  ["Side stones", model().pave ? paveLabel() : "None, plain band"],
];
const spec = h("dl", { class: "spec" });
const sizeSel = h("select", { name: "size", "aria-label": "Ring size" }, ...Array.from({ length: 13 }, (_, i) => { const v = 4 + i / 2; return h("option", { value: v }, `US ${v}`); }));
const quote = quoteForm(() => `${gemName(S.gem).toLowerCase()} ${model().short.toLowerCase()} ring`);
const summary = {
  sync() {
    spec.replaceChildren(...specRows().map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v))));
    sizeSel.value = S.size % 1 ? S.size : String(S.size);
  },
};
sizeSel.addEventListener("change", () => { S.size = parseFloat(sizeSel.value); commit(); });

const steps = [
  {
    title: "Setting",
    value: () => `${model().short}, ${model().ct}`,
    render(body) {
      const g = h("div", { class: "grid models" }); body.append(g);
      radioGroup(g, RING_MODELS.map((m, i) => ({
        id: i,
        node: h("button", { class: "opt model", "aria-label": `${m.title}, ${m.ct}`, onpointerenter: () => spin.prefetch(i), onpointerdown: () => spin.prefetch(i) }, h("span", { class: "tw" }, h("img", { class: "thumb", src: `../assets/rings/${m.dir}thumb.webp`, alt: "", width: 240, height: 300, loading: i < 4 ? "eager" : "lazy", decoding: "async" })), h("span", { class: "meta" }, h("span", {}, m.short), h("em", {}, m.ct))),
      })), () => S.m, (i) => {
        if (i === S.m) return;
        S.m = i; if (!model().pave) S.pave = -1;
        if (!model().hand) S.v = 0;
        else if (!model().loop && RING_VIEWS[S.v].loop) { loopMode = false; S.v = viewFor(tabOf(S.v), false); }
        spin.loadModel(i, S.v); ui.progress(0); viewHint(); commit();
      });
    },
  },
  {
    title: "Metal",
    value: headLabel,
    render(body) {
      body.append(h("div", { class: "group-label" }, "Band"));
      const g = h("div", { class: "grid swatches" }); body.append(g);
      radioGroup(g, SPIN_METALS.map((m, i) => ({ id: i, node: swatch(m) })), () => S.band, (i) => { S.band = i; commit(); });
      matchToggle = toggle("Match head to band", "Prongs and setting in the same metal", () => S.head < 0, (on) => { S.head = on ? -1 : S.band; headBlock.hidden = on; headBlock.sync(); commit(); });
      body.append(matchToggle);
      headBlock = h("div", { hidden: S.head < 0 }, h("div", { class: "group-label" }, "Head"));
      const g2 = h("div", { class: "grid swatches" }); headBlock.append(g2); body.append(headBlock);
      radioGroup(g2, SPIN_METALS.map((m, i) => ({ id: i, node: swatch(m) })), () => (S.head < 0 ? S.band : S.head), (i) => { S.head = i; commit(); });
      headBlock.sync = () => g2.querySelectorAll(".opt").forEach((b, i) => b.setAttribute("aria-checked", String((S.head < 0 ? S.band : S.head) === i)));
    },
  },
  {
    title: "Center stone",
    value: () => gemName(S.gem),
    render(body) {
      const g = h("div", { class: "grid swatches" }); body.append(g);
      radioGroup(g, SPIN_GEMS.map((m, i) => ({ id: i, node: swatch(m, true) })), () => S.gem, (i) => { S.gem = i; commit(); });
    },
  },
  {
    title: "Side stones",
    skip: () => !model().pave && "Plain band",
    value: paveLabel,
    render(body) {
      body.append(h("p", { class: "note" }, model().title.endsWith("plain band") ? "The small stones in the halo around the center stone." : model().title.includes("halo") ? "The small pavé stones in the halo and the band." : "The small pavé stones set into the band."));
      const g = h("div", { class: "grid swatches" }); body.append(g);
      radioGroup(g, [{ id: -1, node: h("button", { class: "opt sw" }, h("span", { class: "sw-dot gem", style: "background:linear-gradient(135deg,#eef3f8,#6e7a8a)" }), "Same as center") }, ...SPIN_GEMS.map((m, i) => ({ id: i, node: swatch(m, true) }))], () => S.pave, (i) => { S.pave = i; commit(); });
    },
  },
  {
    title: "Summary",
    last: true,
    value: () => "",
    render(body) {
      body.append(spec, h("label", { class: "field" }, h("span", {}, "Ring size"), sizeSel), quote);
    },
  },
];

const stepper = createStepper(document.getElementById("steps"), steps, { onOpen: (i) => { if (i === 4) quote.reset(); } });
// the "Metal" step needs to resync its toggle and swatches when state comes from the URL
commit();
stepper.open(0);
window.__ring = { spin, S };
