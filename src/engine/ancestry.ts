import { BODY } from "./genome.ts";

export interface Ancestor { id: number; born: number; generation: number; body: Float32Array }

/** Registo de todas as criaturas que já viveram, pelo id. Guarda só o corpo, arredondado. */
export class Ancestry {
  private parent = new Uint32Array(4096);
  private born = new Uint32Array(4096);
  private generation = new Uint32Array(4096);
  private body = new Uint8Array(4096 * BODY);

  add(id: number, parent: number, born: number, generation: number, genes: Float32Array, at: number): void {
    if (id >= this.parent.length) this.grow();
    this.parent[id] = parent; this.born[id] = born; this.generation[id] = generation;
    for (let k = 0; k < BODY; k++) this.body[id * BODY + k] = Math.round(genes[at + k]! * 255);
  }

  /** Da própria criatura até ao fundador (parent 0). */
  line(id: number): Ancestor[] {
    const line: Ancestor[] = [];
    for (; id; id = this.parent[id]!)
      line.push({ id, born: this.born[id]!, generation: this.generation[id]!, body: Float32Array.from(this.body.subarray(id * BODY, (id + 1) * BODY), (v) => v / 255) });
    return line;
  }

  /** Colunas até ao id `last`, inclusive. */
  export(last: number): { parent: Uint32Array; born: Uint32Array; generation: Uint32Array; body: Uint8Array } {
    const n = last + 1;
    return { parent: this.parent.slice(0, n), born: this.born.slice(0, n), generation: this.generation.slice(0, n), body: this.body.slice(0, n * BODY) };
  }

  import(from: { parent: Uint32Array; born: Uint32Array; generation: Uint32Array; body: Uint8Array }): void {
    while (this.parent.length < from.parent.length) this.grow();
    this.parent.set(from.parent); this.born.set(from.born); this.generation.set(from.generation); this.body.set(from.body);
  }

  private grow(): void {
    const n = this.parent.length * 2;
    const wider = <T extends Uint32Array | Uint8Array>(old: T, size: number): T => {
      const a = new (old.constructor as new (n: number) => T)(size);
      a.set(old);
      return a;
    };
    this.parent = wider(this.parent, n); this.born = wider(this.born, n);
    this.generation = wider(this.generation, n); this.body = wider(this.body, n * BODY);
  }
}
