import { HUE, RANGE, SPEED } from "../engine/genome.ts";
import { CELL, COLS, HEIGHT, ROWS, WIDTH, delta, maxEnergy, type World } from "../engine/world.ts";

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
  private ground: HTMLCanvasElement | null = null;
  private x = WIDTH / 2;
  private y = HEIGHT / 2;
  private zoom = 0;
  private readonly still: boolean;

  constructor(canvas: HTMLCanvasElement, still: boolean) {
    this.canvas = canvas;
    this.still = still;
    this.g = canvas.getContext("2d", { alpha: false })!;
    this.listen();
  }

  enter(world: World): void { this.ground = drawGround(world); this.whole(); }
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
    const k = this.scale * dpr, halfW = bw / 2 / k, halfH = bh / 2 / k;

    g.setTransform(1, 0, 0, 1, 0, 0);
    if (this.ground) {
      const left = this.x - halfW, top = this.y - halfH;
      for (let ty = Math.floor(top / HEIGHT); ty * HEIGHT < this.y + halfH; ty++)
        for (let tx = Math.floor(left / WIDTH); tx * WIDTH < this.x + halfW; tx++)
          g.drawImage(this.ground, (tx * WIDTH - left) * k, (ty * HEIGHT - top) * k, WIDTH * k + 1, HEIGHT * k + 1);
    }

    const pad = 45, weeds = this.weeds[levelFor((13 * k) / 52)]!;
    for (let p = 0; p < w.plants; p++) {
      const wx = w.plantX[p]!, wy = w.plantY[p]!;
      const x = delta(wx - this.x, WIDTH), y = delta(wy - this.y, HEIGHT);
      if (Math.abs(x) > halfW + pad || Math.abs(y) > halfH + pad) continue;
      const s = 13 * k;
      g.drawImage(weeds[(Math.floor(wx) + Math.floor(wy)) % 3]!, bw / 2 + x * k - s / 2, bh / 2 + y * k - s / 2, s, s);
    }
    for (let i = 0; i < w.count; i++) {
      const x = delta(w.x[i]! - this.x, WIDTH), y = delta(w.y[i]! - this.y, HEIGHT);
      if (Math.abs(x) > halfW + pad || Math.abs(y) > halfH + pad) continue;
      const r = w.radius(i), s = (r / UNIT) * k, dx = w.dirX[i]! * s, dy = w.dirY[i]! * s;
      // Quem está a morrer à fome fica translúcido.
      g.globalAlpha = 0.4 + 0.6 * Math.min(1, Math.max(0, w.energy[i]! / (maxEnergy(r) * 0.35)));
      g.setTransform(dx, dy, -dy, dx, bw / 2 + x * k, bh / 2 + y * k);
      g.drawImage(this.sprite(w, i, levelFor(s)), -BOX / 2, -BOX / 2, BOX, BOX);
    }
    g.globalAlpha = 1;
  }

  private sprite(w: World, i: number, level: number): HTMLCanvasElement {
    const step = (v: number): number => Math.min(STEPS - 1, Math.floor(v * STEPS));
    const hue = Math.floor(w.gene(i, HUE) * HUES) % HUES, speed = step(w.gene(i, SPEED)), sight = step(w.gene(i, RANGE));
    const frame = this.still ? 0 : Math.floor(w.age[i]! / 7) % FRAMES;
    const key = (((hue * STEPS + speed) * STEPS + sight) * FRAMES + frame) * LEVELS.length + level;
    let s = this.sprites.get(key);
    if (!s) this.sprites.set(key, (s = drawCreature((hue + 0.5) / HUES, speed, sight, frame, LEVELS[level]!)));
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
    c.addEventListener("pointermove", (e) => {
      const last = touches.get(e.pointerId);
      if (!last) return;
      const before = gap(), n = touches.size;
      moved += Math.hypot(last.x - e.offsetX, last.y - e.offsetY);
      this.move((last.x - e.offsetX) / n, (last.y - e.offsetY) / n);
      touches.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
      if (before > 0) this.magnify(gap() / before, e.offsetX, e.offsetY);
    });
    for (const end of ["pointerup", "pointercancel"] as const) c.addEventListener(end, (e) => touches.delete(e.pointerId));
    c.addEventListener("pointerup", (e) => {
      if (moved > 10) { tap.at = -Infinity; return; }
      const twice = e.timeStamp - tap.at < 350 && Math.hypot(tap.x - e.offsetX, tap.y - e.offsetY) < 30;
      if (twice) {
        this.move(e.offsetX - c.clientWidth / 2, e.offsetY - c.clientHeight / 2);
        this.magnify(2);
      }
      tap = { x: e.offsetX, y: e.offsetY, at: twice ? -Infinity : e.timeStamp };
    });
    c.addEventListener("wheel", (e) => {
      e.preventDefault();
      const lines = e.deltaMode === 1 ? 16 : 1;
      this.magnify(Math.exp(-e.deltaY * lines * 0.0015), e.offsetX, e.offsetY);
    }, { passive: false });
    c.addEventListener("keydown", (e) => {
      const go: Record<string, () => void> = {
        ArrowLeft: () => this.move(-60, 0), ArrowRight: () => this.move(60, 0),
        ArrowUp: () => this.move(0, -60), ArrowDown: () => this.move(0, 60),
        "+": () => this.magnify(1.3), "=": () => this.magnify(1.3), "-": () => this.magnify(1 / 1.3), "0": () => this.whole(),
      };
      if (e.ctrlKey || e.metaKey || !go[e.key]) return;
      e.preventDefault();
      go[e.key]!();
    });
  }
}

/** Uma lesma-do-mar vista de cima, virada para a direita. */
function drawCreature(hue: number, speed: number, sight: number, frame: number, level: number): HTMLCanvasElement {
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
  // Olhos.
  for (const side of [-1, 1]) {
    g.fillStyle = "#fff"; g.beginPath(); g.arc(long * 0.6, side * wide * 0.36, 5, 0, 7); g.fill();
    g.fillStyle = "#0b2228"; g.beginPath(); g.arc(long * 0.6 + 1.5, side * wide * 0.36, 2.8, 0, 7); g.fill();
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
