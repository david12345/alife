# Poça de maré

Ecossistema de vida artificial no browser. Cada criatura tem um genoma que define o corpo e
os pesos de uma pequena rede neuronal. Não há função de aptidão: quem encontra comida e se
reproduz passa os genes, com mutações.

```sh
npm install
npm run dev       # abre em http://localhost:5173
npm run build     # site estático em dist/
npm test
npm run survey -- --seeds 12 --ticks 6000   # mede muitos mundos sem gráficos
```

Requer Node 22.18 ou mais recente.

## Como funciona

- **Mundo** (`src/engine/world.ts`): um toro onde as plantas crescem conforme a fertilidade do
  local. As constantes de equilíbrio estão todas em `RULES`.
- **Cérebro** (`src/engine/genome.ts`): 15 entradas (planta e criatura mais próximas em 5 setores
  da visão, energia, velocidade, cheiro à esquerda e à direita, constante), 8 neurónios
  escondidos e 3 saídas (virar, avançar, reproduzir).
- **Custos:** o corpo, o movimento, a visão e a idade gastam energia. Corpos grandes gastam mais,
  mas aproveitam melhor cada planta.
- **Cor:** é herdada e não tem efeito na simulação. Serve para seguir linhagens a olho.
- **Seed:** a mesma seed dá sempre o mesmo mundo. O motor evita `Math.sin` e semelhantes, que
  podem variar entre browsers.

O `survey` diz se cada mundo sobreviveu, quão variado ficou e se evoluiu. Para isso, a coluna
`vs fund.` põe descendentes e fundadores aleatórios num mundo novo, em número igual, e mostra
a percentagem final de descendentes. Perto de 50% significa que não houve evolução.

## Por fazer

- Fase 2: predação, inspetor de criaturas e mais gráficos.
- Fase 3: secas, barreiras, espécies, gravar e carregar mundos.
- Fase 4: desafios.
