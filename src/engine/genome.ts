import type { Rng } from "./math.ts";

/** Setores do campo de visão. Cada um dá cinco sinais; ver SIGNALS. */
export const EYES = 5;
/** Por setor: planta, criatura e carne mais próximas, o perigo dessa criatura e a rocha. */
export const SIGNALS = 5;
/** Entradas: visão, energia, velocidade, cheiro esquerdo e direito, dor, constante. */
export const INPUTS = EYES * SIGNALS + 6;
export const HIDDEN = 8;
/** Saídas: virar, avançar, reproduzir, atacar. */
export const OUTPUTS = 4;

/** Genes do corpo, guardados em [0, 1] e traduzidos para unidades do mundo por TRAITS. */
export const SIZE = 0, SPEED = 1, RANGE = 2, FOV = 3, INVEST = 4, DIET = 5, HUE = 6;
export const BODY = 7;
export const WEIGHTS = INPUTS * HIDDEN + (HIDDEN + 1) * OUTPUTS;
export const GENES = BODY + WEIGHTS;

export const TRAITS = [
  { min: 4, max: 14 }, // raio do corpo
  { min: 0.4, max: 3.4 }, // velocidade máxima por passo
  { min: 40, max: 220 }, // alcance da visão
  { min: 0.6, max: 5.6 }, // abertura da visão, em radianos
  { min: 0.2, max: 0.7 }, // fração da energia dada à cria
  { min: 0, max: 1 }, // dieta: 0 só plantas, 1 só carne
] as const;

export const trait = (k: number, gene: number): number =>
  TRAITS[k]!.min + (TRAITS[k]!.max - TRAITS[k]!.min) * gene;

/** `hunters` é a fração de carnívoros; os outros começam herbívoros ou omnívoros. */
export function randomGenome(out: Float32Array, at: number, rng: Rng, hunters = 0.2): void {
  for (let k = 0; k < HUE; k++) out[at + k] = 0.2 + 0.6 * rng.next();
  const hunter = rng.next() < hunters, diet = rng.next();
  out[at + DIET] = hunter ? 0.7 + 0.3 * diet : 0.6 * diet;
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
