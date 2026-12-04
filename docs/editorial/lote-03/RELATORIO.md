# Lote editorial 03 — build, tipos, memória, ponteiros e classes (integrado em 2026-12-04)

Cinco revisões `cerne-content-revision` 1, release 1.0.0, escritas pelo ChatGPT sobre a `main` `00b4000`. Nenhum
`lesson.ts` foi reescrito, nenhum id foi alterado, nenhum hash foi inventado ou recalculado (os alvos acrescentados na
integração usam o hash copiado do dossiê exportado antes do import) e nenhum histórico de aprendizagem foi recalculado.
Documentos do lote: `LEIA-ME.md`, `FONTES-E-REVISAO.md` e `VALIDACAO-LOCAL.txt` (a verificação do autor, não a da Cerne).

O objetivo era precisão técnica e qualidade pedagógica. A nota estrutural não mede nenhuma das duas.

## Por aula

| Aula | Rubrica antes → depois | Compilado no Sandbox | Domínio por conceito | Prática ou exercício novo | O que reabre |
| --- | --- | --- | --- | --- | --- |
| `cpp-build-pipeline` | 95 → 100 | solução e starter de `e-declare-before-use` | translation-unit 2, preprocessor 3, declaration-definition 5, object-files 3, linking 4 | — | nada |
| `cpp-types-memory` | 97 → 99 | solução e starter de `ex-count-object-bytes` | object-representation 3, integer-representation 3, floating-point 3, type-conversions 3, alignment-padding 2 | exercício `ex-count-object-bytes` | praticada |
| `cpp-stack-heap-lifetime` | 95 → 100 | nada compilável alterado | storage-duration 3, stack-frames 2, heap-allocation 3, object-lifetime 6, memory-bugs 5 | prática `field-asan-isolated` | praticada |
| `cpp-pointers-references` | 97 → 99 | exemplo da aula | pointers 4, references 2, parameter-passing 4, const-basics 2, pointer-validity 4 | prática `field-pointer-asan-isolated` | praticada |
| `cpp-classes-objects` | 98 → 100 | solução, starter e exemplo | classes-encapsulation 4, constructors-destructors 4, composition-inheritance 2, virtual-dispatch 4 | prática `field-virtual-dispatch-observation` | praticada |

Todo conceito das cinco aulas tem ao menos duas questões de domínio; essa cobertura não mudou no lote. O que subiu na
nota foram verificações rápidas (duas aulas) e atividades ligadas (as cinco). Os dois 99 perdem um ponto pela ordem das
seções, que já era assim e foi mantida (há seções profundas antes dos laboratórios que dependem delas). Média das 38
aulas: 87,4 → 87,9 (mínima 75, máxima 100). Nenhuma outra aula mudou de nota (`auditoria.md`).

Nenhuma incompatibilidade foi acusada pelas ferramentas: os cinco `validate` e os cinco `import --dry-run --sandbox`
passaram com o ZIP original. As correções abaixo vieram da revisão técnica e de coerência.

## Correções feitas na integração

O JSON instalado é o corrigido: uma release nova precisa partir dele, e não do ZIP.

| Aula | Problema | Correção |
| --- | --- | --- |
| classes | o construtor revisado usava `m_max(m_current)`, contrariando a regra da própria aula (não fazer um membro depender de outro) | cada membro é calculado do parâmetro, em seção, exemplo, starter e solução |
| classes | o `.cpp` da comparação não normalizava o máximo negativo, e uma nota dizia que o construtor "confia que `max > 0`" | os dois alinhados à política de normalização |
| classes | a linha nova do construtor ficava cortada no desktop | quebrada em duas, com as notas de linha deslocadas |
| classes | `delete` por base sem destrutor virtual descrito como "pode ser" comportamento indefinido | "é" |
| classes | vtable e `vptr` apresentados como certos | ditos das ABIs usuais; a prática pede observar o que o depurador expuser |
| build | "definição fornece a definição da entidade" (resumo, explicação, flashcard) | corpo da função, armazenamento da variável, membros do tipo |
| build | flashcards `f-odr` e `f-guard-vs-inline`, não tocados pela revisão, ignoravam `inline` e falavam em "o linker funde as cópias" | reescritos; acrescentados à revisão com o hash do dossiê, junto de `f-api-macro` |
| build | texto da ODR prometia diagnóstico e chamava dois erros de "os mais comuns" | restrito aos casos da aula; há violações sem diagnóstico |
| build | `dllexport` como único meio; `MYGAME_API` sem dizer que vale para builds modulares; "três causas" de `LNK2019`; contagem de TUs sem excluir unity build; dica confusa | corrigidos |
| tipos | empacotamento de bitfields e layout apresentados como regra | definidos pela implementação; "nos compiladores e ABIs usuais" |
| tipos | solução do exercício novo com linhas sem comentário (a nota caía para 95) | comentários acrescentados |
| stack/heap | legenda dizia "uma quarta" e "as três acima" sob uma tabela de quatro linhas | reescrita |
| stack/heap | UB de leitura não inicializada explicado pelos bytes que sobram; bytes "intactos" depois de `delete`; custo estático "nenhum"; frames sem ressalva de otimização | o que a máquina costuma fazer foi separado do que a linguagem garante |
| stack/heap | flashcards `f-frame-contents` e `f-return-clears`, não tocados, diziam o mesmo como garantia | reescritos, com o hash do dossiê |
| stack/heap | `IsValid` sem dizer que não salva ponteiro cru para memória liberada | acrescentado |
| ponteiros | "um ponteiro é só um número"; dangling "continua não nulo" sem ressalva | "na prática, um endereço"; usar o valor inválido é definido pela implementação |
| ponteiros | prática citava uma seção de diagnóstico que não tem o trecho; atividade confundia o endereço de `purse` com o endereço guardado nele | corrigidos |
| stack/heap, ponteiros | no Windows, `clang++ -o uaf` não gera `uaf.exe` | a prática manda usar `-o uaf.exe` |

## Conferência dos pontos pedidos

ODR e `inline`, representação e valor, conversões numéricas, storage duration, scope e lifetime, frames físicos e modelo
da linguagem, limites do AddressSanitizer, validade de ponteiros e referências, invariantes, ordem de construção e
destruição, despacho virtual e devirtualização foram lidos nas seções revisadas e nas partes que as revisões não tocam.
Afirmação numérica conferida por programa: somar `1.0f / 60.0f` 216 000 vezes dá 3597,2068 (MSVC e Clang). A leitura foi
feita sem reabrir as fontes oficiais e não é revisão independente de mérito.

## Prática multiarquivo de `cpp-build-pipeline`

Os três blocos foram extraídos da aula instalada para pastas novas. MSVC 19.38.33145 e Clang 19.1.5 (x64), Windows.

| Passo | MSVC (`cl`, `dumpbin`, `link`) | Clang (`clang++`, `llvm-nm`, `dumpbin`) |
| --- | --- | --- |
| símbolo em `main` | `UNDEF` | `U` |
| símbolo em `player` | `SECT3` | `T` (`SECT1` no `dumpbin`) |
| ligar sem `player` | `LNK2019` e `LNK1120`, nenhum executável | `LNK2019` pelo linker da Microsoft, código 1120, nenhum executável |
| ligar com os dois | `HP: 70` | `HP: 70` |
| corpo apagado, só `player.cpp` recompilado | `LNK2019` citando `main.obj` | não repetido |

`cl /P` gerou um `main.i` de 83 743 linhas sem nenhuma diretiva `#include`.

## `Health` com máximo negativo

A classe da solução instalada foi exercitada à parte, sem tocar nos casos do exercício, com máximos -1, -100, `INT_MIN` e
0: vida inicial 0, morto, cura e dano enormes sem efeito, dano negativo ignorado, e cura enorme respeitando um máximo
positivo. Nenhuma falha em MSVC (`/W4 /WX`) e Clang (`-Werror`). A solução continua imprimindo `70 100 100 0 morto`.

## Práticas novas, executadas

- Despacho virtual: `4 16`, `flecha`, `~Bow`, `~Weapon` em MSVC e Clang.
- As duas de ASan, **somente instrumentadas** (MSVC `/fsanitize=address`): `heap-use-after-free` com as pilhas de acesso,
  liberação e alocação nas linhas esperadas. Nenhum programa com comportamento indefinido foi executado sem
  instrumentação.

## Navegador (Chrome 158, perfil temporário, Debugger real com Docker e GDB)

- Seções e figuras das cinco aulas; 25 verificações rápidas respondidas; seis laboratórios respondendo aos controles.
- Starters instalados nos editores; três exercícios compilados pela interface (starter reprovado, solução aprovada).
- Debugger: `funcoes`, `arrays-memoria`, `recursao`, `ponteiros-referencias`, `construcao-destruicao`. O que o painel
  mostrou bate com o texto: 256 em `scores` é `00 01 00 00`, `price` fica no deslocamento 4 de cada `Slot`, seis frames no
  caso base de `factorial(5)`, `purse` termina nulo.
- Workbenches `memoria/layout` e `memoria/heap` abertos; `memoria/padding` aberto no Performance Lab sem disparar
  medição. Todas as atividades voltam à seção de origem.
- Respostas persistem após recarregar; 1440 px e 390 px sem rolagem horizontal. Passada final sem falha e sem erro de
  página. Depois da quebra de linha do construtor, `cpp-classes-objects` foi percorrida de novo.

## Preservação de progresso (`preservacao.txt`)

Progresso semeado no conteúdo antigo em um worktree da `main`, depois o conteúdo novo aplicado. Tentativas (54),
rascunhos (6), notas (5), cartões (57), seções vistas, respostas, exercícios, práticas e avaliações de domínio idênticos.
Rascunho antigo aparece no editor (inclusive o de `e-health-invariant`, cujo starter mudou); sem rascunho, aparece o
starter novo. As três práticas antigas (`t-vfptr` e os dois `t-asan`) continuam com o mesmo id, agora opcionais, com a
evidência anterior intacta. Nível `dominada` mantido nas cinco; `praticada` reabre em quatro, pela prática ou exercício
novo. A semeadura foi comparada antes da última reimportação, que só quebra a linha do construtor de `Health` e ajusta números de linha, sem mudar ids nem evidências.

## Gates

- `content verify`: 0 pacotes e 14 revisões, coerentes.
- `content audit`: `auditoria.json` e `auditoria.md`.
- `verify:cpp` filtrado nas cinco aulas: 38 testes aprovados.
- `typecheck` e `build` aprovados (o aviso de chunk acima de 500 kB continua).
- `npm test`: 2010 aprovados, 615 pulados, nenhuma falha.

As cinco foram instaladas duas vezes: depois da passada no navegador, `src/content/revisions` voltou ao estado da
`main` (nada estava commitado) e as cinco foram reimportadas com a correção final.

## Pendências

- Revisão de mérito independente, com as fontes reabertas. O autor informa que as páginas da Epic fixadas em 5.8 não
  abriram na consulta dele.
- Os trechos e as práticas da Unreal **não foram compilados nem executados** nesta revisão.
- A prática de depuração na Unreal de `cpp-stack-heap-lifetime`, não tocada pela revisão, pede como evidência ter visto
  "um valor sem sentido" em `Damage` antes da inicialização, o que a linguagem não garante. Uma revisão não pode mudar
  evidências existentes; a saída seria uma prática nova e a antiga como registro opcional.
- O programa da prática de despacho virtual gera no Clang o aviso de campo privado não usado (`m_arrows`).
- AddressSanitizer não executado com Clang nem GCC nesta integração.
- Benchmarks e testes da Unreal não foram repetidos (fora do lote).
- Validação no Mac, junto das pendências acumuladas do roadmap.
