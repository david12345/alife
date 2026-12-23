import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { LANGUAGES, pickLanguage } from "../src/ui/i18n.ts";

it("todas as chaves do HTML existem nos dois idiomas", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const keys = [...html.matchAll(/data-t(?:-label|-title)?="(\w+)"/g)].map((m) => m[1]!);
  expect(keys.length).toBeGreaterThan(30);
  for (const { page } of Object.values(LANGUAGES)) expect(keys.filter((k) => !(k in page))).toEqual([]);
});

it("escolhe o idioma guardado e, sem escolha, inglês", () => {
  expect(pickLanguage("pt")).toBe("pt");
  expect(pickLanguage("en")).toBe("en");
  expect(pickLanguage(null)).toBe("en");
  expect(pickLanguage("xx")).toBe("en");
});

it("as listas têm o mesmo tamanho nos dois idiomas", () => {
  const sizes = (l: typeof LANGUAGES.pt) => [l.traits, l.diets, l.kinds, l.brain.sights, l.brain.senses, l.brain.breed, l.brain.attack].map((a) => a.length);
  expect(sizes(LANGUAGES.en)).toEqual(sizes(LANGUAGES.pt));
});
