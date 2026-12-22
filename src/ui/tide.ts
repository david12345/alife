import { BANDS, type Chronicle } from "../engine/measure.ts";
import { skin } from "./pool.ts";

export const number = new Intl.NumberFormat("pt-PT", { useGrouping: "always" } as Intl.NumberFormatOptions);
const AXIS = 44;
const total = (s: Uint16Array): number => s.reduce((a, b) => a + b, 0);

/** A maré: população ao longo do tempo, empilhada pela cor das criaturas. */
export class Tide {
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
    const w = c.clientWidth, h = c.clientHeight, rows = log.samples;
    // Só redesenha quando algo muda: isto é chamado em todos os fotogramas.
    const state = [log.id, rows.length, log.every, this.at, w, h, dpr].join();
    if (state === this.drawn) return;
    this.drawn = state;
    this.count = rows.length;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    g.scale(dpr, dpr);
    if (!rows.length) { this.tip.hidden = true; return; }
    const totals = rows.map(total), peak = Math.max(...totals);
    const top = Math.max(100, Math.ceil(peak / 250) * 250), plot = w - AXIS;
    const x = (i: number): number => (rows.length > 1 ? (i / (rows.length - 1)) * plot : 0);
    const y = (v: number): number => h - 1 - (v / top) * (h - 10);

    const floor = new Float32Array(rows.length), last = rows.length > 1 ? rows.length : 0;
    for (let b = 0; b < BANDS; b++) {
      g.beginPath();
      for (let i = 0; i < last; i++) g.lineTo(x(i), y(floor[i]!));
      for (let i = last - 1; i >= 0; i--) { floor[i]! += rows[i]![b]!; g.lineTo(x(i), y(floor[i]!)); }
      g.closePath();
      g.fillStyle = skin((b + 0.5) / BANDS, 0.74, 0.16); g.fill();
      g.strokeStyle = "#0c3540"; g.lineWidth = 1; g.stroke();
    }
    g.strokeStyle = "rgb(255 255 255 / .22)"; g.fillStyle = "#cfe3e1"; g.font = "13px 'Familjen Grotesk Variable', sans-serif"; g.textBaseline = "middle";
    for (const v of [0, top / 2, top]) {
      g.beginPath(); g.moveTo(0, y(v)); g.lineTo(plot, y(v)); g.stroke();
      g.fillText(number.format(v), plot + 8, Math.min(h - 7, y(v)));
    }
    const i = Math.round((this.at ?? 1) * (rows.length - 1));
    const text = `Passo ${number.format(i * log.every)}: ${number.format(totals[i]!)} criaturas`;
    c.setAttribute("aria-valuemax", String((rows.length - 1) * log.every));
    c.setAttribute("aria-valuenow", String(i * log.every));
    c.setAttribute("aria-valuetext", text);
    this.tip.hidden = this.at === null;
    if (this.at === null) return;
    g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.moveTo(x(i), 0); g.lineTo(x(i), h); g.stroke();
    this.tip.textContent = text;
    const wide = this.tip.offsetWidth, right = x(i) + 10;
    this.tip.style.left = `${right + wide > w ? x(i) - 10 - wide : right}px`;
  }
}
