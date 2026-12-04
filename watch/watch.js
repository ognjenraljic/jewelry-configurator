import { createWatch, METALS, STONES, DIALS } from "./watch3d.js";
import { h, hashState, createStepper, radioGroup, toggle, quoteForm, sceneHelpers } from "../shared/ui.js";

const DEFAULTS = { case: 0, brace: -1, bezel: 1, dial: 1, bracelet: 1, stone: 0, bstone: -1, dialc: 0, wrist: 7 };
const LIMITS = { case: [0, 2], brace: [-1, 2], bezel: [0, 1], dial: [0, 1], bracelet: [0, 1], stone: [0, STONES.length - 1], bstone: [-1, STONES.length - 1], dialc: [0, DIALS.length - 1], wrist: [6, 9] };
const S = hashState.read(DEFAULTS, LIMITS);

const scene = document.getElementById("scene");
const ui = sceneHelpers(scene);
const cv = document.getElementById("cv");
const sceneName = document.getElementById("sceneName");

const PARTS = [["bezel", "Bezel"], ["dial", "Dial"], ["bracelet", "Bracelet"]];
const iced = () => PARTS.filter(([k]) => S[k]).map(([, n]) => n);
const anyIce = () => iced().length > 0;
const braceMetal = () => (S.brace < 0 ? S.case : S.brace);
const SETS = [
  { name: "Fully iced", sub: "Bezel, dial and bracelet", v: { bezel: 1, dial: 1, bracelet: 1 } },
  { name: "Face and bezel", sub: "Dial and bezel", v: { bezel: 1, dial: 1, bracelet: 0 } },
  { name: "Bezel only", sub: "Just the bezel", v: { bezel: 1, dial: 0, bracelet: 0 } },
  { name: "None", sub: "Polished metal only", v: { bezel: 0, dial: 0, bracelet: 0 } },
];

let api = null;
const lighten = (c) => mix(c, 255, 0.45), darken = (c) => mix(c, 0, 0.45);
function mix(hex, t, a) { const n = parseInt(hex.slice(1), 16); return "#" + [16, 8, 0].map((s) => Math.round(((n >> s) & 255) * (1 - a) + t * a).toString(16).padStart(2, "0")).join(""); }
const dot = (css, gem) => h("span", { class: "sw-dot" + (gem ? " gem" : ""), style: `background:radial-gradient(circle at 35% 30%, ${lighten(css)} 0%, ${css} 55%, ${darken(css)} 100%)` });
const swatch = (item, gem) => h("button", { class: "opt sw" }, dot(item.css, gem), item.name);

function push() {
  api && api.set({ case: S.case, bracelet: S.brace < 0 ? -1 : S.brace, ice: { bezel: !!S.bezel, dial: !!S.dial, bracelet: !!S.bracelet }, stone: S.stone, bezelStone: S.bstone, dial: S.dialc });
}
function commit() {
  hashState.write(S);
  push();
  const two = S.brace >= 0 && S.brace !== S.case;
  sceneName.replaceChildren(h("b", {}, two ? "Two-tone watch" : METALS[S.case].name + " watch"), anyIce() ? `Iced: ${iced().join(", ").toLowerCase()}` : `${DIALS[S.dialc].name} dial, no ice`);
  stepper.refresh(); syncAll();
}
const syncers = [];
const syncAll = () => { syncers.forEach((f) => f()); spec.replaceChildren(...specRows().map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v)))); };

const caseName = () => METALS[S.case].name;
const braceName = () => METALS[braceMetal()].name;
const stoneDesc = () => (S.bstone >= 0 && S.bezel ? `${STONES[S.stone].name}, bezel ${STONES[S.bstone].name.toLowerCase()}` : STONES[S.stone].name);
const specRows = () => [
  ["Case and bezel", caseName()],
  ["Bracelet", braceName()],
  ["Ice", anyIce() ? iced().join(", ") : "None"],
  ["Stones", anyIce() ? stoneDesc() : "Not applicable"],
  ["Dial", S.dial ? "Iced pavé" : `${DIALS[S.dialc].name}, polished baton markers`],
];
const spec = h("dl", { class: "spec" });
const wristSel = h("select", { name: "wrist", "aria-label": "Wrist size" }, ...[6, 6.5, 7, 7.5, 8, 8.5, 9].map((v) => h("option", { value: v }, `${v.toFixed(1)} in`)));
wristSel.addEventListener("change", () => { S.wrist = parseFloat(wristSel.value); commit(); });
syncers.push(() => (wristSel.value = String(S.wrist)));
const quote = quoteForm(() => `${caseName().toLowerCase()} watch`);

function group(label, container, items, get, onPick) {
  const g = h("div", { class: "grid swatches" });
  radioGroup(g, items, get, (id) => { onPick(id); commit(); });
  if (label) container.append(h("div", { class: "group-label" }, label));
  container.append(g);
  syncers.push(() => g.querySelectorAll(".opt").forEach((b, i) => b.setAttribute("aria-checked", String(get() === items[i].id))));
  return g;
}
function bindToggle(t) { syncers.push(() => t.sync()); return t; }

const steps = [
  {
    title: "Metal",
    value: () => (S.brace >= 0 && S.brace !== S.case ? `${caseName()}, ${braceName().toLowerCase()} bracelet` : caseName()),
    render(body) {
      group("Case and bezel", body, METALS.map((m, i) => ({ id: i, node: swatch(m) })), () => S.case, (i) => { S.case = i; });
      const t = bindToggle(toggle("Match bracelet to case", "Turn off for a two-tone watch", () => S.brace < 0, (on) => { S.brace = on ? -1 : S.case; }));
      t.addEventListener("click", () => { blk.hidden = S.brace < 0; commit(); });
      body.append(t);
      const blk = h("div", { hidden: S.brace < 0 }); body.append(blk);
      group("Bracelet", blk, METALS.map((m, i) => ({ id: i, node: swatch(m) })), () => braceMetal(), (i) => { S.brace = i; });
    },
  },
  {
    title: "Ice",
    value: () => (anyIce() ? iced().join(", ") : "None"),
    render(body) {
      body.append(h("p", { class: "note" }, "Pick a ready set, or switch each part on and off. You can also tap a part of the watch."));
      const g = h("div", { class: "grid chips" }); body.append(g);
      const items = SETS.map((s, i) => ({ id: i, node: h("button", { class: "opt set" }, h("b", {}, s.name), h("span", {}, s.sub)) }));
      radioGroup(g, items, () => SETS.findIndex((s) => PARTS.every(([k]) => !!s.v[k] === !!S[k])), (i) => { Object.assign(S, SETS[i].v); commit(); });
      syncers.push(() => g.querySelectorAll(".opt").forEach((b, i) => b.setAttribute("aria-checked", String(PARTS.every(([k]) => !!SETS[i].v[k] === !!S[k])))));
      for (const [k, n] of PARTS) body.append(bindToggle(toggle(n, null, () => !!S[k], (on) => { S[k] = on ? 1 : 0; commit(); })));
    },
  },
  {
    title: "Stones",
    skip: () => !anyIce() && "No ice",
    value: stoneDesc,
    render(body) {
      group("All iced parts", body, STONES.map((m, i) => ({ id: i, node: swatch(m, true) })), () => S.stone, (i) => { S.stone = i; });
      const t = bindToggle(toggle("Different stones on the bezel", "A contrast ring around the dial", () => S.bstone >= 0, (on) => { S.bstone = on ? (S.stone + 1) % STONES.length : -1; blk.hidden = !on; }));
      t.addEventListener("click", () => { blk.hidden = S.bstone < 0; commit(); });
      body.append(t);
      const blk = h("div", { hidden: S.bstone < 0 }); body.append(blk);
      group("Bezel stones", blk, STONES.map((m, i) => ({ id: i, node: swatch(m, true) })), () => (S.bstone < 0 ? S.stone : S.bstone), (i) => { S.bstone = i; });
    },
  },
  {
    title: "Dial",
    skip: () => S.dial && "Iced",
    value: () => DIALS[S.dialc].name,
    render(body) {
      body.append(h("p", { class: "note" }, "Dial color applies when the dial is not iced."));
      group(null, body, DIALS.map((m, i) => ({ id: i, node: swatch(m) })), () => S.dialc, (i) => { S.dialc = i; });
    },
  },
  {
    title: "Summary",
    last: true,
    value: () => "",
    render(body) { body.append(spec, h("label", { class: "field" }, h("span", {}, "Wrist size"), wristSel), quote); },
  },
];
const stepper = createStepper(document.getElementById("steps"), steps, { onOpen: (i) => { if (i === 4) quote.reset(); } });
commit();
stepper.open(0);

// the Dial step is reachable once the dial is not iced: offer it from the Ice step too
createWatch(cv, {
  onInteract: () => ui.hideHint(),
  onPick: (part) => {
    if (part === "case" || !part) { ui.toast("Tap the bezel, dial or bracelet to ice it"); return; }
    S[part] = S[part] ? 0 : 1; commit();
    ui.toast(`${PARTS.find(([k]) => k === part)[1]} ${S[part] ? "iced" : "plain"}`);
  },
}).then((a) => { api = a; push(); window.__watch = { api, S }; cv.classList.add("on"); }).catch((e) => console.error("watch", e));
