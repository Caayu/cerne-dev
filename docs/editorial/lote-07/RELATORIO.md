# Lote editorial 07 — design genérico, metaprogramação, layout de memória (integrado em 2026-12-04)

Três revisões `cerne-content-revision` 1, release 1.0.0, escritas pelo ChatGPT sobre a `main` `e26d19e`. Nenhum
`lesson.ts` foi reescrito, nenhum id mudou, nenhum starter antigo mudou, nenhum caso de teste antigo mudou e nenhuma
tentativa histórica foi recalculada. Documentos do lote: `LEIA-ME.md`, `FONTES-E-REVISAO.md` e `VALIDACAO-LOCAL.txt` (a
verificação do autor, não a da Cerne). ZIP original preservado em Downloads, SHA-256
`71d265773573b329932e0f2b73f19a227c5cfd9500a51b29dd535f4c48d90f28`.

As três passaram em `validate` e em `import --dry-run --sandbox` como vieram, antes de qualquer instalação. As
correções abaixo foram feitas sobre cópias dos JSONs, que passaram de novo no dry-run. Os dois `expects` acrescentados
(`glossary/cpp-memory-layout-term-7` e `sections/cpp` de layout) vieram do `content export`; nenhum hash foi calculado à
mão. O JSON instalado é o corrigido: uma release nova precisa partir dele, e não do ZIP.

## Por aula

A nota estrutural não mede precisão técnica nem qualidade pedagógica.

| Aula | Rubrica antes → depois | Compreensão por conceito c1 / c2 / c3 | Domínio por conceito c1 / c2 / c3 | Questões de domínio | Novo | O que reabre |
| --- | --- | --- | --- | --- | --- | --- |
| `cpp-generic-design` | 79 → 100 | 5 / 1 / 1 | 6 / 3 / 3 | 12 | `ex-constrained-score`, `c-l07-fallback`, três abertas, `m-l07-elimination` | compreendida e praticada |
| `cpp-metaprogramming` | 79 → 100 | 2 / 1 / 3 | 4 / 3 / 6 | 11 | `ex-dependent-branch`, três abertas | praticada |
| `cpp-memory-layout` | 79 → 100 | 3 / 2 / 1 | 6 / 5 / 3 | 10 | `ex-line-intervals`, duas abertas | praticada |

Conceitos: design genérico (restrições, seleção de overload, SFINAE); metaprogramação (type traits, `if constexpr`,
cálculo constante); layout (layout, localidade, false sharing). Todo conceito tem ao menos três questões de domínio.
Cada aula ganhou três verificações rápidas.

Média das 38 aulas: 95,3 → 96,9; mínima 79; máxima 100 (`auditoria.md`). 30 das 38 aulas têm revisão.

## Correções feitas na integração

| Aula | Problema | Correção |
| --- | --- | --- |
| design genérico | o exemplo "SFINAE legado" imprime `5 7` mesmo sem SFINAE: o overload não template já vence o empate | nota diz o que a saída não prova e como observar o descarte com `inspect(...)` |
| design genérico | `m-l07-sfinae-fallback` (nova) aceitava como prova um fallback que não prova nada | resposta modelo e rubrica reescritas: fallback menos preferido e controle com retorno fixo |
| design genérico | `m-order` etiquetada com seleção de overload só para completar três questões | etiqueta removida; questão nova `m-l07-elimination` (previsão: o overload composto é eliminado) |
| metaprogramação | `m-multi` etiquetada com type traits, que só aparecia em um distrator | etiqueta removida (c1 continua com 4) |
| layout | tabela, flashcard e glossário diziam que false sharing é entre núcleos que *modificam*; o texto novo e a questão nova incluem leitor e escritor | "acessam dados distintos na mesma linha, quando ao menos um deles escreve" |
| as três | `main` das soluções novas sem comentário (contrato de comentários) | comentários acrescentados |
| layout | `1LL` usado nas soluções sem explicação | explicado no comentário |
| metaprogramação, layout | dois exemplos antigos com linha longa rolavam no desktop (4 px e 34 px) | linha quebrada; a seção `cpp` de layout entrou na revisão só para isso |
| layout | no MSVC `/W4` o exemplo de `alignas(32)` emite C4324 | a nota do exemplo diz isso |

Código executável de soluções e exemplos não mudou nas correções, a não ser pelas duas quebras de linha.

Alterações do lote que merecem registro: as soluções antigas `ex-1` e `ex-2` de layout passaram a alargar a aritmética
(`ex-1`: `roundUp` devolve `long long`; `ex-2`: `1LL*i*s/l`). Enunciados, starters, requisitos e casos são os mesmos.
Com valores perto de `INT_MAX`, as soluções novas dão o resultado correto (`praticas.txt`).

## Revisão técnica

As três aulas resultantes foram materializadas e lidas inteiras, incluindo o que as revisões não tocam, e comparadas
com as anteriores. Os três laboratórios (`sim.ts`) foram lidos. Fontes reabertas (rascunho N4861: `expr.prim.req`,
`temp.constr.order`, `temp.constr.atomic`, `temp.deduct`, `temp.func.order`, `over.match.best`, `concepts.arithmetic`,
`meta.unary.cat`, `basic.fundamental`, `meta.trans.other`, `stmt.if`, `temp.res`, `dcl.constexpr`, `expr.const`,
`basic.align`, `expr.sizeof`, `dcl.align`, `hardware.interference`; cppreference sobre os tamanhos de interferência; a
página 5.8 de `TArray`), por um agente de leitura. O rascunho é uma renderização não oficial, não o padrão publicado.

- Nada do que as aulas afirmam foi contradito pelo rascunho. "Erro no corpo não é SFINAE" e "referência não é
  integral" decorrem de listas fechadas, sem frase literal.
- A página da Epic abriu desta vez e lista `SizeType Num ()` **sem** `const`. O header instalado declara
  `SizeType Num() const` (`Containers/Array.h`, linha 1388). As aulas seguem o header.

Headers da Unreal 5.8.4 (leitura; **nada foi compilado com o UBT**): `TArray::SizeType` vem do alocador (linha 773);
`Num() const` devolve `SizeType` por valor; `operator[] const` existe (linha 1428); o alocador padrão é
`TSizedDefaultAllocator<32>` (`ContainersFwd.h`). Os três fragmentos continuam rotulados como ilustrativos.

É revisão assistida por IA, não revisão independente.

## Práticas (`praticas.txt`)

MSVC 19.52 e Clang 22.1.3 (VS 2026) e MSVC 14.38 e Clang 19.1.5 (VS 2022), x64, Windows, `/W4 /WX` e
`-Wall -Wextra -Werror`. Zero falhas nos quatro. Única exceção ao `/WX`: o C4324 do exemplo de `alignas`.

- Restrições compostas: `0 20 25`. Com a requires-expression independente no lugar de `HasHealth<T>`: chamada ambígua
  (MSVC C2668; Clang `call to 'inspect' is ambiguous`).
- Falha na assinatura escolhe o fallback; a mesma expressão no corpo do template selecionado é erro de compilação.
- Ramos dependentes: `7 23`. Com `if` comum no lugar de `if constexpr`: erro em `value.health()` para `int`.
- `ex-dependent-branch`: `T` é `const int&` para o lvalue const e `Stats` para o temporário (`static_assert`); alterar o
  valor recebido não compila.
- `ex-line-intervals`: 214 entradas iguais a um oráculo que enumera cada byte, incluindo vazio, fronteira exata, lacunas,
  sobreposição, acesso maior que a linha e os máximos do domínio; cinco entradas fora do domínio são recusadas.
- Todas as soluções passam em todos os casos e nenhum código inicial passa em todos.
- Doze soluções propositalmente erradas nos três exercícios novos são reprovadas (uma delas já não compila).

O importador repetiu soluções, starters e exemplos novos no Sandbox (g++ 13.3), e os três exercícios novos foram
compilados pela interface (Compiler Explorer): starter reprovado, solução aprovada.

**O que a saída não prova** (três soluções que descumprem o requisito e passam em tudo):

- `ex-constrained-score` com três overloads não template, sem concepts: 5/5.
- `ex-dependent-branch` com duas sobrecargas, sem `if constexpr` nem `T&&`: 5/5.
- `ex-line-intervals` enumerando cada byte em um `std::set`, contra o espírito de "não aloque um array de bytes": 6/6.

Só a revisão do código pega esses casos.

## Medições

Nenhum benchmark foi executado e nenhum número de desempenho foi acrescentado. A cobertura de linhas é um modelo
aritmético: não é cache miss, tráfego nem tempo.

## Navegador (`preservacao.txt`)

Chrome 158 instalado nesta máquina, headless, por DevTools Protocol, com **perfil temporário** (não o perfil do
usuário):

- As três aulas em 1440 px e 390 px: figuras, laboratório (três conjuntos de valores comparados com o modelo, seta do
  teclado e restaurar), três editores e largura. Sem rolagem horizontal da página.
- Código no desktop: nenhum bloco com rolagem em 1440 e 1280 px, depois da correção (fonte de 11,25 px, a da interface).
  No celular, os blocos largos têm rolagem própria.
- As 9 verificações rápidas respondidas com o mouse; persistem após recarregar.
- As quatro atividades abrem e voltam a `#debug`. Performance Lab: variantes citadas presentes, nada medido. Bancada de
  layout: `char, double, char` dá offsets 0, 8, 16 e 24 bytes; `double, char, char` dá 16.
- Nenhum erro de página. Capturas conferidas por amostragem.

## Preservação de progresso

Progresso semeado no conteúdo da `main` antiga e conteúdo novo servido na mesma origem: 42 tentativas, 24 cartões, 6
rascunhos, 3 notas, favoritos, marco e entrevista idênticos, também ao fim do roteiro. Estudada e dominada não mudam.
Praticada reabre nas três pelo exercício novo; compreendida reabre só em design genérico (86%, 6 de 7) pela questão
`c-l07-fallback`. Os rascunhos antigos aparecem nos editores. Os testes não cobrem a agenda adaptativa, que é
recalculada e passa a usar as etiquetas novas.

## Gates

- `content verify`: 0 pacotes e 30 revisões, coerentes.
- `content audit`: `auditoria.json` e `auditoria.md`.
- `verify:cpp` filtrado às três aulas: 18 testes aprovados.
- `typecheck` e `build` aprovados (o aviso de chunk acima de 500 kB continua).
- `npm test`: 2010 aprovados, 663 pulados, nenhuma falha.

Nenhuma infraestrutura foi modificada.

## Pendências

- Revisão de mérito independente.
- Fragmentos e práticas de campo da Unreal **não compilados nem executados**.
- **A avaliação aberta aparece respondida na própria aula:** em "Diagnóstico e revisão", o bloco "Verifique o contrato"
  é a resposta modelo de `m-open`, palavra por palavra. Vale para as 10 aulas de Modern C++ (inclui as quatro do lote
  06). É anterior a este lote e não foi reescrito.
- Etiquetas antigas de exercícios que parecem não corresponder ao que se cobra (contrato mantido): `ex-1` de design
  genérico (c3), `ex-1` e `ex-2` de layout (c3).
- "Erros comuns" das três aulas usa a pergunta como sintoma e uma frase genérica como causa; a prática `field-ue`
  repete o objetivo como passo.
- Pendências dos lotes 03, 05 e 06 sem mudança.
- Validação no Mac, junto das pendências acumuladas do roadmap.
