import { expect, it } from "vitest";
import { World } from "../src/engine/world.ts";

const run = (seed: string, ticks: number): World => {
  const w = new World(seed);
  for (let t = 0; t < ticks; t++) w.step();
  return w;
};

it("é idêntico com a mesma seed e diferente com outra", () => {
  const a = run("igual", 500).hash();
  expect(run("igual", 500).hash()).toBe(a);
  expect(run("outra", 500).hash()).not.toBe(a);
});

it("observar uma criatura não altera o mundo", () => {
  const w = new World("igual");
  for (let t = 0; t < 400; t++) {
    if (t % 7 === 0) {
      w.mind.input.fill(0);
      w.observe(w.id[t % w.count]!);
      expect(w.mind.input.some((v) => v !== 0)).toBe(true);
    }
    w.step();
  }
  expect(w.hash()).toBe(run("igual", 400).hash());
});
