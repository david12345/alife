/** Textos da interface. O inglês tem o tipo do português: uma chave em falta não compila. */

/** Textos fixos da página, ligados por data-t, data-t-label e data-t-title no HTML. */
const pagePt = {
  title: "Poça de maré",
  heading: "Poça de maré, um ecossistema que evolui sozinho",
  pool: "Poça vista de cima. No teclado, as setas deslocam a vista, mais e menos mudam o zoom, zero mostra tudo, Enter escolhe a criatura mais perto do centro e a barra de espaço pausa.",
  view: "Vista", closer: "Aproximar", farther: "Afastar", whole: "Ver tudo",
  endingTitle: "A poça ficou vazia", newWorld: "Criar outro mundo",
  data: "Dados", seed: "Semente do mundo", restart: "Recomeçar",
  seedError: "Escreve uma palavra ou um número para criar o mundo.",
  seedHelp: "A mesma semente dá sempre o mesmo mundo.",
  back: "Voltar ao anterior",
  creatures: "Criaturas", plants: "Plantas", meanGeneration: "Geração média", diet: "Dieta",
  meet: "Conhecer uma criatura", meetHint: "Toca numa criatura da poça ou escolhe uma:",
  bestHunter: "Melhor caçadora", mostYoung: "Com mais crias", oldest: "Mais velha",
  changing: "O que está a mudar", keyNow: "80% das criaturas de agora", keyFounders: "Média dos fundadores",
  close: "Fechar", energy: "Energia", age: "Idade", young: "Crias", prey: "Presas mortas",
  follow: "Seguir na poça", brain: "Cérebro ao vivo",
  brainLabel: "Rede neuronal: o que a criatura sente à esquerda, o que decide à direita",
  plus: "Sinal positivo", minus: "Sinal negativo",
  brainHint: "Os cinco pontos são as direções que vê, da esquerda para a direita.",
  ancestors: "Antepassados",
  spacebar: "Barra de espaço", speed: "Velocidade", fastest: "Máxima", chart: "Gráfico",
};

const pt = {
  page: pagePt,
  otherLanguage: "English",
  play: { pause: "Pausar", resume: "Continuar", start: "Começar" },
  clock: (step: string, rate: string | null): string => `Passo ${step}${rate ? `, a ${rate}×` : ""}`,
  ending: (step: string): string => `A última criatura morreu no passo ${step}. Com outra semente, o terreno e os fundadores mudam.`,
  /** Quando não há quem escolher. */
  nobody: { prey: "Nenhuma criatura viva caçou ainda.", children: "Nenhuma criatura viva teve crias ainda.", age: "Não há criaturas com idade ainda." },
  emptied: "A poça ficou vazia.",
  created: (seed: string): string => `Mundo ${seed} criado.`,
  returned: (seed: string): string => `De volta ao mundo ${seed}.`,
  /** Genes do corpo, pela ordem do genoma. */
  traits: ["Tamanho", "Velocidade máxima", "Alcance da visão", "Abertura da visão", "Energia dada à cria", "Carne na dieta"],
  change: (then: string, now: string): string => `era ${then}, agora ${now}`,
  /** Herbívora, omnívora, carnívora. */
  diets: ["Herbívoras", "Omnívoras", "Carnívoras"],
  kinds: ["Herbívora", "Omnívora", "Carnívora"],
  charts: {
    colour: "População por cor", colourNote: "Cores próximas são parentes prováveis.",
    diet: "População por dieta", dietNote: "De baixo para cima: herbívoras, omnívoras e carnívoras.",
    hunters: "Carnívoras", huntersNote: "Só quem vive de carne, noutra escala para se verem os altos e baixos.",
    plants: "Plantas", plantsNote: "Descem quando há muitas herbívoras.",
    traitNote: "Linha: média. Faixa: 80% das criaturas.",
    label: (name: string): string => `História: ${name}`,
    reading: (step: string, text: string): string => `Passo ${step}: ${text}`,
    creatures: (n: string): string => `${n} criaturas`,
    plantCount: (n: string): string => `${n} plantas`,
    spread: (mean: string, low: string, high: string): string => `média ${mean}, de ${low} a ${high}`,
  },
  creature: {
    name: (id: string): string => `Criatura ${id}`,
    kind: (kind: string, generation: string | null): string => `${kind}, ${generation ? `${generation}.ª geração` : "fundadora"}`,
    gone: "Já não está viva.",
    hunted: (by: string, step: string): string => `Foi caçada pela criatura ${by} no passo ${step}.`,
    starved: (step: string): string => `Morreu de fome ou velhice no passo ${step}.`,
    first: "Início",
    generation: (n: number): string => `${n}.ª`,
    ancestor: (id: string, kind: string, step: string): string => `Criatura ${id}, ${kind}, nascida no passo ${step}`,
    founder: "É uma fundadora: não tem antepassados.",
    origin: (from: string, to: string): string => `Descende de uma fundadora ${from}${from === to ? "" : ` e tornou-se ${to}`}.`,
  },
  brain: {
    sights: ["Planta", "Criatura", "Carne", "Perigo"],
    senses: ["Energia", "Velocidade", "Cheiro esq.", "Cheiro dir.", "Dor"],
    left: "Vira à esq.", ahead: "Em frente", right: "Vira à dir.",
    thrust: (percent: number): string => `Avança ${percent}%`,
    breed: ["Não reproduz", "Reproduz"], attack: ["Não ataca", "Ataca"],
  },
};

type Words = typeof pt;

const en: Words = {
  page: {
    title: "Tide pool",
    heading: "Tide pool, an ecosystem that evolves on its own",
    pool: "The pool seen from above. On the keyboard, arrows move the view, plus and minus zoom, zero shows everything, Enter picks the creature nearest the centre and the space bar pauses.",
    view: "View", closer: "Zoom in", farther: "Zoom out", whole: "Show all",
    endingTitle: "The pool is empty", newWorld: "Create another world",
    data: "Data", seed: "World seed", restart: "Restart",
    seedError: "Type a word or a number to create the world.",
    seedHelp: "The same seed always gives the same world.",
    back: "Back to previous",
    creatures: "Creatures", plants: "Plants", meanGeneration: "Generation", diet: "Diet",
    meet: "Meet a creature", meetHint: "Tap a creature in the pool or pick one:",
    bestHunter: "Best hunter", mostYoung: "Most offspring", oldest: "Oldest",
    changing: "What is changing", keyNow: "80% of today's creatures", keyFounders: "Founders' average",
    close: "Close", energy: "Energy", age: "Age", young: "Offspring", prey: "Prey killed",
    follow: "Follow in the pool", brain: "Live brain",
    brainLabel: "Neural network: what the creature senses on the left, what it decides on the right",
    plus: "Positive signal", minus: "Negative signal",
    brainHint: "The five dots are the directions it sees, from left to right.",
    ancestors: "Ancestors",
    spacebar: "Space bar", speed: "Speed", fastest: "Fastest", chart: "Chart",
  },
  otherLanguage: "Português",
  play: { pause: "Pause", resume: "Resume", start: "Start" },
  clock: (step, rate) => `Step ${step}${rate ? `, at ${rate}×` : ""}`,
  ending: (step) => `The last creature died at step ${step}. Another seed changes the terrain and the founders.`,
  nobody: { prey: "No living creature has hunted yet.", children: "No living creature has had young yet.", age: "No creature has aged yet." },
  emptied: "The pool is empty.",
  created: (seed) => `World ${seed} created.`,
  returned: (seed) => `Back to world ${seed}.`,
  traits: ["Size", "Top speed", "Sight range", "Field of view", "Energy given to young", "Meat in diet"],
  change: (then, now) => `was ${then}, now ${now}`,
  diets: ["Herbivores", "Omnivores", "Carnivores"],
  kinds: ["Herbivore", "Omnivore", "Carnivore"],
  charts: {
    colour: "Population by colour", colourNote: "Similar colours are probably related.",
    diet: "Population by diet", dietNote: "From bottom to top: herbivores, omnivores and carnivores.",
    hunters: "Carnivores", huntersNote: "Only those living on meat, on their own scale to show the ups and downs.",
    plants: "Plants", plantsNote: "They drop when there are many herbivores.",
    traitNote: "Line: mean. Band: 80% of creatures.",
    label: (name) => `History: ${name}`,
    reading: (step, text) => `Step ${step}: ${text}`,
    creatures: (n) => `${n} creatures`,
    plantCount: (n) => `${n} plants`,
    spread: (mean, low, high) => `mean ${mean}, from ${low} to ${high}`,
  },
  creature: {
    name: (id) => `Creature ${id}`,
    kind: (kind, generation) => `${kind}, ${generation ? `generation ${generation}` : "founder"}`,
    gone: "No longer alive.",
    hunted: (by, step) => `Hunted down by creature ${by} at step ${step}.`,
    starved: (step) => `Died of hunger or old age at step ${step}.`,
    first: "Start",
    generation: (n) => `Gen ${n}`,
    ancestor: (id, kind, step) => `Creature ${id}, ${kind}, born at step ${step}`,
    founder: "It is a founder: it has no ancestors.",
    origin: (from, to) => `Descends from a founding ${from}${from === to ? "" : ` and became a${/^[aeiou]/.test(to) ? "n" : ""} ${to}`}.`,
  },
  brain: {
    sights: ["Plant", "Creature", "Meat", "Danger"],
    senses: ["Energy", "Speed", "Smell left", "Smell right", "Pain"],
    left: "Turns left", ahead: "Straight", right: "Turns right",
    thrust: (percent) => `Moves ${percent}%`,
    breed: ["Won't breed", "Breeds"], attack: ["Won't attack", "Attacks"],
  },
};

export const LANGUAGES = { pt, en };
export type Language = keyof typeof LANGUAGES;
const LOCALES: Record<Language, string> = { pt: "pt-PT", en: "en-GB" };
const STORE = "idioma";

export let language: Language;
export let t: Words;
export let number: Intl.NumberFormat;
export let decimal: Intl.NumberFormat;

function use(next: Language): void {
  language = next;
  t = LANGUAGES[next];
  number = new Intl.NumberFormat(LOCALES[next], { useGrouping: "always" } as Intl.NumberFormatOptions);
  decimal = new Intl.NumberFormat(LOCALES[next], { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** O idioma escolhido antes ou, sem escolha, português só para quem o tem no browser. */
export function pickLanguage(saved: string | null, preferred: readonly string[]): Language {
  if (saved === "pt" || saved === "en") return saved;
  for (const tag of preferred) {
    const code = tag.toLowerCase().split("-")[0];
    if (code === "pt" || code === "en") return code;
  }
  return "en";
}

/** Escreve os textos fixos da página. */
export function translatePage(): void {
  const word = (key: string | undefined): string => t.page[key as keyof typeof pagePt];
  document.documentElement.lang = LOCALES[language];
  document.title = t.page.title;
  for (const e of document.querySelectorAll<HTMLElement>("[data-t]")) e.textContent = word(e.dataset.t);
  for (const e of document.querySelectorAll<HTMLElement>("[data-t-label]")) e.setAttribute("aria-label", word(e.dataset.tLabel));
  for (const e of document.querySelectorAll<HTMLElement>("[data-t-title]")) e.title = word(e.dataset.tTitle);
}

export function setLanguage(next: Language): void {
  use(next);
  // Em janelas privadas o armazenamento pode estar vedado: a escolha vale só para esta visita.
  try { localStorage.setItem(STORE, next); } catch { /* sem armazenamento */ }
}

function saved(): string | null {
  try { return localStorage.getItem(STORE); } catch { return null; }
}
use(typeof document === "undefined" ? "pt" : pickLanguage(saved(), navigator.languages));
