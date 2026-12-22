import { expect, it } from "vitest";
import { BODY, DIET, GENES, HIDDEN, INPUTS, SIZE } from "../src/engine/genome.ts";
import { World } from "../src/engine/world.ts";

/** Criatura imóvel, sem reações, que ataca sempre ou nunca. */
function dummy(diet: number, size: number, attacks: boolean): Float32Array {
  const g = new Float32Array(GENES), bias = (output: number): number => BODY + INPUTS * HIDDEN + output * (HIDDEN + 1) + HIDDEN;
  g[DIET] = diet; g[SIZE] = size;
  g[bias(1)] = -4; g[bias(2)] = -4; g[bias(3)] = attacks ? 4 : -4;
  return g;
}

/** Duas criaturas encostadas, a primeira virada para a segunda, sem plantas à volta. */
function duel(a: Float32Array, b: Float32Array, ahead = 1): World {
  const genomes = new Float32Array(GENES * 2);
  genomes.set(a); genomes.set(b, GENES);
  const w = new World("duelo", { genomes });
  w.fertility.fill(0);
  w.x.set([500, 500 + 10 * ahead]); w.y.set([500, 500]);
  w.dirX.set([1, 1]); w.dirY.set([0, 0]);
  return w;
}
const run = (w: World, ticks: number): World => { for (let t = 0; t < ticks; t++) w.step(); return w; };

it("um carnívoro mata a presa, conta-a e deixa carne", () => {
  const w = duel(dummy(1, 0.6, true), dummy(0, 0.4, false)), hunter = w.id[0]!;
  let meat = 0;
  for (let t = 0; t < 40; t++) { w.step(); meat = Math.max(meat, w.meat); }
  expect(w.kills).toBe(1);
  expect(w.count).toBe(1);
  expect(w.id[0]).toBe(hunter);
  expect(w.prey[0]).toBe(1);
  expect(meat).toBe(1);
});

it("um herbívoro puro ataca sem ferir", () => {
  expect(run(duel(dummy(0, 0.6, true), dummy(0, 0.4, false)), 40).kills).toBe(0);
});

it("não se morde quem está atrás", () => {
  expect(run(duel(dummy(1, 0.6, true), dummy(0, 0.4, false), -1), 40).kills).toBe(0);
});

it("a dor chega à vítima, e quem é grande resiste mais", () => {
  const lost = (size: number): number => {
    const w = duel(dummy(1, 0.5, true), dummy(0, size, false)), before = w.energy[1]!;
    run(w, 3);
    expect(w.pain[1]).toBeGreaterThan(0.5);
    return before - w.energy[1]!;
  };
  expect(lost(0.9)).toBeLessThan(lost(0.4));
});

it("a linhagem vai da criatura ao fundador", () => {
  const w = run(new World("linhagem"), 900);
  let i = 0;
  for (let k = 0; k < w.count; k++) if (w.generation[k]! > w.generation[i]!) i = k;
  const line = w.ancestry.line(w.id[i]!);
  expect(line.length).toBe(w.generation[i]! + 1);
  expect(line.map((a) => a.generation)).toEqual(line.map((_, n) => line.length - 1 - n));
  expect(line.at(-1)!.born).toBe(0);
  expect(line[0]!.body[SIZE]).toBeCloseTo(w.gene(i, SIZE), 2);
});
