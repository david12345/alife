import { BODY, GENES, HUE } from "./genome.ts";

export interface Species {
  id: number;
  /** Espécie de onde divergiu, ou 0. */
  parent: number;
  /** Espécie fundadora da linhagem: dá o género do nome. */
  root: number;
  born: number;
  /** Passo da extinção, ou 0 se ainda vive. */
  ended: number;
  count: number;
  peak: number;
  /** Corpo do exemplar que a definiu. */
  body: Float32Array;
  /** Genoma completo do exemplar; só enquanto há descendentes para comparar. */
  type: Float32Array | null;
}

/** Quadrado da distância genética a partir da qual uma cria já é de outra espécie. */
const SPLIT = 0.8;
/** Espécies extintas que nunca chegaram a este tamanho são esquecidas. */
export const NOTABLE = 8;

function distance(a: Float32Array, at: number, type: Float32Array): number {
  let brain = 0, body = 0;
  for (let k = 0; k < HUE; k++) body += (a[at + k]! - type[k]!) ** 2;
  for (let k = BODY; k < GENES; k++) brain += (a[at + k]! - type[k]!) ** 2;
  // O corpo tem poucos genes, mas uma mudança de dieta ou tamanho conta muito.
  return brain / (GENES - BODY) + (8 * body) / HUE;
}

/** Reparte as criaturas por espécies à medida que nascem. Só observa: não influencia a simulação. */
export class Taxonomy {
  readonly all = new Map<number, Species>();
  nextId = 1;

  /** Espécie de um fundador: cada um começa a sua. */
  found(genes: Float32Array, at: number, tick: number): number { return this.create(0, genes, at, tick).id; }

  /** Espécie de uma cria: a da mãe, uma aparentada já formada, ou uma nova. */
  classify(mother: number, genes: Float32Array, at: number, tick: number): number {
    const own = this.all.get(mother);
    if (!own?.type) return this.create(0, genes, at, tick).id;
    let best = own, least = distance(genes, at, own.type);
    if (least > SPLIT) {
      for (const s of this.all.values()) {
        if (!s.count || !s.type || s.root !== own.root) continue;
        const d = distance(genes, at, s.type);
        if (d < least) { best = s; least = d; }
      }
      if (least > SPLIT) best = this.create(own.id, genes, at, tick);
    }
    return best.id;
  }

  join(id: number): void {
    const s = this.all.get(id)!;
    s.count++;
    s.ended = 0;
    if (s.count > s.peak) s.peak = s.count;
  }

  leave(id: number, tick: number): void {
    const s = this.all.get(id)!;
    if (--s.count) return;
    s.ended = tick;
    if (s.peak >= NOTABLE) return;
    this.all.delete(id);
    for (const c of this.all.values()) if (c.parent === id) c.parent = s.parent;
  }

  private create(parent: number, genes: Float32Array, at: number, tick: number): Species {
    const type = genes.slice(at, at + GENES), id = this.nextId++;
    const s: Species = { id, parent, root: this.all.get(parent)?.root ?? id, born: tick, ended: 0, count: 0, peak: 0, body: type.slice(0, BODY), type };
    this.all.set(id, s);
    return s;
  }
}
