import { expect, it } from "vitest";
import { Attempt, CHALLENGES } from "../src/engine/challenges.ts";
import { Chronicle } from "../src/engine/measure.ts";
import { SnapshotError, load, save, type Saved } from "../src/engine/snapshot.ts";
import { World } from "../src/engine/world.ts";

function sample(): Saved {
  const world = new World("gravar"), log = new Chronicle();
  const step = (n: number): void => { for (let t = 0; t < n; t++) { world.step(); log.record(world); } };
  log.record(world);
  step(500);
  for (let y = 5; y < 1600; y += 40) world.paintWall(800, y, true);
  step(760); // passa por uma maré
  world.setDrought(true);
  step(41);
  const attempt = new Attempt(CHALLENGES[0]!);
  attempt.copies = 2;
  return { world, log, founders: [0.1, 0.2], attempt };
}

it("um mundo aberto continua exatamente como o original", () => {
  const pond = sample(), copy = load(save(pond));
  expect(copy.world.hash()).toBe(pond.world.hash());
  expect(copy.founders).toEqual(pond.founders);
  expect(copy.attempt).toEqual(pond.attempt);
  expect(copy.log.samples).toEqual(pond.log.samples);
  // Inclui a maré seguinte, que depende das larvas gravadas.
  for (let t = 0; t < 1200; t++) { pond.world.step(); copy.world.step(); }
  expect(copy.world.hash()).toBe(pond.world.hash());
  expect(copy.world.arrivals).toBe(pond.world.arrivals);
  expect([...copy.world.taxonomy.all.values()]).toEqual([...pond.world.taxonomy.all.values()]);
  const id = copy.world.id[0]!;
  expect(copy.world.ancestry.line(id)).toEqual(pond.world.ancestry.line(id));
});

it("recusa ficheiros estragados ou de outra versão, com o motivo", () => {
  const good = save(sample());
  const reason = (bytes: Uint8Array): string => {
    try { load(bytes); return "aberto"; } catch (e) { return e instanceof SnapshotError ? e.reason : `erro inesperado: ${e}`; }
  };
  expect(reason(good)).toBe("aberto");
  expect(reason(new Uint8Array(3))).toBe("invalid");
  expect(reason(new TextEncoder().encode("isto não é um mundo gravado"))).toBe("invalid");
  expect(reason(good.subarray(0, good.length - 100))).toBe("invalid");
  const other = good.slice(); other[4] = 99;
  expect(reason(other)).toBe("version");
  // Trocar um número no cabeçalho não pode passar despercebido.
  const text = new TextDecoder("latin1").decode(good), at = text.indexOf('"count":') + 8, wrong = good.slice();
  wrong[at] = "9".charCodeAt(0) === wrong[at] ? "8".charCodeAt(0) : "9".charCodeAt(0);
  expect(reason(wrong)).toBe("invalid");
});
