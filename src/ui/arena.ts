import { CHALLENGES, type Attempt, type Challenge, type ChallengeId } from "../engine/challenges.ts";
import type { World } from "../engine/world.ts";
import { number, t } from "./i18n.ts";

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const STORE = "desafios";
type Records = Partial<Record<ChallengeId, number>>;

function readRecords(): Records {
  try {
    const all = JSON.parse(localStorage.getItem(STORE) ?? "{}") as Record<string, unknown>;
    return Object.fromEntries(CHALLENGES.filter((c) => Number.isInteger(all[c.id])).map((c) => [c.id, all[c.id]])) as Records;
  } catch { return {}; }
}

/** Desafios: a lista no painel, o objetivo por cima da poça e o resultado. */
export class Arena {
  onplay: (c: Challenge) => void = () => {};
  onquit: () => void = () => {};
  private records = readRecords();

  /** Escreve a lista; `attempt` é a tentativa do mundo atual. */
  list(attempt: Attempt | null): void {
    $("challenges").replaceChildren(...CHALLENGES.map((c) => {
      const words = t.challenges[c.id], on = attempt?.state === "open" && attempt.challenge.id === c.id, best = this.records[c.id];
      const li = document.createElement("li"), name = document.createElement("h3"), goal = document.createElement("p"), limits = document.createElement("p"), tip = document.createElement("p"), button = document.createElement("button");
      name.textContent = words.name;
      goal.textContent = words.goal(number.format(c.target), c.hold);
      limits.textContent = `${t.arena.limits(number.format(c.from), number.format(c.limit))} ${this.budget(c)}`;
      tip.textContent = words.tip;
      limits.className = tip.className = "hint";
      button.type = "button";
      button.dataset.play = c.id;
      button.textContent = on ? t.arena.quit : best || attempt?.challenge.id === c.id ? t.arena.again : t.arena.play;
      button.setAttribute("aria-label", `${button.textContent}: ${words.name}`);
      button.addEventListener("click", () => { if (on) this.onquit(); else this.onplay(c); });
      li.append(name, goal, limits, tip);
      if (best) {
        const record = document.createElement("p");
        record.className = "record";
        record.textContent = t.arena.record(number.format(best));
        li.append(record);
      }
      li.append(button);
      return li;
    }));
  }

  /** Objetivo e progresso, por cima da poça. */
  goal(w: World, a: Attempt | null): void {
    const open = a?.state === "open";
    $("goal").hidden = !open;
    if (!open) return;
    const { challenge: c, held } = a, words = t.challenges[c.id];
    $("goal-name").textContent = words.name;
    $("goal-value").textContent = words.now(number.format(c.measure(w)), number.format(c.target));
    $("goal-left").textContent = t.arena.left(number.format(c.limit - w.tick));
    $("goal-held").textContent = w.tick < c.from ? t.arena.waits(number.format(c.from)) : held ? t.arena.held(held, c.hold) : t.arena.hold(c.hold);
    $("goal-bar").style.width = `${(held / c.hold) * 100}%`;
  }

  /** Mostra o resultado e guarda o recorde. Devolve o anúncio. */
  finish(w: World, a: Attempt): string {
    const { challenge: c } = a, won = a.state === "won", before = this.records[c.id];
    if (won && (!before || a.ended < before)) {
      this.records[c.id] = a.ended;
      try { localStorage.setItem(STORE, JSON.stringify(this.records)); } catch { /* sem armazenamento: vale só nesta visita */ }
    }
    $("result-title").textContent = won ? t.arena.won : t.arena.lost;
    $("result-text").textContent = won
      ? `${t.arena.wonText(t.challenges[c.id].name, number.format(a.ended))} ${before ? a.ended < before ? t.arena.better(number.format(before)) : t.arena.record(number.format(before)) : ""}`
      : `${w.count ? t.arena.lostText(number.format(c.limit)) : t.emptied} ${t.challenges[c.id].tip}`;
    const next = this.next(a);
    $("result-go").textContent = won && next ? t.arena.next(t.challenges[next.id].name) : t.arena.again;
    $("result-stay").hidden = !w.count;
    $("result").hidden = false;
    return `${$("result-title").textContent} ${$("result-text").textContent}`;
  }

  /** Depois de uma vitória, o primeiro por ganhar; depois de uma derrota, o mesmo. */
  after(a: Attempt): Challenge { return (a.state === "won" && this.next(a)) || a.challenge; }

  private next(a: Attempt): Challenge | undefined { return CHALLENGES.find((c) => !this.records[c.id] && c.id !== a.challenge.id); }

  private budget(c: Challenge): string {
    const { rocks, plants, copies } = c.budget, parts: string[] = [];
    if (rocks) parts.push(t.arena.rocks(number.format(rocks)));
    if (plants) parts.push(t.arena.plants(number.format(plants)));
    if (copies) parts.push(t.arena.copies(copies));
    return t.arena.budget(parts.join(", "));
  }
}
