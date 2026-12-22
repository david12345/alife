/**
 * Mundos gravados. O ficheiro tem um cabeçalho JSON e, a seguir, os arrays em binário:
 *   "POCA" | versão u32 | tamanho do JSON u32 | JSON | dados
 * Um mundo aberto continua exatamente como o original teria continuado.
 */
import { Attempt } from "./challenges.ts";
import { GENES } from "./genome.ts";
import { Chronicle, type Sample } from "./measure.ts";
import { World } from "./world.ts";

const MAGIC = 0x41434f50, VERSION = 1;
type Typed = Float32Array | Uint32Array | Uint16Array | Uint8Array;
const KINDS = { f32: Float32Array, u32: Uint32Array, u16: Uint16Array, u8: Uint8Array };
type Kind = keyof typeof KINDS;
const kindOf = (a: Typed): Kind => (Object.keys(KINDS) as Kind[]).find((k) => a instanceof KINDS[k])!;

/** Arrays com nome, para gravar e repor sem depender da ordem. */
export type Arrays = Record<string, Typed>;
export interface Saved { world: World; log: Chronicle; founders: number[]; attempt: Attempt | null }

/** O ficheiro não é um mundo, está estragado ou é de outra versão do jogo. */
export class SnapshotError extends Error {
  readonly reason: "invalid" | "version";
  constructor(reason: "invalid" | "version") { super(`Mundo gravado: ${reason}`); this.reason = reason; }
}

export function save({ world, log, founders, attempt }: Saved): Uint8Array<ArrayBuffer> {
  const { state, arrays } = world.export();
  const index = Object.entries(arrays).map(([name, a]) => ({ name, kind: kindOf(a), length: a.length }));
  const samples = log.samples.map((s) => ({ ...s, bands: [...s.bands] }));
  const json = new TextEncoder().encode(JSON.stringify({ genes: GENES, state, index, founders, attempt: attempt?.export(), every: log.every, samples }));
  const out = new Uint8Array(12 + json.length + Object.values(arrays).reduce((n, a) => n + a.byteLength, 0));
  const head = new DataView(out.buffer);
  head.setUint32(0, MAGIC, true); head.setUint32(4, VERSION, true); head.setUint32(8, json.length, true);
  out.set(json, 12);
  let at = 12 + json.length;
  for (const a of Object.values(arrays)) {
    out.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), at);
    at += a.byteLength;
  }
  return out;
}

export function load(bytes: Uint8Array): Saved {
  if (bytes.length < 12) throw new SnapshotError("invalid");
  const head = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (head.getUint32(0, true) !== MAGIC) throw new SnapshotError("invalid");
  if (head.getUint32(4, true) !== VERSION) throw new SnapshotError("version");
  try {
    let at = 12 + head.getUint32(8, true);
    const meta = JSON.parse(new TextDecoder().decode(bytes.subarray(12, at)));
    if (meta.genes !== GENES) throw new SnapshotError("version");
    const arrays: Arrays = {};
    for (const { name, kind, length } of meta.index as { name: string; kind: Kind; length: number }[]) {
      const Type = KINDS[kind], size = length * Type.BYTES_PER_ELEMENT;
      if (!Number.isInteger(length) || length < 0 || at + size > bytes.length) throw new SnapshotError("invalid");
      arrays[name] = new Type(bytes.slice(at, at + size).buffer); // cópia alinhada
      at += size;
    }
    const world = World.import(meta.state, arrays), log = new Chronicle();
    const finite = (v: unknown): number => { if (typeof v !== "number" || !Number.isFinite(v)) throw new SnapshotError("invalid"); return v; };
    log.every = finite(meta.every);
    if (!(log.every >= 1) || !meta.samples.length || meta.samples.length > 1000) throw new SnapshotError("invalid");
    for (const s of meta.samples) log.samples.push({
      bands: Uint16Array.from(s.bands as number[], finite),
      diets: [finite(s.diets[0]), finite(s.diets[1]), finite(s.diets[2])],
      plants: finite(s.plants), drought: Boolean(s.drought),
      species: (s.species as [number, number][]).map(([id, n]) => [finite(id), finite(n)]),
      traits: (s.traits as Sample["traits"]).map((v) => ({ mean: finite(v.mean), low: finite(v.low), high: finite(v.high) })),
    });
    return { world, log, founders: (meta.founders as unknown[]).map(finite), attempt: Attempt.import(meta.attempt) };
  } catch (e) {
    throw e instanceof SnapshotError ? e : new SnapshotError("invalid");
  }
}
