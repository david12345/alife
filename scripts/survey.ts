/**
 * Corre muitos mundos sem gráficos e mede se sobrevivem, se variam e se evoluem.
 *   npm run survey -- --seeds 20 --ticks 30000
 */
import { availableParallelism } from "node:os";
import { parseArgs } from "node:util";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { HUE } from "../src/engine/genome.ts";
import { diversity, meanGeneration, rematch, traitStats } from "../src/engine/measure.ts";
import { World } from "../src/engine/world.ts";

interface Row { seed: string; pop: number; low: number; peak: number; plants: number; gen: number; div: number; win: number; traits: number[]; ms: number }

function run(seed: string, ticks: number): Row {
  const w = new World(seed);
  let low = Infinity, peak = 0;
  const t0 = performance.now();
  while (w.tick < ticks && w.count) {
    w.step();
    low = Math.min(low, w.count); peak = Math.max(peak, w.count);
  }
  const ms = (performance.now() - t0) / w.tick;
  return {
    seed, pop: w.count, low, peak, plants: w.plants, gen: meanGeneration(w), div: diversity(w),
    win: w.count ? rematch(w, seed) : 0, ms, traits: Array.from({ length: HUE }, (_, k) => traitStats(w, k).mean),
  };
}

if (!isMainThread) {
  const { ticks } = workerData as { ticks: number };
  parentPort!.on("message", (seed: string) => parentPort!.postMessage(run(seed, ticks)));
} else {
  const { values } = parseArgs({ options: { seeds: { type: "string", default: "20" }, ticks: { type: "string", default: "30000" } } });
  const ticks = Number(values.ticks), queue = Array.from({ length: Number(values.seeds) }, (_, i) => `mundo-${i + 1}`);
  if (!(ticks > 0) || !queue.length) throw new Error("--seeds e --ticks têm de ser números positivos");
  const total = queue.length, rows: Row[] = [];
  console.log("seed        pop  mín  máx plantas ger. divers. vs fund. | tam  vel  alc  abe  cria | ms/passo");
  await Promise.all(Array.from({ length: Math.min(availableParallelism(), total) }, () => new Promise<void>((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { ticks } });
    const feed = (): void => {
      const seed = queue.shift();
      if (seed) worker.postMessage(seed);
      else void worker.terminate().then(() => resolve());
    };
    worker.on("error", reject);
    worker.on("message", (r: Row) => {
      rows.push(r);
      const n = (v: number, w: number, d = 0): string => v.toFixed(d).padStart(w);
      console.log(`${r.seed.padEnd(9)}${n(r.pop, 6)}${n(r.low, 5)}${n(r.peak, 5)}${n(r.plants, 8)}${n(r.gen, 5)}${n(r.div, 8, 2)}${n(r.win * 100, 8)}% |${r.traits.map((t) => n(t, 5, 2)).join("")} |${n(r.ms, 6, 2)}`);
      feed();
    });
    feed();
  })));
  const alive = rows.filter((r) => r.pop > 0);
  console.log(`\nSobreviveram ${alive.length} de ${total}. Venceram os fundadores (> 60%): ${alive.filter((r) => r.win > 0.6).length}.`);
}
