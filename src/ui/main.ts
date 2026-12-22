import "@fontsource-variable/familjen-grotesk/wght.css";
import "./style.css";
import { DIET, FOV, INVEST, RANGE, SIZE, SPEED, trait } from "../engine/genome.ts";
import { Chronicle, diets, meanGeneration, traitStats } from "../engine/measure.ts";
import { World } from "../engine/world.ts";
import { decimal, language, number, setLanguage, t, translatePage } from "./i18n.ts";
import { Inspector } from "./inspector.ts";
import { PoolView } from "./pool.ts";
import { DIET_COLORS, POPULATION, Tide, type Chart } from "./tide.ts";

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
/** Passos por segundo à velocidade 1×. */
const PACE = 60;
/** Tempo de cada fotograma que a simulação pode gastar, em ms. */
const BUDGET = 12;

const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const view = new PoolView($<HTMLCanvasElement>("pool"), calm);
const tide = new Tide($<HTMLCanvasElement>("tide"), $("tip"));
const inspector = new Inspector();
const seedInput = $<HTMLInputElement>("seed");

const BODIES = [
  { k: DIET, show: (v: number) => `${Math.round(v * 100)}%` },
  { k: SIZE, show: (v: number) => decimal.format(v) },
  { k: SPEED, show: (v: number) => decimal.format(v) },
  { k: RANGE, show: (v: number) => number.format(Math.round(v)) },
  { k: FOV, show: (v: number) => `${Math.round((v * 180) / Math.PI)}°` },
  { k: INVEST, show: (v: number) => `${Math.round(v * 100)}%` },
].map((b) => {
  const li = document.createElement("li"), name = document.createElement("b"), value = document.createElement("span");
  const track = document.createElement("div"), spread = document.createElement("i"), founder = document.createElement("i");
  track.className = "track"; spread.className = "spread"; founder.className = "founder";
  track.append(spread, founder);
  li.append(name, value, track);
  $("traits").append(li);
  return { ...b, name, value, spread, founder };
});

const census = DIET_COLORS.map((color) => {
  const row = document.createElement("div"), dt = document.createElement("dt"), dd = document.createElement("dd"), dot = document.createElement("i"), name = document.createElement("span");
  dot.style.background = color;
  dt.append(dot, name);
  row.append(dt, dd);
  $("diets").append(row);
  return { name, value: dd };
});

const CHARTS: Chart[] = [...POPULATION, ...BODIES.map((b): Chart => {
  const show = (gene: number): string => b.show(trait(b.k, gene));
  return {
    name: () => t.traits[b.k]!, note: () => t.charts.traitNote,
    spread: { gene: b.k, show },
    tell: (s) => { const v = s.traits[b.k]!; return t.charts.spread(show(v.mean), show(v.low), show(v.high)); },
  };
})];
const chartSelect = $<HTMLSelectElement>("chart");
chartSelect.append(...CHARTS.map((_, n) => new Option("", String(n))));
function showChart(): void { tide.chart = CHARTS[chartSelect.selectedIndex]!; $("chart-note").textContent = tide.chart.note(); }
chartSelect.addEventListener("change", showChart);

interface Pond { world: World; log: Chronicle; founders: number[] }
let world: World, log: Chronicle, founders: number[];
let previous: Pond | null = null;
let running = !calm, speed = 1, owed = 0, last = 0, notesAt = 0, rateAt = 0, rateTick = 0, rate = 0;

function create(seed: string): Pond {
  const w = new World(seed), history = new Chronicle();
  history.record(w);
  return { world: w, log: history, founders: BODIES.map((b) => traitStats(w, b.k).mean) };
}

function enter(pond: Pond): void {
  ({ world, log, founders } = pond);
  BODIES.forEach((b, n) => { b.founder.style.left = `${founders[n]! * 100}%`; });
  owed = 0; rateTick = world.tick; rateAt = performance.now(); rate = 0; notesAt = 0;
  seedInput.value = world.seed;
  showSeedError(false);
  history.replaceState(null, "", `#${encodeURIComponent(world.seed)}`);
  $("ending").hidden = world.count > 0;
  $("back").hidden = !previous;
  closeCreature();
  view.enter(world);
}

function randomSeed(): string {
  const parts = ["ba", "ri", "mo", "lu", "ca", "ne", "to", "vi", "sa", "pe", "do", "ga"];
  return Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) => parts[n % parts.length]).join("");
}

function setRunning(on: boolean): void {
  running = on;
  $("play").textContent = on ? t.play.pause : world.tick ? t.play.resume : t.play.start;
}

function step(): void {
  world.step();
  log.record(world);
  if (world.count) return;
  setRunning(false);
  setNotes(false);
  $("ending-text").textContent = t.ending(number.format(world.tick));
  $("ending").hidden = false;
  $("news").textContent = t.emptied;
  // Só leva o foco se não estiver a ser usado noutro controlo.
  if (document.activeElement === document.body || document.activeElement === $("pool")) $("again").focus();
}

function advance(now: number): void {
  const elapsed = Math.min(100, now - last), stop = performance.now() + BUDGET;
  last = now;
  if (!running) { owed = 0; return; }
  owed = speed ? owed + (elapsed / 1000) * PACE * speed : Infinity;
  while (owed >= 1 && running && performance.now() < stop) { step(); owed--; }
  // O que não coube no fotograma perde-se: abranda em vez de acumular atraso.
  if (owed > 1) owed = 0;
}

function writeNotes(now: number): void {
  diets(world).forEach((n, k) => { census[k]!.value.textContent = number.format(n); });
  if (now - rateAt > 1000) {
    rate = (world.tick - rateTick) / ((now - rateAt) / 1000) / PACE;
    rateAt = now; rateTick = world.tick;
  }
  $("n-creatures").textContent = number.format(world.count);
  $("n-plants").textContent = number.format(world.plants);
  $("n-generation").textContent = decimal.format(meanGeneration(world));
  $("clock").textContent = t.clock(number.format(world.tick), running && rate ? decimal.format(rate) : null);
  BODIES.forEach((b, n) => {
    const s = traitStats(world, b.k);
    b.value.textContent = world.count ? t.change(b.show(trait(b.k, founders[n]!)), b.show(trait(b.k, s.mean))) : "";
    b.spread.style.left = `${s.low * 100}%`;
    b.spread.style.width = `${(s.high - s.low) * 100}%`;
  });
}

function frame(now: number): void {
  advance(now);
  view.draw(world);
  if (now - notesAt > 200) { notesAt = now; writeNotes(now); }
  tide.draw(log);
  inspector.update(world);
  if ($<HTMLInputElement>("c-follow").checked !== view.follow) $<HTMLInputElement>("c-follow").checked = view.follow;
  requestAnimationFrame(frame);
}

$("play").addEventListener("click", () => { if (world.count) setRunning(!running); });
$("speed").addEventListener("change", (e) => { speed = Number((e.target as HTMLInputElement).value); });
$("closer").addEventListener("click", () => view.magnify(1.4));
$("farther").addEventListener("click", () => view.magnify(1 / 1.4));
$("whole").addEventListener("click", () => view.whole());
function showSeedError(on: boolean): void {
  $("seed-error").hidden = !on;
  seedInput.setAttribute("aria-invalid", String(on));
}

function setNotes(open: boolean): void {
  $("notes").classList.toggle("open", open);
  $("show-notes").setAttribute("aria-expanded", String(open));
  $("show-notes").textContent = open ? t.page.close : t.page.data;
}

function openCreature(id: number): void {
  if (!inspector.open(world, id)) return;
  $("overview").hidden = true;
  $("creature").hidden = false;
  $("notes").classList.add("inspect");
  $("notes").scrollTop = 0;
  setNotes(true);
  view.chosen = id;
  view.follow = true;
  view.closeIn();
  measureCover();
}

function closeCreature(): void {
  inspector.close(world);
  view.chosen = 0;
  view.covered = 0;
  $("creature").hidden = true;
  $("overview").hidden = false;
  $("notes").classList.remove("inspect");
}

/** Em ecrãs estreitos o painel tapa o fundo da poça: a câmara centra no que sobra. */
function measureCover(): void {
  const n = $("notes"), pool = $("pool"), inspect = n.classList.contains("inspect") && n.offsetWidth > 0;
  view.covered = inspect && n.offsetLeft === 0 && n.offsetWidth >= pool.clientWidth ? n.offsetHeight : 0;
}
addEventListener("resize", measureCover);

view.onpick = openCreature;
$("c-close").addEventListener("click", () => { closeCreature(); setNotes(false); $("pool").focus({ preventScroll: true }); });
$("c-follow").addEventListener("change", (e) => { view.follow = (e.target as HTMLInputElement).checked; });
for (const b of document.querySelectorAll<HTMLElement>("[data-pick]")) b.addEventListener("click", () => {
  const pick = b.dataset.pick as "prey" | "children" | "age", by = world[pick];
  let best = 0;
  for (let i = 1; i < world.count; i++) if (by[i]! > by[best]!) best = i;
  const none = !world.count || !by[best];
  $("pick-none").hidden = !none;
  $("pick-none").textContent = none ? t.nobody[pick] : "";
  if (none) return;
  openCreature(world.id[best]!);
  $("c-name").focus();
});

/** Mostra outro mundo e guarda o atual, para nada se perder com um clique. */
function visit(pond: Pond, news: string): void {
  // Os botões clicados podem desaparecer com o painel ou o aviso: o foco vai para a poça.
  const lost = document.activeElement?.closest("#ending, aside.open, #back");
  previous = { world, log, founders };
  enter(pond);
  setNotes(false);
  setRunning(!calm && world.count > 0);
  $("news").textContent = news;
  if (lost) $("pool").focus({ preventScroll: true });
}
const restart = (seed: string): void => visit(create(seed), t.created(seed));

$("birth").addEventListener("submit", (e) => {
  e.preventDefault();
  const seed = seedInput.value.trim();
  showSeedError(!seed);
  if (seed) restart(seed); else seedInput.focus();
});
seedInput.addEventListener("input", () => { if (seedInput.value.trim()) showSeedError(false); });
$("back").addEventListener("click", () => { if (previous) visit(previous, t.returned(previous.world.seed)); });
for (const id of ["fresh", "again"]) $(id).addEventListener("click", () => restart(randomSeed()));
$("show-notes").addEventListener("click", () => {
  const open = !$("notes").classList.contains("open");
  if (!open) closeCreature();
  setNotes(open);
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.activeElement !== $("tide") && !$("creature").hidden) { $("c-close").click(); return; }
  if (e.key === "Escape" && $("notes").classList.contains("open")) { setNotes(false); $("show-notes").focus(); return; }
  if (e.code !== "Space" || (e.target as HTMLElement).closest("button, input, select")) return;
  e.preventDefault();
  if (world.count) setRunning(!running);
});

/** Reescreve toda a interface no idioma atual, sem tocar na simulação. */
function translate(): void {
  translatePage();
  BODIES.forEach((b) => { b.name.textContent = t.traits[b.k]!; });
  census.forEach((c, k) => { c.name.textContent = t.diets[k]!; });
  CHARTS.forEach((c, n) => { chartSelect.options[n]!.text = c.name(); });
  showChart();
  const other = language === "pt" ? "en" : "pt";
  $("language").textContent = t.otherLanguage;
  $("language").lang = other;
  $("news").textContent = "";
  $("pick-none").hidden = true;
  if (!world.count) $("ending-text").textContent = t.ending(number.format(world.tick));
  setRunning(running);
  setNotes($("notes").classList.contains("open"));
  inspector.write(world);
  notesAt = 0;
}
$("language").addEventListener("click", () => { setLanguage(language === "pt" ? "en" : "pt"); translate(); });

function seedFromUrl(): string {
  try { return decodeURIComponent(location.hash.slice(1)).trim().slice(0, 40); } catch { return ""; }
}
addEventListener("hashchange", () => { const s = seedFromUrl(); if (s && s !== world.seed) restart(s); });

enter(create(seedFromUrl() || randomSeed()));
translate();
requestAnimationFrame((now) => { last = now; frame(now); });
