import type { Species } from "../engine/species.ts";

const STARTS = ["Nudi", "Aeoli", "Chromo", "Glauco", "Flabel", "Dori", "Limaci", "Tritoni", "Elysi", "Cory", "Phylli", "Hermi", "Melibe", "Berghi", "Cadli", "Hexa"];
const ENDS = ["ra", "della", "nia", "bris", "tula", "phora", "lina", "cera", "stoma", "dea", "ropsis", "mara"];
const EPITHETS = [
  "velox", "maris", "lenta", "vorax", "nitida", "pallida", "errans", "minor", "major", "fertilis", "arenae", "limosa",
  "vagans", "audax", "timida", "ornata", "gracilis", "robusta", "tenax", "mirabilis", "litoralis", "abyssi", "serena", "ferox",
  "levis", "fragilis", "placida", "lucida", "obscura", "vivida", "parva", "magna", "alta", "solitaria", "socialis", "callida",
  "rapida", "antiqua", "nova", "insularis", "borealis", "australis", "crispa", "maculata", "elegans", "simplex", "pulchra",
];

/** Nome científico inventado: o género vem da linhagem fundadora e o epíteto da própria espécie. */
export function speciesName(s: Pick<Species, "id" | "root">): string {
  const g = Math.imul(s.root, 2654435761) >>> 0;
  return `${STARTS[g % STARTS.length]}${ENDS[(g >>> 8) % ENDS.length]} ${EPITHETS[(s.id * 29) % EPITHETS.length]}`;
}
