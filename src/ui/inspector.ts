import { BODY, DIET, EYES, GENES, HIDDEN, INPUTS, OUTPUTS, SIGNALS } from "../engine/genome.ts";
import { dietClass, maxEnergy, type World } from "../engine/world.ts";
import { portrait } from "./pool.ts";
import { number } from "./tide.ts";

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const KINDS = ["Herbívora", "Omnívora", "Carnívora"] as const;
const SIGHTS = ["Planta", "Criatura", "Carne", "Perigo"] as const;
const SENSES = ["Energia", "Velocidade", "Cheiro esq.", "Cheiro dir.", "Dor"] as const;
const INK = "#0c2f38", QUIET = "#48656b", IDLE = "#bfd3cf", PLUS = "#0b7a75", MINUS = "#c4145c";
const MAX_PORTRAITS = 6;

/** Painel de uma criatura: estado, cérebro ao vivo e antepassados. */
export class Inspector {
  private id = 0;
  private genes = new Float32Array(GENES);

  /** Mostra outra criatura. Devolve false se já não estiver viva. */
  open(w: World, id: number): boolean {
    const i = w.id.subarray(0, w.count).indexOf(id);
    if (i < 0) return false;
    this.id = w.watch = id;
    w.obituary = null;
    w.mind.input.fill(0); w.mind.hidden.fill(0); w.mind.output.fill(0);
    this.genes = w.genes.slice(i * GENES, (i + 1) * GENES);
    $("c-name").textContent = `Criatura ${number.format(id)}`;
    $("c-kind").textContent = `${KINDS[dietClass(this.genes[DIET]!)]}, ${w.generation[i] ? `${number.format(w.generation[i]!)}.ª geração` : "fundadora"}`;
    $("c-portrait").replaceChildren(portrait(this.genes, 1));
    this.drawFamily(w);
    this.update(w);
    return true;
  }

  close(w: World): void { this.id = w.watch = 0; }

  update(w: World): void {
    if (!this.id) return;
    const i = w.id.subarray(0, w.count).indexOf(this.id);
    if (i >= 0) {
      const energy = Math.min(1, Math.max(0, w.energy[i]! / maxEnergy(w.radius(i))));
      $("c-energy").textContent = `${Math.round(energy * 100)}%`;
      $("c-energy-bar").style.width = `${energy * 100}%`;
      $("c-age").textContent = number.format(w.age[i]!);
      $("c-children").textContent = number.format(w.children[i]!);
      $("c-prey").textContent = number.format(w.prey[i]!);
    }
    const end = i < 0 && w.obituary?.id === this.id ? w.obituary : null;
    $("c-end").hidden = i >= 0;
    const text = !end ? "Já não está viva." : end.killer
      ? `Foi caçada pela criatura ${number.format(end.killer)} no passo ${number.format(end.tick)}.`
      : `Morreu de fome ou velhice no passo ${number.format(end.tick)}.`;
    // Só escreve quando muda, para o leitor de ecrã não repetir.
    if (i < 0 && $("c-end").textContent !== text) $("c-end").textContent = text;
    this.drawBrain(w);
  }

  /** Do fundador à criatura: até MAX_PORTRAITS paragens, a intervalos iguais. */
  private drawFamily(w: World): void {
    const line = w.ancestry.line(this.id).reverse(), n = Math.min(MAX_PORTRAITS, line.length);
    const stops = Array.from({ length: n }, (_, s) => line[n > 1 ? Math.round((s * (line.length - 1)) / (n - 1)) : 0]!);
    $("c-family").replaceChildren(...stops.map((a) => {
      const li = document.createElement("li"), label = document.createElement("span");
      label.textContent = a.generation ? `${a.generation}.ª` : "Início";
      li.append(portrait(a.body, 0.6), label);
      li.title = `Criatura ${number.format(a.id)}, ${KINDS[dietClass(a.body[DIET]!)]!.toLowerCase()}, nascida no passo ${number.format(a.born)}`;
      return li;
    }));
    const first = line[0]!, now = line.at(-1)!, kind = (b: Float32Array): string => KINDS[dietClass(b[DIET]!)]!.toLowerCase();
    $("c-origin").textContent = line.length === 1 ? "É uma fundadora: não tem antepassados."
      : `Descende de uma fundadora ${kind(first.body)}${kind(first.body) === kind(now.body) ? "" : " e tornou-se " + kind(now.body)}.`;
  }

  private drawBrain(w: World): void {
    const c = $<HTMLCanvasElement>("c-brain"), g = c.getContext("2d")!, dpr = Math.min(2, devicePixelRatio || 1);
    const W = c.clientWidth, H = c.clientHeight, { input, hidden, output } = w.mind, genes = this.genes;
    if (!W) return;
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    g.scale(dpr, dpr);
    g.font = "13px 'Familjen Grotesk Variable', sans-serif"; g.textBaseline = "middle";
    const row = (H - 14) / 8, left = 78;
    // Cada entrada visual são cinco pontos, da esquerda para a direita da criatura.
    const inputAt = (k: number): [number, number] => k < EYES * SIGNALS
      ? [left + (k % EYES) * 11, 7 + Math.floor(k / EYES) * row]
      : [left + 44, 7 + (SIGNALS + k - EYES * SIGNALS) * row];
    const hiddenAt = (h: number): [number, number] => [left + (W - 88 - left) * 0.68, 7 + (h * (H - 14)) / (HIDDEN - 1)];
    const outputAt = (o: number): [number, number] => [W - 88, H * (0.14 + 0.24 * o)];
    const wire = (from: [number, number], to: [number, number], v: number): void => {
      const strength = Math.min(1, Math.abs(v));
      if (strength < 0.12) return;
      g.globalAlpha = 0.15 + 0.65 * strength; g.lineWidth = 0.5 + 2.5 * strength; g.strokeStyle = v > 0 ? PLUS : MINUS;
      const mid = (from[0] + to[0]) / 2;
      g.beginPath(); g.moveTo(...from); g.bezierCurveTo(mid, from[1], mid, to[1], ...to); g.stroke();
    };
    const node = (at: [number, number], v: number, r: number): void => {
      g.globalAlpha = 1; g.fillStyle = IDLE; g.beginPath(); g.arc(...at, r, 0, 7); g.fill();
      g.globalAlpha = Math.min(1, Math.abs(v)); g.fillStyle = v > 0 ? PLUS : MINUS; g.beginPath(); g.arc(...at, r, 0, 7); g.fill();
      g.globalAlpha = 1;
    };
    const shown = INPUTS - 1; // a constante não é um sentido
    for (let h = 0; h < HIDDEN; h++) {
      for (let k = 0; k < shown; k++) wire(inputAt(k), hiddenAt(h), (input[k]! * genes[BODY + h * INPUTS + k]!) / 2);
      for (let o = 0; o < OUTPUTS; o++) wire(hiddenAt(h), outputAt(o), (hidden[h]! * genes[BODY + INPUTS * HIDDEN + o * (HIDDEN + 1) + h]!) / 2);
    }
    for (let k = 0; k < shown; k++) node(inputAt(k), input[k]!, 4.5);
    for (let h = 0; h < HIDDEN; h++) node(hiddenAt(h), hidden[h]!, 6);
    g.fillStyle = QUIET;
    [...SIGHTS, ...SENSES].forEach((name, n) => g.fillText(name, 0, 7 + n * row));
    const acts = [Math.abs(output[0]!) < 0.1 ? "Em frente" : output[0]! < 0 ? "Vira à esq." : "Vira à dir.", `Avança ${Math.round(output[1]! * 100)}%`, "Reproduz", "Ataca"];
    acts.forEach((name, o) => {
      const at = outputAt(o), on = o < 2 || output[o]! > 0;
      node(at, output[o]!, 7);
      g.fillStyle = on ? INK : QUIET; g.font = `${on ? 600 : 400} 13px 'Familjen Grotesk Variable', sans-serif`;
      g.fillText(on ? name : `Não ${name.toLowerCase()}`, at[0] + 11, at[1]);
    });
  }
}
