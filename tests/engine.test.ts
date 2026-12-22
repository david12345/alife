import { describe, expect, it } from "vitest";
import { BODY, GENES, mutate, randomGenome } from "../src/engine/genome.ts";
import { Rng, atan2, sin, tanh } from "../src/engine/math.ts";
import { BANDS, Chronicle } from "../src/engine/measure.ts";
import { WIDTH, World, delta, wrap } from "../src/engine/world.ts";

describe("matemática", () => {
  it("aproxima as funções nativas", () => {
    let sine = 0, tangent = 0, angle = 0;
    for (let a = -9; a < 9; a += 0.037) {
      const s = Math.sin(a), c = Math.cos(a);
      sine = Math.max(sine, Math.abs(sin(a) - s));
      tangent = Math.max(tangent, Math.abs(tanh(a) - Math.tanh(a)));
      angle = Math.max(angle, Math.abs(atan2(s, c) - Math.atan2(s, c)));
    }
    expect(sine).toBeLessThan(0.002);
    expect(tangent).toBeLessThan(0.03);
    expect(angle).toBeLessThan(0.006);
  });
  it("mantém as posições dentro do toro", () => {
    for (const v of [-1e-12, -0.1, 0, WIDTH - 1e-9, WIDTH, WIDTH + 5]) {
      expect(wrap(v, WIDTH)).toBeGreaterThanOrEqual(0);
      expect(wrap(v, WIDTH)).toBeLessThan(WIDTH);
    }
    expect(delta(WIDTH - 10, WIDTH)).toBe(-10);
  });
});

describe("genoma", () => {
  it("fica nos limites ao fim de muitas mutações, e muda", () => {
    const rng = new Rng("m"), g = new Float32Array(GENES);
    randomGenome(g, 0, rng);
    const start = g.slice();
    for (let n = 0; n < 3000; n++) mutate(g, 0, g, 0, rng);
    expect(g.subarray(0, BODY).every((v) => v >= 0 && v <= 1)).toBe(true);
    expect(g.subarray(BODY).every((v) => Math.abs(v) <= 4)).toBe(true);
    expect(g).not.toEqual(start);
  });
});

describe("mundo", () => {
  it("sem comida, todas morrem e o mundo vazio continua a correr", () => {
    const w = new World("fome");
    w.fertility.fill(0);
    w.plants = 0;
    (w as unknown as { plantHead: Int32Array }).plantHead.fill(-1);
    while (w.count && w.tick < 8000) w.step();
    expect(w.count).toBe(0);
    const empty = w.tick;
    w.step();
    expect(w.tick).toBe(empty + 1);
  });

  it("a história junta amostras sem perder o início nem o ritmo", () => {
    const w = new World("crónica"), log = new Chronicle();
    for (w.tick = 0; w.tick <= 40_000; w.tick++) log.record(w);
    expect(log.samples.length).toBeLessThanOrEqual(481);
    expect((log.samples.length - 1) * log.every).toBeGreaterThan(40_000 - log.every);
    expect(log.samples[0]!.bands.length).toBe(BANDS);
    expect(log.samples[0]!.bands.reduce((a, b) => a + b)).toBe(w.count);
  });
});
