import { expect, it } from "vitest";
import { rematch } from "../src/engine/measure.ts";
import { World } from "../src/engine/world.ts";

it("os descendentes batem os fundadores", () => {
  const w = new World("evolui");
  while (w.tick < 3000) w.step();
  expect(rematch(w, "arena", 200, 1500)).toBeGreaterThan(0.7);
});
