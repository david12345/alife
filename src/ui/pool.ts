import { DIET, FOV, HUE, RANGE, SPEED, trait } from "../engine/genome.ts";
import type { Tool } from "./tools.ts";
import { CELL, COLS, HEIGHT, ROWS, WIDTH, delta, dietClass, maxEnergy, type World } from "../engine/world.ts";

const HUES = 24, STEPS = 3, FRAMES = 4, UNIT = 26, BOX = 128;
/** Escalas a que os desenhos são guardados: reduzir muito uma imagem grande serrilha-a. */
const LEVELS = [1, 0.4, 0.16];
const levelFor = (s: number): number => (s > 0.4 ? 0 : s > 0.16 ? 1 : 2);
const TEX_W = 640, TEX_H = 400;

export const skin = (hue: number, light = 0.74, chroma = 0.16): string => `oklch(${light} ${chroma} ${hue * 360})`;

function sheet(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return [c, c.getContext("2d")!];
}

/** Desenha a poça. A câmara dá a volta ao mundo, tal como as criaturas. */
export class PoolView {
  private readonly canvas: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;
  private readonly sprites = new Map<number, HTMLCanvasElement>();
  private readonly weeds = LEVELS.map((level) => [0, 1, 2].map((kind) => drawWeed(kind, level)));
  private readonly morsels = LEVELS.map(drawMorsel);
  private ground: HTMLCanvasElement | null = null;
  private x = WIDTH / 2;
  private y = HEIGHT / 2;
  private zoom = 0;
  private readonly still: boolean;
  /** Criatura escolhida, pelo id, ou 0. */
  chosen = 0;
  follow = true;
  /** Altura do fundo da poça tapada pelo painel, em píxeis. */
  covered = 0;
  onpick: (id: number) => void = () => {};
  /** Espécie assinalada, ou 0. */
  marked = 0;
  tool: Tool = "look";
  /** Aplica a ferramenta num ponto do mundo. */
  onuse: (x: number, y: number) => void = () => {};
  /** Onde está o pincel, em píxeis do ecrã; null é o centro, para quem usa o teclado. */
  private brush: { x: number; y: number } | null = null;
  private brushOn = false;
  private rocks: HTMLCanvasElement | null = null;
  private rockVersion = -1;
  private dryness = 0;
  private world: World | null = null;

  constructor(canvas: HTMLCanvasElement, still: boolean) {
    this.canvas = canvas;
    this.still = still;
    this.g = canvas.getContext("2d", { alpha: false })!;
    this.listen();
  }

  enter(world: World): void { this.world = world; this.chosen = 0; this.rockVersion = -1; this.dryness = world.drought ? 1 : 0; this.ground = drawGround(world); this.whole(); }
  whole(): void { this.zoom = 0; this.x = WIDTH / 2; this.y = HEIGHT / 2; }

  /** A escala mínima enche o ecrã sem mostrar o mundo repetido. */
  private get least(): number { return Math.max(this.canvas.clientWidth / WIDTH, this.canvas.clientHeight / HEIGHT); }
  private get scale(): number { return Math.max(this.zoom, this.least); }

  magnify(by: number, px = this.canvas.clientWidth / 2, py = this.canvas.clientHeight / 2): void {
    const before = this.scale;
    this.zoom = Math.min(5, Math.max(this.least, before * by));
    const k = 1 / before - 1 / this.scale;
    this.move((px - this.canvas.clientWidth / 2) * k * this.scale, (py - this.canvas.clientHeight / 2) * k * this.scale);
  }

  /** Aproxima o suficiente para se ver bem uma criatura. */
  closeIn(): void { this.zoom = Math.max(this.scale, 1.6); }

  /** Converte píxeis do ecrã em posição no mundo. */
  private at(px: number, py: number): [number, number] {
    const k = this.scale, wx = this.x + (px - this.canvas.clientWidth / 2) / k, wy = this.y + (py - this.canvas.clientHeight / 2) / k;
    return [((wx % WIDTH) + WIDTH) % WIDTH, ((wy % HEIGHT) + HEIGHT) % HEIGHT];
  }

  /** Criatura mais próxima de um ponto do ecrã, até `reach` píxeis, ou 0. */
  private nearest(px: number, py: number, reach: number): number {
    const w = this.world!, k = this.scale;
    const wx = this.x + (px - this.canvas.clientWidth / 2) / k, wy = this.y + (py - this.canvas.clientHeight / 2) / k;
    let best = Infinity, id = 0;
    for (let i = 0; i < w.count; i++) {
      const d = Math.hypot(delta(w.x[i]! - wx, WIDTH), delta(w.y[i]! - wy, HEIGHT)) - w.radius(i);
      if (d < best && d * k < reach) { best = d; id = w.id[i]!; }
    }
    return id;
  }

  /** Desloca a câmara em píxeis do ecrã. */
  move(dx: number, dy: number): void {
    this.x = (((this.x + dx / this.scale) % WIDTH) + WIDTH) % WIDTH;
    this.y = (((this.y + dy / this.scale) % HEIGHT) + HEIGHT) % HEIGHT;
  }

  draw(w: World): void {
    const { canvas, g } = this, dpr = Math.min(2, devicePixelRatio || 1);
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    const bw = Math.round(cw * dpr), bh = Math.round(ch * dpr);
    if (!bw || !bh) return;
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    const chosen = this.chosen ? w.id.subarray(0, w.count).indexOf(this.chosen) : -1;
    if (chosen >= 0 && this.follow) {
      this.x = w.x[chosen]!; this.y = w.y[chosen]!;
      this.move(0, this.covered / 2);
    }
    const k = this.scale * dpr, halfW = bw / 2 / k, halfH = bh / 2 / k;

    g.setTransform(1, 0, 0, 1, 0, 0);
    if (this.rockVersion !== w.wallVersion) { this.rockVersion = w.wallVersion; this.rocks = drawRocks(w); }
    const tile = (image: HTMLCanvasElement): void => {
      const left = this.x - halfW, top = this.y - halfH;
      for (let ty = Math.floor(top / HEIGHT); ty * HEIGHT < this.y + halfH; ty++)
        for (let tx = Math.floor(left / WIDTH); tx * WIDTH < this.x + halfW; tx++)
          g.drawImage(image, (tx * WIDTH - left) * k, (ty * HEIGHT - top) * k, WIDTH * k + 1, HEIGHT * k + 1);
    }

    if (this.ground) tile(this.ground);
    // Na seca a água baixa e vê-se a areia.
    this.dryness += (Number(w.drought > 0) - this.dryness) * (this.still ? 1 : 0.04);
    if (this.dryness > 0.01) { g.fillStyle = `rgb(226 190 120 / ${0.5 * this.dryness})`; g.fillRect(0, 0, bw, bh); }
    if (this.rocks) tile(this.rocks);
    if (chosen >= 0) this.drawSight(w, chosen, bw / 2, bh / 2, k, dpr);

    const pad = 45, weeds = this.weeds[levelFor((13 * k) / 52)]!;
    for (let p = 0; p < w.plants; p++) {
      const wx = w.plantX[p]!, wy = w.plantY[p]!;
      const x = delta(wx - this.x, WIDTH), y = delta(wy - this.y, HEIGHT);
      if (Math.abs(x) > halfW + pad || Math.abs(y) > halfH + pad) continue;
      const s = 13 * k;
      g.drawImage(weeds[(Math.floor(wx) + Math.floor(wy)) % 3]!, bw / 2 + x * k - s / 2, bh / 2 + y * k - s / 2, s, s);
    }
    for (let m = 0; m < w.meat; m++) {
      const wx = w.meatX[m]!, x = delta(wx - this.x, WIDTH), y = delta(w.meatY[m]! - this.y, HEIGHT);
      if (Math.abs(x) > halfW + pad || Math.abs(y) > halfH + pad) continue;
      const s = (7 + 6 * Math.min(1, w.meatEnergy[m]!)) * k, px = bw / 2 + x * k, py = bh / 2 + y * k;
      g.drawImage(this.morsels[levelFor(s / 52)]!, px - s / 2, py - s / 2, s, s);
    }
    for (let i = 0; i < w.count; i++) {
      const x = delta(w.x[i]! - this.x, WIDTH), y = delta(w.y[i]! - this.y, HEIGHT);
      if (Math.abs(x) > halfW + pad || Math.abs(y) > halfH + pad) continue;
      const r = w.radius(i), s = (r / UNIT) * k, dx = w.dirX[i]! * s, dy = w.dirY[i]! * s;
      // Quem está a morrer à fome fica translúcido.
      g.globalAlpha = 0.4 + 0.6 * Math.min(1, Math.max(0, w.energy[i]! / (maxEnergy(r) * 0.35)));
      g.setTransform(dx, dy, -dy, dx, bw / 2 + x * k, bh / 2 + y * k);
      g.drawImage(this.sprite(w, i, levelFor(s)), -BOX / 2, -BOX / 2, BOX, BOX);
      if (this.marked && w.species[i] === this.marked) {
        g.globalAlpha = 1;
        g.lineWidth = Math.max(6, (3 * dpr) / s); g.strokeStyle = "#0c2f38"; g.beginPath(); g.arc(0, 0, UNIT * 1.7, 0, 7); g.stroke();
        g.lineWidth = Math.max(3, (1.75 * dpr) / s); g.strokeStyle = "#fff"; g.stroke();
      }
      if (w.pain[i]! > 0.85) {
        g.strokeStyle = "#fff"; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, UNIT * 1.5, 0, 7); g.stroke();
      }
    }
    g.globalAlpha = 1;
    if (this.tool !== "look" && this.brushOn) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      const bx = (this.brush ? this.brush.x : cw / 2) * dpr, by = (this.brush ? this.brush.y : ch / 2) * dpr;
      const size = Math.max(10 * dpr, (this.tool === "rock" ? CELL / 2 : CELL * 1.5) * k);
      g.strokeStyle = "#0c2f38"; g.lineWidth = 4 * dpr; g.beginPath(); g.arc(bx, by, size, 0, 7); g.stroke();
      g.strokeStyle = "#fff"; g.lineWidth = 2 * dpr; g.stroke();
    }
  }

  /** Campo de visão da criatura escolhida, com os cinco setores que o cérebro distingue. */
  private drawSight(w: World, i: number, cx: number, cy: number, k: number, dpr: number): void {
    const g = this.g, range = trait(RANGE, w.gene(i, RANGE)) * k, fov = trait(FOV, w.gene(i, FOV));
    g.save();
    g.translate(cx + delta(w.x[i]! - this.x, WIDTH) * k, cy + delta(w.y[i]! - this.y, HEIGHT) * k);
    g.rotate(Math.atan2(w.dirY[i]!, w.dirX[i]!));
    g.fillStyle = "rgb(255 255 255 / .2)"; g.strokeStyle = "rgb(255 255 255 / .7)"; g.lineWidth = dpr;
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, range, -fov / 2, fov / 2); g.closePath(); g.fill(); g.stroke();
    for (let e = 1; e < 5; e++) {
      const a = -fov / 2 + (fov * e) / 5;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * range, Math.sin(a) * range); g.stroke();
    }
    g.strokeStyle = "#0c2f38"; g.lineWidth = 5 * dpr;
    const ring = Math.max(12 * dpr, w.radius(i) * k * 1.9);
    g.beginPath(); g.arc(0, 0, ring, 0, 7); g.stroke();
    g.strokeStyle = "#fff"; g.lineWidth = 2.5 * dpr; g.beginPath(); g.arc(0, 0, ring, 0, 7); g.stroke();
    g.restore();
  }

  private sprite(w: World, i: number, level: number): HTMLCanvasElement {
    const step = (v: number): number => Math.min(STEPS - 1, Math.floor(v * STEPS));
    const hue = Math.floor(w.gene(i, HUE) * HUES) % HUES, speed = step(w.gene(i, SPEED)), sight = step(w.gene(i, RANGE)), diet = dietClass(w.gene(i, DIET));
    const frame = this.still ? 0 : Math.floor(w.age[i]! / 7) % FRAMES;
    const key = ((((hue * STEPS + speed) * STEPS + sight) * STEPS + diet) * FRAMES + frame) * LEVELS.length + level;
    let s = this.sprites.get(key);
    if (!s && this.sprites.size > 2500) this.sprites.clear(); // limita a memória
    if (!s) this.sprites.set(key, (s = drawCreature((hue + 0.5) / HUES, speed, sight, diet, frame, LEVELS[level]!)));
    return s;
  }

  private listen(): void {
    const c = this.canvas, touches = new Map<number, { x: number; y: number }>();
    // Dois toques aproximam nesse ponto: dá para chegar a todo o lado sem arrastar.
    let tap = { x: 0, y: 0, at: -Infinity }, moved = 0;
    const gap = (): number => {
      const [a, b] = [...touches.values()];
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };
    c.addEventListener("pointerdown", (e) => { c.setPointerCapture(e.pointerId); moved = touches.size ? Infinity : 0; touches.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); });
    // Com uma ferramenta na mão, um dedo pinta e dois movem a vista.
    const paint = (from: { x: number; y: number }, to: { x: number; y: number }): void => {
      const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / (this.scale * CELL * 0.4)));
      for (let n = 1; n <= steps; n++) this.onuse(...this.at(from.x + ((to.x - from.x) * n) / steps, from.y + ((to.y - from.y) * n) / steps));
    };
    c.addEventListener("pointerdown", (e) => {
      if (this.tool === "look") return;
      this.brush = { x: e.offsetX, y: e.offsetY };
      this.brushOn = true;
      // No toque espera-se pelo movimento ou pelo levantar, para dois dedos não pintarem.
      if (e.pointerType === "mouse") paint(this.brush, this.brush);
    });
    c.addEventListener("pointerleave", () => { if (this.brush) this.brushOn = false; });
    c.addEventListener("pointermove", (e) => {
      if (this.tool !== "look" && e.pointerType === "mouse") { this.brush = { x: e.offsetX, y: e.offsetY }; this.brushOn = true; }
      if (moved > 10) this.follow = false;
      const last = touches.get(e.pointerId);
      if (!last) return;
      const before = gap(), n = touches.size;
      moved += Math.hypot(last.x - e.offsetX, last.y - e.offsetY);
      if (this.tool !== "look" && n === 1) {
        this.brush = { x: e.offsetX, y: e.offsetY };
        paint(last, this.brush);
        touches.set(e.pointerId, this.brush);
        return;
      }
      this.move((last.x - e.offsetX) / n, (last.y - e.offsetY) / n);
      touches.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
      if (before > 0) this.magnify(gap() / before, e.offsetX, e.offsetY);
    });
    for (const end of ["pointerup", "pointercancel"] as const) c.addEventListener(end, (e) => touches.delete(e.pointerId));
    c.addEventListener("pointerup", (e) => {
      if (this.tool !== "look") {
        const here = { x: e.offsetX, y: e.offsetY };
        if (moved <= 10 && e.pointerType !== "mouse") paint(here, here);
        return;
      }
      if (moved > 10) { tap.at = -Infinity; return; }
      const twice = e.timeStamp - tap.at < 350 && Math.hypot(tap.x - e.offsetX, tap.y - e.offsetY) < 30;
      if (twice) {
        this.move(e.offsetX - c.clientWidth / 2, e.offsetY - c.clientHeight / 2);
        this.magnify(2);
      } else {
        const id = this.nearest(e.offsetX, e.offsetY, 22);
        if (id) this.onpick(id);
      }
      tap = { x: e.offsetX, y: e.offsetY, at: twice ? -Infinity : e.timeStamp };
    });
    c.addEventListener("wheel", (e) => {
      e.preventDefault();
      const lines = e.deltaMode === 1 ? 16 : 1;
      this.magnify(Math.exp(-e.deltaY * lines * 0.0015), e.offsetX, e.offsetY);
    }, { passive: false });
    c.addEventListener("keydown", (e) => {
      const pan = (x: number, y: number): void => { this.follow = false; this.move(x, y); this.brush = null; this.brushOn = true; };
      const go: Record<string, () => void> = {
        ArrowLeft: () => pan(-60, 0), ArrowRight: () => pan(60, 0),
        ArrowUp: () => pan(0, -60), ArrowDown: () => pan(0, 60),
        Enter: () => {
          if (this.tool !== "look") { this.brush = null; this.brushOn = true; this.onuse(...this.at(c.clientWidth / 2, c.clientHeight / 2)); return; }
          const id = this.nearest(c.clientWidth / 2, c.clientHeight / 2, Infinity);
          if (id) this.onpick(id);
        },
        "+": () => this.magnify(1.3), "=": () => this.magnify(1.3), "-": () => this.magnify(1 / 1.3), "0": () => this.whole(),
      };
      if (e.ctrlKey || e.metaKey || !go[e.key]) return;
      e.preventDefault();
      go[e.key]!();
    });
  }
}

/** Uma lesma-do-mar vista de cima, virada para a direita. */
function drawCreature(hue: number, speed: number, sight: number, diet: number, frame: number, level: number): HTMLCanvasElement {
  const [c, g] = sheet(Math.ceil(BOX * level), Math.ceil(BOX * level)), phase = (frame / FRAMES) * Math.PI * 2;
  g.scale(c.width / BOX, c.height / BOX);
  g.translate(BOX / 2, BOX / 2);
  // As rápidas são esguias; as lentas, redondas.
  const long = UNIT * (1.15 + speed * 0.2), wide = UNIT * (0.85 - speed * 0.14);
  const outline = (grow: number, frill: number): void => {
    g.beginPath();
    for (let a = 0; a <= 64; a++) {
      const t = (a / 64) * Math.PI * 2, cx = Math.cos(t), sy = Math.sin(t);
      const tail = cx < 0 ? 1 - 0.55 * cx * cx : 1; // afunila atrás
      const f = 1 + frill * Math.sin(t * 9 + phase);
      const x = cx * long * grow * f, bend = cx < 0 ? Math.sin(phase + cx * 2) * 5 * cx * cx : 0;
      g.lineTo(x, sy * wide * grow * tail * f + bend);
    }
    g.closePath();
  };
  g.save(); g.translate(3, 5); outline(1.02, 0.05); g.fillStyle = "rgb(5 40 50 / .28)"; g.fill(); g.restore();
  // Antenas: mais compridas em quem vê mais longe.
  const feel = 10 + sight * 8;
  g.lineCap = "round"; g.lineWidth = 4.5; g.strokeStyle = skin(hue, 0.42, 0.13);
  for (const side of [-1, 1]) {
    g.beginPath(); g.moveTo(long * 0.7, side * 7);
    g.quadraticCurveTo(long * 0.9 + feel * 0.5, side * 9, long * 0.85 + feel, side * (13 + Math.sin(phase) * 2)); g.stroke();
  }
  outline(1, 0.05); g.fillStyle = skin(hue, 0.95, 0.05); g.fill();
  g.lineWidth = 2; g.strokeStyle = skin(hue, 0.36, 0.11); g.stroke();
  outline(0.8, 0.02); g.fillStyle = skin(hue, 0.7, 0.19); g.fill();
  outline(0.46, 0); g.fillStyle = skin(hue, 0.81, 0.13); g.fill();
  g.fillStyle = skin(hue, 0.4, 0.13);
  for (const [x, y] of [[-0.32, 0.38], [-0.32, -0.38], [0.02, 0.5], [0.02, -0.5]] as const) {
    g.beginPath(); g.arc(x * long, y * wide, 3, 0, 7); g.fill();
  }
  if (diet === 2) {
    // Mandíbulas e espinhos: vê-se ao longe quem caça.
    g.fillStyle = skin(hue, 0.3, 0.09);
    for (const side of [-1, 1]) {
      g.beginPath(); g.moveTo(long * 0.72, side * 11);
      g.quadraticCurveTo(long * 1.35, side * 17, long * 1.38, side * 2);
      g.quadraticCurveTo(long * 1.15, side * 7, long * 0.8, side * 3); g.closePath(); g.fill();
      for (const x of [-0.5, -0.15, 0.2]) {
        g.beginPath(); g.moveTo(long * x + 6, side * wide * 0.8); g.lineTo(long * x - 7, side * (wide + 11)); g.lineTo(long * x - 5, side * wide * 0.72); g.closePath(); g.fill();
      }
    }
  } else if (diet === 1) {
    // Omnívoras: só um par de garras curtas.
    g.fillStyle = skin(hue, 0.3, 0.09);
    for (const side of [-1, 1]) { g.beginPath(); g.moveTo(long * 0.8, side * 9); g.lineTo(long * 1.2, side * 7); g.lineTo(long * 0.85, side * 2); g.closePath(); g.fill(); }
  }
  // Olhos.
  for (const side of [-1, 1]) {
    g.fillStyle = "#fff"; g.beginPath(); g.arc(long * 0.6, side * wide * 0.36, 5, 0, 7); g.fill();
    g.fillStyle = "#0b2228"; g.beginPath(); g.arc(long * 0.6 + 1.5, side * wide * 0.36, 2.8, 0, 7); g.fill();
  }
  return c;
}

/** Rochas à vista de cima, numa camada do tamanho do mundo. */
function drawRocks(w: World): HTMLCanvasElement | null {
  if (!w.wall.some(Boolean)) return null;
  const [c, g] = sheet(WIDTH / 2, HEIGHT / 2);
  g.scale(0.5, 0.5);
  const cells = Array.from(w.wall.keys()).filter((n) => w.wall[n]);
  const luck = (n: number, salt: number): number => ((Math.imul(n * 31 + salt, 2654435761) >>> 0) % 1000) / 1000;
  const blob = (n: number, dx: number, dy: number, r: number, fill: string): void => {
    const x = (n % COLS) * CELL + CELL / 2 + dx, y = Math.floor(n / COLS) * CELL + CELL / 2 + dy;
    g.fillStyle = fill;
    // Nas margens repete-se do outro lado, porque o mundo dá a volta.
    for (const ox of [0, x < CELL * 1.5 ? WIDTH : x > WIDTH - CELL * 1.5 ? -WIDTH : 0]) for (const oy of [0, y < CELL * 1.5 ? HEIGHT : y > HEIGHT - CELL * 1.5 ? -HEIGHT : 0]) {
      g.beginPath(); g.ellipse(x + ox, y + oy, r, r * 0.88, luck(n, 9) * 3, 0, 7); g.fill();
    }
  };
  const wobble = (n: number, k: number): number => (luck(n, k) - 0.5) * 12;
  for (const n of cells) blob(n, 7, 10, 27, "rgb(5 40 50 / .3)");
  for (const n of cells) blob(n, wobble(n, 1), wobble(n, 2), 25 + luck(n, 3) * 3, "#574f5e");
  for (const n of cells) blob(n, wobble(n, 1) - 3, wobble(n, 2) - 4, 20 + luck(n, 3) * 3, luck(n, 4) > 0.5 ? "#8b8190" : "#7c7384");
  for (const n of cells) {
    blob(n, wobble(n, 1) - 7, wobble(n, 2) - 8, 10, "#aaa0ad");
    if (luck(n, 5) > 0.55) for (const k of [6, 7, 8]) blob(n, wobble(n, k) * 1.8, wobble(n, k + 5) * 1.8, 2.6, "#ece3d6");
  }
  return c;
}

/** Retrato fora da poça, a partir dos genes do corpo. */
export function portrait(body: ArrayLike<number>, level: number): HTMLCanvasElement {
  const step = (v: number): number => Math.min(STEPS - 1, Math.floor(v * STEPS));
  return drawCreature(body[HUE]!, step(body[SPEED]!), step(body[RANGE]!), dietClass(body[DIET]!), 0, level);
}

/** Os quatro desenhos da legenda: herbívora, carnívora, planta e carne. */
export function legend(): HTMLCanvasElement[] {
  // tamanho, velocidade, visão, abertura, energia, dieta, cor
  return [portrait([0.5, 0.4, 0.5, 0.5, 0.5, 0, 0.12], 1), portrait([0.5, 0.6, 0.5, 0.5, 0.5, 1, 0.85], 1), drawWeed(0, 1.5), drawMorsel(1.5)];
}

function drawMorsel(level: number): HTMLCanvasElement {
  const [c, g] = sheet(Math.ceil(52 * level), Math.ceil(52 * level));
  g.scale(c.width / 52, c.height / 52);
  g.translate(26, 26);
  for (const [x, y, r, fill] of [[2, 4, 19, "rgb(5 40 50 / .3)"], [-6, 2, 14, "#a8283c"], [8, -3, 13, "#c43a4d"], [1, 8, 11, "#8f1f33"], [3, -5, 5, "#fff1e6"]] as const) {
    g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  return c;
}

function drawWeed(kind: number, level: number): HTMLCanvasElement {
  const [c, g] = sheet(Math.ceil(52 * level), Math.ceil(52 * level)), n = 5 + kind;
  g.scale(c.width / 52, c.height / 52);
  g.translate(26, 26);
  g.fillStyle = "rgb(5 40 50 / .25)"; g.beginPath(); g.ellipse(2, 4, 17, 15, 0, 0, 7); g.fill();
  for (let i = 0; i < n; i++) {
    g.save(); g.rotate((i / n) * Math.PI * 2 + kind);
    g.fillStyle = i % 2 ? "#a9cf3f" : "#d3ea72"; g.beginPath(); g.ellipse(11, 0, 11, 5.5, 0.25, 0, 7); g.fill();
    g.restore();
  }
  g.fillStyle = "#5f8f1f"; g.beginPath(); g.arc(0, 0, 4, 0, 7); g.fill();
  return c;
}

/** Fundo: areia clara onde pouco cresce, água funda e verde onde é fértil. */
function drawGround(w: World): HTMLCanvasElement {
  const [c, g] = sheet(TEX_W, TEX_H), img = g.createImageData(TEX_W, TEX_H);
  const stops = [[190, 221, 203], [118, 189, 180], [54, 143, 145], [25, 104, 113]] as const;
  const at = (col: number, row: number): number => w.fertility[((row + ROWS) % ROWS) * COLS + ((col + COLS) % COLS)]!;
  let grit = 1;
  for (let y = 0, o = 0; y < TEX_H; y++) for (let x = 0; x < TEX_W; x++, o += 4) {
    const u = ((x / TEX_W) * WIDTH) / CELL - 0.5, v = ((y / TEX_H) * HEIGHT) / CELL - 0.5;
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    const f = (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
    const s = Math.min(2.999, Math.sqrt(f) * 3), n = Math.floor(s), t = s - n;
    grit = Math.imul(grit, 48271) >>> 0;
    const noise = ((grit >>> 24) / 255 - 0.5) * 9;
    for (let k = 0; k < 3; k++) img.data[o + k] = stops[n]![k]! * (1 - t) + stops[n + 1]![k]! * t + noise;
    img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}
