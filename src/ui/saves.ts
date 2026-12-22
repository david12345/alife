import { SnapshotError, load, save, type Saved } from "../engine/snapshot.ts";

export interface Entry { key: number; seed: string; tick: number; count: number; date: number }
interface Stored extends Omit<Entry, "key"> { file: Blob }
/** Limite do que se aceita descomprimir, contra ficheiros feitos para encher a memória. */
const MOST = 300 * 1024 * 1024;

export async function pack(pond: Saved): Promise<Blob> {
  return new Response(new Blob([save(pond)]).stream().pipeThrough(new CompressionStream("gzip"))).blob();
}

export async function unpack(file: Blob): Promise<Saved> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    const reader = file.stream().pipeThrough(new DecompressionStream("gzip")).getReader();
    for (let r = await reader.read(); !r.done; r = await reader.read()) {
      size += r.value.length;
      if (size > MOST) { await reader.cancel(); throw new SnapshotError("invalid"); }
      chunks.push(r.value);
    }
  } catch { throw new SnapshotError("invalid"); }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) { bytes.set(c, at); at += c.length; }
  return load(bytes);
}

function done<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((ok, fail) => { request.onsuccess = () => ok(request.result); request.onerror = () => fail(request.error); });
}
async function store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
  const open = indexedDB.open("poca-de-mare", 1);
  open.onupgradeneeded = () => open.result.createObjectStore("mundos", { autoIncrement: true });
  return (await done(open)).transaction("mundos", mode).objectStore("mundos");
}

export async function keep(pond: Saved): Promise<void> {
  const { seed, tick, count } = pond.world, file = await pack(pond);
  await done((await store("readwrite")).add({ seed, tick, count, date: Date.now(), file } satisfies Stored));
}
export async function list(): Promise<Entry[]> {
  const s = await store("readonly"), [keys, all] = await Promise.all([done(s.getAllKeys()), done(s.getAll() as IDBRequest<Stored[]>)]);
  return all.map(({ seed, tick, count, date }, n) => ({ key: keys[n] as number, seed, tick, count, date })).reverse();
}
export async function open(key: number): Promise<Saved> {
  const entry = await done((await store("readonly")).get(key) as IDBRequest<Stored | undefined>);
  if (!entry) throw new SnapshotError("invalid");
  return unpack(entry.file);
}
export async function forget(key: number): Promise<void> { await done((await store("readwrite")).delete(key)); }
