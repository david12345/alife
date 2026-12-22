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
- **Predação:** o gene da dieta vai de 0 (só plantas) a 1 (só carne) e decide o que se digere e a
  força da mordida. O tamanho conta para atacar e para resistir. Quem morre deixa carne, que apodrece.
- **Maré:** de 1200 em 1200 passos traz larvas de linhagens que já viveram na poça, em número
  igual para cada dieta. Sem ela, os poucos predadores extinguem-se mais vezes por acaso.
- **Cérebro** (`src/engine/genome.ts`): 26 entradas (planta, criatura e carne mais próximas e o
  perigo, em 5 setores da visão; energia, velocidade, cheiro à esquerda e à direita, dor, constante),
  8 neurónios escondidos e 4 saídas (virar, avançar, reproduzir, atacar).
- **Custos:** o corpo, o movimento, a visão e a idade gastam energia. Corpos grandes gastam mais,
  mas aproveitam melhor cada planta.
- **Cor:** é herdada e não tem efeito na simulação. Serve para seguir linhagens a olho.
- **Seed:** a mesma seed dá sempre o mesmo mundo. O motor evita `Math.sin` e semelhantes, que
  podem variar entre browsers.

Tocar numa criatura abre o inspetor: cérebro ao vivo, campo de visão e antepassados
(`src/engine/ancestry.ts`). Observar não altera a simulação.

A interface existe em português e inglês (`src/ui/i18n.ts`). Segue o idioma do browser até se escolher
outro. Os textos fixos do HTML ligam-se por `data-t`.

O `survey` diz se cada mundo sobreviveu, quão variado ficou e se evoluiu. Para isso, a coluna
`vs fund.` põe descendentes e fundadores aleatórios num mundo novo, em número igual, e mostra
a percentagem final de descendentes. Perto de 50% significa que não houve evolução.

## Por fazer

- Fase 3: secas, barreiras, espécies, gravar e carregar mundos.
- Fase 4: desafios.
