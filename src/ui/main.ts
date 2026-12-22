import "@fontsource-variable/familjen-grotesk/wght.css";
import "./style.css";
import { FOV, INVEST, RANGE, SIZE, SPEED, trait } from "../engine/genome.ts";
import { Chronicle, meanGeneration, traitStats } from "../engine/measure.ts";
import { World } from "../engine/world.ts";
import { PoolView } from "./pool.ts";
import { Tide, number } from "./tide.ts";

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
/** Passos por segundo à velocidade 1×. */
const PACE = 60;
/** Tempo de cada fotograma que a simulação pode gastar, em ms. */
const BUDGET = 12;

const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const view = new PoolView($<HTMLCanvasElement>("pool"), calm);
const tide = new Tide($<HTMLCanvasElement>("tide"), $("tip"));
const seedInput = $<HTMLInputElement>("seed");
const decimal = new Intl.NumberFormat("pt-PT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const BODIES = [
  { k: SIZE, name: "Tamanho", show: (v: number) => decimal.format(v) },
  { k: SPEED, name: "Velocidade máxima", show: (v: number) => decimal.format(v) },
  { k: RANGE, name: "Alcance da visão", show: (v: number) => decimal.format(v) },
  { k: FOV, name: "Abertura da visão", show: (v: number) => `${Math.round((v * 180) / Math.PI)}°` },
  { k: INVEST, name: "Energia dada à cria", show: (v: number) => `${Math.round(v * 100)}%` },
].map((t) => {
  const li = document.createElement("li"), name = document.createElement("b"), value = document.createElement("span");
  const track = document.createElement("div"), spread = document.createElement("i"), founder = document.createElement("i");
  name.textContent = t.name;
  track.className = "track"; spread.className = "spread"; founder.className = "founder";
  track.append(spread, founder);
  li.append(name, value, track);
  $("traits").append(li);
  return { ...t, value, spread, founder };
});

let world: World, log: Chronicle;
let running = !calm, speed = 1, owed = 0, last = 0, notesAt = 0, rateAt = 0, rateTick = 0, rate = 0;

function create(seed: string): void {
  world = new World(seed);
  log = new Chronicle();
  log.record(world);
  for (const t of BODIES) t.founder.style.left = `${traitStats(world, t.k).mean * 100}%`;
  owed = 0; rateTick = 0; rateAt = performance.now(); rate = 0; notesAt = 0;
  seedInput.value = seed;
  history.replaceState(null, "", `#${encodeURIComponent(seed)}`);
  $("ending").hidden = true;
  view.enter(world);
}

function randomSeed(): string {
  const parts = ["ba", "ri", "mo", "lu", "ca", "ne", "to", "vi", "sa", "pe", "do", "ga"];
  return Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) => parts[n % parts.length]).join("");
}

function setRunning(on: boolean): void {
  running = on;
  $("play").textContent = on ? "Pausar" : "Continuar";
}

function step(): void {
  world.step();
  log.record(world);
  if (world.count) return;
  setRunning(false);
  $("ending-text").textContent = `A última criatura morreu no passo ${number.format(world.tick)}. Com outra semente, o terreno e os fundadores mudam.`;
  $("ending").hidden = false;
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
  if (now - rateAt > 1000) {
    rate = (world.tick - rateTick) / ((now - rateAt) / 1000) / PACE;
    rateAt = now; rateTick = world.tick;
  }
  $("n-creatures").textContent = number.format(world.count);
  $("n-plants").textContent = number.format(world.plants);
  $("n-generation").textContent = decimal.format(meanGeneration(world));
  $("clock").textContent = `Passo ${number.format(world.tick)}${running && rate ? `, a ${decimal.format(rate)}×` : ""}`;
  for (const t of BODIES) {
    const s = traitStats(world, t.k);
    t.value.textContent = world.count ? t.show(trait(t.k, s.mean)) : "";
    t.spread.style.left = `${s.low * 100}%`;
    t.spread.style.width = `${(s.high - s.low) * 100}%`;
  }
}

function frame(now: number): void {
  advance(now);
  view.draw(world);
  if (now - notesAt > 200) { notesAt = now; writeNotes(now); }
  tide.draw(log);
  requestAnimationFrame(frame);
}

$("play").addEventListener("click", () => { if (world.count) setRunning(!running); });
$("speed").addEventListener("change", (e) => { speed = Number((e.target as HTMLInputElement).value); });
$("closer").addEventListener("click", () => view.magnify(1.4));
$("farther").addEventListener("click", () => view.magnify(1 / 1.4));
$("whole").addEventListener("click", () => view.whole());
const restart = (seed: string): void => { create(seed); setRunning(true); };
$("birth").addEventListener("submit", (e) => { e.preventDefault(); const s = seedInput.value.trim(); if (s) restart(s); });
for (const id of ["fresh", "again"]) $(id).addEventListener("click", () => restart(randomSeed()));
$("show-notes").addEventListener("click", (e) => {
  const open = $("notes").classList.toggle("open"), b = e.currentTarget as HTMLElement;
  b.setAttribute("aria-expanded", String(open));
  b.textContent = open ? "Fechar" : "Dados";
});
addEventListener("keydown", (e) => {
  if (e.code !== "Space" || (e.target as HTMLElement).closest("button, input")) return;
  e.preventDefault();
  if (world.count) setRunning(!running);
});

function seedFromUrl(): string {
  try { return decodeURIComponent(location.hash.slice(1)).trim().slice(0, 40); } catch { return ""; }
}
addEventListener("hashchange", () => { const s = seedFromUrl(); if (s && s !== world.seed) restart(s); });

create(seedFromUrl() || randomSeed());
setRunning(running);
requestAnimationFrame((now) => { last = now; frame(now); });
