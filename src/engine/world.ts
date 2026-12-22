import { BODY, EYES, FOV, GENES, HIDDEN, HUE, INPUTS, INVEST, OUTPUTS, RANGE, SIZE, SPEED, mutate, randomGenome, trait } from "./genome.ts";
import { Rng, TAU, atan2, cos, sin, tanh } from "./math.ts";

/** O mundo é um toro: quem sai por um lado entra pelo outro. */
export const WIDTH = 2560, HEIGHT = 1600;
export const CELL = 40;
export const COLS = WIDTH / CELL, ROWS = HEIGHT / CELL;
export const MAX_CREATURES = 4000, MAX_PLANTS = 6000;

export const RULES = {
  /** Cada criatura olha e decide de tantos em tantos passos; entretanto mantém a decisão. */
  reaction: 3,
  founders: 500,
  startPlants: 3500,
  /** Tentativas de germinação por passo; a fertilidade do local decide se vingam. */
  sprouts: 60,
  /** Plantas que cabem numa célula. */
  crowding: 9,
  /** Energia de uma planta. Bocas pequenas desperdiçam mais: rende r / (r + waste). */
  plantEnergy: 1.7,
  waste: 6,
  basal: 0.007,
  motion: 0.009,
  sight: 0.004,
  /** Idade em que o custo de viver duplica. */
  ageing: 3500,
  maturity: 200,
  /** Energia gasta a construir um corpo de raio 8. */
  bodyCost: 0.8,
};

export interface WorldOptions {
  /** Genomas iniciais, concatenados. Sem eles, os fundadores são aleatórios. */
  genomes?: Float32Array;
  /** Etiqueta hereditária de cada genoma inicial. */
  tags?: Uint8Array;
}

export class World {
  readonly seed: string;
  tick = 0;
  births = 0;
  deaths = 0;

  count = 0;
  readonly x = new Float32Array(MAX_CREATURES);
  readonly y = new Float32Array(MAX_CREATURES);
  readonly dirX = new Float32Array(MAX_CREATURES);
  readonly dirY = new Float32Array(MAX_CREATURES);
  readonly velocity = new Float32Array(MAX_CREATURES);
  readonly energy = new Float32Array(MAX_CREATURES);
  private readonly turn = new Float32Array(MAX_CREATURES);
  private readonly thrust = new Float32Array(MAX_CREATURES);
  private readonly breed = new Float32Array(MAX_CREATURES);
  readonly age = new Uint32Array(MAX_CREATURES);
  readonly generation = new Uint32Array(MAX_CREATURES);
  readonly id = new Uint32Array(MAX_CREATURES);
  readonly tag = new Uint8Array(MAX_CREATURES);
  readonly genes = new Float32Array(MAX_CREATURES * GENES);

  plants = 0;
  readonly plantX = new Float32Array(MAX_PLANTS);
  readonly plantY = new Float32Array(MAX_PLANTS);
  /** Fertilidade de cada célula, em [0, 1]. */
  readonly fertility = new Float32Array(COLS * ROWS);

  private readonly rng: Rng;
  private nextId = 1;
  private readonly plantHead = new Int32Array(COLS * ROWS);
  private readonly plantNext = new Int32Array(MAX_PLANTS);
  private readonly plantCount = new Uint8Array(COLS * ROWS);
  private readonly eaten = new Uint8Array(MAX_PLANTS);
  private readonly bodyHead = new Int32Array(COLS * ROWS);
  private readonly bodyNext = new Int32Array(MAX_CREATURES);
  private readonly input = new Float32Array(INPUTS);
  private readonly hidden = new Float32Array(HIDDEN);
  /** Quadrado da distância ao vizinho mais próximo em cada setor. */
  private readonly near = new Float64Array(EYES * 2);

  constructor(seed: string, options: WorldOptions = {}) {
    this.seed = seed;
    this.rng = new Rng(seed);
    this.shapeLand();
    for (let i = 0; i < 200_000 && this.plants < RULES.startPlants; i++) this.sprout();
    const given = options.genomes ? options.genomes.length / GENES : 0;
    const founders = Math.min(MAX_CREATURES, given || RULES.founders);
    for (let i = 0; i < founders; i++) {
      if (options.genomes) this.genes.set(options.genomes.subarray(i * GENES, (i + 1) * GENES), i * GENES);
      else randomGenome(this.genes, i * GENES, this.rng);
      this.place(i, this.rng.next() * WIDTH, this.rng.next() * HEIGHT);
      this.energy[i] = maxEnergy(this.radius(i)) * 0.6;
      this.generation[i] = 0;
      this.tag[i] = options.tags?.[i] ?? 0;
      this.count++;
    }
  }

  gene(i: number, k: number): number { return this.genes[i * GENES + k]!; }
  radius(i: number): number { return trait(SIZE, this.gene(i, SIZE)); }

  step(): void {
    for (let i = 0; i < RULES.sprouts; i++) this.sprout();
    this.indexBodies();
    // Quem nasce neste passo só começa a agir no seguinte.
    const n = this.count;
    for (let i = 0; i < n; i++) this.live(i);
    this.bury();
    this.clearEaten();
    this.tick++;
  }

  /** Impressão digital do estado: igual em dois mundos só se forem idênticos. */
  hash(): number {
    let h = 2166136261;
    const mix = (a: Float32Array, n: number): void => {
      const bits = new Uint32Array(a.buffer, a.byteOffset, n);
      for (let i = 0; i < n; i++) h = Math.imul(h ^ bits[i]!, 16777619);
    };
    mix(this.x, this.count); mix(this.y, this.count); mix(this.energy, this.count);
    mix(this.genes, this.count * GENES);
    mix(this.plantX, this.plants); mix(this.plantY, this.plants);
    return h >>> 0;
  }

  private live(i: number): void {
    const g = i * GENES, genes = this.genes;
    const r = trait(SIZE, genes[g + SIZE]!), bulk = r / 8;
    const top = trait(SPEED, genes[g + SPEED]!);
    const range = trait(RANGE, genes[g + RANGE]!), fov = trait(FOV, genes[g + FOV]!);
    const full = maxEnergy(r);

    // As idas ao cérebro alternam-se pelo id, para repartir o trabalho pelos passos.
    if ((this.tick + this.id[i]!) % RULES.reaction === 0) this.think(i, range, fov, top, full);
    const turn = this.turn[i]!, thrust = this.thrust[i]!, breed = this.breed[i]!;

    // Movimento: os corpos grandes viram mais devagar.
    const angle = turn * (0.28 - r * 0.012), c = cos(angle), s = sin(angle);
    let dx = this.dirX[i]! * c - this.dirY[i]! * s, dy = this.dirX[i]! * s + this.dirY[i]! * c;
    const norm = 1 / Math.sqrt(dx * dx + dy * dy);
    dx *= norm; dy *= norm;
    this.dirX[i] = dx; this.dirY[i] = dy;
    const v = (this.velocity[i] = this.velocity[i]! * 0.8 + top * thrust * 0.2);
    this.x[i] = wrap(this.x[i]! + dx * v, WIDTH);
    this.y[i] = wrap(this.y[i]! + dy * v, HEIGHT);

    // Custos.
    const age = ++this.age[i]!, old = age / RULES.ageing;
    let energy = this.energy[i]!;
    // O metabolismo cresce com o raio e não com a massa: ser grande sai mais barato por quilo.
    energy -= (RULES.basal * bulk + (RULES.sight * range * fov) / 300) * (1 + old * old) + (RULES.motion * bulk * v * v) / 4;

    energy = this.graze(i, r, energy, full);

    if (breed > 0 && age > RULES.maturity && energy > full * 0.5 && this.count < MAX_CREATURES) {
      const gift = energy * trait(INVEST, genes[g + INVEST]!);
      const child = this.count, to = child * GENES;
      mutate(genes, g, genes, to, this.rng);
      const cr = trait(SIZE, genes[to + SIZE]!);
      const start = gift - (RULES.bodyCost * cr * cr) / 64;
      if (start > 0) {
        this.place(child, wrap(this.x[i]! - dx * (r + cr), WIDTH), wrap(this.y[i]! - dy * (r + cr), HEIGHT));
        this.energy[child] = Math.min(start, maxEnergy(cr));
        this.generation[child] = this.generation[i]! + 1;
        this.tag[child] = this.tag[i]!;
        this.count++;
        this.births++;
        energy -= gift;
      }
    }
    this.energy[i] = energy;
  }

  private think(i: number, range: number, fov: number, top: number, full: number): void {
    this.sense(i, range, fov, top, full);
    // Cérebro: uma camada escondida, com tanh.
    const input = this.input, hidden = this.hidden, genes = this.genes;
    let w = i * GENES + BODY;
    for (let h = 0; h < HIDDEN; h++) {
      let sum = 0;
      for (let k = 0; k < INPUTS; k++) sum += input[k]! * genes[w++]!;
      hidden[h] = tanh(sum);
    }
    for (let o = 0; o < OUTPUTS; o++) {
      let sum = 0;
      for (let h = 0; h < HIDDEN; h++) sum += hidden[h]! * genes[w++]!;
      sum = tanh(sum + genes[w++]!);
      if (o === 0) this.turn[i] = sum; else if (o === 1) this.thrust[i] = (sum + 1) / 2; else this.breed[i] = sum;
    }
  }

  /** Preenche as entradas do cérebro. */
  private sense(i: number, range: number, fov: number, top: number, full: number): void {
    const input = this.input;
    const x = this.x[i]!, y = this.y[i]!, dx = this.dirX[i]!, dy = this.dirY[i]!;
    const reach = range * range;
    const near = this.near.fill(reach);
    const c0 = Math.floor((x - range) / CELL), c1 = Math.floor((x + range) / CELL);
    const r0 = Math.floor((y - range) / CELL), r1 = Math.floor((y + range) / CELL);
    for (let row = r0; row <= r1; row++) {
      const wrapped = (row + ROWS) % ROWS, shiftY = (row - wrapped) * CELL - y;
      const gapY = Math.max(0, row * CELL - y, y - (row + 1) * CELL);
      for (let col = c0; col <= c1; col++) {
        const gapX = Math.max(0, col * CELL - x, x - (col + 1) * CELL);
        if (gapX * gapX + gapY * gapY >= reach) continue;
        const wrappedCol = (col + COLS) % COLS, cell = wrapped * COLS + wrappedCol;
        const shiftX = (col - wrappedCol) * CELL - x;
        for (let p = this.plantHead[cell]!; p >= 0; p = this.plantNext[p]!) {
          if (this.eaten[p]) continue;
          const ox = this.plantX[p]! + shiftX, oy = this.plantY[p]! + shiftY, d2 = ox * ox + oy * oy;
          if (d2 < reach) glimpse(near, 0, d2, ox * dx + oy * dy, dx * oy - dy * ox, fov);
        }
        for (let b = this.bodyHead[cell]!; b >= 0; b = this.bodyNext[b]!) {
          if (b === i) continue;
          // O índice é do início do passo: quem já se mexeu pode ter dado a volta ao mundo.
          const ox = delta(this.x[b]! - x, WIDTH), oy = delta(this.y[b]! - y, HEIGHT), d2 = ox * ox + oy * oy;
          if (d2 < reach) glimpse(near, EYES, d2, ox * dx + oy * dy, dx * oy - dy * ox, fov);
        }
      }
    }
    for (let e = 0; e < EYES * 2; e++) input[e] = near[e]! < reach ? 1 - Math.sqrt(near[e]!) / range : 0;
    input[EYES * 2] = this.energy[i]! / full;
    input[EYES * 2 + 1] = this.velocity[i]! / top;
    // Cheiro: densidade de plantas junto a cada antena, 45 graus para cada lado.
    const a = CELL * 0.8;
    input[EYES * 2 + 2] = this.smell(x + (dx + dy) * a, y + (dy - dx) * a);
    input[EYES * 2 + 3] = this.smell(x + (dx - dy) * a, y + (dy + dx) * a);
    input[EYES * 2 + 4] = 1;
  }

  private smell(x: number, y: number): number {
    return this.plantCount[cellAt(wrap(x, WIDTH), wrap(y, HEIGHT))]! / RULES.crowding;
  }

  private graze(i: number, r: number, energy: number, full: number): number {
    const x = this.x[i]!, y = this.y[i]!, reach = (r + 3) * (r + 3), meal = (RULES.plantEnergy * r) / (r + RULES.waste);
    const c0 = Math.floor((x - r - 3) / CELL), c1 = Math.floor((x + r + 3) / CELL);
    const r0 = Math.floor((y - r - 3) / CELL), r1 = Math.floor((y + r + 3) / CELL);
    for (let row = r0; row <= r1; row++) for (let col = c0; col <= c1; col++) {
      const cell = ((row + ROWS) % ROWS) * COLS + ((col + COLS) % COLS);
      for (let p = this.plantHead[cell]!; p >= 0; p = this.plantNext[p]!) {
        if (this.eaten[p]) continue;
        if (energy + meal > full) return energy;
        const ox = delta(this.plantX[p]! - x, WIDTH), oy = delta(this.plantY[p]! - y, HEIGHT);
        if (ox * ox + oy * oy >= reach) continue;
        this.eaten[p] = 1;
        this.plantCount[cell]!--;
        energy += meal;
      }
    }
    return energy;
  }

  private sprout(): void {
    const x = wrap(this.rng.next() * WIDTH, WIDTH), y = wrap(this.rng.next() * HEIGHT, HEIGHT), luck = this.rng.next();
    const cell = cellAt(x, y);
    if (this.plants >= MAX_PLANTS || luck > this.fertility[cell]! || this.plantCount[cell]! >= RULES.crowding) return;
    const p = this.plants++;
    this.plantX[p] = x; this.plantY[p] = y;
    this.plantNext[p] = this.plantHead[cell]!;
    this.plantHead[cell] = p;
    this.plantCount[cell]!++;
  }

  private clearEaten(): void {
    let n = 0;
    this.plantHead.fill(-1);
    for (let p = 0; p < this.plants; p++) {
      if (this.eaten[p]) { this.eaten[p] = 0; continue; }
      const x = (this.plantX[n] = this.plantX[p]!), y = (this.plantY[n] = this.plantY[p]!);
      const cell = cellAt(x, y);
      this.plantNext[n] = this.plantHead[cell]!;
      this.plantHead[cell] = n++;
    }
    this.plants = n;
  }

  private indexBodies(): void {
    this.bodyHead.fill(-1);
    for (let i = 0; i < this.count; i++) {
      const cell = cellAt(this.x[i]!, this.y[i]!);
      this.bodyNext[i] = this.bodyHead[cell]!;
      this.bodyHead[cell] = i;
    }
  }

  /** Retira os mortos, tapando cada lugar com a última criatura. */
  private bury(): void {
    for (let i = this.count - 1; i >= 0; i--) {
      if (this.energy[i]! > 0) continue;
      const last = --this.count;
      this.deaths++;
      if (i === last) continue;
      for (const a of [this.x, this.y, this.dirX, this.dirY, this.velocity, this.energy, this.turn, this.thrust, this.breed, this.age, this.generation, this.id, this.tag])
        a[i] = a[last]!;
      this.genes.copyWithin(i * GENES, last * GENES, (last + 1) * GENES);
    }
  }

  private place(i: number, x: number, y: number): void {
    const heading = this.rng.next() * TAU, c = cos(heading), s = sin(heading), n = 1 / Math.sqrt(c * c + s * s);
    this.x[i] = wrap(x, WIDTH); this.y[i] = wrap(y, HEIGHT);
    this.dirX[i] = c * n; this.dirY[i] = s * n;
    this.velocity[i] = this.turn[i] = this.thrust[i] = this.breed[i] = 0; this.age[i] = 0; this.id[i] = this.nextId++;
  }

  /** Ruído periódico em duas escalas, para as margens do toro coincidirem. */
  private shapeLand(): void {
    this.plantHead.fill(-1);
    const layer = (nx: number, ny: number): ((c: number, r: number) => number) => {
      const v = Array.from({ length: nx * ny }, () => this.rng.next());
      const ease = (t: number): number => t * t * (3 - 2 * t);
      return (c, r) => {
        const u = (c / COLS) * nx, w = (r / ROWS) * ny, i = Math.floor(u), j = Math.floor(w);
        const a = ease(u - i), b = ease(w - j);
        const at = (p: number, q: number): number => v[((q + ny) % ny) * nx + ((p + nx) % nx)]!;
        return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
      };
    };
    const big = layer(6, 4), small = layer(16, 10), raw = this.fertility;
    // Torcer as coordenadas com outro ruído desfaz a grelha e dá margens naturais.
    const bendX = layer(8, 5), bendY = layer(8, 5);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const u = c + (bendX(c, r) - 0.5) * 14, v = r + (bendY(c, r) - 0.5) * 14;
      raw[r * COLS + c] = big(u, v) * 0.72 + small(u, v) * 0.28;
    }
    // Por ordem, para todas as seeds terem a mesma área fértil: 35% pobre, 65% crescente.
    const order = Array.from(raw.keys()).sort((a, b) => raw[a]! - raw[b]! || a - b);
    order.forEach((cell, rank) => {
      const t = Math.max(0, (rank / order.length - 0.35) / 0.65);
      raw[cell] = 0.05 + 0.95 * t * t * (3 - 2 * t);
    });
  }
}

/** Regista um vizinho no setor onde cai, se for o mais próximo. `ahead` e `side` são relativos à direção. */
function glimpse(near: Float64Array, base: number, d2: number, ahead: number, side: number, fov: number): void {
  if (d2 >= near[base]! && d2 >= near[base + 1]! && d2 >= near[base + 2]! && d2 >= near[base + 3]! && d2 >= near[base + 4]!) return;
  const from = atan2(side, ahead) + fov / 2;
  if (from <= 0 || from >= fov) return;
  const eye = base + Math.min(EYES - 1, Math.floor(from * (EYES / fov)));
  if (d2 < near[eye]!) near[eye] = d2;
}

export const maxEnergy = (r: number): number => (6 * r * r) / 64 + 1;
export const hueOf = (w: World, i: number): number => w.gene(i, HUE);
/** Diferença mais curta no toro. */
export const delta = (d: number, size: number): number => (d > size / 2 ? d - size : d < -size / 2 ? d + size : d);
/** Traz para [0, size). O fround evita que o arredondamento a 32 bits dê exatamente size. */
export function wrap(v: number, size: number): number {
  const f = Math.fround(v - size * Math.floor(v / size));
  return f >= size ? 0 : f;
}
const cellAt = (x: number, y: number): number => Math.floor(y / CELL) * COLS + Math.floor(x / CELL);
