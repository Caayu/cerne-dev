# Lote editorial 04 — funções, const, RAII, cópia e movimento, smart pointers (integrado em 2026-12-04)

Cinco revisões `cerne-content-revision` 1, release 1.0.0, escritas pelo ChatGPT sobre a `main` `192d452`. Nenhum
`lesson.ts` foi reescrito, nenhum id foi alterado, nenhum hash foi inventado ou recalculado, nenhum contrato de exercício
antigo mudou e nenhuma tentativa histórica foi recalculada. Documentos do lote: `LEIA-ME.md`, `FONTES-E-REVISAO.md` e
`VALIDACAO-LOCAL.txt` (a verificação do autor, não a da Cerne).

A nota estrutural abaixo não mede precisão técnica nem qualidade pedagógica.

## Por aula

| Aula | Rubrica antes → depois | Domínio por conceito (antes → depois) | Novo | O que reabre |
| --- | --- | --- | --- | --- |
| `cpp-functions-overloading` | 79 → 100 | overload 3 → 5, inline 2 → 3, avaliação constante 3 → 3 | `ex-inline-constant-budget`, prática `field-inline-two-tu`, questão `m-l04-inline-odr` | praticada |
| `cpp-const-correctness` | 79 → 100 | objetos const 3 → 2, métodos const 2 → 3, contratos de mutação 3 → 5 | `ex-readonly-inventory` | praticada |
| `cpp-raii-ownership` | 75 → 100 | ownership 3 → 3, RAII 2 → 5, ordem de destruição 3 → 4 | `ex-nested-slots` | praticada |
| `cpp-copy-move` | 75 → 100 | cópia de valor 3 → 5, movimento 2 → 6, regra de zero 3 → 2 | `ex-copy-move-selection`, questão `m-l04-zero-inventory` | praticada |
| `cpp-smart-pointers` | 79 → 100 | posse exclusiva 3 → 3, posse compartilhada 2 → 3, observação fraca 3 → 6 | `ex-held-quest` | praticada |

Todo conceito tem ao menos duas questões de domínio. As quedas (objetos const 3 → 2, regra de zero 3 → 2) vêm da correção
das etiquetas, que antes eram atribuídas por posição. Uma questão pode cobrir mais de um conceito, por isso as somas
passam do número de questões.

O que subiu na nota: verificações rápidas, figuras, atividades ligadas e a parte da Unreal (as cinco), além das notas nos
blocos de código (RAII e cópia e movimento). Média das 38 aulas: 87,9 → 90,8; mínima 75 → 79; máxima 100. Nenhuma outra
aula mudou de nota (`auditoria.md`).

Nenhuma incompatibilidade foi acusada pelas ferramentas: os cinco `validate` e os cinco `import --dry-run --sandbox`
passaram com o ZIP original (SHA-256 `3efecd2aaaf344f6fbc6f27962d8da8f949cf75680ac68d9271f992492b35ede`, preservado em
Downloads). As correções abaixo vieram da revisão técnica e de coerência.

## Correções feitas na integração

O JSON instalado é o corrigido: uma release nova precisa partir dele, e não do ZIP.

| Aula | Problema | Correção |
| --- | --- | --- |
| as cinco | a revisão removia os comentários orientadores do starter de `ex-2` | starter original restaurado |
| as cinco | nota genérica de código ("Execute com os dados especificados…") | nota específica, na linha de que fala (em funções, a linha também estava errada) |
| as cinco | referências repetidas na forma sem `/w/`; títulos das Core Guidelines vagos ou com itens alheios | duplicatas removidas; itens ajustados |
| funções | atividade do Performance Lab falava em níveis de otimização e não nomeava as variantes | compara Função comum e Integração proibida e diz que nenhuma usa `inline` |
| funções | prática de duas TUs não proibia executar um eventual binário sem `inline` | proibição acrescentada |
| const | bloco "Const não é uma cópia profunda" falava de um ponteiro | "Const não atravessa o ponteiro" |
| const | explicação de `m-predict-1` citava `view`; o enunciado usa `v` | alinhada |
| const | enunciado de `ex-2` agramatical e ambíguo ("devolver por const referência") | recebe `Stats` por referência const e devolve a vida |
| const | starter de `ex-readonly-inventory` trazia comentários para passos já escritos e já usava `const&` | recebe por valor; o aluno faz a mudança |
| RAII | ponte dizia que `finally` só cobre exceções tratadas | cobre também a exceção que atravessa o bloco |
| RAII | destrutor que lança "pode causar `std::terminate`" | destrutor é `noexcept` por padrão; a exceção que escapa dele chama `std::terminate` |
| RAII | três exemplos de uma linha cortados no desktop | quebrados em linhas, com as notas e a lista `examples` ajustadas |
| cópia e movimento | `std::move` descrito como "referência rvalue apropriada à categoria" | cast que produz xvalue com a mesma qualificação const |
| cópia e movimento | a revisão tinha removido a regra de três | restaurada, antes da regra de cinco |
| cópia e movimento | faltava o movimento implícito quando a NRVO não acontece | acrescentado |
| cópia e movimento | destrutor declarado "pode afetar" o movimento (texto e resposta modelo) | impede a declaração implícita; a cópia é selecionada |
| cópia e movimento | starter de `ex-2` e nota do exemplo `Item` | ver as duas primeiras linhas |
| smart pointers | analogia com `WeakRef` errada (derreferenciar também dá referência forte) | a diferença é a expiração determinística |
| smart pointers | ler e modificar a mesma instância de `shared_ptr` "não é automaticamente seguro" | é corrida de dados, comportamento indefinido |
| smart pointers | `shared_ptr` novo a partir de `get()` "pode formar" outro grupo | forma, e é comportamento indefinido |
| smart pointers | a revisão tinha removido a explicação do ciclo de posse | parágrafo "Ciclo de posse" |
| smart pointers | `q2` não justificava a resposta; atividade pedia "qual variável será owner" (há uma chamada `owner`) | justificada; reescrita |
| smart pointers | starter de `ex-held-quest` comentava linhas já escritas | comentários removidos |

Os cinco fragmentos da Unreal receberam ou mantiveram a indicação de ilustrativos e não compilados.

## Conferência dos pontos pedidos

As cinco aulas resultantes foram lidas inteiras, incluindo o que as revisões não tocam: overload resolution e
ambiguidade, ODR e `inline`, avaliação constante e otimização, const e aliases, aquisição bem-sucedida, RAII e falha de
construção, ordem de destruição, regras de zero, três e cinco, construção e atribuição, `std::move` de objeto const, NRVO
e elisão, estado pós-movimento, posse exclusiva e compartilhada, bloco de controle e lifetime, `weak_ptr::lock`, ciclos e
concorrência do controle contra a do objeto. Comportamento de implementação não ficou apresentado como garantia. A leitura
foi feita sem reabrir as fontes oficiais (as URLs das referências respondem) e não é revisão independente de mérito.

## Prática de `inline` em duas unidades de tradução

Arquivos montados pelos passos da aula instalada. MSVC (toolset 14.44, VS 2022) e Clang 19.1.5, x64, Windows.

| Passo | MSVC | Clang |
| --- | --- | --- |
| com `inline` | compila e liga; saída `14` | compila e liga; saída `14` |
| sem `inline` | `LNK2005` (`twice` já definida em `main.obj`) e `LNK1169`; nenhum executável | o mesmo `LNK2005`/`LNK1169` pelo linker da Microsoft; nenhum executável |

Nada que viole a ODR foi executado. O diagnóstico é o destes toolchains neste caso; a linguagem não o exige para toda
violação.

## Exercícios novos

Com MSVC (`/W4 /WX`) e Clang (`-Werror`), as cinco soluções novas e as cinco `ex-2` passam em todos os casos, e nenhum
código inicial passa em todos.

- Guard de slot: no caso "Ocupado" a saída é `0 0 1`, com a posse externa preservada.
- Seleção de construtor: `COPY`, `MOVE`, `COPY`; `std::move` de objeto const seleciona a cópia.
- Posse temporária: o `shared_ptr` de `lock` mantém o objeto; após a última posse forte, o observador expira. Isso não
  prova liberação física de memória.
- Ciclo de posse (programa à parte): com a volta `shared_ptr` nenhum destrutor roda; com `weak_ptr` os dois rodam.

## Navegador (Chrome 158, perfil temporário, Debugger real com Docker e GDB)

- Figuras, três verificações rápidas por aula, os três casos de cada laboratório (avançar, voltar, reiniciar) e os
  editores. Os cinco exercícios novos compilados pela interface (Compiler Explorer, GCC 16.2): starter reprovado, solução
  aprovada.
- 1440 px e 390 px sem rolagem horizontal da página; depois da quebra dos exemplos de RAII, nenhum bloco de código com
  rolagem própria no desktop.
- As cinco atividades abrem e voltam à seção de origem. Respostas persistem após recarregar; nenhum erro de página.
- `ponteiros-referencias`, com `const int& view = gold;` acrescentado: `view` acompanha `gold` (100, 120, 130, 300) e
  `purse` termina nulo. Com o código editado a demonstração não oferece breakpoints sugeridos (comportamento previsto).
- `construcao-destruicao`: Entity, Weapon, Hero na criação; Hero, Weapon, Entity na destruição.
- `raii-smart-pointers`: depois de `owner = std::move(incoming)`, `incoming.get()` é nulo e `owner` guarda o endereço que
  era dele; console com `grass vazio: 1`, `donos 2`, `donos 1`.
- Performance Lab `compilador/inlining`: uma medição curta no Sandbox, só com Função comum e Integração proibida, com a
  máquina ociosa. No Assembly (g++ 13.3, `-O2`) a primeira não tem chamada no kernel e a segunda tem `call` para `adjust`.
  Nenhum tempo foi registrado como resultado e a suíte de benchmarks não foi repetida.

A escrita por `view`, que a atividade de const manda tentar em outra compilação, não foi executada aqui.

## Preservação de progresso (`preservacao.txt`)

Progresso semeado no conteúdo antigo (worktree da `main`) e conteúdo novo servido na mesma origem. Tentativas (70),
cartões (40), rascunhos, notas, marcos, entrevista, favoritos, seções vistas, respostas, exercícios, práticas e avaliações
de domínio idênticos. Rascunhos antigos aparecem nos editores; sem rascunho, aparece o starter instalado. Compreendida,
estudada e dominada não mudam; praticada reabre nas cinco pelo exercício novo (e, em funções, pela prática nova).

## Gates

- `content verify`: 0 pacotes e 19 revisões, coerentes.
- `content audit`: `auditoria.json` e `auditoria.md`.
- `verify:cpp` filtrado nas cinco aulas: 34 testes aprovados.
- `typecheck` e `build` aprovados (o aviso de chunk acima de 500 kB continua).
- `npm test`: 2010 aprovados, 630 pulados, nenhuma falha.

As cinco foram reinstaladas depois da passada no navegador, pela quebra dos exemplos de RAII (nada estava commitado). A
passada, o verify, a auditoria e os gates acima são sobre o conteúdo final.

## Pendências

- Revisão de mérito independente, com as fontes reabertas.
- Fragmentos e práticas da Unreal **não compilados nem executados**.
- Backlog do lote 03 sem mudança: a prática de `cpp-stack-heap-lifetime` que pede "um valor sem sentido" e o aviso do
  Clang (`m_arrows`) na prática de despacho virtual.
- Validação no Mac, junto das pendências acumuladas do roadmap.
