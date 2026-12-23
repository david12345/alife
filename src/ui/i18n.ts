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
  about: "O que é isto?", introTitle: "Uma poça que evolui sozinha",
  introText: "Cada criatura tem o seu cérebro. Ninguém lhe diz o que fazer: as que encontram comida têm crias, com pequenas mudanças, e a poça vai mudando com elas.",
  legendGrazer: "Herbívora", legendHunter: "Carnívora, com espinhos", legendPlant: "Planta", legendMeat: "Restos de quem morreu",
  introMeet: "Conhecer uma criatura", introPlay: "Jogar o primeiro desafio", introWatch: "Só ver",
  tabs: "Dados do mundo", tabWorld: "Mundo", tabSpecies: "Espécies", tabBodies: "Corpos", tabChallenges: "Desafios",
  challenges: "Desafios", challengesHint: "Cada um tem um mundo próprio, um prazo e intervenções contadas. Começa em pausa.", stay: "Continuar a ver esta poça",
  act: "Intervir", tools: "Intervir na poça", look: "Mover", rock: "Pôr rochas", unrock: "Tirar rochas", sow: "Semear",
  speciesTitle: "Árvore de espécies",
  speciesHint: "Uma linhagem que se afasta muito da original passa a ser outra espécie. As descendentes aparecem por baixo, mais à direita. A barra mostra quando viveu.",
  speciesMark: "Toca numa espécie para a veres assinalada na poça.",
  saves: "Mundos gravados", saveHint: "Ficam neste browser. Descarrega um ficheiro para os guardares ou partilhares.",
  keep: "Gravar este mundo", download: "Descarregar", upload: "Abrir ficheiro",
  copies: "Largar 10 iguais",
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
  tools: {
    look: "Arrasta para mover a vista.",
    rock: "Arrasta na poça para pôr rochas. Isolam populações, que evoluem separadas.",
    unrock: "Arrasta sobre as rochas para as tirar.",
    sow: "Arrasta para espalhar plantas.",
    keyboard: "No teclado, as setas movem e Enter aplica no centro.",
    drought: "Provocar seca", endDrought: (steps: string): string => `Acabar seca (faltam ${steps})`,
    clear: "Tirar todas", restore: "Repor rochas",
    droughtNews: "Começou uma seca.", rainNews: "A seca acabou.",
  },
  species: {
    extinct: "extinta",
    since: (step: string, from: string | null): string => `Desde o passo ${step}${from ? `, a partir de ${from}` : ""}`,
    none: "Ainda não há nenhuma espécie com 8 ou mais criaturas.",
  },
  saves: {
    entry: (step: string, count: string): string => `passo ${step}, ${count} criaturas`,
    open: "Abrir", forget: "Apagar", sure: "Apagar mesmo?",
    openLabel: (seed: string): string => `Abrir ${seed}`, forgetLabel: (seed: string): string => `Apagar ${seed}`,
    kept: "Mundo gravado.", forgotten: "Mundo apagado.", downloaded: "Ficheiro descarregado.",
    empty: "Ainda não gravaste nenhum mundo.",
    full: "Não foi possível gravar neste browser. Descarrega o ficheiro em vez disso.",
    invalid: "Este ficheiro não é um mundo gravado, ou está estragado.",
    version: "Este mundo foi gravado por outra versão do jogo e já não abre.",
  },
  copied: (n: number): string => `${n} cópias largadas.`,
  arena: {
    play: "Jogar", again: "Tentar outra vez", quit: "Desistir",
    limits: (from: string, limit: string): string => `Conta a partir do passo ${from} e acaba no ${limit}.`,
    budget: (parts: string): string => `Tens ${parts}.`,
    rocks: (n: string): string => `${n} rochas`, plants: (n: string): string => `${n} plantas para semear`, copies: (n: number): string => `${n} grupos de 10 cópias`,
    record: (step: string): string => `O teu melhor: passo ${step}.`,
    left: (n: string): string => `Faltam ${n} passos`,
    waits: (step: string): string => `Conta a partir do passo ${step}`,
    hold: (n: number): string => `Mantém durante ${n} passos`,
    held: (n: number, of: number): string => `Mantido há ${n} de ${of} passos`,
    started: (name: string): string => `Desafio ${name}, em pausa.`, quitNews: "Desafio terminado. A poça continua.",
    won: "Conseguiste!", lost: "Não foi desta",
    wonText: (name: string, step: string): string => `Venceste ${name} ao passo ${step}.`,
    better: (step: string): string => `O teu melhor era o passo ${step}.`,
    lostText: (step: string): string => `Chegaste ao passo ${step} sem cumprir o objetivo.`,
    next: (name: string): string => `Jogar ${name}`,
    withLeft: (label: string, left: string): string => `${label} (${left})`,
  },
  challenges: {
    rescue: { name: "Salvar a poça", goal: (n: string, hold: number): string => `Chega a ${n} criaturas e mantém-nas durante ${hold} passos.`, now: (n: string, of: string): string => `${n} de ${of} criaturas`, tip: "A população cai muito no início. Larga cedo cópias de quem já teve crias." },
    hunters: { name: "Regresso das caçadoras", goal: (n: string, hold: number): string => `Mantém ${n} carnívoras durante ${hold} passos.`, now: (n: string, of: string): string => `${n} de ${of} carnívoras`, tip: "Largadas cedo, morrem à fome. Espera que haja presas e copia uma boa caçadora." },
    drought: { name: "Seca sem fim", goal: (n: string, hold: number): string => `Mantém ${n} criaturas durante ${hold} passos, numa poça onde nunca chove.`, now: (n: string, of: string): string => `${n} de ${of} criaturas`, tip: "Semear rende mais quando as plantas já faltam, e perto de quem come." },
    islands: { name: "Arquipélago", goal: (n: string, hold: number): string => `Mantém ${n} espécies durante ${hold} passos, cada uma com 8 criaturas ou mais.`, now: (n: string, of: string): string => `${n} de ${of} espécies`, tip: "Zonas fechadas por rochas protegem quem lá vive. A poça dá a volta nas margens, por isso fecha todos os lados." },
    balance: { name: "Equilíbrio", goal: (n: string, hold: number): string => `Mantém ao mesmo tempo ${n} herbívoras, ${n} omnívoras e ${n} carnívoras, durante ${hold} passos.`, now: (n: string, of: string): string => `${n} de ${of} no grupo mais pequeno`, tip: "Espera que a poça recupere e reforça sempre o grupo mais pequeno." },
  },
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
    species: "População por espécie", speciesNote: "Só espécies com 8 ou mais criaturas. A cinzento, as menores entre elas.", drought: "seca",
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
    sights: ["Planta", "Criatura", "Carne", "Perigo", "Rocha"],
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
    about: "What is this?", introTitle: "A pool that evolves on its own",
    introText: "Each creature has its own brain. Nobody tells it what to do: those that find food have young, with small changes, and the pool changes with them.",
    legendGrazer: "Herbivore", legendHunter: "Carnivore, with spines", legendPlant: "Plant", legendMeat: "Remains of the dead",
    introMeet: "Meet a creature", introPlay: "Play the first challenge", introWatch: "Just watch",
    tabs: "World data", tabWorld: "World", tabSpecies: "Species", tabBodies: "Bodies", tabChallenges: "Challenges",
    challenges: "Challenges", challengesHint: "Each has its own world, a deadline and a limited number of actions. It starts paused.", stay: "Keep watching this pool",
    act: "Intervene", tools: "Intervene in the pool", look: "Move", rock: "Place rocks", unrock: "Remove rocks", sow: "Sow plants",
    speciesTitle: "Species tree",
    speciesHint: "A lineage that drifts far from the original becomes another species. Descendants appear below it, further right. The bar shows when it lived.",
    speciesMark: "Tap a species to see it marked in the pool.",
    saves: "Saved worlds", saveHint: "Kept in this browser. Download a file to back one up or share it.",
    keep: "Save this world", download: "Download", upload: "Open file",
    copies: "Release 10 copies",
    spacebar: "Space bar", speed: "Speed", fastest: "Fastest", chart: "Chart",
  },
  otherLanguage: "Português",
  play: { pause: "Pause", resume: "Resume", start: "Start" },
  clock: (step, rate) => `Step ${step}${rate ? `, at ${rate}×` : ""}`,
  ending: (step) => `The last creature died at step ${step}. Another seed changes the terrain and the founders.`,
  nobody: { prey: "No living creature has hunted yet.", children: "No living creature has had young yet.", age: "No creature has aged yet." },
  tools: {
    look: "Drag to move the view.",
    rock: "Drag across the pool to place rocks. They isolate populations, which then evolve apart.",
    unrock: "Drag over rocks to remove them.",
    sow: "Drag to scatter plants.",
    keyboard: "On the keyboard, arrows move and Enter applies at the centre.",
    drought: "Start a drought", endDrought: (steps) => `End drought (${steps} left)`,
    clear: "Remove all", restore: "Put rocks back",
    droughtNews: "A drought has started.", rainNews: "The drought is over.",
  },
  species: {
    extinct: "extinct",
    since: (step, from) => `Since step ${step}${from ? `, from ${from}` : ""}`,
    none: "No species has 8 or more creatures yet.",
  },
  saves: {
    entry: (step, count) => `step ${step}, ${count} creatures`,
    open: "Open", forget: "Delete", sure: "Really delete?",
    openLabel: (seed) => `Open ${seed}`, forgetLabel: (seed) => `Delete ${seed}`,
    kept: "World saved.", forgotten: "World deleted.", downloaded: "File downloaded.",
    empty: "You haven't saved any worlds yet.",
    full: "This browser couldn't save it. Download the file instead.",
    invalid: "This file is not a saved world, or it is damaged.",
    version: "This world was saved by another version of the game and no longer opens.",
  },
  copied: (n) => `${n} copies released.`,
  arena: {
    play: "Play", again: "Try again", quit: "Give up",
    limits: (from, limit) => `Counts from step ${from} and ends at ${limit}.`,
    budget: (parts) => `You have ${parts}.`,
    rocks: (n) => `${n} rocks`, plants: (n) => `${n} plants to sow`, copies: (n) => `${n} groups of 10 copies`,
    record: (step) => `Your best: step ${step}.`,
    left: (n) => `${n} steps left`,
    waits: (step) => `Counts from step ${step}`,
    hold: (n) => `Hold for ${n} steps`,
    held: (n, of) => `Held for ${n} of ${of} steps`,
    started: (name) => `Challenge ${name}, paused.`, quitNews: "Challenge over. The pool goes on.",
    won: "You did it!", lost: "Not this time",
    wonText: (name, step) => `You beat ${name} at step ${step}.`,
    better: (step) => `Your best was step ${step}.`,
    lostText: (step) => `You reached step ${step} without meeting the goal.`,
    next: (name) => `Play ${name}`,
    withLeft: (label, left) => `${label} (${left})`,
  },
  challenges: {
    rescue: { name: "Save the pool", goal: (n, hold) => `Reach ${n} creatures and keep them for ${hold} steps.`, now: (n, of) => `${n} of ${of} creatures`, tip: "The population drops sharply at first. Release copies of creatures that have already had young, early on." },
    hunters: { name: "Return of the hunters", goal: (n, hold) => `Keep ${n} carnivores for ${hold} steps.`, now: (n, of) => `${n} of ${of} carnivores`, tip: "Released early, they starve. Wait until there is prey, then copy a good hunter." },
    drought: { name: "Endless drought", goal: (n, hold) => `Keep ${n} creatures for ${hold} steps, in a pool where it never rains.`, now: (n, of) => `${n} of ${of} creatures`, tip: "Sowing pays off more once plants are scarce, and close to those who eat." },
    islands: { name: "Archipelago", goal: (n, hold) => `Keep ${n} species for ${hold} steps, each with 8 creatures or more.`, now: (n, of) => `${n} of ${of} species`, tip: "Areas closed off by rocks protect those inside. The pool wraps around at the edges, so close every side." },
    balance: { name: "Balance", goal: (n, hold) => `Keep ${n} herbivores, ${n} omnivores and ${n} carnivores at the same time, for ${hold} steps.`, now: (n, of) => `${n} of ${of} in the smallest group`, tip: "Wait for the pool to recover, and always boost the smallest group." },
  },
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
    species: "Population by species", speciesNote: "Only species with 8 or more creatures. In grey, the smaller ones among them.", drought: "drought",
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
    sights: ["Plant", "Creature", "Meat", "Danger", "Rock"],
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

/** O idioma pedido ou escolhido antes; sem nenhum, inglês. */
export function pickLanguage(saved: string | null): Language {
  return saved === "pt" ? "pt" : "en";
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
/** ?lang=pt ou ?lang=en no endereço (o portal de jogos passa assim o idioma) vale mais do que a escolha guardada. */
function fromAddress(): string | null {
  try { return new URLSearchParams(location.search).get("lang"); } catch { return null; }
}
function first(): Language {
  const asked = fromAddress();
  return pickLanguage(asked === "pt" || asked === "en" ? asked : saved());
}
use(typeof document === "undefined" ? "pt" : first());
