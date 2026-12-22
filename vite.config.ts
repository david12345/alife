import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "./", // para poder ser publicado em qualquer pasta
  // A simulação corre bem mais devagar dentro do Vitest do que no browser.
  test: { testTimeout: 60_000 },
});
