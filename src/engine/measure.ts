import { BODY, DIET, GENES, HUE } from "./genome.ts";
import { Rng } from "./math.ts";
import { NOTABLE, type Species } from "./species.ts";
import { World, dietClass } from "./world.ts";

export interface TraitStats { mean: number; low: number; high: number }

/** Média e intervalo central (percentis 10 a 90) de um gene do corpo, em [0, 1]. */
export function traitStats(w: World, k: number): TraitStats {
  if (!w.count) return { mean: 0, low: 0, high: 0 };
  const v = new Float32Array(w.count);
  let sum = 0;
  for (let i = 0; i < w.count; i++) sum += v[i] = w.gene(i, k);
  v.sort();
  return { mean: sum / w.count, low: v[Math.floor(w.count * 0.1)]!, high: v[Math.floor(w.count * 0.9)]! };
}

/** Quantos herbívoros, omnívoros e carnívoros há. */
export function diets(w: World): [number, number, number] {
  const n: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < w.count; i++) n[dietClass(w.gene(i, DIET)) as 0 | 1 | 2]++;
  return n;
}

/** Espécies com pelo menos NOTABLE criaturas, da maior para a menor. */
export function livingSpecies(w: World): Species[] {
  return [...w.taxonomy.all.values()].filter((s) => s.count >= NOTABLE).sort((a, b) => b.count - a.count || a.id - b.id);
}

export function meanGeneration(w: World): number {
  let sum = 0;
  for (let i = 0; i < w.count; i++) sum += w.generation[i]!;
  return w.count ? sum / w.count : 0;
}

/** Distância genética média entre pares ao acaso; fundadores aleatórios rondam 1,4. */
export function diversity(w: World, pairs = 2000): number {
  if (w.count < 2) return 0;
  const rng = new Rng("diversity"); // gerador próprio: medir não altera o mundo
  let total = 0;
  for (let p = 0; p < pairs; p++) {
    const a = Math.floor(rng.next() * w.count) * GENES, b = Math.floor(rng.next() * w.count) * GENES;
    let d = 0;
    for (let k = BODY; k < GENES; k++) d += (w.genes[a + k]! - w.genes[b + k]!) ** 2;
    total += Math.sqrt(d / (GENES - BODY));
  }
  return total / pairs;
}

/**
 * Prova de adaptação: põe lado a lado, num mundo novo, descendentes e fundadores
 * aleatórios em número igual. Devolve a fração de descendentes ao fim de `ticks`.
 * Perto de 0,5 quer dizer que não houve melhoria nenhuma.
 */
export function rematch(evolved: World, seed: string, each = 250, ticks = 3000): number {
  const rng = new Rng(seed), fresh = new World(seed + "/fundadores");
  const genomes = new Float32Array(each * 2 * GENES), tags = new Uint8Array(each * 2);
  for (let i = 0; i < each * 2; i++) {
    // Intercalados, porque a ordem no array decide quem age primeiro.
    const src = i % 2 ? evolved : fresh, from = Math.floor(rng.next() * src.count);
    genomes.set(src.genes.subarray(from * GENES, (from + 1) * GENES), i * GENES);
    tags[i] = i % 2;
  }
  const w = new World(seed + "/arena", { genomes, tags });
  for (let t = 0; t < ticks; t++) w.step();
  let n = 0;
  for (let i = 0; i < w.count; i++) n += w.tag[i]!;
  return w.count ? n / w.count : 0;
}

export const BANDS = 12;
const LIMIT = 480;

export interface Sample {
  /** Criaturas em cada faixa de cor. */
  bands: Uint16Array;
  diets: [number, number, number];
  plants: number;
  drought: boolean;
  /** Espécies com pelo menos NOTABLE criaturas: id e quantidade. */
  species: [number, number][];
  /** Um por gene do corpo, sem a cor. */
  traits: TraitStats[];
}

/** História do mundo. Ao encher, fica com uma amostra em cada duas e abranda. */
export class Chronicle {
  private static made = 0;
  readonly id = Chronicle.made++;
  every = 20;
  readonly samples: Sample[] = [];

  record(w: World): void {
    if (w.tick % this.every) return;
    const bands = new Uint16Array(BANDS);
    for (let i = 0; i < w.count; i++) bands[Math.min(BANDS - 1, Math.floor(w.gene(i, HUE) * BANDS))]!++;
    this.samples.push({ bands, diets: diets(w), plants: w.plants, drought: w.drought > 0, species: livingSpecies(w).map((s) => [s.id, s.count]), traits: Array.from({ length: HUE }, (_, k) => traitStats(w, k)) });
    if (this.samples.length > LIMIT) {
      let n = 0;
      for (let i = 0; i < this.samples.length; i += 2) this.samples[n++] = this.samples[i]!;
      this.samples.length = n;
      this.every *= 2;
    }
  }
}
