"use strict";

const $ = (id) => document.getElementById(id);
const LANG = document.documentElement.lang === "en" ? "en" : "no";
const ROOT = document.documentElement.dataset.root || "";
const STR = {
  no: { today: "i dag", now: "nå", to: "til", before: "før", go: "Les mer om dette", close: "Lukk", groups: { work: "Jobb", school: "Skole", hobby: "Hobby og verv", project: "Prosjekter" } },
  en: { today: "present", now: "now", to: "to", before: "before", go: "Read more about this", close: "Close", groups: { work: "Work", school: "School", hobby: "Hobby and roles", project: "Projects" } },
}[LANG];

// ---------- Små automatikker ----------
$("year").textContent = new Date().getFullYear();

const burger = $("burger"), menu = $("menu");
burger.addEventListener("click", () => {
  const open = menu.classList.toggle("open");
  burger.setAttribute("aria-expanded", open);
});
menu.addEventListener("click", (e) => { if (e.target.tagName === "A") { menu.classList.remove("open"); burger.setAttribute("aria-expanded", false); } });

// ---------- Tidslinje ----------
// Faste grupper nedover, tid bortover. Bredden per år følger hvor mye som skjedde, så alt får plass uten å scrolle på PC.
const EARLY = 2018;                       // årene før dette deler én smal kolonne
const YEAR_WEIGHT = { early: 3.2, quiet: 1, 2024: 1.7, busy: 5.2 }, TAIL = 1.3;
const ROW_H = 30, BAR_PAD = 9, DOT = 11, GAP = 14, MIN_W = 960;
const GROUPS = [
  { id: "work", test: (e) => e.category === "work" },
  { id: "school", test: (e) => e.category === "school" && !e.isProject },
  { id: "hobby", test: (e) => !e.isProject },
  { id: "project", test: () => true },
];
const nowYear = () => { const d = new Date(); return d.getFullYear() + d.getMonth() / 12 + d.getDate() / 365; };
const toYear = (s) => {
  if (s === "present") return nowYear();
  const [y, m] = String(s).split("-").map(Number);
  return y + ((m || 1) - 1) / 12;
};
const loc = (e, k) => (LANG === "en" && e.en && e.en[k]) || e[k];
const fmtPart = (s) => {
  if (s === "present") return STR.today;
  const [y, m] = String(s).split("-").map(Number);
  return m ? new Intl.DateTimeFormat(LANG === "en" ? "en-GB" : "nb-NO", { month: "long", year: "numeric" }).format(new Date(y, m - 1, 1)) : String(y);
};
const fmtDate = (e) => (!e.end || e.end === e.start ? fmtPart(e.start) : `${fmtPart(e.start)} ${STR.to} ${fmtPart(e.end)}`);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pageUrl = (e) => e.projectPage + ".html";
const TOUCH_UI = () => matchMedia("(hover: none)").matches || innerWidth < 700;

function normalize(raw) {
  const start = toYear(raw.start), end = Math.max(start, raw.end ? toYear(raw.end) : start);
  return { ...raw, startVal: start, endVal: end, isRange: end - start >= 0.12 };
}

async function loadEntries() {
  const manifest = await (await fetch(ROOT + "projects_data/manifest.json", { cache: "no-cache" })).json();
  const loaded = await Promise.all(manifest.map(async (f) => {
    try { return normalize(await (await fetch(ROOT + "projects_data/" + f, { cache: "no-cache" })).json()); }
    catch (err) { console.warn("Hoppet over", f, err); return null; }
  }));
  return loaded.filter(Boolean).sort((a, b) => a.startVal - b.startVal || b.endVal - a.endVal);
}

// Lager funksjonen fra årstall til piksler
function makeScale(minYear, lastYear, width) {
  const cols = [];
  if (minYear < EARLY) cols.push({ from: minYear, to: EARLY, w: YEAR_WEIGHT.early, label: STR.before + " " + EARLY });
  for (let y = Math.max(EARLY, minYear); y <= lastYear; y++) {
    cols.push({ from: y, to: y + 1, w: YEAR_WEIGHT[y] || (y >= 2025 ? YEAR_WEIGHT.busy : YEAR_WEIGHT.quiet), label: String(y) });
  }
  const unit = width / (cols.reduce((n, c) => n + c.w, 0) + TAIL);
  let x = 0;
  cols.forEach((c) => { c.x = x; c.px = c.w * unit; x += c.px; });
  const end = x;
  return { cols, x: (v) => {
    const c = cols.find((k) => v < k.to);
    return c ? c.x + ((v - c.from) / (c.to - c.from)) * c.px : end;
  } };
}

const measure = document.createElement("canvas").getContext("2d");
const textWidth = (t) => Math.ceil(measure.measureText(t).width) + 2;

function renderTimeline(entries) {
  const wrap = $("tl"), inner = $("tlInner"), narrow = innerWidth <= 900;
  const gutter = narrow ? 0 : 116, width = Math.max(wrap.clientWidth - gutter, MIN_W - gutter);
  const minYear = Math.floor(entries[0].startVal), now = nowYear();
  const { cols, x } = makeScale(minYear, Math.floor(now), width);
  measure.font = '500 14px "Schibsted Grotesk", sans-serif';
  inner.style.width = gutter + width + "px";
  inner.innerHTML = "";

  const axis = document.createElement("div");
  axis.className = "tl-axis";
  axis.innerHTML = cols.map((c) => `<span style="left:${gutter + c.x}px">${c.label}</span>`).join("") + `<span class="now" style="left:${gutter + x(now)}px">${STR.now}</span>`;
  inner.appendChild(axis);
  const guides = document.createElement("div");
  guides.className = "tl-guides";
  guides.innerHTML = cols.slice(1).map((c) => `<i style="left:${gutter + c.x}px"></i>`).join("") + `<i class="now" style="left:${gutter + x(now)}px"></i>`;
  inner.appendChild(guides);

  const rest = new Set(entries);
  GROUPS.forEach((g) => {
    const items = [...rest].filter(g.test);
    items.forEach((e) => rest.delete(e));
    if (!items.length) return;
    const rows = [];
    items.forEach((e) => {
      e.name = loc(e, "label") || loc(e, "title");
      const tw = textWidth(e.name);
      e.x = x(e.startVal);
      e.w = e.isRange ? Math.max(x(e.endVal) - e.x, 14) : DOT;
      e.inside = e.isRange && e.w >= tw + BAR_PAD * 2;
      // Navnet står til venstre for feltet når det ikke er plass på høyre side
      e.flip = !e.inside && e.x + e.w + 7 + tw > width;
      const from = e.flip ? e.x - 7 - tw : e.x;
      const to = e.x + e.w + (e.inside || e.flip ? 0 : 7 + tw);
      let r = rows.findIndex((taken) => taken.every(([a, b]) => b + GAP <= from || to + GAP <= a));
      if (r < 0) r = rows.push([]) - 1;
      rows[r].push([from, to]); e.row = r; e.left = from;
    });
    const sec = document.createElement("section");
    sec.className = "tl-group";
    sec.innerHTML = `<h3>${STR.groups[g.id]}</h3><div class="tl-rows" style="margin-left:${gutter}px;height:${rows.length * ROW_H}px"></div>`;
    items.forEach((e) => sec.lastChild.appendChild(entryEl(e)));
    inner.appendChild(sec);
  });
  if (narrow) wrap.scrollLeft = wrap.scrollWidth;
}

function entryEl(e) {
  const el = document.createElement(e.projectPage ? "a" : "button");
  if (e.projectPage) el.href = pageUrl(e); else el.type = "button";
  el.className = `entry cat-${e.category}` + (e.projectPage ? " has-page" : "") + (e.inside ? " inside" : "") + (e.isRange ? "" : " point") + (e.flip ? " flip" : "");
  el.style.cssText = `left:${e.left}px;top:${e.row * ROW_H}px`;
  el.innerHTML = `<span class="mark" style="width:${e.w}px">${e.inside ? `<span class="name">${esc(e.name)}</span>` : ""}</span>${e.inside ? "" : `<span class="name">${esc(e.name)}</span>`}`;
  el.setAttribute("aria-label", `${e.name}, ${fmtDate(e)}`);
  el.addEventListener("click", (ev) => { if (TOUCH_UI()) { ev.preventDefault(); ev.stopPropagation(); showTip(e, el, true); } });
  el.addEventListener("mouseenter", () => { if (!TOUCH_UI()) showTip(e, el); });
  el.addEventListener("mouseleave", () => { if (!tip.classList.contains("sheet")) hideTip(); });
  el.addEventListener("focus", () => { if (!TOUCH_UI() && el.matches(":focus-visible")) showTip(e, el); });
  el.addEventListener("blur", () => { if (!tip.classList.contains("sheet")) hideTip(); });
  return el;
}

// Detaljboks: ved siden av feltet på PC, som et ark nederst på berøringsskjerm
const tip = $("tip");
function showTip(e, el, pinned = false) {
  const tags = loc(e, "tags") || [];
  tip.innerHTML = `<strong class="tt-title">${esc(loc(e, "title"))}</strong>
    <span class="tt-cat">${fmtDate(e)}</span>
    <p>${esc(loc(e, "shortDescription"))}</p>
    ${tags.length ? `<span class="tip-tags">${tags.map((t) => `<i>${esc(t)}</i>`).join("")}</span>` : ""}
    ${pinned && e.projectPage ? `<a class="tip-go" href="${pageUrl(e)}">${STR.go}</a>` : ""}${pinned ? `<button type="button" class="tip-close" aria-label="${STR.close}">×</button>` : ""}`;
  tip.classList.toggle("sheet", pinned);
  tip.hidden = false;
  tip.style.left = tip.style.top = "";
  if (pinned) { tip.querySelector(".tip-close").addEventListener("click", hideTip); return; }
  const r = el.getBoundingClientRect(), t = tip.getBoundingClientRect();
  const above = r.top - t.height - 8;
  tip.style.left = Math.min(Math.max(12, r.left), document.documentElement.clientWidth - t.width - 12) + "px";
  tip.style.top = (above > 68 ? above : r.bottom + 8) + "px";
}
const hideTip = () => { tip.hidden = true; tip.classList.remove("sheet"); };
document.addEventListener("click", (ev) => { if (!tip.hidden && !tip.contains(ev.target)) hideTip(); });
document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") hideTip(); });
addEventListener("scroll", () => { if (!tip.classList.contains("sheet")) hideTip(); }, { passive: true });

Promise.all([loadEntries(), document.fonts.load('500 14px "Schibsted Grotesk"').catch(() => {})]).then(([entries]) => {
  if (!entries.length) throw new Error("ingen oppføringer");
  const intro = $("tlIntro");
  if (TOUCH_UI()) intro.textContent = intro.dataset.touch;
  renderTimeline(entries);
  let last = $("tl").clientWidth;
  new ResizeObserver(() => {
    const w = $("tl").clientWidth;
    if (w !== last) { last = w; hideTip(); renderTimeline(entries); }
  }).observe($("tl"));
}).catch((err) => { console.error(err); $("tlError").hidden = false; });

// ---------- RC-lavpassfilter (Bode) ----------
if ($("bode")) {
const bode = $("bode"), bctx = bode.getContext("2d");
const rIn = $("r"), cIn = $("c");
const fmt = (v, unit) => {
  const pre = [[1e6, "M"], [1e3, "k"], [1, ""], [1e-3, "m"], [1e-6, "µ"], [1e-9, "n"], [1e-12, "p"]];
  for (const [m, p] of pre) if (v >= m * 0.9995) return `${+(v / m).toPrecision(3)} ${p}${unit}`;
  return `${v} ${unit}`;
};
function drawBode() {
  const R = Math.pow(10, +rIn.value), C = Math.pow(10, +cIn.value);
  const fc = 1 / (2 * Math.PI * R * C);
  $("rOut").textContent = fmt(R, "Ω");
  $("cOut").textContent = fmt(C, "F");
  $("fcOut").textContent = fmt(fc, "Hz");
  const w = bode.width, h = bode.height, L = 52, B = 34, T = 14, Rr = 16;
  const fMin = 1, fMax = 1e6, dbMin = -60, dbMax = 5;
  const X = (f) => L + (Math.log10(f) - Math.log10(fMin)) / (Math.log10(fMax) - Math.log10(fMin)) * (w - L - Rr);
  const Y = (d) => T + (dbMax - d) / (dbMax - dbMin) * (h - T - B);
  bctx.clearRect(0, 0, w, h);
  bctx.font = "12px ui-monospace, monospace"; bctx.fillStyle = "#8d95b8"; bctx.strokeStyle = "#1c2447"; bctx.lineWidth = 1;
  for (let e = 0; e <= 6; e++) {
    const x = X(10 ** e); bctx.beginPath(); bctx.moveTo(x, T); bctx.lineTo(x, h - B); bctx.stroke();
    bctx.fillText(e === 0 ? "1" : e < 3 ? `${10 ** e}` : e < 6 ? `${10 ** (e - 3)}k` : "1M", x - 8, h - 14);
  }
  for (let d = 0; d >= dbMin; d -= 20) {
    const y = Y(d); bctx.beginPath(); bctx.moveTo(L, y); bctx.lineTo(w - Rr, y); bctx.stroke();
    bctx.fillText(`${d} dB`, 4, y + 4);
  }
  bctx.setLineDash([4, 4]); bctx.strokeStyle = "#f2b84b55";
  bctx.beginPath(); bctx.moveTo(L, Y(-3)); bctx.lineTo(w - Rr, Y(-3)); bctx.stroke(); bctx.setLineDash([]);
  bctx.strokeStyle = "#4fd1c5"; bctx.lineWidth = 2.5; bctx.beginPath();
  for (let i = 0; i <= 300; i++) {
    const f = 10 ** ((i / 300) * 6);
    const db = -10 * Math.log10(1 + (f / fc) ** 2);
    const x = X(f), y = Y(Math.max(db, dbMin));
    i ? bctx.lineTo(x, y) : bctx.moveTo(x, y);
  }
  bctx.stroke();
  if (fc >= fMin && fc <= fMax) { bctx.fillStyle = "#f2b84b"; bctx.beginPath(); bctx.arc(X(fc), Y(-3), 6, 0, 7); bctx.fill(); }
}
rIn.oninput = cIn.oninput = drawBode;
drawBode();
}
