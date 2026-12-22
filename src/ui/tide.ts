import { BANDS, type Chronicle, type Sample } from "../engine/measure.ts";
import { skin } from "./pool.ts";

export const number = new Intl.NumberFormat("pt-PT", { useGrouping: "always" } as Intl.NumberFormatOptions);
const AXIS = 44;
const sum = (s: ArrayLike<number>): number => Array.prototype.reduce.call(s, (a, b) => (a as number) + (b as number), 0) as number;

/** Cores das dietas, escolhidas para se distinguirem também com daltonismo. */
export const DIETS = [
  { name: "herbívoras", color: "#199e70" },
  { name: "omnívoras", color: "#9085e9" },
  { name: "carnívoras", color: "#d95926" },
] as const;

interface Layer { color: string; value: (s: Sample) => number }
export interface Chart {
  name: string;
  note: string;
  /** Camadas empilhadas a partir de zero... */
  layers?: Layer[];
  /** ...ou um intervalo com a média, para um gene do corpo. */
  spread?: { gene: number; show: (gene: number) => string };
  tell: (s: Sample) => string;
}

export const POPULATION: Chart[] = [
  {
    name: "População por cor", note: "Cores próximas são parentes prováveis.",
    layers: Array.from({ length: BANDS }, (_, b) => ({ color: skin((b + 0.5) / BANDS, 0.74, 0.16), value: (s: Sample) => s.bands[b]! })),
    tell: (s) => `${number.format(sum(s.bands))} criaturas`,
  },
  {
    name: "População por dieta", note: "De baixo para cima: herbívoras, omnívoras e carnívoras.",
    layers: DIETS.map((d, k) => ({ color: d.color, value: (s: Sample) => s.diets[k]! })),
    tell: (s) => DIETS.map((d, k) => `${number.format(s.diets[k]!)} ${d.name}`).join(", "),
  },
  {
    name: "Carnívoras", note: "Só quem vive de carne, noutra escala para se verem os altos e baixos.",
    layers: [{ color: DIETS[2].color, value: (s) => s.diets[2] }],
    tell: (s) => `${number.format(s.diets[2])} carnívoras`,
  },
  {
    name: "Plantas", note: "Descem quando há muitas herbívoras.",
    layers: [{ color: "#a9cf3f", value: (s) => s.plants }],
    tell: (s) => `${number.format(s.plants)} plantas`,
  },
];

/** Máximo redondo do eixo, com meio-termo inteiro. */
function ceiling(peak: number): number {
  for (let unit = 10; ; unit *= 10) for (const m of [1, 2, 3, 4, 6, 8]) if (peak <= m * unit) return m * unit;
}

/** A maré: a história do mundo ao longo do tempo. */
export class Tide {
  chart: Chart = POPULATION[0]!;
  private readonly canvas: HTMLCanvasElement;
  private readonly tip: HTMLElement;
  /** Posição do cursor na história, de 0 (início) a 1 (agora). */
  private at: number | null = null;
  private count = 0;
  private drawn = "";

  constructor(canvas: HTMLCanvasElement, tip: HTMLElement) {
    this.canvas = canvas; this.tip = tip;
    const point = (e: PointerEvent): void => { this.at = Math.max(0, Math.min(1, e.offsetX / (canvas.clientWidth - AXIS))); };
    canvas.addEventListener("pointermove", point);
    canvas.addEventListener("pointerdown", point);
    // Num ecrã tátil, levantar o dedo não apaga a leitura; tocar noutro sítio, sim.
    canvas.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") this.at = null; });
    addEventListener("pointerdown", (e) => { if (e.target !== canvas) this.at = null; });
    canvas.addEventListener("blur", () => { this.at = null; });
    canvas.addEventListener("keydown", (e) => {
      const last = Math.max(1, this.count - 1), now = Math.round((this.at ?? 1) * last), jump = Math.max(1, Math.round(last / 20));
      const to: Record<string, number> = { ArrowLeft: now - jump, ArrowDown: now - jump, ArrowRight: now + jump, ArrowUp: now + jump, Home: 0, End: last };
      if (e.key === "Escape") this.at = null;
      else if (e.key in to) { e.preventDefault(); this.at = Math.max(0, Math.min(1, to[e.key]! / last)); }
    });
  }

  draw(log: Chronicle): void {
    const c = this.canvas, g = c.getContext("2d")!, dpr = Math.min(2, devicePixelRatio || 1);
    const w = c.clientWidth, h = c.clientHeight, rows = log.samples, chart = this.chart;
    // Só redesenha quando algo muda: isto é chamado em todos os fotogramas.
    const state = [chart.name, log.id, rows.length, log.every, this.at, w, h, dpr].join();
    if (state === this.drawn) return;
    this.drawn = state;
    this.count = rows.length;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    g.scale(dpr, dpr);
    if (!rows.length) { this.tip.hidden = true; return; }
    const { layers = [], spread } = chart, plot = w - AXIS, last = rows.length > 1 ? rows.length : 0;
    const top = spread ? 1 : ceiling(Math.max(...rows.map((s) => layers.reduce((a, l) => a + l.value(s), 0))));
    const x = (i: number): number => (rows.length > 1 ? (i / (rows.length - 1)) * plot : 0);
    const y = (v: number): number => h - 1 - (v / top) * (h - 10);
    const area = (low: (i: number) => number, high: (i: number) => number): void => {
      g.beginPath();
      for (let i = 0; i < last; i++) g.lineTo(x(i), y(low(i)));
      for (let i = last - 1; i >= 0; i--) g.lineTo(x(i), y(high(i)));
      g.closePath(); g.fill();
    };

    const floor = new Float32Array(rows.length);
    for (const layer of layers) {
      const roof = floor.map((v, i) => v + layer.value(rows[i]!));
      g.fillStyle = layer.color; area((i) => floor[i]!, (i) => roof[i]!);
      g.strokeStyle = "#0c3540"; g.lineWidth = 1; g.stroke();
      floor.set(roof);
    }
    if (spread) {
      const at = (i: number) => rows[i]!.traits[spread.gene]!;
      g.fillStyle = "#a64a75"; area((i) => at(i).low, (i) => at(i).high);
      g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath();
      for (let i = 0; i < last; i++) g.lineTo(x(i), y(at(i).mean));
      g.stroke();
    }
    g.strokeStyle = "rgb(255 255 255 / .22)"; g.lineWidth = 1; g.fillStyle = "#cfe3e1"; g.font = "13px 'Familjen Grotesk Variable', sans-serif"; g.textBaseline = "middle";
    for (const v of [0, top / 2, top]) {
      g.beginPath(); g.moveTo(0, y(v)); g.lineTo(plot, y(v)); g.stroke();
      g.fillText(spread ? spread.show(v) : number.format(v), plot + 8, Math.min(h - 7, y(v)));
    }
    const i = Math.round((this.at ?? 1) * (rows.length - 1));
    const text = `Passo ${number.format(i * log.every)}: ${chart.tell(rows[i]!)}`;
    c.setAttribute("aria-label", `História: ${chart.name}`);
    c.setAttribute("aria-valuemax", String((rows.length - 1) * log.every));
    c.setAttribute("aria-valuenow", String(i * log.every));
    c.setAttribute("aria-valuetext", text);
    this.tip.hidden = this.at === null;
    if (this.at === null) return;
    g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.moveTo(x(i), 0); g.lineTo(x(i), h); g.stroke();
    this.tip.textContent = text;
    const wide = this.tip.offsetWidth, right = x(i) + 10;
    this.tip.style.left = `${Math.max(0, right + wide > w ? x(i) - 10 - wide : right)}px`;
  }
}
