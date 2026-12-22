import { play } from "./players.ts";
import { expect, it } from "vitest";
import { CHALLENGES } from "../src/engine/challenges.ts";

// Repartido em dois ficheiros para correr em paralelo.
for (const c of CHALLENGES.filter((_, n) => n % 2 === 0)) {
  it(`${c.id}: não se ganha sem jogar`, () => { expect(play(c, false).state).toBe("lost"); });
  it(`${c.id}: tem solução dentro dos limites`, () => {
    const { state, left } = play(c, true);
    expect(state).toBe("won");
    expect(Math.min(...Object.values(left))).toBeGreaterThanOrEqual(0);
  });
}
