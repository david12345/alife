/**
 * Matemática determinista. Math.sin, Math.tanh e companhia podem diferir no último
 * bit entre motores de JavaScript, o que bastaria para dois browsers divergirem com a
 * mesma seed. Aqui só se usa + - * / e sqrt, que o IEEE 754 define ao bit.
 */
export const TAU = 6.283185307179586;
const PI = TAU / 2;

/** Aproximação racional de tanh, saturada em ±1. */
export function tanh(x: number): number {
  if (x > 3) return 1;
  if (x < -3) return -1;
  const s = x * x;
  return (x * (27 + s)) / (27 + 9 * s);
}

/** Seno (erro < 1e-3) para qualquer x finito. */
export function sin(x: number): number {
  x -= TAU * Math.floor((x + PI) / TAU);
  const y = (4 / PI) * x - (4 / (PI * PI)) * x * Math.abs(x);
  return 0.225 * (y * Math.abs(y) - y) + y;
}
export const cos = (x: number): number => sin(x + PI / 2);

/** Ângulo de (x, y) em [-PI, PI] (erro < 0.005 rad). */
export function atan2(y: number, x: number): number {
  const ax = Math.abs(x), ay = Math.abs(y);
  if (ax === 0 && ay === 0) return 0;
  const a = Math.min(ax, ay) / Math.max(ax, ay);
  let r = a * (PI / 4 + 0.273 * (1 - a));
  if (ay > ax) r = PI / 2 - r;
  if (x < 0) r = PI - r;
  return y < 0 ? -r : r;
}

/** Gerador sfc32, semeado a partir de texto. */
export class Rng {
  private a = 0; private b = 0; private c = 0; private d = 1;
  constructor(seed: string) {
    let h = 2166136261;
    const next = (salt: number): number => {
      h = Math.imul(h ^ salt, 16777619);
      h ^= h >>> 13;
      return h | 0;
    };
    for (let i = 0; i < seed.length; i++) next(seed.charCodeAt(i));
    this.a = next(1); this.b = next(2); this.c = next(3);
    for (let i = 0; i < 16; i++) this.next();
  }
  get state(): number[] { return [this.a, this.b, this.c, this.d]; }
  set state([a, b, c, d]: number[]) { this.a = a! | 0; this.b = b! | 0; this.c = c! | 0; this.d = d! | 0; }
  /** Uniforme em [0, 1). */
  next(): number {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return (t >>> 0) / 4294967296;
  }
  /** Aproximadamente normal(0, 1): soma de 6 uniformes, sem log nem cos. */
  gauss(): number {
    let s = -3;
    for (let i = 0; i < 6; i++) s += this.next();
    return s * 1.4142135623730951;
  }
}
