import type { Rng } from "./math.ts";

/** Setores do campo de visão. Cada um dá dois sinais: planta e criatura mais próximas. */
export const EYES = 5;
/** Entradas: visão (2 x EYES), energia, velocidade, cheiro esquerdo e direito, constante. */
export const INPUTS = EYES * 2 + 5;
export const HIDDEN = 8;
/** Saídas: virar, avançar, reproduzir. */
export const OUTPUTS = 3;

/** Genes do corpo, guardados em [0, 1] e traduzidos para unidades do mundo por TRAITS. */
export const SIZE = 0, SPEED = 1, RANGE = 2, FOV = 3, INVEST = 4, HUE = 5;
export const BODY = 6;
export const WEIGHTS = INPUTS * HIDDEN + (HIDDEN + 1) * OUTPUTS;
export const GENES = BODY + WEIGHTS;

export const TRAITS = [
  { min: 4, max: 14 }, // raio do corpo
  { min: 0.4, max: 3.4 }, // velocidade máxima por passo
  { min: 40, max: 220 }, // alcance da visão
  { min: 0.6, max: 5.6 }, // abertura da visão, em radianos
  { min: 0.2, max: 0.7 }, // fração da energia dada à cria
] as const;

export const trait = (k: number, gene: number): number =>
  TRAITS[k]!.min + (TRAITS[k]!.max - TRAITS[k]!.min) * gene;

export function randomGenome(out: Float32Array, at: number, rng: Rng): void {
  for (let k = 0; k < HUE; k++) out[at + k] = 0.2 + 0.6 * rng.next();
  out[at + HUE] = rng.next();
  for (let k = BODY; k < GENES; k++) out[at + k] = rng.gauss();
}

export function mutate(src: Float32Array, from: number, out: Float32Array, to: number, rng: Rng): void {
  for (let k = 0; k < HUE; k++) {
    let g = src[from + k]!;
    if (rng.next() < 0.35) g += rng.gauss() * 0.04;
    // Reflete nos limites, para a mutação não empurrar os genes contra as paredes.
    if (g < 0) g = -g;
    if (g > 1) g = 2 - g;
    out[to + k] = g;
  }
  // A cor não tem efeito nenhum na simulação: serve de marcador de parentesco.
  const hue = src[from + HUE]! + rng.gauss() * 0.008;
  out[to + HUE] = hue - Math.floor(hue);
  for (let k = BODY; k < GENES; k++) {
    let w = src[from + k]!;
    const roll = rng.next();
    if (roll < 0.01) w = rng.gauss();
    else if (roll < 0.12) w += rng.gauss() * 0.3;
    out[to + k] = w > 4 ? 4 : w < -4 ? -4 : w;
  }
}
