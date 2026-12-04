# Lote editorial 02 — funções, escopo, objetos, endereços e arquivos (integrado em 2026-12-04)

Cinco revisões `cerne-content-revision` 1, release 1.0.0, escritas pelo ChatGPT sobre a `main` `634a081`. Nenhum
`lesson.ts` foi reescrito, nenhum id foi alterado e nenhum hash foi tocado. Documentos do lote: `LEIA-ME.md`,
`FONTES-E-REVISAO.md` e `VALIDACAO-LOCAL.txt` (a verificação do autor, não a da Cerne).

## Por aula

| Aula | Rubrica antes → depois | Compilações no Sandbox | Domínio por conceito (c1/c2/c3) | Exercício novo | O que reabre |
| --- | --- | --- | --- | --- | --- |
| `cerne-intro-functions` | 79 → 100 | 11/11 | 2 / 4 / 5 | `ex-damage-pipeline` | praticada |
| `cerne-intro-scope` | 79 → 100 | 9/9 | 4 / 5 / 2 | `ex-reward-namespace` | praticada |
| `cerne-intro-objects` | 79 → 100 | 9/9 | 4 / 5 / 6 | `ex-two-stamina` | praticada |
| `cerne-intro-addresses` | 79 → 100 | 10/10 | 3 / 4 / 5 | `ex-optional-heal` | praticada |
| `cerne-intro-files` | 79 → 100 | 9/9 | 7 / 4 / 2 | `ex-contract-before-body`, prática `field-multifile-build` | praticada |

Nas cinco, os pontos ganhos são os mesmos: verificações rápidas 0 → 10, visualização 8 → 10, ponte 3 → 10, Unreal
8 → 10. Média das 38 aulas: 84,7 → 87,4 (mínima 75 nas duas). A rubrica é estrutural: 100 não significa correção
técnica nem mérito revisado. Todo conceito tem ao menos duas questões de domínio.

## Correções feitas na integração

Só texto. O JSON instalado é o corrigido: uma release nova precisa partir dele, e não do ZIP.

| Aula | Problema comprovado | Correção |
| --- | --- | --- |
| funções | "apresentados no lote anterior": jargão editorial visível ao aluno | "apresentados na primeira aula" |
| funções | `m-multi` cobrava `overload`, que nenhuma aula anterior define | definição curta em `deep` e alternativa que se explica |
| endereços | resumo com `*p … (*p)` fora de crases virava itálico e perdia os asteriscos (visto no navegador) | trechos de código entre crases |
| endereços | atividade pedia `purse` nulo "na última parada", mas no último breakpoint ele ainda não é nulo | continuar linha a linha até passar de `purse = empty;` |
| arquivos | "multif arquivo" (três lugares) | "multiarquivo" |
| arquivos | frase sobre "revisão editorial" e "importador" na aula | diz que o projeto de três arquivos é construído na máquina do aluno |
| arquivos | atividade abre um header com `#pragma once`, nunca explicado | uma frase na atividade |
| arquivos | no Windows, `clang++ -o game` gera um arquivo sem `.exe`, que `./game` no PowerShell não executa (reproduzido); o aviso só citava g++ | o aviso cita g++ e clang++ |

## Conferência de coerência e precisão

Lidos enunciados, requisitos, starters, dicas, soluções, casos e notas de linha das cinco aulas contra os conceitos.
Passagem por valor, escopo e duração de vida, tipo e instância, ponteiro e alvo, referência, declaração e definição
não tiveram erro encontrado nesta leitura. Não é revisão independente de mérito.

## Verificação (Windows)

- `content validate` e `content import --dry-run --sandbox` nas cinco antes de qualquer instalação; repetidos nas que
  foram corrigidas. `content verify` coerente.
- As cinco foram instaladas duas vezes: depois da passada no navegador, `src/content/revisions` voltou ao estado da
  `main` (nada estava commitado) e as cinco foram reimportadas com as correções finais.
- `verify:cpp` filtrado nas cinco aulas: 32 testes aprovados.
- `typecheck` e `build` aprovados; `npm test`: 2005 aprovados, 604 pulados, nenhuma falha.
- Chrome headless, perfil temporário, Debugger real (Docker e GDB): seções e figuras, 15 verificações rápidas, cinco
  laboratórios, starters no editor, exercício novo (starter reprovado e solução aprovada pela interface), atividades do
  Debugger e dos Workbenches com volta à seção, persistência após recarregar, 1440 px e 390 px sem rolagem horizontal.
  Passada final: nenhuma falha, nenhum erro de página.
- Texto das atividades conferido contra o painel de variáveis: `attack`/`armor`/`damage`, `damage` ainda não declarada
  a cada volta, `level` de 1 para 2 com `weapon.damage` 12, `gold` 120/130/300 e `purse` nulo.
- Preservação (`preservacao.txt`): progresso semeado no conteúdo antigo em um worktree da `main`, depois o conteúdo
  novo aplicado. Tentativas (45), rascunhos, notas, cartões, seções vistas, respostas, exercícios, práticas e avaliações
  de domínio idênticos. Rascunho antigo aparece no editor; sem rascunho, aparece o starter novo. Nível `dominada`
  mantido; só `praticada` reabre. Nada foi recalculado.

## Prática multiarquivo

Os três blocos foram extraídos da aula instalada e construídos com MSVC 19.52 e clang 22.1.3 (x64).

| Passo | MSVC | clang |
| --- | --- | --- |
| build com `main.cpp` e `damage.cpp` | saída 15 | saída 15 |
| build sem `damage.cpp` | `LNK2019`/`LNK1120`, código 2, nenhum executável | `undefined symbol`, código 1, nenhum executável |
| soma alterada para 7 e reconstrução | saída 17 | saída 17 |

O comando `g++` da aula não foi executado no Windows.

## Pendências

- Revisão de mérito independente. Os links novos respondem (HTTP 200), mas o conteúdo das páginas não foi relido.
- Os trechos da Unreal **não foram compilados** (a indicação continua em cada bloco). Os tipos comuns dos trechos não
  usam o prefixo `F` da convenção da Epic.
- Etiquetas de conceito que não parecem corresponder ao conteúdo e não foram alteradas: em escopo, `ex-1` (namespaces,
  marcado c1/c3) e `ex-2` (ocultação, marcado c2/c3); em objetos, a compreensão `q2` (criar instância, marcada c2).
- Alternativas erradas de várias questões antigas têm o mesmo `why` genérico ("Esta alternativa não corresponde…").
- Debugger Workbench (fora do lote, não alterado): na primeira parada depois do `for` de `condicoes-loops`, o painel
  mostrou `hp` e `turn` também como "fora de escopo", embora continuem visíveis com valor. Corrigido depois:
  `docs/debugger-identidade/RELATORIO.md`.
- Validação no Mac, junto das pendências acumuladas do roadmap.
