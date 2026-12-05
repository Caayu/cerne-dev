# Lote editorial 08 — allocators, data-oriented design, concorrência (integrado em 2026-12-04)

Três revisões `cerne-content-revision` 1, release 1.0.0, escritas pelo ChatGPT sobre a `main` `f4b9e65`. Nenhum
`lesson.ts` foi reescrito, nenhum id mudou, nenhum starter antigo mudou, nenhum requisito ou caso de teste antigo mudou e
nenhuma tentativa histórica foi recalculada. Documentos do lote: `LEIA-ME.md`, `FONTES-E-REVISAO.md` e
`VALIDACAO-LOCAL.txt` (a verificação do autor, não a da Cerne). ZIP original preservado em Downloads, SHA-256
`a26692a4ce6fad6530b0fe3a300ff179da071d45f18956a2e2c9a74b1e356a8b`.

As três passaram em `validate` e em `import --dry-run --sandbox` como vieram, antes de qualquer instalação. As correções
abaixo foram feitas sobre cópias dos JSONs, que passaram de novo no dry-run. Nenhum hash foi calculado à mão. Duas
revisões foram instaladas, retiradas com `content revert` e instaladas de novo por causa de achados das práticas
(data-oriented) e do navegador (allocators); `history.json` registra as duas voltas. O JSON instalado é o corrigido: uma
release nova precisa partir dele, e não do ZIP.

## Por aula

A nota estrutural não mede precisão técnica nem qualidade pedagógica.

| Aula | Rubrica antes → depois | Compreensão c1 / c2 / c3 | Domínio c1 / c2 / c3 | Questões de domínio | Novo | O que reabre |
| --- | --- | --- | --- | --- | --- | --- |
| `cpp-allocators` | 79 → 100 | 2 / 2 / 4 | 6 / 4 / 4 | 10 | `ex-frame-batch`, `c-l08-contract`, duas abertas | compreendida e praticada |
| `cpp-data-oriented` | 79 → 100 | 2 / 4 / 1 | 6 / 4 / 4 | 10 | `ex-compact-identity`, `c-l08-contract`, duas abertas | compreendida e praticada |
| `cpp-concurrency` | 79 → 100 | 3 / 2 / 2 | 4 / 5 / 4 | 10 | `ex-joined-proposals`, `field-atomic-interleaving`, `c-l08-contract`, duas abertas | compreendida e praticada |

Conceitos: allocators (arena; pool e LIFO; contratos); data-oriented (AoS e SoA; padrão de acesso; validação);
concorrência (data races; sincronização; publicação). Cada aula ganhou três verificações rápidas.

Média das 38 aulas: 96,9 → 98,6; mínima 79; máxima 100 (`auditoria.md`). **33 das 38 aulas têm revisão.**

## Correções feitas na integração

| Aula | Problema | Correção |
| --- | --- | --- |
| concorrência | a explicação de `ex-joined-proposals` prometia join "inclusive se o segundo lançamento falhar"; o programa não captura a exceção e, sem handler, é definido pela implementação se a pilha é desenrolada | texto restrito ao caso em que há desenrolamento, com a ressalva |
| data-oriented | o texto mandava não tratar tamanho incompatível como atualização silenciosa, e o fragmento Unreal faz `return` sem avisar | o texto diz o que o fragmento faz e o que um sistema real deve fazer |
| data-oriented | uma solução que só atualiza as duas primeiras entidades passava nos 6 casos de `ex-compact-identity` | caso novo "Terceira sem remoção" (exercício novo; nenhum contrato antigo mudou) |
| data-oriented | "troca de vida" podia ser lido como lifetime | "troca de HP" |
| allocators | o exemplo "Bump alinhado" não valida capacidade e a fórmula pode estourar, sem dizer | a nota do exemplo diz isso e aponta a ordem segura |
| allocators, data-oriented, concorrência | operações das soluções sem comentário (segundo resto do padding, ids repetidos, range-for sobre lista) | comentários acrescentados |
| allocators | linha longa do exemplo monotônico rolava no desktop | linha quebrada; notas ajustadas |

O código executável não mudou nas correções, a não ser pela quebra de linha.

Alterações do lote que merecem registro: a solução antiga `ex-1` de data-oriented passou a alargar as posições para
`long long` (enunciado, starter, requisitos e casos iguais; nos limites de `int` dá o resultado correto); as etiquetas de
conceito de várias questões e exercícios antigos mudaram.

## Avaliações antecipadas

Nenhuma das três aulas exibe a resposta modelo de `m-open`, inteira ou frase a frase, nos dados materializados e no texto
da página em Chrome. Ids, formatos e respostas das avaliações antigas não mudaram. As outras sete aulas de Modern C++
(`cpp-templates`, `-lambdas-callables`, `-value-categories`, `-error-handling`, `-generic-design`, `-metaprogramming`,
`-memory-layout`) ainda exibem a resposta literal; não foram alteradas nesta branch.

## Revisão técnica

As três revisões e os três `lesson.ts` foram lidos inteiros, com os modelos dos laboratórios, as quatro bancadas e o
texto das atividades. As fontes foram reabertas por um agente de leitura (rascunho N4861, que é uma renderização não
oficial e não o padrão publicado; LWG 3120; páginas 5.8 da Epic).

- Confirmado: recurso monotônico sem efeito em `deallocate`, sem sincronização e sem nada sobre destrutores; `release`
  não restaura o estado inicial no texto de C++20, e a resolução da LWG 3120 (status C++23) restaura; definição de data
  race e UB; release/acquire; `join` e destruição de `thread` joinable; `jthread`; `barrier`; desenrolamento sem handler
  definido pela implementação; contiguidade e invalidação de `vector`; criação implícita só de tipos de tempo de vida
  implícito.
- "Incluindo início/fim de lifetime" na definição de conflito (texto anterior ao lote, mantido) está no rascunho atual
  (eel.is `[intro.races]`), **não** no N4861.
- As páginas da Epic sobre `Launch` não concordam entre si no número de parâmetros; vale o header.
- Capacidade antes das operações, rollback transacional, LIFO × pool, identidade × índice, compactação, cobertura de
  linhas × misses, correção antes de medir, perda de atualização × data race e afinidade de thread estão ditos de forma
  coerente em seções, questões, notas, requisitos e soluções, depois das correções.

Headers da Unreal 5.8.4 (leitura; **nada foi compilado com o UBT**): `TArray::Num() const` (`Containers/Array.h`, linha
1388), `Max() const` (1405), `Reserve(SizeType)` (3268; só realoca quando o pedido passa da capacidade, sem mudar a
contagem); `UE::Tasks::Launch(const TCHAR*, TaskBody, …)` (`Tasks/Task.h`, 299); `TTask::GetResult()` espera a tarefa
(221); `UE_SOURCE_LOCATION` (`HAL/PreprocessorHelpers.h`, 141). Os fragmentos continuam rotulados como ilustrativos.

É revisão assistida por IA, não revisão independente.

## Práticas (`praticas.txt`)

MSVC 19.52 e Clang 22.1.3 (VS 2026) e MSVC 14.38 e Clang 19.1.5 (VS 2022), x64, Windows, `/W4 /WX` e
`-Wall -Wextra -Werror`. Zero falhas nos quatro.

- Todos os exemplos compilam; todas as soluções passam em todos os casos; nenhum starter passa em todos.
- Reserva dupla: 811 entradas iguais a um oráculo independente em `BigInt` (menor múltiplo por divisão, sem a fórmula do
  resto), com esgotamento no primeiro e no segundo pedido (por tamanho e por padding), padding duplo, capacidade exata,
  pedido zero e máximos do domínio.
- Compactação: 649 entradas iguais a uma referência por identidade (mapa, remoção por chave, sem swap-and-pop), com
  remoção do primeiro, intermediária, do último, alvo e remoção ausentes e valores extremos; ids repetidos, valores fora
  do domínio e entrada curta são recusados.
- Redução após join: 300 entradas iguais ao oráculo; a leitura vem depois dos dois joins e não há acumulador comum
  (conferido no código; nenhuma data race foi executada de propósito).
- "Perda de atualização sem data race": `1 2` em 200 de 200 execuções por compilador. Variante com `fetch_add` e sem a
  barreira, com o contador ainda `std::atomic<int>` e os dois joins: `2 2` em 200 de 200.
- 20 soluções propositalmente erradas por compilador são reprovadas.

**O que a saída não prova** (quatro soluções que descumprem o requisito e passam em tudo):

- `ex-frame-batch` com `long long`, conferindo só no fim, sem cursor de trabalho: 6/6.
- `ex-compact-identity` com `std::map`, sem arrays paralelos nem compactação: 7/7 (6/6 antes do caso novo).
- `ex-joined-proposals` em uma única thread, sem `jthread`: 5/5.
- `ex-1` de concorrência somando sem threads: 4/4.

Só a revisão do código pega esses casos.

O importador repetiu soluções, starters e exemplos novos ou alterados no Sandbox (g++ 13.3); os três exercícios novos
foram compilados pela interface (Compiler Explorer, gcc 16.2): starter reprovado, solução aprovada.

## Medições

Nenhum benchmark foi executado e nenhum número de desempenho foi acrescentado. As páginas do Performance Lab foram só
abertas.

## Navegador (`preservacao.txt`)

Chrome 158 instalado nesta máquina, headless, por DevTools Protocol, com **perfil temporário** (não o do usuário):

- As três aulas em 1440, 1280 e 390 px: figuras, laboratório (valores comparados com o modelo puro, seta do teclado e
  restaurar), três editores, práticas de campo e largura. Sem rolagem horizontal da página e, no desktop, nenhum bloco de
  código com rolagem própria depois da correção. No celular os blocos largos rolam por dentro.
- No laboratório de concorrência o conjunto mínimo é igual ao inicial: foram dois conjuntos distintos.
- As 9 verificações rápidas respondidas pela interface; persistem após recarregar.
- As 7 atividades abrem e voltam a `#debug`. Capturas conferidas por amostragem.
- Nenhum erro de página.

## Preservação de progresso

Progresso semeado no conteúdo da `main` antiga e conteúdo novo servido na mesma origem: tentativas (42), cartões (24),
rascunhos (6), notas, favoritos, marcos e entrevista idênticos, e as 42 tentativas antigas continuam iguais ao fim do
roteiro. Estudada e dominada não mudam. Compreendida reabre nas três (6 de 7 respondidas) e praticada reabre pelo
exercício novo (em concorrência também pela prática de campo nova). Os rascunhos antigos aparecem nos editores. Os testes
não cobrem a agenda adaptativa, que é recalculada e passa a usar as etiquetas novas.

## Gates

- `content verify`: 0 pacotes e 33 revisões, coerentes.
- `content audit`: `auditoria.json` e `auditoria.md`.
- `verify:cpp` filtrado às três aulas: 18 testes aprovados.
- `typecheck` e `build` aprovados (o aviso de chunk acima de 500 kB continua).
- `npm test`: 2010 aprovados, 672 pulados, nenhuma falha.

Nenhuma infraestrutura foi modificada.

## Limitações e pendências

- Revisão de mérito independente.
- Fragmentos e práticas de campo da Unreal **não compilados nem executados**.
- Nas três aulas, o resumo repete a explicação de `m-choice-1` e `m-choice-2`, e o primeiro parágrafo de "Diagnóstico e
  revisão" é a explicação de `m-choice-3`. É anterior ao lote e fora do pedido (que tratava de `m-open`).
- `cpp-data-oriented-c2` (estimar bytes úteis e linhas) não tem exercício de programação depois da nova etiquetagem.
- Etiquetas dos flashcards e a seção de práticas `field-toolchain` (o objetivo pede mais do que os passos conduzem) são
  anteriores ao lote e não mudaram.
- A resposta modelo de `m-open` de allocators não diz que a arena precisa encerrar o lifetime de objetos não triviais
  antes do reset (a rubrica cobra; o texto da aula ensina). Mantida para não mudar a avaliação.
- `m-l08-transfer-*` e as verificações novas ficam próximas de questões já existentes em alguns pontos (release/acquire).
- A resposta literal nas sete aulas restantes de Modern C++ pede uma etapa editorial própria.
- Pendências dos lotes anteriores sem mudança.
- Validação no Mac, junto das pendências acumuladas do roadmap.
