import { Ancestry } from "./ancestry.ts";
import { BODY, DIET, EYES, FOV, GENES, HIDDEN, HUE, INPUTS, INVEST, OUTPUTS, RANGE, SIGNALS, SIZE, SPEED, mutate, randomGenome, trait } from "./genome.ts";
import { Rng, TAU, atan2, cos, sin, tanh } from "./math.ts";
import { SnapshotError, type Arrays } from "./snapshot.ts";
import { Taxonomy, type Species } from "./species.ts";

/** O mundo é um toro: quem sai por um lado entra pelo outro. */
export const WIDTH = 2560, HEIGHT = 1600;
export const CELL = 40;
export const COLS = WIDTH / CELL, ROWS = HEIGHT / CELL;
export const MAX_CREATURES = 4000, MAX_PLANTS = 6000, MAX_MEAT = 3000;

export const RULES = {
  /** Cada criatura olha e decide de tantos em tantos passos; entretanto mantém a decisão. */
  reaction: 3,
  founders: 500,
  /** Fração de carnívoros entre os fundadores. */
  hunters: 0.1,
  startPlants: 3500,
  /** Tentativas de germinação por passo; a fertilidade do local decide se vingam. */
  sprouts: 80,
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
  /** Curvatura da digestão, de 1 (linear) a 2 (quadrática): acima de 1, comer de tudo rende menos do que especializar-se. */
  special: 1.5,
  /** Energia arrancada por passo por um carnívoro puro de raio 8 a uma presa igual. */
  bite: 0.7,
  /** Quanto a dor abranda: a presa mordida não foge à velocidade toda. */
  grip: 0.6,
  /** Distância a que se morde, além do contacto. */
  lunge: 2,
  /** Custo por passo de atacar, com ou sem presa. */
  strike: 0.004,
  /** Energia da carne que se engole por passo, por unidade de raio 8. */
  mouthful: 0.4,
  /** Energia que cada pedaço de carne perde por passo, a apodrecer. */
  rot: 0.0015,
  /** De tantos em tantos passos, a maré traz larvas de linhagens que já viveram na poça. */
  tide: 1200,
  /** Larvas por maré, para cada uma das três dietas. */
  larvae: 5,
  /** Uma seca dura este número de passos... */
  drought: 1500,
  /** ...deixa germinar só esta fração das plantas... */
  parched: 0.3,
  /** ...e seca até este número de plantas por passo. */
  wither: 2,
};

/** Larvas guardadas para cada dieta. */
const BROOD = 24;

export interface WorldOptions {
  /** Genomas iniciais, concatenados. Sem eles, os fundadores são aleatórios. */
  genomes?: Float32Array;
  /** Etiqueta hereditária de cada genoma inicial. */
  tags?: Uint8Array;
}

export interface WorldState {
  seed: string; tick: number; births: number; deaths: number; kills: number; arrivals: number;
  count: number; plants: number; meat: number; drought: number; nextId: number; nextSpecies: number; rng: number[];
  species: (Omit<Species, "body" | "type"> & { body: number[]; type: boolean })[];
}

export class World {
  readonly seed: string;
  tick = 0;
  births = 0;
  deaths = 0;
  /** Mortes causadas por mordidas. */
  kills = 0;
  /** Larvas trazidas pela maré. */
  arrivals = 0;
  readonly ancestry = new Ancestry();
  /** Criatura em observação (ver `observe`). Observar não altera o mundo. */
  watch = 0;
  readonly mind = { input: new Float32Array(INPUTS), hidden: new Float32Array(HIDDEN), output: new Float32Array(OUTPUTS) };
  /** Como morreu a última criatura observada; killer 0 significa fome ou velhice. */
  obituary: { id: number; tick: number; killer: number } | null = null;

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
  private readonly strike = new Float32Array(MAX_CREATURES);
  /** Dor: 1 ao ser mordida, a desvanecer. */
  readonly pain = new Float32Array(MAX_CREATURES);
  /** Presas mortas e crias tidas por cada criatura. */
  readonly prey = new Uint16Array(MAX_CREATURES);
  readonly children = new Uint16Array(MAX_CREATURES);
  private readonly killer = new Uint32Array(MAX_CREATURES);
  readonly age = new Uint32Array(MAX_CREATURES);
  readonly generation = new Uint32Array(MAX_CREATURES);
  readonly id = new Uint32Array(MAX_CREATURES);
  readonly tag = new Uint8Array(MAX_CREATURES);
  readonly species = new Uint32Array(MAX_CREATURES);
  readonly taxonomy = new Taxonomy();
  readonly genes = new Float32Array(MAX_CREATURES * GENES);

  plants = 0;
  readonly plantX = new Float32Array(MAX_PLANTS);
  readonly plantY = new Float32Array(MAX_PLANTS);
  meat = 0;
  readonly meatX = new Float32Array(MAX_MEAT);
  readonly meatY = new Float32Array(MAX_MEAT);
  readonly meatEnergy = new Float32Array(MAX_MEAT);
  /** Fertilidade de cada célula, em [0, 1]. */
  readonly fertility = new Float32Array(COLS * ROWS);
  /** 1 nas células com rocha. */
  readonly wall = new Uint8Array(COLS * ROWS);
  /** Muda sempre que as rochas mudam, para quem as desenha. */
  wallVersion = 0;
  /** Células com rocha. */
  walls = 0;
  /** Passos de seca que faltam. */
  drought = 0;

  private readonly rng: Rng;
  private nextId = 1;
  /** Larvas ao largo: BROOD por dieta, substituídas ao acaso pelos nascimentos. */
  private readonly larvaGenes = new Float32Array(3 * BROOD * GENES);
  private readonly larvaParent = new Uint32Array(3 * BROOD);
  private readonly larvaGeneration = new Uint32Array(3 * BROOD);
  private readonly larvaTag = new Uint8Array(3 * BROOD);
  private readonly larvaSpecies = new Uint32Array(3 * BROOD);
  /** Onde nasceu: a maré devolve-a para ali perto. */
  private readonly larvaX = new Float32Array(3 * BROOD);
  private readonly larvaY = new Float32Array(3 * BROOD);
  private readonly plantHead = new Int32Array(COLS * ROWS);
  private readonly plantNext = new Int32Array(MAX_PLANTS);
  private readonly plantCount = new Uint8Array(COLS * ROWS);
  private readonly eaten = new Uint8Array(MAX_PLANTS);
  private readonly meatHead = new Int32Array(COLS * ROWS).fill(-1);
  private readonly meatNext = new Int32Array(MAX_MEAT);
  private readonly bodyHead = new Int32Array(COLS * ROWS);
  private readonly bodyNext = new Int32Array(MAX_CREATURES);
  private readonly input = new Float32Array(INPUTS);
  private readonly hidden = new Float32Array(HIDDEN);
  /** Quadrado da distância ao vizinho mais próximo em cada setor. */
  private readonly near = new Float64Array(EYES * 3);
  /** Criatura mais próxima em cada setor, ou -1. */
  private readonly seen = new Int32Array(EYES);

  constructor(seed: string, options: WorldOptions = {}) {
    this.seed = seed;
    this.rng = new Rng(seed);
    this.shapeLand();
    for (let i = 0; i < 200_000 && this.plants < RULES.startPlants; i++) this.sprout();
    const founders = Math.min(MAX_CREATURES, options.genomes ? options.genomes.length / GENES : RULES.founders);
    for (let i = 0; i < founders; i++) {
      if (options.genomes) this.genes.set(options.genomes.subarray(i * GENES, (i + 1) * GENES), i * GENES);
      else randomGenome(this.genes, i * GENES, this.rng, RULES.hunters);
      this.place(i, this.rng.next() * WIDTH, this.rng.next() * HEIGHT);
      this.energy[i] = maxEnergy(this.radius(i)) * 0.6;
      this.tag[i] = options.tags?.[i] ?? 0;
      this.christen(i, 0, 0, this.taxonomy.found(this.genes, i * GENES, 0));
      this.count++;
    }
  }

  gene(i: number, k: number): number { return this.genes[i * GENES + k]!; }
  radius(i: number): number { return trait(SIZE, this.gene(i, SIZE)); }

  step(): void {
    const sprouts = this.drought ? RULES.sprouts * RULES.parched : RULES.sprouts;
    for (let i = 0; i < sprouts; i++) this.sprout();
    if (this.drought) { this.wither(); this.drought--; }
    this.indexBodies();
    // Quem nasce neste passo só começa a agir no seguinte.
    const n = this.count;
    for (let i = 0; i < n; i++) this.live(i);
    this.bury();
    this.clearEaten();
    this.indexMeat(RULES.rot);
    this.tick++;
    if (this.tick % RULES.tide === 0) this.bringLarvae();
  }

  /** Começa uma seca, ou acaba a que estiver a decorrer. */
  setDrought(on: boolean): void { this.drought = on ? RULES.drought : 0; }

  /** Põe ou tira rocha à volta de um ponto. As plantas tapadas morrem; as criaturas podem sair. */
  paintWall(x: number, y: number, on: boolean): void {
    const cell = cellAt(wrap(x, WIDTH), wrap(y, HEIGHT));
    if (this.wall[cell] === Number(on)) return;
    this.wall[cell] = Number(on);
    this.walls += on ? 1 : -1;
    this.wallVersion++;
    if (!on) return;
    for (let p = this.plantHead[cell]!; p >= 0; p = this.plantNext[p]!) this.eaten[p] = 1;
    this.plantCount[cell] = 0;
    this.clearEaten();
  }

  clearWalls(): void {
    this.wall.fill(0);
    this.walls = 0;
    this.wallVersion++;
  }

  /** Repõe um conjunto inteiro de rochas. */
  setWalls(walls: Uint8Array): void {
    walls.forEach((on, cell) => { if (on) this.paintWall(((cell % COLS) + 0.5) * CELL, (Math.floor(cell / COLS) + 0.5) * CELL, true); });
  }

  /** Tenta semear `n` plantas num círculo. Devolve quantas couberam. */
  sow(x: number, y: number, radius: number, n: number): number {
    const before = this.plants;
    for (let i = 0; i < n; i++) {
      const dx = (this.rng.next() * 2 - 1) * radius, dy = (this.rng.next() * 2 - 1) * radius;
      if (dx * dx + dy * dy < radius * radius) this.plant(wrap(x + dx, WIDTH), wrap(y + dy, HEIGHT));
    }
    return this.plants - before;
  }

  /** Junta cópias de uma criatura viva, à volta dela. Devolve quantas couberam. */
  copy(id: number, n: number): number {
    const from = this.id.subarray(0, this.count).indexOf(id);
    if (from < 0) return 0;
    let made = 0;
    for (; made < n && this.count < MAX_CREATURES; made++) {
      const i = this.count++;
      this.genes.copyWithin(i * GENES, from * GENES, (from + 1) * GENES);
      this.settle(i, this.x[from]!, this.y[from]!, 90);
      this.tag[i] = this.tag[from]!;
      this.christen(i, id, this.generation[from]!, this.species[from]!);
      this.arrivals++;
    }
    return made;
  }

  /** Colunas das criaturas, pelo nome. */
  private columns(): Arrays {
    const { x, y, dirX, dirY, velocity, energy, turn, thrust, breed, strike, pain, prey, children, killer, age, generation, id, tag, species } = this;
    return { x, y, dirX, dirY, velocity, energy, turn, thrust, breed, strike, pain, prey, children, killer, age, generation, id, tag, species };
  }
  /** Arrays de tamanho fixo. */
  private tables(): Arrays {
    const { fertility, wall, larvaGenes, larvaParent, larvaGeneration, larvaTag, larvaSpecies, larvaX, larvaY } = this;
    return { fertility, wall, larvaGenes, larvaParent, larvaGeneration, larvaTag, larvaSpecies, larvaX, larvaY };
  }

  /** Estado completo entre dois passos. */
  export(): { state: WorldState; arrays: Arrays } {
    const { seed, tick, births, deaths, kills, arrivals, count, plants, meat, drought, nextId } = this;
    const kinds = [...this.taxonomy.all.values()], types = kinds.filter((s) => s.type);
    const arrays: Arrays = { genes: this.genes.slice(0, count * GENES) };
    for (const [name, a] of Object.entries(this.columns())) arrays[name] = a.slice(0, count);
    for (const [name, a] of Object.entries(this.tables())) arrays[name] = a.slice();
    arrays.plantX = this.plantX.slice(0, plants); arrays.plantY = this.plantY.slice(0, plants);
    arrays.meatX = this.meatX.slice(0, meat); arrays.meatY = this.meatY.slice(0, meat); arrays.meatEnergy = this.meatEnergy.slice(0, meat);
    const line = this.ancestry.export(nextId - 1);
    arrays.lineParent = line.parent; arrays.lineBorn = line.born; arrays.lineGeneration = line.generation; arrays.lineBody = line.body;
    arrays.types = new Float32Array(types.length * GENES);
    types.forEach((s, n) => arrays.types!.set(s.type!, n * GENES));
    return {
      state: {
        seed, tick, births, deaths, kills, arrivals, count, plants, meat, drought, nextId, rng: this.rng.state, nextSpecies: this.taxonomy.nextId,
        species: kinds.map((s) => ({ ...s, body: [...s.body], type: s.type !== null })),
      },
      arrays,
    };
  }

  static import(state: WorldState, arrays: Arrays): World {
    const w = new World(String(state.seed).slice(0, 40), { genomes: new Float32Array(0) });
    const whole = (v: unknown, most = 0xffffffff): number => {
      if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > most) throw new SnapshotError("invalid");
      return v;
    };
    const fill = (to: Arrays[string], name: string, length: number): void => {
      const from = arrays[name];
      if (!from || from.constructor !== to.constructor || from.length !== length) throw new SnapshotError("invalid");
      if (from instanceof Float32Array && !from.every(Number.isFinite)) throw new SnapshotError("invalid");
      to.set(from);
    };
    w.tick = whole(state.tick); w.births = whole(state.births); w.deaths = whole(state.deaths);
    w.kills = whole(state.kills); w.arrivals = whole(state.arrivals); w.drought = whole(state.drought);
    w.nextId = whole(state.nextId); w.rng.state = state.rng;
    w.count = whole(state.count, MAX_CREATURES); w.plants = whole(state.plants, MAX_PLANTS); w.meat = whole(state.meat, MAX_MEAT);
    fill(w.genes, "genes", w.count * GENES);
    for (const [name, a] of Object.entries(w.columns())) fill(a, name, w.count);
    for (const [name, a] of Object.entries(w.tables())) fill(a, name, a.length);
    for (const [name, a] of Object.entries({ plantX: w.plantX, plantY: w.plantY })) fill(a, name, w.plants);
    for (const [name, a] of Object.entries({ meatX: w.meatX, meatY: w.meatY, meatEnergy: w.meatEnergy })) fill(a, name, w.meat);
    // Uma posição fora do mundo ou um gene fora dos limites rebentaria os índices mais tarde.
    const inside = (a: Float32Array, n: number, size: number): boolean => a.subarray(0, n).every((v) => v >= 0 && v < size);
    if (![[w.x, w.count, WIDTH], [w.y, w.count, HEIGHT], [w.plantX, w.plants, WIDTH], [w.plantY, w.plants, HEIGHT], [w.meatX, w.meat, WIDTH], [w.meatY, w.meat, HEIGHT]]
      .every(([a, n, size]) => inside(a as Float32Array, n as number, size as number))) throw new SnapshotError("invalid");
    for (const [all, n] of [[w.genes, w.count], [w.larvaGenes, 3 * BROOD]] as const)
      for (let i = 0; i < n; i++) for (let k = 0; k < BODY; k++) if (!(all[i * GENES + k]! >= 0 && all[i * GENES + k]! <= 1)) throw new SnapshotError("invalid");

    const line = { parent: arrays.lineParent as Uint32Array, born: arrays.lineBorn as Uint32Array, generation: arrays.lineGeneration as Uint32Array, body: arrays.lineBody as Uint8Array };
    if (line.parent.length !== w.nextId || line.body.length !== w.nextId * BODY) throw new SnapshotError("invalid");
    // Os pais têm sempre id menor: garante que a linhagem acaba.
    if (line.parent.some((p, id) => p >= Math.max(1, id))) throw new SnapshotError("invalid");
    w.ancestry.import(line);

    w.taxonomy.nextId = whole(state.nextSpecies);
    let n = 0;
    for (const s of state.species) {
      const type = s.type ? (arrays.types as Float32Array).slice(n * GENES, ++n * GENES) : null;
      if ((type && type.length !== GENES) || s.body.length !== BODY) throw new SnapshotError("invalid");
      const kept: Species = {
        id: whole(s.id), parent: whole(s.parent), root: whole(s.root), born: whole(s.born), ended: whole(s.ended),
        count: whole(s.count), peak: whole(s.peak), body: Float32Array.from(s.body), type,
      };
      if (kept.parent >= kept.id) throw new SnapshotError("invalid");
      w.taxonomy.all.set(kept.id, kept);
    }
    for (let i = 0; i < w.count; i++) if (!w.taxonomy.all.has(w.species[i]!)) throw new SnapshotError("invalid");

    w.walls = w.wall.reduce((sum, v) => sum + v, 0);
    w.wallVersion = 1;
    w.reindex();
    return w;
  }

  /** Refaz os índices por célula a partir das posições. */
  private reindex(): void {
    this.plantCount.fill(0);
    for (let p = 0; p < this.plants; p++) this.plantCount[cellAt(this.plantX[p]!, this.plantY[p]!)]!++;
    this.clearEaten();
    this.indexMeat(0);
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
    mix(this.meatX, this.meat); mix(this.meatY, this.meat); mix(this.meatEnergy, this.meat);
    return h >>> 0;
  }

  /** Passa a mostrar em `mind` o cérebro desta criatura, começando pelo que ela sente agora. */
  observe(id: number): void {
    this.watch = id;
    const i = this.id.subarray(0, this.count).indexOf(id);
    if (i < 0) return;
    // Pensar aqui é só para mostrar: as decisões que ela já tomou mantêm-se.
    const { turn, thrust, breed, strike } = this, kept = [turn[i]!, thrust[i]!, breed[i]!, strike[i]!] as const;
    const g = i * GENES, genes = this.genes;
    this.indexBodies();
    this.think(i, trait(RANGE, genes[g + RANGE]!), trait(FOV, genes[g + FOV]!), trait(SPEED, genes[g + SPEED]!), maxEnergy(this.radius(i)));
    [turn[i], thrust[i], breed[i], strike[i]] = kept;
  }

  private live(i: number): void {
    // Morta por uma mordida já neste passo.
    if (this.energy[i]! <= 0) return;
    const g = i * GENES, genes = this.genes;
    const r = trait(SIZE, genes[g + SIZE]!), bulk = r / 8;
    const top = trait(SPEED, genes[g + SPEED]!);
    const range = trait(RANGE, genes[g + RANGE]!), fov = trait(FOV, genes[g + FOV]!);
    const full = maxEnergy(r);

    // As idas ao cérebro alternam-se pelo id, para repartir o trabalho pelos passos.
    if ((this.tick + this.id[i]!) % RULES.reaction === 0) this.think(i, range, fov, top, full);
    const turn = this.turn[i]!, thrust = this.thrust[i]!, breed = this.breed[i]!;
    this.pain[i] = this.pain[i]! * 0.95;

    // Movimento: os corpos grandes viram mais devagar.
    const angle = turn * (0.28 - r * 0.012), c = cos(angle), s = sin(angle);
    let dx = this.dirX[i]! * c - this.dirY[i]! * s, dy = this.dirX[i]! * s + this.dirY[i]! * c;
    const norm = 1 / Math.sqrt(dx * dx + dy * dy);
    dx *= norm; dy *= norm;
    this.dirX[i] = dx; this.dirY[i] = dy;
    const v = (this.velocity[i] = this.velocity[i]! * 0.8 + top * thrust * (1 - RULES.grip * this.pain[i]!) * 0.2);
    this.travel(i, dx * v, dy * v);

    // Custos.
    const age = ++this.age[i]!, old = age / RULES.ageing;
    let energy = this.energy[i]!;
    // O metabolismo cresce com o raio e não com a massa: ser grande sai mais barato por quilo.
    energy -= (RULES.basal * bulk + (RULES.sight * range * fov) / 300) * (1 + old * old) + (RULES.motion * bulk * v * v) / 4;

    const diet = genes[g + DIET]!;
    energy = this.graze(i, r, energy, full, digest(1 - diet));
    energy = this.scavenge(i, r, energy, full, digest(diet));
    if (this.strike[i]! > 0) energy = this.attack(i, r, diet, energy - RULES.strike * bulk, full);

    if (breed > 0 && age > RULES.maturity && energy > full * 0.5 && this.count < MAX_CREATURES) {
      const gift = energy * trait(INVEST, genes[g + INVEST]!);
      const child = this.count, to = child * GENES;
      mutate(genes, g, genes, to, this.rng);
      const cr = trait(SIZE, genes[to + SIZE]!);
      const start = gift - (RULES.bodyCost * cr * cr) / 64;
      if (start > 0) {
        // Atrás da mãe, ou em cima dela se aí houver rocha.
        const back = r + cr, cx = wrap(this.x[i]! - dx * back, WIDTH), cy = wrap(this.y[i]! - dy * back, HEIGHT);
        const free = !this.wall[cellAt(cx, cy)];
        this.place(child, free ? cx : this.x[i]!, free ? cy : this.y[i]!);
        this.energy[child] = Math.min(start, maxEnergy(cr));
        this.tag[child] = this.tag[i]!;
        this.christen(child, this.id[i]!, this.generation[i]! + 1, this.taxonomy.classify(this.species[i]!, genes, to, this.tick));
        this.release(child);
        this.count++;
        this.births++;
        this.children[i]!++;
        energy -= gift;
      }
    }
    this.energy[i] = energy;
  }

  /** Anda, deslizando ao longo das rochas. Quem estiver debaixo de uma pode sair. */
  private travel(i: number, dx: number, dy: number): void {
    const x = this.x[i]!, y = this.y[i]!, nx = wrap(x + dx, WIDTH), ny = wrap(y + dy, HEIGHT);
    if (this.walls && !this.wall[cellAt(x, y)]) {
      const goX = !this.wall[cellAt(nx, y)], goY = !this.wall[cellAt(x, ny)];
      // Exigir um dos lados livre impede que se passe entre duas rochas em diagonal.
      if (!((goX || goY) && !this.wall[cellAt(nx, ny)])) {
        if (goX) this.x[i] = nx; else if (goY) this.y[i] = ny;
        return;
      }
    }
    this.x[i] = nx; this.y[i] = ny;
  }

  /** Mede a rocha em cada setor e esconde o que estiver para lá dela. */
  private feelRocks(x: number, y: number, dx: number, dy: number, range: number, fov: number): void {
    const near = this.near, input = this.input;
    for (let e = 0; e < EYES; e++) {
      const a = fov * ((e + 0.5) / EYES - 0.5), c = cos(a), s = sin(a), ux = dx * c - dy * s, uy = dx * s + dy * c;
      let d = 12;
      while (d < range && !this.wall[cellAt(wrap(x + ux * d, WIDTH), wrap(y + uy * d, HEIGHT))]) d += 12;
      if (d >= range) continue;
      input[EYES * 4 + e] = 1 - d / range;
      for (let k = e; k < EYES * 3; k += EYES) if (near[k]! > d * d) near[k] = range * range;
      if (near[EYES + e]! >= range * range) this.seen[e] = -1;
    }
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
      if (o === 0) this.turn[i] = sum; else if (o === 1) this.thrust[i] = (sum + 1) / 2; else if (o === 2) this.breed[i] = sum; else this.strike[i] = sum;
    }
    if (this.id[i] !== this.watch) return;
    this.mind.input.set(input);
    this.mind.hidden.set(hidden);
    this.mind.output.set([this.turn[i]!, this.thrust[i]!, this.breed[i]!, this.strike[i]!]);
  }

  /** Preenche as entradas do cérebro. */
  private sense(i: number, range: number, fov: number, top: number, full: number): void {
    const input = this.input;
    const x = this.x[i]!, y = this.y[i]!, dx = this.dirX[i]!, dy = this.dirY[i]!;
    const reach = range * range;
    const near = this.near.fill(reach), seen = this.seen.fill(-1);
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
          if (d2 >= reach) continue;
          const eye = glimpse(near, EYES, d2, ox * dx + oy * dy, dx * oy - dy * ox, fov);
          if (eye >= 0) seen[eye - EYES] = b;
        }
        for (let m = this.meatHead[cell]!; m >= 0; m = this.meatNext[m]!) {
          const ox = this.meatX[m]! + shiftX, oy = this.meatY[m]! + shiftY, d2 = ox * ox + oy * oy;
          if (d2 < reach) glimpse(near, EYES * 2, d2, ox * dx + oy * dy, dx * oy - dy * ox, fov);
        }
      }
    }
    input.fill(0, EYES * 4, EYES * 5);
    if (this.walls) this.feelRocks(x, y, dx, dy, range, fov);
    for (let e = 0; e < EYES * 3; e++) input[e] = near[e]! < reach ? 1 - Math.sqrt(near[e]!) / range : 0;
    const own = this.radius(i);
    for (let e = 0; e < EYES; e++) {
      const b = seen[e]!;
      // De 0 (presa fácil) a 1 (carnívoro com pelo menos o dobro do tamanho).
      input[EYES * 3 + e] = b < 0 ? 0 : Math.min(1, (this.gene(b, DIET) * this.radius(b)) / own / 2);
    }
    const rest = EYES * SIGNALS;
    input[rest] = this.energy[i]! / full;
    input[rest + 1] = this.velocity[i]! / top;
    // Cheiro: densidade de plantas junto a cada antena, 45 graus para cada lado.
    const a = CELL * 0.8;
    input[rest + 2] = this.smell(x + (dx + dy) * a, y + (dy - dx) * a);
    input[rest + 3] = this.smell(x + (dx - dy) * a, y + (dy + dx) * a);
    input[rest + 4] = this.pain[i]!;
    input[rest + 5] = 1;
  }

  private smell(x: number, y: number): number {
    return this.plantCount[cellAt(wrap(x, WIDTH), wrap(y, HEIGHT))]! / RULES.crowding;
  }

  private graze(i: number, r: number, energy: number, full: number, yields: number): number {
    const x = this.x[i]!, y = this.y[i]!, reach = (r + 3) * (r + 3), meal = (yields * RULES.plantEnergy * r) / (r + RULES.waste);
    // Um carnívoro quase não digere plantas: deixa-as para quem as aproveita.
    if (yields < 0.1) return energy;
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

  private scavenge(i: number, r: number, energy: number, full: number, yields: number): number {
    if (yields < 0.1) return energy;
    const x = this.x[i]!, y = this.y[i]!, reach = (r + 4) * (r + 4);
    let room = Math.min((RULES.mouthful * r) / 8, (full - energy) / yields);
    const c0 = Math.floor((x - r - 4) / CELL), c1 = Math.floor((x + r + 4) / CELL);
    const r0 = Math.floor((y - r - 4) / CELL), r1 = Math.floor((y + r + 4) / CELL);
    for (let row = r0; row <= r1; row++) for (let col = c0; col <= c1; col++) {
      const cell = ((row + ROWS) % ROWS) * COLS + ((col + COLS) % COLS);
      for (let m = this.meatHead[cell]!; m >= 0 && room > 0; m = this.meatNext[m]!) {
        const ox = delta(this.meatX[m]! - x, WIDTH), oy = delta(this.meatY[m]! - y, HEIGHT);
        if (ox * ox + oy * oy >= reach) continue;
        const bit = Math.min(room, Math.max(0, this.meatEnergy[m]!));
        this.meatEnergy[m] = this.meatEnergy[m]! - bit;
        room -= bit;
        energy += bit * yields;
      }
    }
    return energy;
  }

  /** Morde a criatura mais próxima que esteja encostada e à frente. */
  private attack(i: number, r: number, diet: number, energy: number, full: number): number {
    const x = this.x[i]!, y = this.y[i]!, dx = this.dirX[i]!, dy = this.dirY[i]!, far = r + 14 + RULES.lunge;
    const c0 = Math.floor((x - far) / CELL), c1 = Math.floor((x + far) / CELL);
    const r0 = Math.floor((y - far) / CELL), r1 = Math.floor((y + far) / CELL);
    let victim = -1, nearest = Infinity;
    for (let row = r0; row <= r1; row++) for (let col = c0; col <= c1; col++) {
      const cell = ((row + ROWS) % ROWS) * COLS + ((col + COLS) % COLS);
      for (let b = this.bodyHead[cell]!; b >= 0; b = this.bodyNext[b]!) {
        if (b === i || this.energy[b]! <= 0) continue;
        const ox = delta(this.x[b]! - x, WIDTH), oy = delta(this.y[b]! - y, HEIGHT), d2 = ox * ox + oy * oy;
        const touch = r + this.radius(b) + RULES.lunge;
        if (d2 < touch * touch && d2 < nearest && ox * dx + oy * dy > 0) { victim = b; nearest = d2; }
      }
    }
    if (victim < 0) return energy;
    const ratio = Math.min(2, r / this.radius(victim));
    const damage = Math.min(this.energy[victim]!, ((RULES.bite * r * r) / 64) * diet * ratio);
    this.energy[victim] = this.energy[victim]! - damage;
    this.pain[victim] = 1;
    if (this.energy[victim]! <= 0) { this.kills++; this.prey[i]!++; this.killer[victim] = this.id[i]!; }
    return Math.min(full, energy + damage * digest(diet));
  }

  /** Apodrece a carne, deita fora a que acabou e refaz o índice. */
  private indexMeat(rot: number): void {
    let n = 0;
    this.meatHead.fill(-1);
    for (let m = 0; m < this.meat; m++) {
      const energy = this.meatEnergy[m]! - rot;
      if (energy <= 0) continue;
      this.meatEnergy[n] = energy;
      const x = (this.meatX[n] = this.meatX[m]!), y = (this.meatY[n] = this.meatY[m]!), cell = cellAt(x, y);
      this.meatNext[n] = this.meatHead[cell]!;
      this.meatHead[cell] = n++;
    }
    this.meat = n;
  }

  private sprout(): void {
    const x = wrap(this.rng.next() * WIDTH, WIDTH), y = wrap(this.rng.next() * HEIGHT, HEIGHT), luck = this.rng.next();
    if (luck <= this.fertility[cellAt(x, y)]!) this.plant(x, y);
  }

  private plant(x: number, y: number): void {
    const cell = cellAt(x, y);
    if (this.plants >= MAX_PLANTS || this.wall[cell] || this.plantCount[cell]! >= RULES.crowding) return;
    const p = this.plants++;
    this.plantX[p] = x; this.plantY[p] = y;
    this.plantNext[p] = this.plantHead[cell]!;
    this.plantHead[cell] = p;
    this.plantCount[cell]!++;
  }

  private wither(): void {
    for (let n = 0; n < RULES.wither && this.plants; n++) {
      const p = Math.floor(this.rng.next() * this.plants);
      if (this.eaten[p]) continue;
      this.eaten[p] = 1;
      this.plantCount[cellAt(this.plantX[p]!, this.plantY[p]!)]!--;
    }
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

  /** Instala uma criatura à volta de um ponto, sem atravessar rochas para lá chegar. */
  private settle(i: number, x: number, y: number, radius: number): void {
    const angle = this.rng.next() * TAU, far = this.rng.next() * radius, ux = cos(angle), uy = sin(angle);
    let d = 0;
    while (d < far && !this.wall[cellAt(wrap(x + ux * (d + 8), WIDTH), wrap(y + uy * (d + 8), HEIGHT))]) d += 8;
    this.place(i, x + ux * d, y + uy * d);
    this.energy[i] = maxEnergy(this.radius(i)) * 0.6;
  }

  private christen(i: number, parent: number, generation: number, species: number): void {
    this.species[i] = species;
    this.taxonomy.join(species);
    this.id[i] = this.nextId++;
    this.generation[i] = generation;
    this.ancestry.add(this.id[i]!, parent, this.tick, generation, this.genes, i * GENES);
  }

  /** Uma cópia da cria vai para o largo, no lugar de outra larva da mesma dieta. */
  private release(i: number): void {
    const slot = dietClass(this.gene(i, DIET)) * BROOD + Math.floor(this.rng.next() * BROOD);
    this.larvaGenes.set(this.genes.subarray(i * GENES, (i + 1) * GENES), slot * GENES);
    this.larvaParent[slot] = this.id[i]!;
    this.larvaGeneration[slot] = this.generation[i]!;
    this.larvaTag[slot] = this.tag[i]!;
    this.larvaSpecies[slot] = this.species[i]!;
    this.larvaX[slot] = this.x[i]!; this.larvaY[slot] = this.y[i]!;
  }

  private bringLarvae(): void {
    for (let n = 0; n < RULES.larvae * 3 && this.count < MAX_CREATURES; n++) {
      const slot = (n % 3) * BROOD + Math.floor(this.rng.next() * BROOD);
      if (!this.larvaParent[slot]) continue;
      const i = this.count++;
      this.genes.set(this.larvaGenes.subarray(slot * GENES, (slot + 1) * GENES), i * GENES);
      this.settle(i, this.larvaX[slot]!, this.larvaY[slot]!, 120);
      this.tag[i] = this.larvaTag[slot]!;
      // A espécie pode ter-se extinguido entretanto.
      const kin = this.larvaSpecies[slot]!;
      this.christen(i, this.larvaParent[slot]!, this.larvaGeneration[slot]!, this.taxonomy.all.has(kin) ? kin : this.taxonomy.found(this.genes, i * GENES, this.tick));
      this.arrivals++;
    }
  }

  /** Retira os mortos, tapando cada lugar com a última criatura. */
  private bury(): void {
    for (let i = this.count - 1; i >= 0; i--) {
      if (this.energy[i]! > 0) continue;
      if (this.meat < MAX_MEAT) {
        // O corpo devolve o que custou a construir.
        const m = this.meat++, r = this.radius(i);
        this.meatX[m] = this.x[i]!; this.meatY[m] = this.y[i]!; this.meatEnergy[m] = (RULES.bodyCost * r * r) / 64;
      }
      const last = --this.count;
      this.deaths++;
      this.taxonomy.leave(this.species[i]!, this.tick);
      if (this.id[i] === this.watch) this.obituary = { id: this.watch, tick: this.tick, killer: this.killer[i]! };
      if (i === last) continue;
      for (const a of [this.x, this.y, this.dirX, this.dirY, this.velocity, this.energy, this.turn, this.thrust, this.breed, this.strike, this.pain, this.prey, this.children, this.killer, this.age, this.generation, this.id, this.tag, this.species])
        a[i] = a[last]!;
      this.genes.copyWithin(i * GENES, last * GENES, (last + 1) * GENES);
    }
  }

  private place(i: number, x: number, y: number): void {
    const heading = this.rng.next() * TAU, c = cos(heading), s = sin(heading), n = 1 / Math.sqrt(c * c + s * s);
    this.x[i] = wrap(x, WIDTH); this.y[i] = wrap(y, HEIGHT);
    this.dirX[i] = c * n; this.dirY[i] = s * n;
    this.velocity[i] = this.turn[i] = this.thrust[i] = this.breed[i] = this.strike[i] = this.pain[i] = 0;
    this.prey[i] = this.children[i] = this.killer[i] = this.age[i] = 0;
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

/** Fração aproveitada de um alimento por quem tem esta afinidade com ele, de 0 a 1. */
const digest = (affinity: number): number => {
  // Mistura de x com x²: evita Math.pow, que pode variar entre browsers.
  const t = RULES.special - 1;
  return affinity * (1 - t) + affinity * affinity * t;
};

/** Regista um vizinho no setor onde cai, se for o mais próximo. Devolve o setor, ou -1. `ahead` e `side` são relativos à direção. */
function glimpse(near: Float64Array, base: number, d2: number, ahead: number, side: number, fov: number): number {
  if (d2 >= near[base]! && d2 >= near[base + 1]! && d2 >= near[base + 2]! && d2 >= near[base + 3]! && d2 >= near[base + 4]!) return -1;
  const from = atan2(side, ahead) + fov / 2;
  if (from <= 0 || from >= fov) return -1;
  const eye = base + Math.min(EYES - 1, Math.floor(from * (EYES / fov)));
  if (d2 >= near[eye]!) return -1;
  near[eye] = d2;
  return eye;
}

/** 0 herbívoro, 1 omnívoro, 2 carnívoro: a dieta partida em três partes iguais. */
export const dietClass = (diet: number): number => Math.min(2, Math.floor(diet * 3));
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
