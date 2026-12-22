import { expect, it } from "vitest";
import { CELL, COLS, HEIGHT, ROWS, World } from "../src/engine/world.ts";

const run = (w: World, ticks: number): World => { for (let t = 0; t < ticks; t++) w.step(); return w; };
const cellOf = (x: number, y: number): number => Math.floor(y / CELL) * COLS + Math.floor(x / CELL);

/** Caixa fechada de 10 x 10 células. */
function box(w: World): (x: number, y: number) => boolean {
  for (let n = 10; n <= 20; n++) for (const [c, r] of [[n, 10], [n, 20], [10, n], [20, n]] as const)
    w.paintWall((c + 0.5) * CELL, (r + 0.5) * CELL, true);
  return (x, y) => x >= 11 * CELL && x < 20 * CELL && y >= 11 * CELL && y < 20 * CELL;
}

it("ninguém atravessa as rochas nem lá nascem plantas", () => {
  const w = new World("caixa"), inside = box(w);
  w.step();
  // Quem ficou debaixo da rocha pode sair para qualquer lado: não conta.
  const side = new Map<number, boolean>();
  for (let i = 0; i < w.count; i++) if (!w.wall[cellOf(w.x[i]!, w.y[i]!)]) side.set(w.id[i]!, inside(w.x[i]!, w.y[i]!));
  let crossed = 0;
  for (let t = 0; t < 700; t++) {
    w.step();
    for (let i = 0; i < w.count; i++) if (side.has(w.id[i]!) && side.get(w.id[i]!) !== inside(w.x[i]!, w.y[i]!)) crossed++;
  }
  expect([...side.values()].filter(Boolean).length).toBeGreaterThan(5);
  expect(crossed).toBe(0);
  expect(Array.from({ length: w.plants }, (_, p) => w.wall[cellOf(w.plantX[p]!, w.plantY[p]!)]!).some(Boolean)).toBe(false);
});

it("tirar as rochas repõe o mundo aberto", () => {
  const w = new World("caixa");
  box(w);
  expect(w.wall.some(Boolean)).toBe(true);
  w.clearWalls();
  expect(w.wall.some(Boolean)).toBe(false);
  expect(run(w, 50).tick).toBe(50);
});

it("a seca reduz as plantas e acaba sozinha", () => {
  const wet = new World("seca"), dry = new World("seca");
  dry.setDrought(true);
  run(wet, 600); run(dry, 600);
  expect(dry.plants).toBeLessThan(wet.plants * 0.85);
  expect(dry.drought).toBeGreaterThan(0);
  while (dry.drought) dry.step();
  expect(dry.tick).toBe(1500);
});

it("semear junta plantas só onde cabem, e copiar junta criaturas da mesma espécie", () => {
  const w = run(new World("ajuda"), 900), plants = w.plants, count = w.count;
  w.paintWall(300, 300, true);
  w.sow(300, 300, 60, 200);
  expect(w.plants).toBeGreaterThanOrEqual(plants - 9);
  expect(Array.from({ length: w.plants }, (_, p) => w.wall[cellOf(w.plantX[p]!, w.plantY[p]!)]!).some(Boolean)).toBe(false);
  expect(w.copy(w.id[0]!, 10)).toBe(10);
  expect(w.count).toBe(count + 10);
  expect(w.species[count]).toBe(w.species[0]);
  expect(w.copy(999_999, 10)).toBe(0);
});

it("as espécies contam exatamente as criaturas vivas", () => {
  const w = run(new World("espécies"), 1500), counts = new Map<number, number>();
  for (let i = 0; i < w.count; i++) counts.set(w.species[i]!, (counts.get(w.species[i]!) ?? 0) + 1);
  const living = [...w.taxonomy.all.values()].filter((s) => s.count);
  expect(new Map(living.map((s) => [s.id, s.count]))).toEqual(counts);
  expect(living.every((s) => !s.ended)).toBe(true);
  expect([...w.taxonomy.all.values()].every((s) => !s.parent || w.taxonomy.all.has(s.parent))).toBe(true);
  expect(ROWS * CELL).toBe(HEIGHT);
});
