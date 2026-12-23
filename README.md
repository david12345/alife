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

Cada alteração no `main` é testada e publicada em https://david12345.github.io/alife/.

## Como funciona

- **Mundo** (`src/engine/world.ts`): um toro onde as plantas crescem conforme a fertilidade do
  local. As constantes de equilíbrio estão todas em `RULES`.
- **Predação:** o gene da dieta vai de 0 (só plantas) a 1 (só carne) e decide o que se digere e a
  força da mordida. O tamanho conta para atacar e para resistir. Quem morre deixa carne, que apodrece.
- **Maré:** de 1200 em 1200 passos traz larvas de linhagens que já viveram na poça, em número
  igual para cada dieta. Sem ela, os poucos predadores extinguem-se mais vezes por acaso.
- **Cérebro** (`src/engine/genome.ts`): 31 entradas (planta, criatura e carne mais próximas, o
  perigo e a rocha, em 5 setores da visão; energia, velocidade, cheiro à esquerda e à direita, dor, constante),
  8 neurónios escondidos e 4 saídas (virar, avançar, reproduzir, atacar).
- **Rochas:** bloqueiam a passagem e a vista. Como o mundo dá a volta, isolar duas populações exige
  duas barreiras, ou uma cercadura. A maré devolve as larvas para perto de onde nasceram.
- **Seca:** dura 1500 passos. Nascem poucas plantas e parte das que existem murcha.
- **Espécies** (`src/engine/species.ts`): uma cria demasiado diferente do exemplar que definiu a
  espécie da mãe funda outra. É só observação, não altera a simulação.
- **Mundos gravados** (`src/engine/snapshot.ts`): guardam o estado completo, por isso continuam
  exatamente como teriam continuado. Mudar o formato ou o genoma obriga a subir `VERSION`.
- **Desafios** (`src/engine/challenges.ts`): cinco objetivos com mundo, prazo e intervenções contadas.
  `tests/players.ts` joga-os; mudar `RULES` obriga a afiná-los outra vez.
- **Custos:** o corpo, o movimento, a visão e a idade gastam energia. Corpos grandes gastam mais,
  mas aproveitam melhor cada planta.
- **Cor:** é herdada e não tem efeito na simulação. Serve para seguir linhagens a olho.
- **Seed:** a mesma seed dá sempre o mesmo mundo, se ninguém intervier. O motor evita `Math.sin` e semelhantes, que
  podem variar entre browsers.

Tocar numa criatura abre o inspetor: cérebro ao vivo, campo de visão e antepassados
(`src/engine/ancestry.ts`). Observar não altera a simulação.

A interface existe em português e inglês (`src/ui/i18n.ts`). Segue o `?lang=pt|en` do endereço, depois a escolha guardada e, sem nenhum, inglês.
Os textos fixos do HTML ligam-se por `data-t`.

Na primeira visita aparece uma introdução, que se reabre em "O que é isto?".

O `survey` diz se cada mundo sobreviveu, quão variado ficou e se evoluiu. Para isso, a coluna
`vs fund.` põe descendentes e fundadores aleatórios num mundo novo, em número igual, e mostra
a percentagem final de descendentes. Perto de 50% significa que não houve evolução.
