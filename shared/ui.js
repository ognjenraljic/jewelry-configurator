// Shared UI helpers: tiny DOM builder, URL-hash state, accordion stepper, option widgets, quote form.

export const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "html") el.innerHTML = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
  return el;
};

// ---- hash state: #m=3&band=0&gem=1 (integers only)
export const hashState = {
  read(defaults, limits = {}) {
    const out = { ...defaults };
    new URLSearchParams(location.hash.slice(1)).forEach((v, k) => {
      if (!(k in defaults)) return;
      const n = parseInt(v, 10); if (Number.isNaN(n)) return;
      const [lo, hi] = limits[k] || [-1, 99];
      if (n >= lo && n <= hi) out[k] = n;
    });
    return out;
  },
  write(state) {
    const s = Object.entries(state).map(([k, v]) => `${k}=${v}`).join("&");
    history.replaceState(null, "", "#" + s);
  },
};

const CHECK = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5l3 3 6-7"/></svg>';

// steps: [{ title, render(body), value(): string, skip?(): bool|string, last?: bool }]
export function createStepper(root, steps, { onOpen } = {}) {
  let openIdx = -1;
  const visited = new Set();
  const els = steps.map((s, i) => {
    const num = h("span", { class: "step-num", html: `<span>${i + 1}</span>${CHECK}` });
    const val = h("span", { class: "step-val" });
    const head = h("button", { class: "step-head", type: "button", "aria-expanded": "false", onclick: () => open(i) }, num, h("span", { class: "step-title" }, s.title), val);
    const inner = h("div", { class: "step-inner" });
    const body = h("div", { class: "step-body" }, h("div", { class: "step-clip" }, inner));
    const el = h("section", { class: "step", "data-state": "todo" }, head, body);
    s.render(inner);
    if (!s.last) inner.append(h("button", { class: "btn", type: "button", onclick: () => next(i) }, "Continue"));
    root.append(el);
    return { el, head, val, inner };
  });
  const skipped = (i) => (steps[i].skip && steps[i].skip()) || false;
  function next(i) {
    visited.add(i);
    let j = i + 1; while (j < steps.length && skipped(j)) { visited.add(j); j++; }
    open(Math.min(j, steps.length - 1), true);
  }
  function open(i, scroll) {
    if (skipped(i)) return;
    if (openIdx >= 0) visited.add(openIdx);
    openIdx = i; refresh();
    onOpen && onOpen(i);
    if (scroll) setTimeout(() => els[i].el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }), 60);
  }
  function refresh() {
    if (openIdx >= 0 && skipped(openIdx)) { visited.add(openIdx); openIdx = -1; }
    steps.forEach((s, i) => {
      const e = els[i], sk = skipped(i);
      const state = i === openIdx ? "open" : sk ? "skip" : visited.has(i) ? "done" : "todo";
      e.el.dataset.state = state;
      e.head.setAttribute("aria-expanded", String(state === "open"));
      e.head.disabled = sk;
      e.val.textContent = sk ? (typeof sk === "string" ? sk : steps[i].skipText || "") : s.value ? s.value() : "";
    });
  }
  return { open, refresh, next, els, current: () => openIdx };
}

// radio-like group of buttons. items: [{ id, node }], returns { set(id) }
export function radioGroup(container, items, get, onPick) {
  const btns = items.map((it) => {
    const b = it.node; b.setAttribute("role", "radio"); b.type = "button";
    b.addEventListener("click", () => { onPick(it.id); sync(); });
    container.append(b); return [it.id, b];
  });
  const sync = () => btns.forEach(([id, b]) => b.setAttribute("aria-checked", String(get() === id)));
  sync();
  container.setAttribute("role", "radiogroup");
  return { sync };
}

export function toggle(label, sub, get, onChange) {
  const b = h("button", { class: "toggle", type: "button", role: "switch", "aria-checked": String(get()) }, h("span", {}, label, sub ? h("small", {}, sub) : null), h("span", { class: "tog" }));
  b.addEventListener("click", () => { onChange(!get()); b.setAttribute("aria-checked", String(get())); });
  b.sync = () => b.setAttribute("aria-checked", String(get()));
  return b;
}

// ---- quote request form (demo: nothing is sent)
export function quoteForm(getSummary) {
  const mk = (label, name, type = "text", extra = {}) => {
    const input = type === "textarea" ? h("textarea", { name, rows: 3, ...extra }) : h("input", { name, type, autocomplete: extra.autocomplete, ...extra });
    const err = h("p", { class: "err" }, "");
    const wrap = h("label", { class: "field" }, h("span", {}, label), input, err);
    return { wrap, input, err };
  };
  const name = mk("Full name", "name", "text", { autocomplete: "name" });
  const email = mk("Email", "email", "email", { autocomplete: "email" });
  const phone = mk("Phone", "phone", "tel", { autocomplete: "tel" });
  const note = mk("Note (optional)", "note", "textarea");
  const thanks = h("div", { class: "thanks", hidden: true, role: "status" });
  const form = h("form", { class: "quote", novalidate: true });
  const setErr = (f, msg) => { f.wrap.classList.toggle("bad", !!msg); f.err.textContent = msg || ""; };
  form.append(h("div", { class: "group-label" }, "Request a quote"), name.wrap, h("div", { class: "fields2" }, email.wrap, phone.wrap), note.wrap,
    h("button", { class: "btn", type: "submit" }, "Request a quote"), h("p", { class: "demo" }, "Demo, nothing is sent."));
  [name, email, phone].forEach((f) => f.input.addEventListener("input", () => setErr(f, "")));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    let ok = true;
    const n = name.input.value.trim(), m = email.input.value.trim(), p = phone.input.value.trim();
    if (n.length < 2) { setErr(name, "Please enter your name."); ok = false; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m)) { setErr(email, "Please enter a valid email address."); ok = false; }
    if (p && p.replace(/\D/g, "").length < 7) { setErr(phone, "Please enter a valid phone number or leave it empty."); ok = false; }
    if (!ok) { form.querySelector(".bad input")?.focus(); return; }
    thanks.replaceChildren(h("h3", {}, `Thank you, ${n.split(" ")[0]}.`), h("p", {}, `Your request for the ${getSummary()} was received. ${window.__brand ? `This is how your request would look at ${window.__brand}.` : "A Northline advisor will be in touch within one business day."}`), h("p", { class: "demo" }, "Demo, nothing is sent."));
    thanks.hidden = false; form.hidden = true; thanks.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });
  const root = h("div", {}, form, thanks);
  root.reset = () => { form.hidden = false; thanks.hidden = true; };
  return root;
}

export function sceneHelpers(scene) {
  const hint = scene.querySelector(".scene-hint"), toast = scene.querySelector(".toast"), bar = scene.querySelector(".progress");
  let tt = 0;
  return {
    hideHint() { hint && hint.classList.add("gone"); },
    toast(msg) { if (!toast) return; toast.textContent = msg; toast.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove("show"), 1600); },
    progress(p) { if (!bar) return; bar.classList.remove("done"); bar.firstElementChild.style.width = Math.round(p * 100) + "%"; if (p >= 1) bar.classList.add("done"); },
  };
}
