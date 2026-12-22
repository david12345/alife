import { NOTABLE, type Species } from "../engine/species.ts";
import type { World } from "../engine/world.ts";
import { number, t } from "./i18n.ts";
import { speciesName } from "./names.ts";
import { portrait } from "./pool.ts";

const MOST = 12;
interface Row { li: HTMLLIElement; button: HTMLButtonElement; name: HTMLElement; count: HTMLElement; bar: HTMLElement }

/** Árvore das espécies: quem descende de quem e quanto tempo durou cada uma. */
export class SpeciesTree {
  marked = 0;
  onmark: (id: number) => void = () => {};
  private readonly list: HTMLElement;
  private readonly rows = new Map<number, Row>();
  private order = "";

  constructor(list: HTMLElement) { this.list = list; }

  reset(): void { this.rows.clear(); this.order = ""; this.list.replaceChildren(); this.mark(0); }

  mark(id: number): void {
    this.marked = id;
    for (const [k, row] of this.rows) row.button.setAttribute("aria-pressed", String(k === id));
    this.onmark(id);
  }

  update(w: World): void {
    const all = w.taxonomy.all;
    if (this.marked && !all.get(this.marked)?.count) this.mark(0);
    // As vivas maiores e, se sobrar lugar, as antepassadas extintas delas.
    const chosen = new Set([...all.values()].filter((s) => s.count >= NOTABLE || s.id === this.marked).sort((a, b) => b.count - a.count).slice(0, MOST).map((s) => s.id));
    for (const id of [...chosen]) for (let p = all.get(id)!.parent; p && chosen.size < MOST; p = all.get(p)?.parent ?? 0) chosen.add(p);
    const above = (s: Species): number => { let p = s.parent; while (p && !chosen.has(p)) p = all.get(p)?.parent ?? 0; return p; };
    const branches = new Map<number, Species[]>();
    for (const id of [...chosen].sort((a, b) => a - b)) {
      const s = all.get(id);
      if (s) branches.set(above(s), [...(branches.get(above(s)) ?? []), s]);
    }
    const ids: number[] = [], now = Math.max(1, w.tick);
    const visit = (parent: number, depth: number): void => {
      for (const s of branches.get(parent) ?? []) {
        const row = this.rows.get(s.id) ?? this.create(s);
        ids.push(s.id);
        row.li.style.setProperty("--depth", String(Math.min(depth, 4)));
        row.name.textContent = speciesName(s);
        row.count.textContent = s.count ? number.format(s.count) : t.species.extinct;
        row.li.classList.toggle("gone", !s.count);
        row.button.disabled = !s.count;
        row.button.title = t.species.since(number.format(s.born), all.has(s.parent) ? speciesName(all.get(s.parent)!) : null);
        row.bar.style.left = `${(s.born / now) * 100}%`;
        row.bar.style.right = `${s.ended ? (1 - s.ended / now) * 100 : 0}%`;
        visit(s.id, depth + 1);
      }
    };
    visit(0, 0);
    // Só mexe na ordem quando muda, para não tirar o foco a quem está a navegar.
    if (ids.join() === this.order) return;
    this.order = ids.join();
    for (const [id, row] of this.rows) if (!ids.includes(id)) { row.li.remove(); this.rows.delete(id); }
    const focused = document.activeElement as HTMLElement | null;
    ids.forEach((id, n) => { const li = this.rows.get(id)!.li; if (this.list.children[n] !== li) this.list.insertBefore(li, this.list.children[n] ?? null); });
    if (focused && this.list.contains(focused) && document.activeElement !== focused) focused.focus({ preventScroll: true });
  }

  private create(s: Species): Row {
    const li = document.createElement("li"), button = document.createElement("button"), name = document.createElement("i"), count = document.createElement("span");
    const life = document.createElement("div"), bar = document.createElement("div");
    button.type = "button";
    button.setAttribute("aria-pressed", String(s.id === this.marked));
    life.className = "life";
    life.append(bar);
    button.append(portrait(s.body, 0.6), name, count, life);
    button.addEventListener("click", () => this.mark(this.marked === s.id ? 0 : s.id));
    li.append(button);
    const row = { li, button, name, count, bar };
    this.rows.set(s.id, row);
    return row;
  }
}
