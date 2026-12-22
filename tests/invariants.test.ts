import { expect, it } from "vitest";
import { HEIGHT, WIDTH, World, maxEnergy } from "../src/engine/world.ts";

it("mantém um estado válido e contas certas", () => {
  const w = new World("contas"), founders = w.count;
  for (let t = 0; t < 1200; t++) w.step();
  expect(w.births).toBeGreaterThan(0);
  expect(w.count).toBe(founders + w.births + w.arrivals - w.deaths);
  expect(w.arrivals).toBeGreaterThan(0);
  expect(w.kills).toBeGreaterThan(0);
  expect(w.kills).toBeLessThanOrEqual(w.deaths);
  expect(w.meatEnergy.subarray(0, w.meat).every((e) => e > 0)).toBe(true);
  expect(new Set(w.id.subarray(0, w.count)).size).toBe(w.count);
  const broken = Array.from({ length: w.count }, (_, i) => i).filter((i) => !(
    w.x[i]! >= 0 && w.x[i]! < WIDTH && w.y[i]! >= 0 && w.y[i]! < HEIGHT &&
    w.energy[i]! > 0 && w.energy[i]! <= maxEnergy(w.radius(i)) + 1e-4 &&
    Math.abs(Math.hypot(w.dirX[i]!, w.dirY[i]!) - 1) < 1e-4));
  expect(broken).toEqual([]);
});
