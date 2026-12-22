import { Attempt, type Challenge, type ChallengeId } from "../src/engine/challenges.ts";
import { DIET } from "../src/engine/genome.ts";
import { CELL, COLS, ROWS, World, dietClass } from "../src/engine/world.ts";

/** Jogadores simples, que só usam o que a interface permite: uma jogada possível antes de cada passo. */
type Player = (w: World, a: Attempt) => void;

/** Larga 10 cópias da criatura com maior pontuação. */
function copy(w: World, a: Attempt, score: (i: number) => number): void {
  if (a.left(w).copies <= 0) return;
  let best = -1, top = 0;
  for (let i = 0; i < w.count; i++) { const s = score(i); if (s > top) { best = i; top = s; } }
  if (best >= 0 && w.copy(w.id[best]!, 10)) a.copies++;
}
/** Semeia onde há criaturas. */
function feed(w: World, a: Attempt, n: number): void {
  for (let k = 0; k < n && w.count; k++) {
    const i = (w.tick * 7 + k * 97) % w.count, room = Math.min(6, a.left(w).plants);
    if (room > 0) a.plants += w.sow(w.x[i]!, w.y[i]!, CELL * 1.5, room);
  }
}
const hunter = (w: World) => (i: number): number => (dietClass(w.gene(i, DIET)) === 2 ? 1 + w.prey[i]! + w.children[i]! : 0);

const omnivore = (w: World) => (i: number): number => (dietClass(w.gene(i, DIET)) === 1 ? 1 + w.prey[i]! + w.children[i]! : 0);

export const PLAYERS: Record<ChallengeId, Player> = {
  rescue: (w, a) => { if (w.tick >= 300) copy(w, a, (i) => w.children[i]!); },
  hunters: (w, a) => { if (w.tick >= 1500 && w.tick % 300 === 0) copy(w, a, hunter(w)); },
  drought: (w, a) => { if (w.tick >= 1700) feed(w, a, 1); },
  islands: (w) => {
    if (w.tick) return;
    const at = (c: number, r: number): void => w.paintWall((c + 0.5) * CELL, (r + 0.5) * CELL, true);
    for (const c of [0, COLS / 2]) for (let r = 0; r < ROWS; r++) at(c, r);
    for (const r of [0, ROWS / 2]) for (let c = 0; c < COLS; c++) at(c, r);
  },
  balance: (w, a) => { if (w.tick >= 2000 && w.tick % 200 === 0) copy(w, a, a.copies % 2 ? omnivore(w) : hunter(w)); },
};

/** Joga um desafio até ao fim, com ou sem jogador. */
export function play(c: Challenge, active: boolean): { state: Attempt["state"]; left: Challenge["budget"] } {
  const w = new World(c.seed), a = new Attempt(c);
  let left = a.left(w);
  do {
    if (active) PLAYERS[c.id](w, a);
    left = a.left(w);
    a.before(w);
    w.step();
  } while (!a.after(w));
  return { state: a.state, left };
}
