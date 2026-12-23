import "@fontsource-variable/familjen-grotesk/wght.css";
import "./style.css";
import { DIET, FOV, INVEST, RANGE, SIZE, SPEED, trait } from "../engine/genome.ts";
import { Chronicle, diets, meanGeneration, traitStats } from "../engine/measure.ts";
import { Attempt, CHALLENGES, type Challenge } from "../engine/challenges.ts";
import { SnapshotError, type Saved } from "../engine/snapshot.ts";
import { CELL, World } from "../engine/world.ts";
import { Arena } from "./arena.ts";
import { decimal, language, number, setLanguage, t, translatePage } from "./i18n.ts";
import { Inspector } from "./inspector.ts";
import { PoolView, legend } from "./pool.ts";
import * as saves from "./saves.ts";
import { DIET_COLORS, POPULATION, Tide, type Chart } from "./tide.ts";
import type { Tool } from "./tools.ts";
import { SpeciesTree } from "./tree.ts";

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
/** Passos por segundo à velocidade 1×. */
const PACE = 60;
/** Tempo de cada fotograma que a simulação pode gastar, em ms. */
const BUDGET = 12;

const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const view = new PoolView($<HTMLCanvasElement>("pool"), calm);
const tide = new Tide($<HTMLCanvasElement>("tide"), $("tip"));
const inspector = new Inspector();
const arena = new Arena();
const tree = new SpeciesTree($("species"));
tree.onmark = (id) => { view.marked = id; };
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

type Pond = Saved;
let world: World, log: Chronicle, founders: number[], attempt: Attempt | null;
let previous: Pond | null = null;
let running = !calm, speed = 1, owed = 0, last = 0, notesAt = 0, rateAt = 0, rateTick = 0, rate = 0;

function create(seed: string, challenge?: Challenge): Pond {
  const w = new World(seed), history = new Chronicle();
  history.record(w);
  return { world: w, log: history, founders: BODIES.map((b) => traitStats(w, b.k).mean), attempt: challenge ? new Attempt(challenge) : null };
}

function enter(pond: Pond): void {
  ({ world, log, founders, attempt } = pond);
  BODIES.forEach((b, n) => { b.founder.style.left = `${founders[n]! * 100}%`; });
  owed = 0; rateTick = world.tick; rateAt = performance.now(); rate = 0; notesAt = 0;
  seedInput.value = world.seed;
  showSeedError(false);
  history.replaceState(null, "", `#${encodeURIComponent(world.seed)}`);
  $("ending").hidden = world.count > 0;
  $("result").hidden = true;
  arena.list(attempt);
  $("back").hidden = !previous;
  closeCreature();
  tree.reset();
  lifted = null;
  view.enter(world);
  showTool();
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
  const dry = world.drought > 0;
  attempt?.before(world);
  world.step();
  if (dry && !world.drought) $("news").textContent = t.tools.rainNews;
  log.record(world);
  if (attempt?.after(world)) { finishChallenge(attempt); return; }
  if (world.count) return;
  setRunning(false);
  setNotes(false);
  $("ending-text").textContent = t.ending(number.format(world.tick));
  $("ending").hidden = false;
  $("news").textContent = t.emptied;
  // Só leva o foco se não estiver a ser usado noutro controlo.
  if (document.activeElement === document.body || document.activeElement === $("pool")) $("again").focus();
}

function finishChallenge(a: Attempt): void {
  setRunning(false);
  setNotes(false);
  $("news").textContent = arena.finish(world, a);
  arena.list(a);
  arena.goal(world, a);
  showTool();
  if (document.activeElement === document.body || document.activeElement === $("pool")) $("result-go").focus();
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
  writeTools();
  arena.goal(world, attempt);
  if (!$("p-species").hidden) {
    tree.update(world);
    $("species-none").hidden = $("species").childElementCount > 0;
  }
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
  tide.draw(log, world);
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

// ---- Intervenções

/** Rochas tiradas com "Tirar todas", para se poderem repor. */
let lifted: Uint8Array | null = null;

/** O que ainda se pode gastar; sem desafio não há limites. */
const left = (): { rocks: number; plants: number; copies: number } => attempt?.left(world) ?? { rocks: Infinity, plants: Infinity, copies: Infinity };

function showTool(): void {
  // Num desafio só aparecem as ferramentas que ele dá.
  const budget = attempt?.state === "open" ? attempt.challenge.budget : null, none = budget !== null && !budget.rocks && !budget.plants;
  $("act").hidden = none;
  if (none) { $("tools").hidden = true; $("act").setAttribute("aria-expanded", "false"); }
  const radios = [...document.querySelectorAll<HTMLInputElement>("[name=tool]")];
  for (const b of radios) b.parentElement!.hidden = budget !== null && (b.value === "sow" ? !budget.plants : b.value !== "look" && !budget.rocks);
  if (radios.find((b) => b.checked)!.parentElement!.hidden) radios.find((b) => b.value !== "look" && !b.parentElement!.hidden)?.click();
  $("drought").hidden = budget !== null;
  const open = !$("tools").hidden;
  const tool = open ? (document.querySelector<HTMLInputElement>("[name=tool]:checked")!.value as Tool) : "look";
  view.tool = tool;
  $("pool").classList.toggle("painting", tool !== "look");
  $("tool-hint").textContent = `${t.tools[tool]}${tool === "look" ? "" : ` ${t.tools.keyboard}`}`;
  writeTools();
}

function writeTools(): void {
  const any = world.wall.includes(1);
  if (any) lifted = null;
  $("clear").hidden = !any && !lifted;
  $("clear").textContent = any ? t.tools.clear : t.tools.restore;
  const { rocks, plants, copies } = left(), count = (label: string, n: number): string => (n === Infinity ? label : t.arena.withLeft(label, number.format(n)));
  $("l-rock").textContent = count(t.page.rock, rocks);
  $("l-sow").textContent = count(t.page.sow, plants);
  $("copies").textContent = count(t.page.copies, copies);
  $<HTMLButtonElement>("copies").disabled = !inspector.alive || copies <= 0;
  $("drought").textContent = world.drought ? t.tools.endDrought(number.format(world.drought)) : t.tools.drought;
}

view.onuse = (x, y) => {
  if (view.tool === "rock") { if (left().rocks > 0) world.paintWall(x, y, true); }
  else if (view.tool === "unrock") for (const dx of [-CELL, 0, CELL]) for (const dy of [-CELL, 0, CELL]) world.paintWall(x + dx, y + dy, false);
  else if (view.tool === "sow") {
    const n = Math.min(6, left().plants);
    if (n > 0) { const sown = world.sow(x, y, CELL * 1.5, n); if (attempt) attempt.plants += sown; }
  }
};
$("act").addEventListener("click", () => {
  $("tools").hidden = !$("tools").hidden;
  $("act").setAttribute("aria-expanded", String(!$("tools").hidden));
  showTool();
});
$("tool").addEventListener("change", showTool);
$("clear").addEventListener("click", () => {
  if (world.wall.includes(1)) {
    const all = world.wall.slice();
    world.clearWalls();
    lifted = all;
  } else if (lifted) world.setWalls(lifted);
  writeTools();
});
$("drought").addEventListener("click", () => {
  world.setDrought(!world.drought);
  $("news").textContent = world.drought ? t.tools.droughtNews : t.tools.rainNews;
  writeTools();
});
$("copies").addEventListener("click", () => {
  if (left().copies <= 0) return;
  const n = world.copy(view.chosen, 10);
  if (!n) return;
  if (attempt) attempt.copies++;
  $("news").textContent = t.copied(n);
  writeTools();
});

// ---- Separadores

const tabs = [...document.querySelectorAll<HTMLElement>("[role=tab]")];
function showTab(tab: HTMLElement): void {
  for (const b of tabs) {
    const on = b === tab;
    b.setAttribute("aria-selected", String(on));
    b.tabIndex = on ? 0 : -1;
    $(b.getAttribute("aria-controls")!).hidden = !on;
  }
  $("notes").scrollTop = 0;
  notesAt = 0;
}
tabs.forEach((tab, n) => {
  tab.addEventListener("click", () => showTab(tab));
  tab.addEventListener("keydown", (e) => {
    const to = { ArrowRight: n + 1, ArrowLeft: n - 1 + tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = tabs[to % tabs.length]!;
    showTab(next);
    next.focus();
  });
});

// ---- Mundos gravados

const said = (text: string): void => { $("saves-news").textContent = text; };
const fault = (e: unknown): string => (e instanceof SnapshotError ? t.saves[e.reason] : t.saves.full);

async function listSaves(): Promise<void> {
  let entries: saves.Entry[] = [];
  try { entries = await saves.list(); } catch { /* sem armazenamento: a lista fica vazia */ }
  const when = new Intl.DateTimeFormat(document.documentElement.lang, { dateStyle: "short", timeStyle: "short" });
  $("saves").replaceChildren(...entries.map((s) => {
    const li = document.createElement("li"), text = document.createElement("div"), name = document.createElement("b"), detail = document.createElement("span");
    const open = document.createElement("button"), forget = document.createElement("button");
    name.textContent = s.seed;
    detail.textContent = `${t.saves.entry(number.format(s.tick), number.format(s.count))}, ${when.format(s.date)}`;
    open.type = forget.type = "button";
    open.textContent = t.saves.open; open.setAttribute("aria-label", t.saves.openLabel(s.seed));
    forget.textContent = t.saves.forget; forget.setAttribute("aria-label", t.saves.forgetLabel(s.seed));
    open.addEventListener("click", async () => {
      try { visit(await saves.open(s.key), t.returned(s.seed)); } catch (e) { said(fault(e)); }
    });
    // Apagar pede um segundo clique, porque não tem volta.
    let sure = false;
    forget.addEventListener("blur", () => { sure = false; forget.textContent = t.saves.forget; forget.setAttribute("aria-label", t.saves.forgetLabel(s.seed)); });
    forget.addEventListener("click", async () => {
      if (!sure) { sure = true; forget.textContent = t.saves.sure; forget.removeAttribute("aria-label"); return; }
      try { await saves.forget(s.key); said(t.saves.forgotten); } catch (e) { said(fault(e)); }
      await listSaves();
      $("keep").focus();
    });
    text.append(name, detail);
    li.append(text, open, forget);
    return li;
  }));
  if (!entries.length) {
    const li = document.createElement("li");
    li.className = "hint";
    li.textContent = t.saves.empty;
    $("saves").append(li);
  }
}

$("keep").addEventListener("click", async () => {
  try { await saves.keep({ world, log, founders, attempt }); said(t.saves.kept); } catch { said(t.saves.full); }
  await listSaves();
});
$("download").addEventListener("click", async () => {
  const name = `${world.seed.replace(/[^\p{L}\p{N}_-]+/gu, "-")}-${world.tick}.poca`, url = URL.createObjectURL(await saves.pack({ world, log, founders, attempt }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  said(t.saves.downloaded);
});
$("upload").addEventListener("click", () => $("file").click());
$("file").addEventListener("change", async () => {
  const input = $<HTMLInputElement>("file"), file = input.files?.[0];
  input.value = ""; // permite escolher outra vez o mesmo ficheiro
  if (!file) return;
  try { const pond = await saves.unpack(file); visit(pond, t.returned(pond.world.seed)); said(""); } catch (e) { said(fault(e)); }
});

/** Mostra outro mundo e guarda o atual, para nada se perder com um clique. */
function visit(pond: Pond, news: string): void {
  // Os botões clicados podem desaparecer com o painel ou o aviso: o foco vai para a poça.
  const lost = document.activeElement?.closest("#ending, #result, aside.open, #back");
  previous = { world, log, founders, attempt };
  enter(pond);
  setNotes(false);
  setRunning(!calm && world.count > 0);
  $("news").textContent = news;
  if (lost) $("pool").focus({ preventScroll: true });
}
arena.onplay = (c) => {
  visit(create(c.seed, c), t.arena.started(t.challenges[c.id].name));
  setRunning(false);
  // Se há rochas ou plantas para usar, ficam logo à mão. Em ecrãs pequenos tapariam o objetivo.
  const small = matchMedia("(max-width: 860px)").matches;
  if (small !== $("tools").hidden && !$("act").hidden) $("act").click();
};
arena.onquit = () => {
  attempt = null;
  arena.list(null);
  arena.goal(world, null);
  showTool();
  $("news").textContent = t.arena.quitNews;
  $("tab-challenges").focus();
};
$("result-go").addEventListener("click", () => { if (attempt) arena.onplay(arena.after(attempt)); });
$("result-stay").addEventListener("click", () => { $("result").hidden = true; setRunning(true); $("pool").focus({ preventScroll: true }); });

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
  if (intro.open) return; // o diálogo trata das suas teclas
  if (e.key === "Escape" && document.activeElement !== $("tide") && !$("creature").hidden) { $("c-close").click(); return; }
  if (e.key === "Escape" && $("notes").classList.contains("open")) { setNotes(false); $("show-notes").focus(); return; }
  if (e.code !== "Space" || (e.target as HTMLElement).closest("button, input, select")) return;
  e.preventDefault();
  if (world.count) setRunning(!running);
});

// ---- Introdução

const intro = $<HTMLDialogElement>("intro"), SEEN = "apresentado";
const pictures = legend();
document.querySelectorAll("#legend span").forEach((e, n) => e.append(pictures[n]!));
/** Aparece na primeira visita; depois, só a pedido. */
function introduce(): void {
  try { if (localStorage.getItem(SEEN)) return; } catch { /* sem armazenamento: mostra-se sempre */ }
  intro.showModal();
}
intro.addEventListener("close", () => { try { localStorage.setItem(SEEN, "1"); } catch { /* fica para a próxima */ } });
// Um toque fora do cartão também fecha.
intro.addEventListener("click", (e) => {
  const r = intro.getBoundingClientRect();
  if (e.target === intro && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) intro.close();
});
$("about").addEventListener("click", () => intro.showModal());
$("intro-watch").addEventListener("click", () => { intro.close(); setNotes(false); $("pool").focus({ preventScroll: true }); });
$("intro-play").addEventListener("click", () => { intro.close(); arena.onplay(CHALLENGES[0]!); });
$("intro-meet").addEventListener("click", () => {
  intro.close();
  if (!world.count) return;
  // A que tiver mais crias; no início ainda não há nenhuma e serve a primeira.
  let best = 0;
  for (let i = 1; i < world.count; i++) if (world.children[i]! > world.children[best]!) best = i;
  openCreature(world.id[best]!);
  $("c-name").focus();
});

/** Reescreve toda a interface no idioma atual, sem tocar na simulação. */
function translate(): void {
  translatePage();
  BODIES.forEach((b) => { b.name.textContent = t.traits[b.k]!; });
  census.forEach((c, k) => { c.name.textContent = t.diets[k]!; });
  CHARTS.forEach((c, n) => { chartSelect.options[n]!.text = c.name(); });
  showChart();
  const other = language === "pt" ? "en" : "pt";
  for (const id of ["language", "intro-language"]) { $(id).textContent = t.otherLanguage; $(id).lang = other; }
  $("news").textContent = "";
  $("pick-none").hidden = true;
  if (!world.count) $("ending-text").textContent = t.ending(number.format(world.tick));
  setRunning(running);
  setNotes($("notes").classList.contains("open"));
  inspector.write(world);
  $("species-none").textContent = t.species.none;
  $("saves-news").textContent = "";
  showTool();
  arena.list(attempt);
  if (!$("result").hidden && attempt) arena.finish(world, attempt);
  void listSaves();
  notesAt = 0;
}
for (const id of ["language", "intro-language"]) $(id).addEventListener("click", () => { setLanguage(language === "pt" ? "en" : "pt"); translate(); });

function seedFromUrl(): string {
  try { return decodeURIComponent(location.hash.slice(1)).trim().slice(0, 40); } catch { return ""; }
}
addEventListener("hashchange", () => { const s = seedFromUrl(); if (s && s !== world.seed) restart(s); });

enter(create(seedFromUrl() || randomSeed()));
translate();
introduce();
requestAnimationFrame((now) => { last = now; frame(now); });
