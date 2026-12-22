import { diets, livingSpecies } from "./measure.ts";
import { World } from "./world.ts";

export type ChallengeId = "rescue" | "hunters" | "drought" | "islands" | "balance";

export interface Challenge {
  id: ChallengeId;
  seed: string;
  /** Valor a atingir e a manter durante `hold` passos seguidos. */
  target: number;
  hold: number;
  measure: (w: World) => number;
  /** Só conta a partir deste passo: os fundadores cumpririam alguns objetivos à partida. */
  from: number;
  /** Último passo. */
  limit: number;
  /** Seca do princípio ao fim. */
  dry?: boolean;
  /** Células de rocha ao mesmo tempo, plantas semeadas e vezes que se largam cópias. */
  budget: { rocks: number; plants: number; copies: number };
}

/**
 * Do mais fácil para o mais difícil. `tests/challenges` prova que nenhum se ganha sozinho e que todos têm
 * solução. Mudar `RULES` muda estes mundos: se os testes falharem, é preciso afinar outra vez os objetivos.
 */
export const CHALLENGES: readonly Challenge[] = [
  { id: "rescue", seed: "coral", target: 350, hold: 100, from: 300, limit: 1400, budget: { rocks: 0, plants: 0, copies: 5 }, measure: (w) => w.count },
  { id: "drought", seed: "coral", target: 220, hold: 300, from: 2200, limit: 3000, dry: true, budget: { rocks: 0, plants: 5000, copies: 0 }, measure: (w) => w.count },
  { id: "balance", seed: "duna", target: 18, hold: 300, from: 1000, limit: 3250, budget: { rocks: 0, plants: 1000, copies: 6 }, measure: (w) => Math.min(...diets(w)) },
  { id: "hunters", seed: "recife", target: 15, hold: 300, from: 1000, limit: 2700, budget: { rocks: 0, plants: 0, copies: 4 }, measure: (w) => diets(w)[2] },
  { id: "islands", seed: "abismo", target: 7, hold: 300, from: 2500, limit: 3500, budget: { rocks: 260, plants: 0, copies: 0 }, measure: (w) => livingSpecies(w).length },
];

export interface SavedAttempt { id: ChallengeId; state: Attempt["state"]; held: number; ended: number; plants: number; copies: number }

/** Uma tentativa: conta o que se gastou e há quanto tempo o objetivo se mantém. */
export class Attempt {
  readonly challenge: Challenge;
  state: "open" | "won" | "lost" = "open";
  held = 0;
  value = 0;
  /** Passo em que se ganhou ou perdeu. */
  ended = 0;
  plants = 0;
  copies = 0;

  constructor(challenge: Challenge) { this.challenge = challenge; }

  export(): SavedAttempt {
    const { state, held, ended, plants, copies } = this;
    return { id: this.challenge.id, state, held, ended, plants, copies };
  }

  /** Repõe uma tentativa gravada; null se o desafio já não existir ou os dados não fizerem sentido. */
  static import(from: unknown): Attempt | null {
    const s = (from ?? {}) as Partial<SavedAttempt>, challenge = CHALLENGES.find((c) => c.id === s.id);
    if (!challenge || (s.state !== "open" && s.state !== "won" && s.state !== "lost")) return null;
    const a = new Attempt(challenge);
    for (const k of ["held", "ended", "plants", "copies"] as const) {
      const v = s[k];
      if (!Number.isInteger(v) || v! < 0) return null;
      a[k] = v!;
    }
    a.state = s.state;
    return a;
  }

  /** O que ainda se pode gastar. Acabado o desafio, deixa de haver limites. */
  left(w: World): { rocks: number; plants: number; copies: number } {
    if (this.state !== "open") return { rocks: Infinity, plants: Infinity, copies: Infinity };
    const { rocks, plants, copies } = this.challenge.budget;
    return { rocks: rocks - w.walls, plants: plants - this.plants, copies: copies - this.copies };
  }

  /** Chamar antes de cada passo do mundo. A seca renova-se antes de acabar, para nunca chover. */
  before(w: World): void { if (this.state === "open" && this.challenge.dry && w.drought < 2) w.setDrought(true); }

  /** Chamar depois de cada passo. Devolve true no passo em que o desafio acaba. */
  after(w: World): boolean {
    if (this.state !== "open") return false;
    const { measure, target, from, hold, limit } = this.challenge;
    this.value = measure(w);
    this.held = w.tick > from && this.value >= target ? this.held + 1 : 0;
    if (this.held >= hold) this.state = "won";
    else if (w.tick >= limit || !w.count) this.state = "lost";
    else return false;
    this.ended = w.tick;
    return true;
  }
}
