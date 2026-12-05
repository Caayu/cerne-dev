# Etapa 08.2 — Integridade das avaliações das demais aulas

Executada no Windows, em 2026-12-05, sobre a `main` `96401c3990cb1d30352b6182272d486843465293`, na branch `fix/editorial-assessment-integrity-remaining`.

## Resultado

- As 28 aulas fora de Modern C++ foram lidas por inteiro (246 questões de domínio), com figuras e laboratórios. A auditoria achou **155 coincidências**: 34 altas, 30 médias, 91 baixas.
- **21 aulas** receberam a release **1.1.0** da própria revisão. Nenhum `lesson.ts` mudou.
- Alta e média nas aulas com revisão: 30 corrigidas ou corrigidas em parte, 12 mantidas com justificativa. Alta e média nas cinco aulas sem revisão (22) foram registradas para os lotes 09 e 10.
- 16 modelos de resposta aberta foram completados ou corrigidos. Enunciados, alternativas, respostas corretas, rubricas, ids, verificações, compreensão, exercícios e práticas não mudaram.
- **25 arquivos de laboratório e figura foram editados direto no código-fonte**, porque revisão declarativa não os alcança (ver "Edições fora das revisões").
- Mudaram de cenário também o desafio `ch-time-drift` (título e texto) e o texto de uma atividade da aula de polimorfismo; os ids são os mesmos.
- Progresso semeado no conteúdo antigo foi preservado; nenhuma evidência reabriu.

O inventário completo, com o trecho visível e a decisão de cada ocorrência, está em [EVIDENCIAS.md](EVIDENCIAS.md).

## Método

1. Cada aula foi materializada como a plataforma a monta (TypeScript mais revisão instalada) e lida por inteiro, antes de qualquer mudança. Uma triagem mecânica serviu só para apontar onde olhar.
2. Cada coincidência recebeu natureza (B literal, C quase literal ou resolvida) e gravidade (alta, média, baixa). Cada modelo de questão aberta foi conferido item a item contra a própria rubrica.
3. A correção foi decidida por um critério único, que às vezes discorda da recomendação do auditor:
   - **corrigir** quando o que o aluno vê antes compartilha o caso do problema avaliado (mesmas entidades, código, valores ou a própria resposta) e um exemplo diferente preserva o ensino inteiro;
   - **manter** quando (a) só a regra ou API é comum e precisa ser ensinada; (b) a coincidência está em uma avaliação com resposta gravada (verificação ou compreensão) ou em um exercício que o aluno resolve; (c) o próprio enunciado determina a resposta; (d) só se resolveria removendo conteúdo correto.

A auditoria, a redação e a revisão das releases foram feitas por IA (um agente principal e agentes auxiliares). **Não houve revisão humana independente.**

## Casos prioritários

| Caso | Gravidade | Decisão |
|---|---|---|
| `cpp-types-memory` `m-signed-unsigned` | alta | Corrigida: o ensino usa `int heightDelta = -5` contra `unsigned int stepLimit = 40`. |
| `cpp-types-memory` `m-timer-drift` | média | Corrigida: o ensino e o desafio `ch-time-drift` usam um hodômetro (7,3 cm somados 500 000 vezes). O modelo tinha um erro técnico, corrigido. |
| `ue-actors-components` `m-design-door` | alta (confirmada) | Registrada para os lotes 09/10: a aula não tem revisão. |
| `cerne-intro-functions` `m-multi` | média | Corrigida: o resumo e a frase sobre `void` e overload viraram casos concretos, sem a formulação das alternativas. |
| `ue-project-anatomy` `m-review-build-cs` | alta (confirmada) | Registrada para os lotes 09/10: a aula não tem revisão. |

Os 11 casos de `m-lines` com correção visível:

| Aula | Gravidade apurada | Decisão |
|---|---|---|
| cerne-intro-types | alta | corrigida |
| cpp-polymorphism-deep | alta | corrigida |
| cpp-debugging-native | alta | corrigida |
| cpp-smart-pointers | média | corrigida |
| cpp-undefined-behavior | média | corrigida |
| perf-methodology | média | registrada (sem revisão) |
| cerne-intro-scope, -objects, -files, cpp-const-correctness, cpp-raii-ownership | baixa | mantidas: o enunciado e o próprio trecho já determinam a linha, e trocar o material não mudaria a dificuldade |

Os cinco casos parcialmente expostos:

| Aula | Gravidade apurada | Decisão |
|---|---|---|
| cerne-intro-functions | alta (a exposição era integral) | corrigida |
| cpp-stl-containers | média | corrigida |
| cerne-intro-conditions | baixa em `m-lines` | mantida: o item tem duas linhas e determina a resposta |
| cpp-copy-move | baixa em `m-lines` | mantida: só uma linha lê um elemento |
| perf-frame-anatomy | baixa em `m-lines` | mantida e registrada: só uma linha define o valor que o enunciado descreve |

Fraqueza que o material não resolve: quase todos os `m-lines` introdutórios são solucionáveis só pelo enunciado. Isso é desenho da questão, e as questões não mudam nesta etapa.

## O que mudou

Em todos os casos a regra continua ensinada por inteiro; mudou o caso usado para ensiná-la.

| Aula | Questões | Antes → depois no ensino | Modelo alterado |
|---|---|---|---|
| cerne-intro-types | `m-lines`, `m-open`, `m-predict-1` | vida 75/100 → coleta 3/8 (0.375); resto 17 % 5 → 44 % 9; booleano "porta aberta" → "inimigo em alerta" | `m-open` |
| cerne-intro-loops | `m-open` | 7 XP por inimigo → 4 moedas por baú (entrada 6, saída 24) | `m-open` |
| cerne-intro-functions | `m-lines`, `m-multi` | `reduce(hp)` com 20 → `spend(mana)` com 45; resumo abstrato → `logAmmo` e `range` | `m-open` |
| cerne-intro-scope | — | — | `m-open` |
| cerne-intro-objects | — | — | `m-open` |
| cerne-intro-addresses | `m-open` | `Stats`/`hit` → `Radar`/`mark`/`addBonus` (saída 4) | — |
| cerne-intro-files | `m-open` (em parte) | bloco `heal` → `recharge(shield)` | — |
| cpp-classes-objects | `m-design-item-holder` (em parte) | `Character`/`Inventory` → `QuestTracker`/`Timeline` | — |
| cpp-types-memory | `m-signed-unsigned`, `m-endian-order`, `m-timer-drift` | saldo e preço → desnível e limite; `0x0A0B0C0D` → `0x11223344`; 1/60 s por uma hora → hodômetro | `m-design-projectile`, `m-timer-drift` |
| cpp-stack-heap-lifetime | `m-unreal-spawn`, `m-investigate-hitch` | relato de ondas e memória dobrada → projéteis e frame time oscilando; a nota Unreal explica as duas durações sem concluir o caso avaliado | — |
| cpp-build-pipeline | `m-lnk-hypotheses` (em parte), `m-forward-decl` | quadro "Três hipóteses" → um `LNK2019` de `ADoor::Unlock` resolvido; membro `AEnemy*` → `Track(AProjectile&)` | — |
| cpp-functions-overloading | `m-open`, `m-predict-1`, `m-predict-2` | funções de dano → `staminaGain` (saídas 12 e 1.5) | `m-open`, `m-l04-inline-odr` |
| cpp-raii-ownership | `m-predict-1` | `Guard a{1}, b{2}` → `ChannelGuard music{7}, voice{4}` | `m-open` |
| cpp-copy-move | `m-l04-zero-inventory` | `Inventory` → `PatrolRoute` (saída 14 30) | `m-l04-zero-inventory` |
| cpp-smart-pointers | `m-open`, `m-lines` | `Party`/inventário → torreta/carregador; `weak_ptr<int> w` → escudo observado pelo HUD | — |
| cpp-polymorphism-deep | `m-lines`, `m-choice`, `m-dispatch-investigation` | `Enemy`/`Boss`/`attack` → `Trap`/`SpikeTrap`/`stepOn`; a atividade passa a pedir que o aluno liste os controles | `m-open` |
| cpp-stl-containers | `m-lines` | `vector<int>` → `vector<double> cooldowns` (saída 1 1.5) | — |
| cpp-undefined-behavior | `m-lines` | `a[3]` → `patrol[6]` (saída `No waypoint`) | `m-open` |
| cpp-debugging-native | `m-lines` | vida e `hit` → munição e `fire` (saídas 41, 34, PASS) | `m-open` |
| cpp-const-correctness | `m-open` | `FInventoryView` → `FQuestLogView::HasActiveQuest` | `m-open` |
| cpp-pointers-references | — | — | `m-review-api` |

`cerne-intro-first-program` e `cerne-intro-conditions` não receberam release.

### Exemplo (cpp-build-pipeline)

Antes, o quadro "Três hipóteses para LNK2019 em um projeto Unreal" listava declaração sem definição, módulo fora do `.Build.cs` e falta da macro `_API`: era a resposta de `m-lnk-hypotheses`. Depois, "Um LNK2019 resolvido" mostra um caso diferente (a definição escrita sem `ADoor::`) em quatro passos. A regra do `.Build.cs` passou para o item sobre módulos e a da macro de exportação para a nota do código que a usa.

### Modelos

- **Itens da rubrica que faltavam:** `m-open` de intro-types, loops, functions, scope, objects, raii, polymorphism, UB, debugging e const; `m-design-projectile` (justificar o tipo do tempo de vida); `m-l04-inline-odr` (como investigar a chamada no assembly); `m-l04-zero-inventory` (o `vector` é o dono); `m-review-api` (nulo válido ou bug do chamador).
- **Erros técnicos corrigidos:** `m-timer-drift` dizia que somar em `double` leva o erro de uma hora à ordem de 10⁻⁸ s, o que só vale com incremento `double` (com `DeltaTime` em `float`, o desvio calculado é de cerca de 0,0002 s); `m-open` de overloading sugeria que nomes distintos impedem a conversão implícita, e não impedem.

Os valores novos de ponto flutuante foram calculados com `Math.fround` (hodômetro 3 633 438,5; desvio em uma hora de 1,9 × 10⁻⁴ s).

## Releases

- Partida: os JSONs instalados. Todo item que a revisão já continha foi preservado, com o `expects` original; para item que ela passa a tocar, o hash veio de `content export <aula> --without <revisão>`.
- Mesmos ids de revisão, release `1.0.0` → `1.1.0`; o `summary` ganhou a frase da release e `authors`, "Claude (etapa 08.2, revisão assistida por IA)".
- `lock.json`, `history.json`, os arquivos instalados e `revised.ts` foram escritos só por `content import`.
- Programas completos alterados estão em `examples` e foram compilados pelo import.

## Casos mantidos (alta e média, aulas com revisão)

| Aula / questão | Gravidade | Por que fica |
|---|---|---|
| first-program `m6` | média | O que se avalia é escrever o esqueleto mínimo de um programa; qualquer exemplo que o ensine tem a mesma forma. |
| conditions `m-choice` | média | `condição && !impedimento` é a própria regra; escolher exige distinguir `&&`, `\|\|` e a negação. |
| functions `m-open` | média | A coincidência está em um exercício que o aluno resolve. |
| scope `m-open` | média | Dois namespaces com funções de mesmo nome é o único modelo possível do recurso. |
| objects `m-open` | alta | O exemplo de seção é de outro domínio; o nome `Stamina` está em um exercício que o aluno resolve. **Maior risco residual entre os mantidos.** |
| classes `m-explain-scope-exit` | média | Garantia central, com a ponte para `try`/`finally`; só se resolveria removendo ensino correto. |
| classes `m-unreal-bp-silent` | alta | A regra do `Super::BeginPlay()` é ensinada de propósito (seção, aviso, erro comum, prática de campo). |
| types-memory `m-max-exact-int` | alta | O número é o fato a fixar. |
| build `m-header-error-repeats` | média | Está na explicação de uma verificação, que só aparece depois de respondida. |
| overloads `m-choice` | alta | "`inline` não garante inlining" é a regra central. |
| const `m-predict-1` | média | A forma é a própria regra de alias `const`; o enunciado traz o código inteiro. |
| pointers `m-isvalid-window` | média | O cenário é a definição da API. |

As 74 ocorrências baixas mantidas têm a razão uma a uma na tabela de [EVIDENCIAS.md](EVIDENCIAS.md#baixa). Duas outras baixas saíram de graça, porque o código citado mudou.

## Resíduos conhecidos

Coincidências que continuam visíveis em verificações, compreensão, exercícios ou práticas, que não podiam mudar sem alterar o contrato de tentativas e rascunhos já gravados:

| Aula | Onde ainda aparece |
|---|---|
| functions-overloading | fórmulas de dano em `ex-1` |
| raii-ownership | solução de `ex-2` (só a pedido) |
| copy-move | `Inventory` em `check-l04-3` e `ex-copy-inventory` |
| intro-functions | `reduce(hp)` em `check-return-consumed` e `ex-2` |
| intro-files | `heal` em `check-declaration-contract` e `ex-2` |
| intro-types | `check-type-count`; valores 75/100 em uma prática de campo |
| intro-loops | `check-accumulated-three` |
| intro-addresses | `q6` e `ex-optional-heal` |
| polymorphism-deep | `ex-1` e `ex-attack-reference` |
| debugging-native | `ex-1` (starter com a chamada duplicada) |
| smart-pointers | `ex-2` |
| build-pipeline | a tabela de diagnóstico e o resumo nomeiam as categorias de causa do `LNK2019` |
| classes-objects | `c-compose-or-inherit` resolve quase o caso de `m-design-item-holder` |

## Aulas sem revisão: registrado para os lotes 09 e 10

Nada foi modificado nelas. Detalhes e correção sugerida pelo auditor em [EVIDENCIAS.md](EVIDENCIAS.md).

| Aula | Alta | Média |
|---|---|---|
| ue-actors-components | `m-design-door`, `m-needs-tick`, `m-isvalid`, `m-investigate-light` | `m-ctor-count`, `m-debug-startup`, `m-destroy-order` |
| ue-blueprint-cpp-bridge | `m-order-safe-rename`, `m-investigate-linker` | `m-explain-cost`, `m-raw-pointer-effects`, `m-clamp-runtime` |
| perf-methodology | `m-predict-3` (a exposição está no exercício `ex-quantile`), `m-open` | `m-lines`, `m-multi` |
| perf-frame-anatomy | `m-open` | — |
| ue-project-anatomy | `m-review-build-cs`, `m-wrong-target` | `m-invalidated`, `m-commit-binaries`, `m-live-coding-ctor` |

`m-destroy-order`, `m-raw-pointer-effects`, `m-clamp-runtime` e `m-live-coding-ctor` foram avaliadas pelo auditor como casos a manter.

Modelos que não cobrem a própria rubrica nessas aulas: `m-design-door` (item 4), `m-design-chest-api` (itens 2 e 3), `m-explain-cost` (item 3), `m-open` de perf-methodology (itens 1 a 3, e não formula a hipótese que o enunciado pede), `m-commit-binaries` (item 5).

Possíveis erros técnicos a confirmar nesses lotes: `m-review-pickup` diz "Ele compila" sem listar o membro `Glow` (e `new UStaticMeshComponent()` pode nem compilar; não verificado na engine); `m-review-turret` não diz se a linha marcada é a da macro ou a do membro; o gabarito de `m-lines` de perf-methodology não aceita a linha 1, que o enunciado admite; `m-multi` de perf-frame-anatomy fala em "FPS cost"; a explicação de `m-commit-binaries` admite o que o item 5 da rubrica recusa; `m-invalidated` não sinaliza a simplificação de um object file por `.cpp`; `UnrealEd`, necessário em `m-review-build-cs`, não aparece na aula.

## Defeitos de avaliação que esta etapa não podia alterar

| Onde | Defeito |
|---|---|
| build-pipeline `m-classify-c2065` | a justificativa cita `LNK2005` para uma classe definida duas vezes; classe não gera símbolo |
| copy-move `m-order` | os passos 3 e 4 podem ser trocados |
| intro-files `m-order` | os passos 2 e 3 podem ser trocados |
| intro-files, compreensão `q4` | afirma que o compilador confere declaração e definição; parâmetros divergentes só falham na ligação |
| debugging-native `m-lines` | as linhas 2 e 3 são idênticas e só a 3 é aceita |
| intro-types `m-lines` | mudar a linha 1 também corrige, e só a 2 é aceita |
| classes `m-explain-scope-exit` | "por qualquer caminho" ignora `std::exit` e `abort` |
| classes `m-order-virtual-delete` | apresenta o passo do `vptr` como certo, sem dizer que é implementação comum |
| intro-first-program, `task-console` | cita 50 como valor original; o inicial é 40 |
| intro-loops, `ex-2` | a dica fala em `count > 0`; o starter tem `count > 1` |

## Edições fora das revisões

Revisões declarativas não alteram laboratórios nem o conteúdo de figuras. Onde eles repetiam o caso avaliado, o texto e os dados foram editados no código-fonte, sem mudar estrutura, ids, componentes nem testes:

- `src/content/lessons/<aula>/figures.tsx`: cerne-intro-types, cpp-functions-overloading, cpp-polymorphism-deep, cpp-stl-containers, cpp-undefined-behavior, cpp-debugging-native (6).
- `src/labs/<aula>-trace/sim.ts`: cerne-intro-types, -functions, -files, cpp-functions-overloading, -raii-ownership, -smart-pointers, -polymorphism-deep, -stl-containers, -undefined-behavior, -debugging-native (10).
- `src/labs/<aula>-trace/meta.ts`: os mesmos, menos intro-files (9).

As saídas dos casos de laboratório alterados foram conferidas por compilação no Cerne Sandbox.

**Reversão.** Essas 25 edições são reversíveis **pelo Git**, não pelo `content revert`. Elas não são registradas em `history.json`, não entram no `lock.json` e `content export --without` não as desfaz. Reverter uma revisão com `content revert` devolve o texto anterior da aula, mas deixa o laboratório e a figura com o caso novo; para voltar o conjunto, é preciso reverter também esses arquivos no Git (commit `a109124`).

### Revisão do diff antes da integração

O diff dos 25 arquivos (135 linhas trocadas por 135) foi relido por inteiro, junto com o que não mudou em volta:

- modelos: código, passos, narração e saída concordam em cada caso, e as contas conferem;
- `meta.ts`: os experimentos citam as saídas e os valores novos;
- figuras: cada uma repete o primeiro caso do laboratório, e nas seis aulas o bloco de código ao lado usa os mesmos valores. As legendas são genéricas e não citam valores;
- aulas: nenhum texto aponta para um laboratório ou uma figura com valores antigos. Os nomes antigos que restam em exercícios e avaliações são o caso avaliado, que deixou de ser o caso ensinado;
- três verificações rápidas ao lado de figuras ainda usam os nomes anteriores (dano 70/40 em `cpp-debugging-native`, `Enemy`/`Boss` em `cpp-polymorphism-deep`, array de três em `cpp-undefined-behavior`). Cada uma traz os próprios dados e não se refere ao exemplo vizinho; foram mantidas.

Nenhum arquivo de laboratório ou figura mudou depois das 18 compilações no Sandbox, que por isso não foram repetidas.

## Verificação

| Passo | Resultado |
|---|---|
| `content validate` (21 releases) | todas OK |
| `content import --dry-run --sandbox` | as 21 passaram |
| `content import --sandbox` | as 21 passaram, uma a uma, cada uma com `vitest run src/content` e `tsc` |
| `content verify` | 33 revisões coerentes, 0 pacotes |
| `content audit` | 38 aulas, média 98,6, mínimo 79, máximo 100 (igual à anterior) |
| comparação semântica e inventário de ids (38 aulas) | 21 alteradas, 0 problemas de contrato |
| `npm run typecheck` | sem erros |
| `npm test` | 2010 passaram, 672 pulados, 0 falhas; com a correção de persistência, 2014 |
| `npm run build` | OK (aviso conhecido de tamanho de chunk) |
| `verify:cpp` nas 21 aulas alteradas | 144 de 144, em 6 lotes, sem HTTP 429 |
| casos de laboratório alterados, no Cerne Sandbox | 18 de 18 com a saída declarada, sem warnings |

A comparação semântica cobriu: ids e ordem de seções, verificações, compreensão, domínio, exercícios, práticas, desafios, cartões e glossário; verificações, compreensão, exercícios e práticas inteiros; tudo das questões de domínio menos modelo e explicação; objetivos, pré-requisitos, camadas, referências, nível, duração, laboratórios, atividades e figuras referenciadas. Só `modelAnswer` mudou em questões de domínio. Fora das seções, mudaram o resumo de intro-types e intro-functions, o erro comum 1 de intro-types, dois itens de glossário e o desafio `ch-time-drift`.

### Chrome

Chrome 158.0.8127.108 headless, com perfil temporário, servindo o build antigo e depois o novo na mesma origem. Registro em [preservacao.txt](preservacao.txt): **609 verificações, 0 falhas, 0 erros de página**.

- Controle do teste: os 44 trechos escolhidos apareciam no build antigo.
- No build novo, em 1440 px e em 390 px: nenhum dos 44 aparece antes da avaliação, com os erros comuns abertos um a um; nenhum modelo de questão aberta está na página; sem marcação crua e sem rolagem horizontal; as 21 aulas continuam como "Dominada".
- Nas 21 avaliações refeitas: o modelo não aparece durante a avaliação, aparece na autoavaliação, e todas as explicações aparecem na correção.

Os trechos conferidos são uma amostra por aula (18 aulas têm trechos; em scope, objects e pointers só o modelo mudou), não a totalidade do texto retirado. A página de glossário não foi percorrida.

### Preservação de progresso

Semeados no conteúdo antigo, para as 21 aulas: 321 tentativas, 74 rascunhos, notas, favoritos, marcos, entrevista, seções, respostas, exercícios, práticas e uma avaliação de domínio por aula; abrir as aulas antigas liberou 185 cartões.

- Depois de abrir o conteúdo novo: todas as fatias e o registro de tentativas idênticos.
- Depois de refazer as 21 avaliações: as 321 tentativas antigas intactas, 186 novas acrescentadas, uma avaliação nova por aula; respostas, exercícios, práticas, rascunhos, notas, favoritos, marcos, entrevista e cartões inalterados.

Nenhuma evidência reabriu: a etapa não criou avaliação obrigatória.

Esses números foram obtidos com uma espera de 1,2 s depois de cada "Concluir correção". Ela escondia um defeito de persistência, investigado antes da integração.

## Perda de tentativas ao recarregar

### Diagnóstico

O defeito é **anterior à etapa 08.2**: o código de persistência era idêntico na `main` (`96401c3`) e na branch (`5020b2c`), e os dois falharam da mesma forma. Três causas somadas:

1. a gravação esperava 400 ms, e cada nova mudança reiniciava a espera;
2. `flush()` aguardava as transações das fatias antes de abrir a das tentativas, de modo que a aula podia ficar com a avaliação registrada e sem tentativas;
3. nenhuma transação chamava `commit()`, e os pedidos saíam depois de um `await`: o que o `pagehide` disparava era descartado com a página.

A tela de resultado aparecia antes de qualquer pedido de gravação.

### Reprodução

Chrome 158 headless, perfil temporário, banco apagado a cada execução, avaliação de `cerne-intro-types` (8 questões). Execuções íntegras: tentativas, avaliações da aula e contagem do dia exatas, sem duplicata.

| Cenário depois de "Concluir correção" | `main` `96401c3` | branch `5020b2c` | corrigido `33f78eb` |
|---|---|---|---|
| recarga na mesma tarefa do clique | 0/5 | 0/5 | 10/10 |
| clique do mouse e recarga imediata | 0/5 | 0/5 | 10/10 |
| recarga 100 ms depois | 0/5 | 0/5 | 10/10 |
| recarga 600 ms depois (controle) | 5/5 | 5/5 | 10/10 |
| fechar a aba (`Page.close`) | 5/5 | 5/5 | 10/10 |
| encerrar o alvo | 4/5 | 3/5 | 10/10 |
| três avaliações seguidas e recarga imediata | 0/5 | 0/5 | 10/10 |
| três avaliações seguidas e fechar a aba | 9/10 | não executado | 10/10 |
| três avaliações seguidas e encerrar o alvo | 10/10 | não executado | 10/10 |
| favorito (gravação com atraso) e recarga imediata | 0/10 | não executado | 10/10 |

No build corrigido, 100 execuções sem perda nem duplicação. O roteiro de Chrome desta etapa, agora **sem as esperas**, gravou 0 das 186 tentativas novas no build `5020b2c` (20 das 21 avaliações ficaram registradas sem elas) e todas no corrigido: 507 tentativas, 609 verificações, 0 falhas.

### Correção (`33f78eb`)

- `writeBatch` grava fatias e tentativas em **uma transação**, com `commit()` explícito e sem `await` antes quando a conexão já está aberta;
- registrar uma tentativa pede a gravação em uma microtarefa, junto com a aula, o dia e os cartões mudados pela mesma ação;
- as demais mudanças continuam com o atraso de 400 ms; o `pagehide` passa a conseguir gravá-las;
- o formato persistido não mudou: sem nova versão de banco ou de backup.

Quatro testes de regressão em `src/storage/persistence.test.ts` falhavam antes e passam depois: gravação sem espera, transação única e confirmada de forma síncrona, atomicidade quando um valor é recusado e três avaliações sem duplicar.

Limites: a tela de resultado não espera a confirmação do IndexedDB (a gravação é pedida antes de ela ser desenhada). Uma queda do navegador ou do sistema nesse intervalo ainda pode perder a avaliação, e isso não foi testado. Depois de um erro de armazenamento, o comportamento é o de antes: o aviso aparece e a sessão não é salva. Só o Chrome foi exercitado.

## Limitações

- Revisão assistida por IA, sem revisão humana independente.
- "Corrigida" quer dizer que o trecho registrado saiu; não prova que não exista outra aproximação que a leitura não viu.
- A etapa não mede se as questões ficaram mais difíceis na prática: há um único aluno e nenhum dado de antes e depois.
- Nenhuma técnica de programação é comprovada por comparação de stdout.
- Nada foi compilado na Unreal: os trechos `.cpp` de Unreal alterados são fragmentos ilustrativos, como os anteriores.
- `npm test` e build no Mac continuam pendentes.
