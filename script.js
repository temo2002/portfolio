"use strict";

const $ = (id) => document.getElementById(id);
const LANG = document.documentElement.lang === "en" ? "en" : "no";
const ROOT = document.documentElement.dataset.root || "";
const STR = {
  no: { today: "i dag", now: "nå", to: "til", before: "før", go: "Les mer om dette", close: "Lukk", groups: { work: "Jobb", school: "Skole", hobby: "Hobby og verv", life: "Skole og fritid", project: "Prosjekter" } },
  en: { today: "present", now: "now", to: "to", before: "before", go: "Read more about this", close: "Close", groups: { work: "Work", school: "School", hobby: "Hobby and roles", life: "School and free time", project: "Projects" } },
}[LANG];

// ---------- Små automatikker ----------
$("year").textContent = new Date().getFullYear();

const burger = $("burger"), menu = $("menu");
burger.addEventListener("click", () => {
  const open = menu.classList.toggle("open");
  burger.setAttribute("aria-expanded", open);
});
menu.addEventListener("click", (e) => { if (e.target.tagName === "A") { menu.classList.remove("open"); burger.setAttribute("aria-expanded", false); } });

// ---------- Hvor på siden er vi ----------
// Linjen under menyen viser hvor langt man har rullet, og menyvalget for delen man er i blir markert.
const spots = [...menu.querySelectorAll('a[href^="#"]')].map((a) => ({ a, sec: $(a.hash.slice(1)) })).filter((s) => s.sec);
let spot = null, spotWait = 0;
// Streken under menyvalget glir fra det ene til det andre
function moveMark(to, jump) {
  const m = $("navMark");
  m.style.opacity = to ? 1 : 0;
  if (!to) return;
  if (jump) m.style.transition = "opacity .25s"; // første gang: ton inn på riktig plass
  m.style.width = to.a.offsetWidth + "px";
  m.style.transform = `translateX(${to.a.offsetLeft}px)`;
  if (jump) { m.offsetWidth; m.style.transition = ""; }
}
function markSpot() {
  spotWait = 0;
  const max = document.documentElement.scrollHeight - innerHeight, at = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
  $("progress").style.transform = `scaleX(${at})`;
  const line = innerHeight * 0.4;
  const now = scrollY >= max - 2 && max > 0 ? spots[spots.length - 1] : spots.filter((s) => s.sec.getBoundingClientRect().top <= line).pop() || null;
  if (now === spot) return;
  moveMark(now, !spot);
  if (spot) spot.a.removeAttribute("aria-current");
  if (now) now.a.setAttribute("aria-current", "true");
  $("navNow").textContent = now ? now.a.textContent : "";
  spot = now;
}
const queueSpot = () => { if (!spotWait) spotWait = requestAnimationFrame(markSpot); };
addEventListener("scroll", queueSpot, { passive: true });
addEventListener("resize", () => { queueSpot(); moveMark(spot, true); });
document.fonts.ready.then(() => moveMark(spot, true));
new ResizeObserver(queueSpot).observe(document.body); // høyden endres når bilder og tidslinje lastes
markSpot();

// ---------- Tidslinje ----------
// Oversikt øverst, et utsnitt man kan dra under, og en boks med detaljer når man trykker på noe.
const EARLY = 2018; // årene før dette deler én kolonne
const ROW_H = 38, BOX_PAD = 28, GAP = 4, GROUP_PAD = 14;
const TL = {
  no: { all: "Alle", ongoing: "Pågående", project: "Prosjekter", krets: "Elektronikk", kode: "Innebygd kode", fpga: "FPGA", signal: "Signalbehandling", count: (n) => `${n} innslag`, open: "Åpne prosjektdypdykk", read: "Les mer", pin: "Klikk på feltet for å holde boksen åpen", kind: { work: "Jobb", school: "Skole", hobby: "Hobby og verv" }, one: "Prosjekt",
    series: { dp: ["12 designprosjekter", "DP1 til DP12", "Individuelle prosjekter i IELS2021, IELS2022 og IELS2023, fra analoge filtre til digital signalbehandling på mikrokontroller."], vhdl: ["5 VHDL-øvinger", "VHDL-øvinger", "Individuelle øvinger i IELS3012, simulert og kjørt på FPGA-kortet DE10-Lite."] } },
  en: { all: "All", ongoing: "Ongoing", project: "Projects", krets: "Electronics", kode: "Embedded code", fpga: "FPGA", signal: "Signal processing", count: (n) => `${n} entries`, open: "Open the full project", read: "Read more", pin: "Click the entry to keep this open", kind: { work: "Work", school: "School", hobby: "Hobby and roles" }, one: "Project",
    series: { dp: ["12 design projects", "DP1 to DP12", "Individual projects in IELS2021, IELS2022 and IELS2023, from analogue filters to digital signal processing on a microcontroller."], vhdl: ["5 VHDL exercises", "VHDL exercises", "Individual exercises in IELS3012, simulated and run on the DE10-Lite FPGA board."] } },
}[LANG];
const GROUPS = [
  { id: "work", test: (e) => e.category === "work" },
  { id: "life", test: (e) => !e.isProject },
  { id: "project", test: () => true },
];
const FILTERS = [
  { id: "all", name: TL.all, test: () => true, fold: true },
  { id: "work", name: STR.groups.work, test: (e) => e.category === "work" },
  { id: "school", name: STR.groups.school, test: (e) => e.category === "school", fold: true },
  { id: "hobby", name: STR.groups.hobby, test: (e) => e.category === "hobby" },
  { id: "project", name: TL.project, test: (e) => e.isProject && e.category !== "work" },
  ...["krets", "kode", "fpga", "signal"].map((id) => ({ id, name: TL[id], topic: true, test: (e) => (e.types || []).includes(id) })),
];
const nowYear = () => { const d = new Date(); return d.getFullYear() + (d.getMonth() + (d.getDate() - 1) / new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()) / 12; };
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
const fmtDate = (e, to = STR.to) => (!e.end || e.end === e.start ? fmtPart(e.start) : `${fmtPart(e.start)} ${to} ${fmtPart(e.end)}`);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pageUrl = (e) => e.projectPage + ".html";

function normalize(raw) {
  const start = toYear(raw.start), end = Math.max(start, raw.status === "ongoing" ? nowYear() : raw.end ? toYear(raw.end) : start); // pågående går alltid fram til nå
  return { ...raw, startVal: start, endVal: end };
}

async function loadEntries() {
  const manifest = await (await fetch(ROOT + "projects_data/manifest.json", { cache: "no-cache" })).json();
  const loaded = await Promise.all(manifest.map(async (f) => {
    try { return normalize(await (await fetch(ROOT + "projects_data/" + f, { cache: "no-cache" })).json()); }
    catch (err) { console.warn("Hoppet over", f, err); return null; }
  }));
  return byDate(loaded.filter(Boolean));
}
const byDate = (list) => list.sort((a, b) => a.startVal - b.startVal || b.endVal - a.endVal);

// Små øvinger i samme serie samles i ett felt, så de ikke drukner resten
function foldSeries(entries) {
  const out = entries.filter((e) => !TL.series[e.series]);
  Object.entries(TL.series).forEach(([id, [label, title, text]]) => {
    const members = entries.filter((e) => e.series === id);
    if (!members.length) return;
    const last = members.reduce((a, b) => (b.startVal > a.startVal ? b : a));
    out.push({ ...normalize({ start: byDate(members)[0].start, end: last.start, category: "school", isProject: true, label, title, shortDescription: text }), endVal: last.startVal + 1 / 12, members: id === "dp" ? members.sort((a, b) => a.title.localeCompare(b.title, "nb", { numeric: true })) : members });
  });
  return byDate(out);
}

// Fra årstall til piksler og tilbake. Årene med mest innhold får mest plass.
function makeScale(minYear, lastYear, view, wide) {
  const busy = Math.max(view * 0.36, 280) * (wide ? 1.45 : 1);
  const cols = [];
  if (minYear < EARLY) cols.push({ from: minYear, to: EARLY, px: 420, label: STR.before + " " + EARLY });
  for (let y = Math.max(EARLY, minYear); y <= lastYear; y++) cols.push({ from: y, to: y + 1, px: y >= 2025 ? busy : y === 2024 ? Math.max(view * 0.19, 170) : 140, label: String(y) });
  // Det siste året tegnes bare fram til i dag, med litt luft etter
  let at = 0;
  cols.forEach((c) => { c.x = at; at += c.px; });
  const conv = (v) => { const c = cols.find((k) => v < k.to) || cols[cols.length - 1]; return c.x + ((v - c.from) / (c.to - c.from)) * c.px; };
  const width = Math.max(conv(nowYear()) + 90, view);
  const inv = (px) => { const c = cols.find((k) => px < k.x + k.px) || cols[cols.length - 1]; return c.from + ((px - c.x) / c.px) * (c.to - c.from); };
  return { cols, x: conv, year: inv, width };
}

const measure = document.createElement("canvas").getContext("2d");
const textWidth = (t) => Math.ceil(measure.measureText(t).width) + 2;
const scroller = $("tlScroll"), map = $("tlMap");
let allEntries = [], filter = FILTERS[0], scale = null;

function renderTimeline(keep) {
  const inner = $("tlInner"), view = scroller.clientWidth, now = nowYear();
  const centre = keep && scale ? scale.year(scroller.scrollLeft + view / 2) : null;
  const shown = allEntries.filter(filter.test);
  const entries = filter.fold ? foldSeries(shown) : shown;
  const minYear = Math.floor(allEntries[0].startVal);
  scale = makeScale(minYear, Math.floor(now), view, !filter.fold && filter.id !== "work" && filter.id !== "hobby");
  const { cols, x } = scale;
  measure.font = '500 14px "Schibsted Grotesk", sans-serif';
  // Samme regel for alle: navnet står inni boksen, og boksen er minst så bred som navnet
  entries.forEach((e) => {
    e.name = loc(e, "label") || loc(e, "title");
    e.x = x(e.startVal);
    e.w = Math.max(x(e.endVal) - e.x, textWidth(e.name) + BOX_PAD);
    e.right = e.x + e.w;
  });
  const width = scale.width = Math.max(scale.width, ...entries.map((e) => e.right + 8));
  inner.style.width = width + "px";
  inner.innerHTML = `<div class="tl-axis">${cols.map((c) => `<span style="left:${c.x}px">${c.label}</span>`).join("")}<span class="now" style="left:${Math.max(x(now), cols[cols.length - 1].x + 46)}px">${STR.now}</span></div>
    <div class="tl-guides">${cols.slice(1).map((c) => `<i style="left:${c.x}px"></i>`).join("")}</div>`;
  const labels = $("tlLabels");
  labels.innerHTML = "";

  const rest = new Set(entries);
  GROUPS.forEach((g) => {
    const items = [...rest].filter(g.test);
    items.forEach((e) => rest.delete(e));
    if (!items.length) return;
    const rows = [];
    items.forEach((e) => {
      let r = rows.findIndex((taken) => taken.every((o) => o.right + GAP <= e.x || e.right + GAP <= o.x));
      if (r < 0) r = rows.push([]) - 1;
      rows[r].push(e); e.row = r;
    });
    const h = rows.length * ROW_H;
    const sec = document.createElement("section");
    sec.className = "tl-group";
    sec.innerHTML = `<h3>${STR.groups[g.id]}</h3><div class="tl-rows" style="height:${h}px"></div>`;
    items.forEach((e) => sec.lastChild.appendChild((e.el = entryEl(e))));
    inner.appendChild(sec);
    const lab = document.createElement("div");
    lab.style.height = h + GROUP_PAD * 2 + "px";
    lab.textContent = STR.groups[g.id];
    labels.appendChild(lab);
  });
  $("tlCount").textContent = TL.count(shown.length);

  const lane = { work: 0, school: 1, hobby: 2 };
  map.innerHTML = shown.map((e) => {
    const a = (x(e.startVal) / width) * 100, b = (x(e.endVal) / width) * 100;
    return `<i class="cat-${e.category}" style="left:${a}%;width:${b - a}%;top:${8 + lane[e.category] * 9}px"></i>`;
  }).join("") + `<b id="tlWin"></b>`;
  scroller.scrollLeft = centre === null ? width : x(centre) - view / 2;
  syncMap();
}

function syncMap() {
  const view = scroller.clientWidth, left = scroller.scrollLeft, w = scale.width, win = $("tlWin");
  win.style.left = (left / w) * 100 + "%";
  win.style.width = (view / w) * 100 + "%";
  const from = Math.floor(scale.year(left)), to = Math.min(Math.floor(scale.year(left + view)), new Date().getFullYear());
  $("tlRange").textContent = from === to ? from : `${from} – ${to}`;
  map.setAttribute("aria-valuenow", Math.round((left / Math.max(1, w - view)) * 100));
  map.setAttribute("aria-valuetext", $("tlRange").textContent);
}

function entryEl(e) {
  const el = document.createElement(e.projectPage ? "a" : "button");
  if (e.projectPage) el.href = pageUrl(e); else el.type = "button";
  el.draggable = false;
  el.className = `entry cat-${e.category}`;
  el.style.cssText = `left:${e.x}px;top:${e.row * ROW_H}px;width:${e.w}px`;
  el.innerHTML = `<span class="name">${esc(e.name)}</span>`;
  el.setAttribute("aria-label", `${e.name}, ${fmtDate(e)}`);
  el.setAttribute("aria-haspopup", "dialog");
  el.addEventListener("click", (ev) => {
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return; // la nettleseren åpne ny fane
    ev.preventDefault(); ev.stopPropagation();
    showTip(e, el);
  });
  // Mus over viser boksen. Trykk holder den åpen.
  el.addEventListener("pointerenter", (ev) => {
    if (ev.pointerType !== "mouse" || drag || (tipFrom && !tipHover)) return;
    mouse = [ev.clientX, ev.clientY];
    clearTimeout(tipWait);
    if (tipFrom !== el) tipWait = setTimeout(() => showTip(e, el, true), 120);
  });
  el.addEventListener("pointerleave", leaveTip);
  return el;
}

// Detaljboksen: ved siden av feltet på PC, som et ark nederst på små skjermer
const tip = $("tip");
let tipFrom = null, tipAt = [0, 0], tipHover = false, tipWait = 0, tipGone = 0, mouse = [0, 0];
const movedAway = () => Math.abs(scrollY - tipAt[0]) + Math.abs(scroller.scrollLeft - tipAt[1]) > 60;
function showTip(e, el, hover = false) {
  if (tipFrom === el && tipHover) { // fra mus over til fast åpen
    tipHover = false;
    follow(false);
    clearTimeout(tipWait);
    el.classList.add("on");
    tip.focus({ preventScroll: true });
    return;
  }
  if (tipFrom === el) { hideTip(); return; }
  const glide = hover && tipFrom; // fra ett felt rett til et annet: gli videre i stedet for å tone inn på nytt
  hideTip();
  clearTimeout(tipGone);
  const tags = loc(e, "tags") || [];
  tipHover = hover;
  tip.className = `tip cat-${e.category}${glide ? "" : " in"}`;
  tip.setAttribute("aria-label", loc(e, "title"));
  tip.innerHTML = `${e.thumb ? `<img src="${ROOT}${esc(e.thumb)}" alt="">` : ""}<div class="tip-in">
    <span class="tip-kind"><i></i>${TL.kind[e.category]}${e.isProject ? " · " + TL.one : ""}</span>
    <strong class="tt-title">${esc(loc(e, "title"))}</strong>
    <span class="tt-date">${fmtDate(e, "→")}</span>
    <p>${esc(loc(e, "shortDescription"))}</p>
    ${e.end === "present" || e.status === "ongoing" ? `<span class="tip-now">${TL.ongoing}</span>` : ""}
    ${tags.length ? `<span class="tip-tags">${tags.map((t) => `<i>${esc(t)}</i>`).join("")}</span>` : ""}
    ${e.members ? `<ul class="tip-list">${e.members.map((m) => `<li><a href="${pageUrl(m)}">${esc(loc(m, "title").replace(/^IELS3012 /, ""))}</a></li>`).join("")}</ul>` : ""}
    ${e.projectPage ? `<a class="tip-go" href="${pageUrl(e)}"><span aria-hidden="true">↗</span> ${e.isProject ? TL.open : TL.read}</a>` : ""}
    ${e.projectPage || e.members ? `<span class="tip-pin">${TL.pin}</span>` : ""}</div>
    <button type="button" class="tip-close" aria-label="${STR.close}">×</button>`;
  tip.hidden = false;
  tip.querySelector(".tip-close").addEventListener("click", () => { hideTip(); el.focus({ preventScroll: true }); });
  el.classList.add(hover ? "hot" : "on");
  tipFrom = el;
  tipAt = [scrollY, scroller.scrollLeft];
  if (hover) {
    if (!glide) tipPos = null;
    follow(true);
    cancelAnimationFrame(followFrame);
    glideTip();
    return;
  }
  tip.style.left = tip.style.top = "";
  if (innerWidth >= 700) {
    const r = el.getBoundingClientRect(), s = scroller.getBoundingClientRect(), t = tip.getBoundingClientRect();
    const seenL = Math.max(r.left, s.left), seenR = Math.min(r.right, s.right), W = document.documentElement.clientWidth;
    let left = seenR + 12;
    if (left + t.width > W - 12) left = seenL - t.width - 12;
    let top = r.top - 40;
    if (left < 12) { left = Math.min(Math.max(12, seenL), W - t.width - 12); top = r.top > t.height + 76 ? r.top - t.height - 8 : r.bottom + 8; }
    tip.style.left = left + "px";
    tip.style.top = Math.max(68, Math.min(top, innerHeight - t.height - 12)) + "px";
  }
  tip.focus({ preventScroll: true });
}

// Boksen glir etter musa, ved siden av den, og bytter side når det ikke er plass
const calm = matchMedia("(prefers-reduced-motion: reduce)");
let tipPos = null, tipLeft = false, turn = 0, following = false, followFrame = 0;
function follow(on) {
  if (on !== undefined) { following = on; tip.classList.toggle("follow", on); }
  if (following && !followFrame) followFrame = requestAnimationFrame(glideTip);
}
function glideTip() {
  followFrame = 0;
  if (!following || !tipFrom) return;
  const W = document.documentElement.clientWidth, w = tip.offsetWidth, h = tip.offsetHeight, [mx, my] = mouse;
  const fitsR = mx + 22 + w <= W - 12, fitsL = mx - 22 - w >= 12;
  if (!tipPos) { tipLeft = !fitsR; turn = mx; }
  // Går musa mot boksen, flytter boksen seg til den andre siden, så den ikke dekker feltet man er på vei til
  turn = tipLeft ? Math.max(turn, mx) : Math.min(turn, mx);
  const towards = Math.abs(mx - turn) > 60;
  if (tipLeft ? fitsR && (towards || !fitsL) : fitsL && (towards || !fitsR)) { tipLeft = !tipLeft; turn = mx; }
  const to = [Math.max(12, tipLeft ? mx - 22 - w : mx + 22), Math.max(68, Math.min(my - 44, innerHeight - h - 12))];
  const k = !tipPos || calm.matches ? 1 : 0.2;
  tipPos = tipPos ? tipPos.map((v, i) => v + (to[i] - v) * k) : to;
  if (Math.hypot(to[0] - tipPos[0], to[1] - tipPos[1]) < 0.5) tipPos = to; else followFrame = requestAnimationFrame(glideTip);
  tip.style.left = tipPos[0] + "px";
  tip.style.top = tipPos[1] + "px";
}
function hideTip() {
  clearTimeout(tipWait);
  tipHover = false;
  follow(false);
  if (tipFrom) {
    tipFrom.classList.remove("on", "hot");
    tip.classList.remove("in");
    tip.classList.add("out");
    clearTimeout(tipGone);
    tipGone = setTimeout(() => { tip.hidden = true; }, 140);
  }
  tipFrom = null;
}
// Så lenge boksen bare vises med musa, slipper den musa gjennom (.follow i CSS). Trykk på feltet for å bruke lenkene i den.
const leaveTip = () => { clearTimeout(tipWait); if (tipHover) tipWait = setTimeout(hideTip, 180); };
document.addEventListener("pointermove", (ev) => { if (tipHover) { mouse = [ev.clientX, ev.clientY]; follow(); } }, { passive: true });
document.addEventListener("click", (ev) => { if (tipFrom && !tip.contains(ev.target)) hideTip(); });
document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && tipFrom) { const el = tipFrom; hideTip(); el.focus({ preventScroll: true }); } });
addEventListener("scroll", () => { if (innerWidth >= 700 && movedAway()) hideTip(); }, { passive: true });

scroller.addEventListener("scroll", () => { if (scale) { syncMap(); if (innerWidth >= 700 && movedAway()) hideTip(); } }, { passive: true });

// Dra i tidslinjen med mus. Berøring bruker vanlig sveip.
let drag = null, dragged = false;
scroller.addEventListener("pointerdown", (ev) => { dragged = false; if (ev.pointerType === "mouse" && ev.button === 0) drag = { x: ev.clientX, left: scroller.scrollLeft }; });
addEventListener("pointermove", (ev) => {
  if (!drag) return;
  if (Math.abs(ev.clientX - drag.x) > 4) { if (!dragged) hideTip(); dragged = true; scroller.classList.add("dragging"); }
  if (dragged) scroller.scrollLeft = drag.left - (ev.clientX - drag.x);
});
addEventListener("pointerup", () => { drag = null; scroller.classList.remove("dragging"); });
scroller.addEventListener("click", (ev) => { if (dragged) { ev.preventDefault(); ev.stopPropagation(); dragged = false; } }, true);

// Oversikten: trykk eller dra for å flytte utsnittet
const moveTo = (ev) => { const r = map.getBoundingClientRect(); scroller.scrollLeft = ((ev.clientX - r.left - mapGrip) / r.width) * scale.width; };
let mapGrip = null;
map.addEventListener("pointerdown", (ev) => {
  const w = $("tlWin").getBoundingClientRect();
  mapGrip = ev.clientX >= w.left && ev.clientX <= w.right ? ev.clientX - w.left : w.width / 2;
  map.setPointerCapture(ev.pointerId);
  moveTo(ev);
});
map.addEventListener("pointermove", (ev) => { if (mapGrip !== null) moveTo(ev); });
["pointerup", "pointercancel"].forEach((t) => map.addEventListener(t, () => { mapGrip = null; }));
map.addEventListener("keydown", (ev) => {
  const step = { ArrowLeft: -120, ArrowRight: 120, PageUp: -500, PageDown: 500, Home: -1e6, End: 1e6 }[ev.key];
  if (step) { ev.preventDefault(); scroller.scrollLeft += step; }
});

$("tlFilters").innerHTML = FILTERS.map((f) => `<button type="button" data-id="${f.id}" aria-pressed="${f === filter}"${f.topic ? ' class="topic"' : ""}>${["work", "school", "hobby"].includes(f.id) ? `<i class="cat-${f.id}"></i>` : ""}${f.name}</button>`).join("");
$("tlFilters").addEventListener("click", (ev) => {
  const b = ev.target.closest("button");
  if (!b) return;
  filter = FILTERS.find((f) => f.id === b.dataset.id);
  $("tlFilters").querySelectorAll("button").forEach((o) => o.setAttribute("aria-pressed", o === b));
  hideTip();
  renderTimeline();
});

Promise.all([loadEntries(), document.fonts.load('500 14px "Schibsted Grotesk"').catch(() => {})]).then(([entries]) => {
  if (!entries.length) throw new Error("ingen oppføringer");
  allEntries = entries;
  renderTimeline();
  let last = scroller.clientWidth;
  new ResizeObserver(() => {
    const w = scroller.clientWidth;
    if (w !== last) { last = w; hideTip(); renderTimeline(true); }
  }).observe(scroller);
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
