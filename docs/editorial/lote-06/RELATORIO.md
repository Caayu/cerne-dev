# Lote editorial 06 — templates, lambdas, categorias de valor, tratamento de erros (integrado em 2026-12-04)

Quatro revisões `cerne-content-revision` 1, release 1.0.0, escritas pelo ChatGPT sobre a `main` `0718017`. Nenhum
`lesson.ts` foi reescrito, nenhum id foi alterado, nenhum starter antigo mudou, nenhum caso de teste antigo mudou e
nenhuma tentativa histórica foi recalculada. Nenhum hash foi inventado nem recalculado: os `expects` do ZIP valeram como
vieram. Documentos do lote: `LEIA-ME.md`, `FONTES-E-REVISAO.md` e `VALIDACAO-LOCAL.txt` (a verificação do autor, não a da
Cerne). ZIP original preservado em Downloads, SHA-256
`11acb3d6a2431901db74b7baa93af679e94c6d5e16da052bdfcd75c6846cd582`.

Três revisões passaram no `validate` como vieram. A de `cpp-value-categories` foi **recusada**: as etiquetas novas deixavam
a compreensão sem nenhuma questão do conceito c3 (forwarding). Foi corrigida antes do dry-run. Os quatro
`import --dry-run --sandbox` passaram antes de qualquer instalação. O JSON instalado é o corrigido: uma release nova
precisa partir dele, e não do ZIP.

## Por aula

A nota estrutural não mede precisão técnica nem qualidade pedagógica.

| Aula | Rubrica antes → depois | Domínio por conceito c1 / c2 / c3 (antes → depois) | Questões de domínio | Novo | O que reabre |
| --- | --- | --- | --- | --- | --- |
| `cpp-templates` | 79 → 100 | 2/3/3 → 4/6/4 | 8 → 9 | `ex-deduced-array`, `field-explicit-instantiation`, `m-l06-instantiation-boundary` | praticada |
| `cpp-lambdas-callables` | 79 → 100 | 2/3/3 → 2/7/5 | 8 → 9 | `ex-stored-damage`, `m-l06-callback-copy` | praticada |
| `cpp-value-categories` | 79 → 100 | 2/3/3 → 4/4/7 | 8 → 9 | `ex-forward-three-overloads`, `m-l06-const-forward` | praticada |
| `cpp-error-handling` | 79 → 100 | 2/3/3 → 7/3/8 | 8 → 9 | `ex-purchase-optional`, `m-l06-error-representation` | praticada |

Conceitos: templates (dedução, instanciação e ligação, templates de classe); lambdas (closure, capturas, type erasure);
categorias de valor (categorias, colapso, forwarding); erros (contratos, representação, garantias). Uma questão pode cobrir
mais de um conceito.

**Lacuna de cobertura:** `cpp-lambdas-callables-c1` (lambda como objeto chamável com estado) continua com **2** questões de
domínio; os outros onze conceitos têm 3 ou mais. Nenhuma questão existente cobre c1 de verdade, e não se forçou etiqueta.
Fica para uma release futura, com questão nova.

Cada aula ganhou três verificações rápidas. Na rubrica subiram verificação (0 → 10), visualização (8 → 10), ponte (3 → 10)
e Unreal (8 → 10). Média das 38 aulas: 93,1 → 95,3; mínima 79; máxima 100. Nenhuma outra aula mudou de nota
(`auditoria.md`).

## Correções feitas na integração

| Aula | Problema | Correção |
| --- | --- | --- |
| categorias de valor | compreensão sem cobertura de c3 (o importador recusava) | `c-3` e `c-5` etiquetadas com c1 **e** c3 |
| as quatro | as notas de código movidas pela revisão perderam a saída esperada de cada exemplo | saída recolocada na linha certa |
| categorias de valor, erros, templates | também tinham saído as explicações de `<utility>`, `<optional>`, `<stdexcept>` e o limite de índice de `Bag` | recolocadas |
| as quatro | o primeiro parágrafo de "Diagnóstico e revisão" era uma frase solta, sem antecedente | frase mantida, agora com o contexto que faltava |
| lambdas | closure com `unique_ptr` "normalmente não é copiável" | não é copiável (conferido no rascunho do padrão, MSVC e Clang) |
| lambdas | `m-choice-1` perguntava como *guardar* o callback e a resposta era como *chamar* | enunciado ajustado |
| lambdas | enunciado de `ex-stored-damage` ambíguo ("limita o resultado inferior a zero") | "nunca devolve valor abaixo de zero" (exercício novo, sem rascunhos) |
| templates | comentário da solução de `ex-1` dizia exigir "apenas operator>" | exige também cópia de `T` |
| as quatro | `main` das soluções novas sem comentário (contrato de comentários) | comentários acrescentados |

As explicações antigas e os comentários dos starters preexistentes foram mantidos. Nas revisões, os exercícios antigos só
mudaram etiquetas de conceito e comentários de solução; o código das soluções, sem comentários, é idêntico.

## Revisão técnica

As quatro aulas resultantes foram materializadas e lidas inteiras, incluindo o que as revisões não tocam, e comparadas
com as anteriores. Fontes reabertas: rascunho N4861 (`temp.deduct.call`, `temp.deduct.type`, `temp.explicit`,
`temp.inst`, `expr.prim.lambda.capture`, `expr.prim.lambda.closure`, `func.wrap.func.con`, `dcl.ref`, `forward`,
`except.terminate`, `except.ctor`), cppreference (`function`, `value_category`, `forward`, `exceptions`, `optional`,
`function_template`, `template_parameters`) e as páginas 5.8 da Epic (asserts, `TArray`, `FilterByPredicate`, `Forward`).
Nada do que as aulas afirmam foi contradito. As três páginas que o autor não conseguiu abrir com a versão fixada
(asserts, `FilterByPredicate`, `Forward`) abriram e se identificam como 5.8.

Afirmações também conferidas com MSVC e Clang (programas fora do repositório): colapso de referências e preservação do
`const`; dedução de `const int&`; nome de parâmetro como lvalue e `std::forward<T>` como lvalue ou xvalue; tipos distintos
por expressão lambda; closure move-only não copiável e não armazenável em `std::function`; `std::function` vazio lança
`bad_function_call`; exceção em `noexcept` chama `terminate`; `optional` com zero está presente.

Distinção entre compilador e linguagem, como as aulas a fazem: a falha de ligação da especialização ausente é o que os
compiladores usados fazem (o padrão não exige diagnóstico em todos os casos); inlining, emissão de especializações e
alocação de `std::function` aparecem como possibilidades, não como garantias.

Headers instalados da Unreal 5.8.4 (leitura; **nada foi compilado com o UBT**):

- `Templates/UnrealTemplate.h`: `Forward` tem as sobrecargas para lvalue (linha 594) e rvalue (600). Diferença para
  `std::forward`: a sobrecarga de rvalue não tem a verificação que impede encaminhar um rvalue como lvalue. `MoveTemp`
  (530) recusa rvalue e objeto `const`.
- `Containers/Array.h`: `TArray<InElementType, InAllocatorType>`; `Num()`; `FilterByPredicate(Predicate) const` devolve
  `TArray<ElementType>` (alocador padrão).
- `Misc/AssertionMacros.h`: sem `DO_CHECK`, `check(expr)` vira `CA_ASSUME(expr)`; `verify` continua avaliando.
- `CoreMinimal.h` inclui `UnrealTemplate.h`, `Array.h` e `AssertionMacros.h`.

Os quatro fragmentos da Unreal continuam rotulados como ilustrativos, não compilados.

É revisão assistida por IA, não revisão independente.

## Práticas

Executadas com MSVC 19.52 e Clang 22.1.3 (VS 2026) e com MSVC 14.38 e Clang 19.1.5 (VS 2022), x64, Windows,
`/W4 /WX` e `-Wall -Wextra -Werror`. Zero falhas nos dois conjuntos.

**Instanciação explícita** (arquivos extraídos da própria prática instalada):

| Passo | MSVC | Clang |
| --- | --- | --- |
| especialização `int` | saída `5` | saída `5` |
| chamada trocada para `double` | `LNK2019` + `LNK1120`, sem executável | `undefined symbol` (VS 2026) / `LNK2019` (VS 2022), sem executável |
| com `template double limitValue<double>(double, double);` | saída `5.5` | saída `5.5` |

O executável anterior foi apagado antes do passo que deve falhar, e nada foi executado quando a ligação falhou.

**Exercícios.** Os 12 instalados nas quatro aulas: toda solução passa em todos os casos e nenhum código inicial passa em
todos. Os 12 exemplos compilam e imprimem a saída que as notas citam. O importador repetiu no Sandbox (g++ 13.3), e os
quatro exercícios novos foram compilados pela interface (Compiler Explorer): starter reprovado, solução aprovada.

**Os quatro exercícios novos contra erros plausíveis** (fim de `preservacao.txt`): extensão fixada em 2 e comparação não
estrita; callback sem limite inferior ou sem bônus; `x` ou `std::move(x)` no lugar de `std::forward`; saldo zero tratado
como ausência, na função ou no `main`. Os oito programas errados reprovam. Cada exercício tem ao menos quatro saídas
distintas, então um programa de saída constante não passa.

O que os casos **não** conseguem provar:

- `ex-stored-damage`: capturar por referência o parâmetro local é comportamento indefinido e pode imprimir o valor certo.
  Não foi executado; só a revisão do código pega.
- `ex-forward-three-overloads`: escolher o overload à mão a partir de `mode` passa nos casos; só o requisito proíbe.
- `ex-purchase-optional`: uma solução sem `optional` exigiria mudar o `main`; os casos não verificam a técnica.

## Navegador

Chrome 158 instalado, headless, por DevTools Protocol, com **perfil temporário** (não o perfil do usuário) e o serviço
real do Debugger (Docker 29.10.1):

- As quatro aulas em 1440 px e 390 px: figura, laboratório (três conjuntos de valores comparados com o modelo, seta do
  teclado e restaurar), três editores e largura. Sem rolagem horizontal da página; sem bloco de código com rolagem no
  desktop (no celular há, em três aulas). Nenhum erro de página.
- As 12 verificações rápidas respondidas com o mouse; persistem após recarregar.
- As quatro atividades abrem e voltam a `#deep`: `compilador/abstracoes` (duas vezes), Debugger `ponteiros-referencias`
  (3 paradas; `gold`, `alias`, `purse`) e `raii-smart-pointers` (5 paradas; `~Texture` com `consume` na call stack).
- Performance Lab: variantes citadas conferidas e presentes. **Nenhum benchmark executado.**
- Capturas conferidas por amostragem.

Na primeira execução, a atividade de `raii-smart-pointers` não abriu: o roteiro clicou com a página ainda se rearrumando.
Com uma espera antes do clique, as quatro atividades passaram. As duas execuções estão em `preservacao.txt`.

## Preservação de progresso (`preservacao.txt`)

Progresso semeado no conteúdo da `main` antiga e conteúdo novo servido na mesma origem: 56 tentativas, 32 cartões, 8
rascunhos, 4 notas, favoritos, marco e entrevista idênticos. Estudada, compreendida e dominada não mudam; praticada reabre
nas quatro pelos itens novos. Os rascunhos antigos aparecem nos editores. Ao fim de todo o roteiro, as tentativas antigas
continuam idênticas.

## Gates

- `content verify`: 0 pacotes e 27 revisões, coerentes.
- `content audit`: `auditoria.json` e `auditoria.md`.
- `verify:cpp` filtrado às quatro aulas: 24 testes aprovados.
- `typecheck` e `build` aprovados (o aviso de chunk acima de 500 kB continua).
- `npm test`: 2010 aprovados, 654 pulados, nenhuma falha.

Nenhuma infraestrutura foi modificada.

## Pendências

- Revisão de mérito independente.
- Fragmentos e práticas de campo da Unreal **não compilados nem executados**.
- Terceira e quarta questões de domínio para `cpp-lambdas-callables-c1`.
- Texto preexistente que não foi reescrito, nas quatro aulas: "Erros comuns" usa a pergunta como sintoma e a frase
  genérica "não corresponde ao contrato" como causa; a prática `field-ue` repete o objetivo como passo.
- Perfect forwarding: a aula diz que nem toda expressão pode ser encaminhada, sem exemplos (lista entre chaves, `0` como
  ponteiro nulo, bit-field, nome sobrecarregado).
- Backlog do lote 05 (`ex-regression-hit` com saída constante) e do lote 03 sem mudança.
- Validação no Mac, junto das pendências acumuladas do roadmap.
