# Etapa 08.1 — Integridade das avaliações de Modern C++

Executada no Windows, em 2026-12-05, sobre a `main` `fdb69d9bab1464ed0a8c68b57da3a96264259e2f`, na branch `fix/editorial-assessment-integrity`.

## Resultado

- As dez aulas de Modern C++ receberam a release **1.1.0** da própria revisão. Nenhum `lesson.ts` mudou.
- Foram registradas **60 exposições** antes da alteração (32 literais, classe B; 28 quase literais ou resolvidas, classe C). Os trechos que as formavam não aparecem mais antes da avaliação.
- Duas coincidências de código dentro do escopo, achadas depois do registro, foram mantidas (ver "Dentro do escopo, mantidas").
- Nove modelos de resposta que não cobriam a própria rubrica foram completados. Enunciados, alternativas, respostas corretas e rubricas não mudaram.
- Progresso semeado no conteúdo antigo foi preservado; nenhuma evidência reabriu.
- As outras 28 aulas foram varridas e não foram modificadas.

## Método

As dez aulas foram materializadas como a plataforma as monta (aula em TypeScript mais revisão instalada) e lidas por inteiro. Uma triagem mecânica (frases e sequências de seis palavras das respostas, e linhas de código em comum) serviu só para apontar onde olhar; a classificação é por leitura. Os critérios A–D e cada ocorrência, com o trecho anterior, estão em [EVIDENCIAS.md](EVIDENCIAS.md), escrito antes de qualquer mudança.

O resumo fica abaixo da avaliação na página, mas é visível o tempo todo, sem bloqueio. Por isso contou como exposição.

## Inventário

### Exposições antes e depois

| Aula | B antes | C antes | Depois | Trechos retirados visíveis no Chrome (antes → depois) |
|---|---|---|---|---|
| cpp-templates | 3 | 4 | 0 | 9 de 9 → 0 |
| cpp-lambdas-callables | 3 | 3 | 0 | 8 de 8 → 0 |
| cpp-value-categories | 3 | 3 | 0 | 8 de 8 → 0 |
| cpp-error-handling | 3 | 3 | 0 | 8 de 8 → 0 |
| cpp-generic-design | 4 | 7 | 0 (mais 1 mantida) | 13 de 13 → 0 |
| cpp-metaprogramming | 3 | 5 | 0 | 10 de 10 → 0 |
| cpp-memory-layout | 4 | 3 | 0 | 9 de 9 → 0 |
| cpp-allocators | 3 | 0 | 0 | 3 de 3 → 0 |
| cpp-data-oriented | 3 | 0 | 0 | 3 de 3 → 0 |
| cpp-concurrency | 3 | 0 | 0 (mais 1 mantida) | 3 de 3 → 0 |
| **Total** | **32** | **28** | **0 das 60** | 74 de 74 → 0 |

"0" quer dizer que os trechos registrados saíram; não é prova de que não exista outra aproximação que a leitura não tenha visto.

### Conteúdo e contratos

| Aula | Seções | Verificações | Compreensão | Domínio | Exercícios | Práticas | Cartões | Resumo | Erros comuns | Modelo alterado |
|---|---|---|---|---|---|---|---|---|---|---|
| cpp-templates | 8 | 3 | 6 | 9 | 3 | 3 | 8 | 5 → 5 | 4 → 4 | m-open |
| cpp-lambdas-callables | 8 | 3 | 6 | 9 | 3 | 2 | 8 | 5 → 5 | 4 → 4 | m-open |
| cpp-value-categories | 8 | 3 | 6 | 9 | 3 | 2 | 8 | 5 → 5 | 4 → 4 | m-open |
| cpp-error-handling | 8 | 3 | 6 | 9 | 3 | 2 | 8 | 5 → 5 | 4 → 4 | m-open |
| cpp-generic-design | 8 | 3 | 7 | 12 | 3 | 2 | 8 | 7 → 6 | 4 → 4 | m-open |
| cpp-metaprogramming | 8 | 3 | 6 | 11 | 3 | 2 | 8 | 7 → 7 | 4 → 4 | m-l07-trait-normalization |
| cpp-memory-layout | 8 | 3 | 6 | 10 | 3 | 2 | 8 | 7 → 7 | 4 → 4 | m-open |
| cpp-allocators | 8 | 3 | 7 | 10 | 3 | 2 | 8 | 5 → 5 | 4 → 4 | m-open |
| cpp-data-oriented | 8 | 3 | 7 | 10 | 3 | 2 | 8 | 5 → 5 | 4 → 4 | — |
| cpp-concurrency | 8 | 3 | 7 | 10 | 3 | 3 | 8 | 5 → 5 | 4 → 4 | — |

A comparação semântica entre o conteúdo antigo e o novo encontrou mudanças só nas dez aulas e **zero problemas de contrato**: ids de seções, verificações, compreensão, domínio, exercícios, práticas, desafios, cartões e glossário; verificações e compreensão inteiras; tudo das questões de domínio menos modelo e explicação; exercícios, práticas, desafios, cartões, glossário, objetivos, pré-requisitos, camadas, referências, tipos de bloco, laboratórios e atividades. O conteúdo instalado é idêntico ao da prévia.

## O que mudou

- **Blocos "Verifique o contrato"** (sete aulas): davam a resposta modelo da questão aberta. Viraram "Investigue outro cenário", em problema diferente, só com perguntas:

  | Aula | Questão avaliada | Investigação nova |
  |---|---|---|
  | templates | inventário genérico de capacidade fixa | array que perde o tamanho ao passar por uma função intermediária |
  | lambdas-callables | filtros síncrono e adiado | comparador de `std::sort` e contador de comparações |
  | value-categories | factory com `std::move` em tudo | cópias e movimentos em um construtor que recebe por valor |
  | error-handling | compra com saldo e inventário | carregador de configuração de habilidades |
  | generic-design | concept `DamageSource` | diagnóstico de um overload de interação que nunca é escolhido |
  | metaprogramming | tabela constante e trait | serializador de save: o que depende do tipo e o que depende do valor |
  | memory-layout | contadores na mesma linha de cache | layout de um projétil: offsets, padding e linhas percorridas |

- **Resumos** (dez aulas): os itens que eram a explicação de uma questão viraram sínteses do que conferir. Em generic-design, sete itens viraram seis.
- **Erros comuns 3 e 4** (sete aulas): eram enunciado, distrator e explicação de questões de domínio. Foram trocados por erros reais, com sintoma, causa e correção. Os erros 1 e 2 ficaram.
- **Primeiro parágrafo de "Diagnóstico e revisão"** (dez aulas): a conclusão virou pergunta de revisão.
- **Trechos que antecipavam o cenário avaliado:** `twice<double>(3)` virou `half<double>(7)` (saída `3.5`); a ordenação de concepts passou a ser ensinada com `A<T>` e `A<T> && B<T>`; as regras de SFINAE e de `if constexpr` perderam o par `health()`/`int`; a nota sobre SFINAE perdeu a receita do experimento; a seção de false sharing passou a definir data race no lugar de descrever o experimento.

### Exemplo: um bloco de diagnóstico (cpp-templates)

Antes, em "Verifique o contrato" (era a resposta de `m-open`):

> Um Bag<T,N> usa N positivo e verifica índice menor que N; testa as capacidades 1 e 4 com dois tipos. A definição fica no header ou as especializações permitidas são instanciadas explicitamente. […]

Depois, em "Investigue outro cenário":

> Um personagem guarda os espaços de equipamento em `Item slots[4]`. A tela passa o array a uma função intermediária declarada como `void show(const Item slots[])`, que tenta chamar o seu `template<int N> int count(const Item (&items)[N])`. Antes de compilar, diga em qual passagem a quantidade ainda é conhecida […]

### Exemplo: ensinar a regra sem o cenário (cpp-generic-design)

Antes: "Suponha duas funções com parâmetros idênticos: uma exige `HasHealth<T>`; outra exige `HasHealth<T> && HasArmor<T>`." — é o cenário de `m-l07-ordering`.

Depois: "Considere declarações com os mesmos parâmetros, restritas por concepts abstratos `A<T>` e `A<T> && B<T>`. A composição é mais restrita porque contém a parte `A<T>` vinda da mesma definição de concept […]". A regra continua inteira; aplicá-la a `HasHealth` e `HasArmor` volta a ser trabalho do aluno.

### Modelos e rubricas

A tabela completa está em [EVIDENCIAS.md](EVIDENCIAS.md#modelos-que-não-atendiam-à-própria-rubrica). Em nenhum caso a rubrica ou o enunciado mudou: o modelo passou a cobrir o que a rubrica já pedia. A explicação dessas questões abertas é o mesmo texto do modelo e mudou junto.

O caso pedido, `m-open` de cpp-allocators: a rubrica cobra construção e destruição de objetos, e o modelo só tratava a destruição no pool. Ele agora diz que os comandos são construídos no armazenamento obtido, que os não triviais têm o lifetime encerrado antes do reset, que o reset espera as tarefas dependentes, que o pedido é alinhado e falha sem mover o cursor, e que o pool constrói no slot e destrói antes de devolvê-lo.

data-oriented e concurrency não tiveram modelo alterado.

## Releases

- Partida: os JSONs instalados (nunca os ZIPs), com os hashes dos dossiês de `content export --without`.
- Mesmos ids de revisão, release `1.0.0` → `1.1.0`. O `summary` de cada revisão ganhou a frase da release e `authors` ganhou "Claude (etapa 08.1, revisão assistida por IA)".
- `lock.json`, `history.json`, os arquivos instalados e `revised.ts` foram escritos só por `content import`.

## Falsos positivos evitados e repetições mantidas

Repetir um termo ou uma regra não é vazamento. Foram mantidos, com a razão registrada em [EVIDENCIAS.md](EVIDENCIAS.md#falsos-positivos-evitados-a):

- a primeira (e agora única) explicação em prosa de `typename T::value_type`;
- o risco de `std::move` consumir o objeto do chamador, que é o problema que a aula apresenta;
- a regra de colapso de referências, o ensino de traits, a definição de false sharing e a metodologia de medição;
- erros comuns do lote 08 que ensinam uma regra que alguma questão pergunta (ordem de destruição e `release`, TSan sem relatório);
- verificações de seção e compreensão próximas de questões de domínio: são avaliações com respostas gravadas, e mudar o texto mudaria o sentido de uma tentativa existente;
- `m-debug` de generic-design e memory-layout, iguais ao código **inicial** de um exercício: o aluno ainda precisa resolver.

### Dentro do escopo, mantidas

A comparação de linhas de código, feita depois do registro das evidências, achou duas questões cujo trecho aparece corrigido na aula:

| Aula | Questão | Onde | Por que foi mantida |
|---|---|---|---|
| generic-design | `m-debug` | seção `cpp`, bloco "Tipo de retorno" | O trecho da questão tem uma única linha de requisito: o enunciado já determina onde mexer. |
| concurrency | `m-debug` | seção `cpp`, bloco com carga/escrita separadas e `fetch_add` | O enunciado pede para apontar as duas operações, e o trecho tem exatamente duas. |

São classe C que, no meu julgamento, não compromete o domínio. Quem discordar pode tratá-las junto das exposições das outras aulas.

## Verificação

| Passo | Resultado |
|---|---|
| `content validate` (10 revisões) | todas OK |
| `content import --dry-run --sandbox` | as 10 passaram; compilações todas `ok`, nenhuma falha |
| comparação semântica e inventário de ids | 10 aulas alteradas, 0 problemas de contrato |
| `content import --sandbox` | as 10 passaram, com `vitest run src/content` e `tsc` |
| `content verify` | 33 revisões coerentes, 0 pacotes |
| `content audit` | 38 aulas, média 98,6, mínimo 79, máximo 100 (igual à anterior) |
| `npm run typecheck` | sem erros |
| `npm test` | 2010 passaram, 672 pulados, 0 falhas |
| `npm run build` | OK |
| `verify:cpp` filtrado nas dez aulas | 60 de 60: 55 na primeira passada e 5 de concurrency recusados pelo Compiler Explorer com HTTP 429; a repetição de concurrency passou |

### Chrome

Chrome 158.0.8127.108 headless, com perfil temporário, servindo o build antigo e depois o novo na mesma origem. O registro completo está em [preservacao.txt](preservacao.txt): 156 verificações, 0 falhas, 0 erros de página.

Nas dez aulas:

- os trechos retirados não aparecem antes da avaliação, com os quatro erros comuns abertos um a um (a página só mantém um aberto);
- nenhum modelo de questão aberta de domínio aparece na página nem durante a avaliação;
- os modelos aparecem na autoavaliação e as explicações, na correção;
- resumo, erros comuns e abertura do diagnóstico novos aparecem;
- figuras e editores presentes, sem marcação crua, sem rolagem horizontal em 1440 px e em 390 px.

A primeira versão do roteiro lia a página sem abrir os erros comuns e acusou 10 falhas; o defeito era do roteiro, que também enfraquecia a checagem de ausência. Os números acima são da versão corrigida.

## Preservação de progresso

Semeados no conteúdo antigo: 163 tentativas, rascunhos dos 30 exercícios, 10 notas, favoritos, marco, respostas de entrevista, cartões e, para cada aula, seções, respostas, exercícios, práticas e uma avaliação de domínio. Depois de abrir as dez aulas antigas, que liberam os próprios cartões, havia 80.

Depois de abrir o conteúdo novo e percorrer as dez avaliações:

- cartões, notas, favoritos, marcos, entrevista, rascunhos e tentativas idênticos ao abrir;
- as 163 tentativas antigas inalteradas (262 no fim, com as novas acrescentadas);
- respostas, exercícios e a avaliação de domínio antiga intactos;
- rascunhos antigos carregados nos editores;
- as quatro evidências iguais e o nível `mastered` mantido nas dez aulas.

Nenhuma evidência reabriu, como esperado: a etapa não criou avaliação obrigatória.

## Varredura das outras 28 aulas (nada foi modificado)

Nenhum dos padrões estruturais das dez aulas aparece nas outras 28: modelo de `m-open` em um callout, resumo igual à explicação, erro comum gerado a partir de questão de domínio ou desafio repetindo o enunciado da questão aberta.

O que apareceu:

| Aula | Questão | O que está visível | Gravidade |
|---|---|---|---|
| cpp-types-memory | `m-signed-unsigned` | o mesmo código de saldo e preço na seção `inteiros`, com a explicação na nota da linha 4 | C |
| cpp-types-memory | `m-timer-drift` | a seção `custo` dá o resultado de somar 1/60 s em `float` por uma hora (3597,2 em vez de 3600) e recomenda `double` | C |
| ue-actors-components | `m-design-door` | o código de `ADoor` na seção `custo` já mostra pivô na dobradiça e Tick desligado por padrão | C parcial |
| cerne-intro-functions | `m-multi` | o item 3 do resumo é quase uma das alternativas corretas | C baixa |
| ue-project-anatomy | `m-review-build-cs` | um `Build.cs` corrigido de forma diferente está visível | D ou parcial |

**Padrão dos lotes 01 a 05:** `m-lines` ("marque a linha a corrigir") é uma versão com defeito do exemplo corrigido de uma seção.

- Correção visível (11): cerne-intro-types, -scope, -objects, -files, cpp-const-correctness, -raii-ownership, -smart-pointers, -polymorphism-deep, -undefined-behavior, -debugging-native e perf-methodology.
- Parcial (5): cerne-intro-conditions, cerne-intro-functions, cpp-copy-move, perf-frame-anatomy e cpp-stl-containers.

Em trechos de duas ou três linhas o enunciado já determina a resposta, e a gravidade é baixa. As demais coincidências mecânicas são ensino (A) ou repetição aceitável (D). A varredura usou a mesma triagem mais leitura dos casos apontados; não houve leitura integral das 28 aulas.

## Registrado no roadmap, fora do escopo

- Exercícios que passam sem usar a técnica pedida.
- Falta de exercício para `cpp-data-oriented-c2`.
- Cobertura de domínio de `cpp-lambdas-callables-c1` (2 questões).
- Exercício com comportamento indefinido que aparenta produzir a saída correta (`ex-stored-damage`).
- Desafio de investigação que repete o enunciado de `m-open` nas dez aulas.
- Exposições das outras 28 aulas.

## Limitações

- A revisão foi assistida por IA e não é revisão humana independente. Os textos novos precisam da leitura de quem estuda.
- A classificação B/C é julgamento; a triagem mecânica não vê paráfrases distantes.
- A avaliação automática não foi alterada. Saída igual por stdout não prova que a técnica pedida foi usada.
- As investigações novas são problemas abertos: não têm verificação automática nem criam evidência.
- Chrome headless; não houve passada manual com leitor de tela.
- Nada foi compilado na Unreal e nenhum benchmark foi executado.
- No Mac, `npm test` e build sobre este commit continuam pendentes.
