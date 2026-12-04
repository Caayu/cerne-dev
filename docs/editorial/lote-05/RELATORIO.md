# Lote editorial 05 — polimorfismo, STL, undefined behavior, debugging nativo (integrado em 2026-12-04)

Quatro revisões `cerne-content-revision` 1, release 1.0.0, escritas pelo ChatGPT sobre a `main` `8b44d4e`. Nenhum
`lesson.ts` foi reescrito, nenhum id foi alterado, nenhum contrato de caso de teste antigo mudou e nenhuma tentativa
histórica foi recalculada. Nenhum hash foi inventado: o único alvo acrescentado na integração (`sections/cpp` da aula de
STL) usa o hash de um dossiê gerado por `content export`. Documentos do lote: `LEIA-ME.md`, `FONTES-E-REVISAO.md` e
`VALIDACAO-LOCAL.txt` (a verificação do autor, não a da Cerne). ZIP original preservado em Downloads, SHA-256
`199ba5f230fb457d305496c82e90a3d64231a93b05d33c2d882e7eecc7dc83a5`.

Os quatro `validate` e os quatro `import --dry-run --sandbox` passaram com o ZIP original, sem conflito. As correções
abaixo vieram da revisão técnica, das práticas e do navegador. O JSON instalado é o corrigido: uma release nova precisa
partir dele, e não do ZIP.

## Por aula

A nota estrutural não mede precisão técnica nem qualidade pedagógica.

| Aula | Rubrica antes → depois | Domínio por conceito c1 / c2 / c3 (antes → depois) | Questões de domínio | Novo | O que reabre |
| --- | --- | --- | --- | --- | --- |
| `cpp-polymorphism-deep` | 79 → 100 | 3/2/3 → 7/5/4 | 8 → 9 | `ex-attack-reference`, `m-dispatch-investigation` | praticada |
| `cpp-stl-containers` | 79 → 100 | 3/2/3 → 6/4/5 | 8 → 8 | `ex-inventory-lookup` | praticada |
| `cpp-undefined-behavior` | 79 → 100 | 3/2/3 → 3/7/4 | 8 → 8 | `ex-saturating-heal`, `field-guarded-sanitizer` | praticada |
| `cpp-debugging-native` | 79 → 100 | 3/2/3 → 7/4/4 | 8 → 9 | `ex-regression-hit`, `field-regression-trace`, `m-debug-control` | praticada |

Conceitos: polimorfismo (despacho virtual, slicing, hierarquia e custos); STL (sequências contíguas, busca associativa,
iteradores e algoritmos); UB (contrato, validade de acesso, diagnóstico); debugging (hipótese, controle de execução,
inspeção de estado). Todo conceito tem ao menos três questões de domínio. Uma questão pode cobrir mais de um conceito.

Cada aula ganhou três verificações rápidas. Na rubrica subiram verificação (0 → 10), visualização (8 → 10), ponte (3 → 10)
e Unreal (8 → 10). Média das 38 aulas: 90,8 → 93,1; mínima 79; máxima 100. Nenhuma outra aula mudou de nota
(`auditoria.md`).

## Correções feitas na integração

| Aula | Problema | Correção |
| --- | --- | --- |
| as quatro | `field-toolchain` mandava salvar `main.cpp` duas vezes | frase repetida removida |
| polimorfismo, debugging, UB, STL | notas de código apontando a linha errada (a do `cout` ou do `return`) | movidas para a linha de que falam (na STL, `sections/cpp` entrou na revisão para isso) |
| polimorfismo, UB | quatro blocos de código com rolagem horizontal no desktop | linhas quebradas, com notas e `examples` ajustados |
| polimorfismo | texto chamava `ex-attack-reference` de "exercício com dois inimigos", que é o título do `ex-2` | nome do exercício citado |
| polimorfismo | não dizia que `delete` por base sem destrutor virtual é comportamento indefinido | acrescentado |
| polimorfismo, debugging | starters novos comentavam linhas já escritas | comentários removidos; o comentário que orienta a mudança ficou |
| STL | a tabela de termos ainda dizia "custo médio" para complexidade amortizada | alinhada ao glossário: não é média probabilística |
| UB | a tabela dizia que overflow com sinal "pode gerar UB" | é comportamento indefinido em C++20 |
| UB | a atividade falava em "acionar cada cenário"; o Workbench monta um programa instrução por instrução | texto alinhado ao Workbench |
| UB | a prática com UBSan não avisava que o `-O1` remove verificações | ressalva acrescentada (ver abaixo) |
| debugging | "exemplo duplicado" citado antes de aparecer; "(como static)" ambíguo | indica o exemplo adiante; frase sobre `static` local |
| debugging | prática de regressão sem o nome do compilador no comando GCC/Clang | `g++ …` (ou `clang++`) |
| debugging | a prática pedia explicar o dano zero, mas só o executava no programa corrigido | manda executar `20 0 20` também no programa defeituoso |

As explicações antigas e os comentários orientadores dos starters preexistentes foram mantidos. No `ex-reserve` o starter
da revisão deixa de acumular `sum` dentro do laço de leitura, antes da inserção pedida; a soma fica em um único lugar,
nenhum caso mudou e a solução passa nos três. A revisão também acrescenta ao enunciado o domínio (`r`, `n` e valores de 0
a 100). Quem tem rascunho salvo continua vendo o rascunho.

## Revisão de mérito

As quatro aulas resultantes foram lidas inteiras, incluindo o que as revisões não tocam, e comparadas com as anteriores.
Desta vez as fontes foram reabertas: cppreference (`virtual`, `destructor`, `vector`, `push_back`, `reserve`,
`unordered_map`, `find`, `ub`, operadores aritméticos), o rascunho do padrão (`class.virtual`, `class.cdtor`), UBSan e
ASan (Clang), GDB (stepping e backtrace) e a API da Unreal 5.8 (`TArray`, `AActor`). Nada do que as aulas afirmam foi
contradito.

Limites dessa conferência:

- `https://en.cppreference.com/w/cpp/language/virtual` falhou por DNS; o endereço sem `/w/` abriu.
- Nenhuma página lida enuncia literalmente que a resolução de sobrecarga precede o final overrider, nem fala de vtable.
  A aula trata vtable como detalhe de implementação, o que é a ausência de exigência.
- A linha de `BeginPlay` na página de `AActor` só foi lida em trecho resumido pela ferramenta de leitura.
- A página atual de UB no cppreference cita o "erroneous behavior" do C++26 para leitura não inicializada. A aula fala
  expressamente de C++20, a baseline, e continua correta para ela. Revisar se a baseline mudar.
- É revisão assistida por IA, não revisão independente.

## Práticas

**Exercícios.** Os 14 exercícios instalados das quatro aulas rodaram com MSVC 14.38 (`/W4 /WX`) e Clang 19.1.5
(`-Wall -Wextra -Werror`), x64, Windows: toda solução passa em todos os casos e nenhum código inicial passa em todos. O
importador repetiu a verificação no Sandbox (g++ 13.3) e os quatro exercícios novos foram compilados pela interface
(Compiler Explorer, GCC 16.2): starter reprovado, solução aprovada.

**Cura com UBSan.** PASS. Clang 19.1.5 no Windows, `-O1 -g -fsanitize=undefined -fno-sanitize-recover=undefined`, nos
sete casos, incluindo `90 2147483647` (`int` de 32 bits): saídas previstas, código 0, sem diagnóstico. No IR, `-O0` tem as
verificações de subtração e de soma (`__ubsan_handle_sub_overflow_abort`, `…_add_overflow_abort`); em `-O1` as duas somem,
porque o otimizador prova que não estouram. O relatório limpo em `-O1`, portanto, não diz nada sobre essas operações.
Nenhum comportamento indefinido foi executado, nem como controle positivo: a prova de instrumentação é a inspeção do IR.

**Regressão com debugger real.** PASS. GDB 15.1 e g++ 13.3 (`-g -O0`) na imagem do Debugger da Cerne, sem rede, em modo
batch, com o starter e a solução instalados:

| Passo | Observado |
| --- | --- |
| starter, `100 30 70`, breakpoint em `hit` | 1ª parada `hit(hp=100, amount=30)` chamada de `main.cpp:10`; 2ª parada `hit(hp=70, amount=30)` chamada de `main.cpp:11` |
| starter, resultado | `FAIL`, código 1 |
| starter, `20 0 20` | `PASS`, código 0: o dano zero sozinho não detecta a duplicação |
| starter, `75 75 0` | `FAIL`, código 1 |
| corrigido, `100 30 70`, mesmo breakpoint | uma parada, `hit(hp=100, amount=30)`; `PASS`, código 0 |
| corrigido, `20 0 20`, `75 75 0`, `65 5 60` | `PASS`, código 0 |
| corrigido, `100 30 40` (expectativa errada) | `FAIL`, código 1 |

Limite da plataforma: os quatro casos de `ex-regression-hit` esperam `PASS`, porque a verificação exige código 0. Um
programa que imprima `PASS` sem calcular passaria; o caminho `FAIL` é coberto pela prática de campo, não pelo editor.

## Navegador

Chrome 158 (headless, por DevTools Protocol, perfil temporário), com o serviço real do Debugger (Docker 29.10.1):

- As quatro aulas em 1440 px e 390 px: figuras, três verificações rápidas por aula, os três casos de cada laboratório
  (avançar, voltar, reiniciar) e os editores. Sem rolagem horizontal da página; depois da quebra de linhas, nenhum bloco
  de código com rolagem própria no desktop. Nenhum erro de página. As capturas foram conferidas por amostragem.
- As seis atividades abrem e voltam à seção de origem: `benchmark/npcs`, `memoria/vector-crescimento`,
  `benchmark/busca-entidade`, Workbench `memoria/ponteiros`, Debugger `funcoes` e `condicoes-loops`.
- `funcoes`: Step Into entra em `calculateDamage`; em `return value;` há três frames; no frame de `main`, `damage` aparece
  como ainda não declarada; saída `depois da copia 30`, `depois da referencia 21`.
- `condicoes-loops`: Step Over até depois do `for`; `hp` e `turn` seguem visíveis e `i` aparece fora de escopo.
- Workbench de ponteiros: aberto, com as instruções de nulo, `temp` e acesso por `*p` que o texto cita. Os acessos
  inválidos do modelo não foram acionados.
- Performance Lab: as três atividades foram conferidas contra as variantes do catálogo e abertas. **Nenhum benchmark foi
  executado**, e o relatório não traz tempo algum. Na busca de entidades, todas as consultas do experimento têm resultado.

## Preservação de progresso (`preservacao.txt`)

Progresso semeado no conteúdo antigo (worktree da `main`) e conteúdo novo servido na mesma origem. Tentativas (56),
cartões (32), rascunhos (inclusive o de `ex-reserve`, cujo starter mudou), notas, marcos, entrevista, favoritos, seções
vistas, respostas, exercícios, práticas e avaliações de domínio idênticos. Compreendida, estudada e dominada não mudam;
praticada reabre nas quatro pelos itens novos. Respostas persistem após recarregar.

## Gates

- `content verify`: 0 pacotes e 23 revisões, coerentes.
- `content audit`: `auditoria.json` e `auditoria.md`.
- `verify:cpp` filtrado, uma aula por vez: 6 + 8 + 8 + 6 = 28 testes aprovados.
- `typecheck` e `build` aprovados (o aviso de chunk acima de 500 kB continua).
- `npm test`: 2010 aprovados, 642 pulados, nenhuma falha.

As quatro foram reinstaladas depois das práticas e do navegador, a partir dos arquivos gerados da `main` (nada estava
commitado). A segunda passada no navegador, o verify, a auditoria e os gates acima são sobre o conteúdo final.

## Pendências

- Revisão de mérito independente.
- Fragmentos e práticas da Unreal **não compilados nem executados**; continuam rotulados como ilustrativos.
- A prática de regressão não foi seguida com `cl /Zi` e o debugger do Visual Studio, só com GDB.
- Backlog do lote 03 sem mudança: a prática de `cpp-stack-heap-lifetime` que pede "um valor sem sentido" e o aviso do
  Clang (`m_arrows`) na prática de despacho virtual.
- Validação no Mac, junto das pendências acumuladas do roadmap.
