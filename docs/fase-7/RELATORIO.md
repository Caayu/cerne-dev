# Fase 7 — Revisão pedagógica (auditoria)

**Estado:** auditoria estrutural das 38 aulas produzidas concluída no Windows x64, com rubrica de 100 pontos, matriz de
conceitos e relatório por aula. **A revisão de mérito (correção técnica, clareza, adequação ao nível) não foi feita e não está na
nota:** fica registrada como revisão humana pendente em cada aula. A reescrita das aulas a partir do que a auditoria achou
também não foi feita nesta execução (ver "O que não foi feito").

Branch `feat/cerne-pedagogical-revision`, criada da main em `a2666e6` (Fase 6 integrada).

## O que existe

| Peça | Onde | Papel |
| --- | --- | --- |
| Rubrica | `src/content/audit/rubric.ts` | dez critérios de 10 pontos, puros e determinísticos; toda nota abaixo do máximo diz por quê e onde |
| Testes | `src/content/audit/rubric.test.ts` | soma 100 para toda aula; nota baixa sempre com motivo; cada critério sensível ao que mede; mérito fora da nota |
| CLI | `node cli/cerne.mjs content audit [--out x.json]` | grava o JSON e, ao lado, `x.md` com a tabela e o que falta em cada aula |
| Resultado | `auditoria-2026-12-04.json` / `.md` | nota por critério, achados, matriz conceito × (verificação, compreensão, domínio, exercício, flashcard) |
| Cobertura | `cobertura-2026-12-04.json` | área × camada e lacunas por conceito (`content coverage`, Fase 5), regenerada após a revisão |

### A rubrica

| Critério | Pontos | O que conta |
| --- | ---: | --- |
| `progressao` | 10 | primeira seção `problem` (3), `intuition`/`model` (2), `lab` (2), `unreal` (2), ordem da progressão (1) |
| `verificacao` | 10 | verificações rápidas (`check`) dentro das seções: 3 ou mais = 10, 2 = 7, 1 = 4 |
| `visual` | 10 | figura (4), laboratório (4), atividade ligada a Workbench, Debugger ou Performance Lab (2) |
| `ponte` | 10 | callout `bridge` (4), callout `english` (3), todo termo do glossário com frase de uso (3) |
| `precisao` | 10 | simplificação declarada (4), 5 ou mais referências (3), links da Epic com `application_version=5.8` (3) |
| `codigo` | 10 | trechos com notas em pelo menos metade (4), soluções com notas **ou** comentadas (4), código inicial sem comentário genérico (2) |
| `pratica` | 10 | exercício `cpp` com saída esperada (4), exercício que lê entrada com dois ou mais casos (3), dois tipos de exercício (3) |
| `unreal` | 10 | prática de campo na Unreal (5), cada uma com duas evidências observáveis (3), código no contexto da Unreal (2) |
| `dominio` | 10 | 8 questões (3), 4 formatos (2), 4 habilidades (2), questão aberta (1), cada conceito em duas questões de domínio (2) |
| `retencao` | 10 | 8 flashcards (3), todo conceito com flashcard (3), desafio aberto (2), três erros comuns (2) |

A rubrica mede o que o contrato do `CLAUDE.md` exige e o portão (`content.test.ts`) ainda não cobra. Ela **não** substitui o
portão (que continua sendo o mínimo para uma aula existir) e não vira teste obrigatório: reprovaria 30 aulas que o portão
aprova, e afrouxar ou endurecer o portão não estava no escopo.

### Defeitos da própria rubrica, achados ao conferir os resultados

A primeira execução deu média 77,6. Antes de aceitar os números, os achados mais frequentes foram conferidos contra as aulas:

1. **"Solução sem notas por linha" (31 aulas): falso.** As 69 soluções sem `notes` são comentadas linha a linha no próprio
   código, que é o que o contrato de comentários pede. O critério passou a aceitar notas **ou** ao menos três linhas comentadas.
2. **"Nenhum exercício com dois casos de teste" (20 aulas): falso.** A revisão 02 exige casos de teste de exercícios **com
   entrada variável**. O critério passou a cobrar só de quem lê a entrada padrão.
3. **"Comentário genérico" em `ue-blueprint-cpp-bridge`: falso.** Os `TODO 1…6` têm instrução específica e o enunciado os cita
   ("Resolva os seis `TODO`"), como o contrato permite. O critério passou a recusar só `TODO` sem instrução, frases genéricas e
   rótulo numerado que o enunciado não cita.

Cada correção tem um teste em `rubric.test.ts`. Os demais achados foram conferidos e são reais (abaixo).

## Resultado

38 aulas produzidas (de 198 no currículo): **média 82,6**, mínima 75, máxima 98.

| Área | Aulas | Média |
| --- | ---: | ---: |
| C++ Foundations (inclui a introdução Cerne 00) | 23 | 82,4 |
| Modern C++ Engineering | 10 | 79,0 |
| Unreal Engine Foundations | 3 | 97,7 |
| Graphics & Performance Engineering | 2 | 79,0 |

| Critério | Média | Aulas com nota máxima |
| --- | ---: | ---: |
| `progressao` | 9,9 | 34 |
| `verificacao` | 1,9 | 6 |
| `visual` | 8,0 | 0 |
| `ponte` | 4,6 | 8 |
| `precisao` | 10 | 38 |
| `codigo` | 9,8 | 36 |
| `pratica` | 9,9 | 37 |
| `unreal` | 8,4 | 8 |
| `dominio` | 10 | 38 |
| `retencao` | 10 | 38 |

### O padrão

A distribuição é bimodal: **8 aulas entre 95 e 98** (`cpp-build-pipeline`, `cpp-stack-heap-lifetime`, `cpp-types-memory`,
`cpp-pointers-references`, `cpp-classes-objects`, `ue-project-anatomy`, `ue-actors-components`, `ue-blueprint-cpp-bridge`) e
**30 entre 75 e 79**: a introdução Cerne 00, o resto de C++ Foundations, toda a Modern C++ e as duas de Performance. As 30 têm
as mesmas faltas, e nenhuma delas o portão cobra:

| Achado | Aulas | Por que importa |
| --- | ---: | --- |
| menos de 3 verificações rápidas dentro das seções | 32 | o princípio 5 ("uma página de aula nunca é só texto") e a progressão pedem verificação no meio da explicação; 101 dos 127 conceitos não têm nenhuma |
| sem callout `bridge` | 29 | o princípio 2 pede a ponte com TypeScript **e onde ela quebra**, no lugar marcado |
| sem callout `english` | 30 | o princípio 6 ensina vocabulário técnico de propósito |
| seção `unreal` sem código da Unreal | 30 | a direção da formação diz que toda aula aplica o conteúdo na engine; em `cpp-copy-move`, por exemplo, a seção é um parágrafo |
| sem atividade ligada | 38 | o bloco `activity` é da Fase 5: nenhuma aula escrita antes dela o usa, nem as que têm Workbench correspondente |
| ordem das seções fora da progressão | 4 | aprofundamentos intercalados; 1 ponto, pode ser intencional |
| trechos de código sem notas | 2 | `cpp-raii-ownership` e `cpp-copy-move`: 4 de 7 trechos sem notas |

A matriz de conceitos (`auditoria-2026-12-04.json`, campo `concepts` de cada aula) mostra também quatro conceitos sem
exercício de programação: `object-files` (`cpp-build-pipeline`), `ue-project-layout` e `ue-iteration-loop`
(`ue-project-anatomy`), `object-representation` (`cpp-types-memory`).

### Revisão feita nesta fase

- `cpp-build-pipeline`: o conceito `translation-unit` só tinha **uma** questão de domínio. Ganhou `m-header-error-repeats`
  (escolha, habilidade `investigate`): por que um erro num header aparece uma vez por translation unit. O fato é o que a própria
  aula ensina na verificação `check-count-tus`; o enunciado não repete nenhuma questão de compreensão. IDs existentes
  preservados; a avaliação de domínio passa de 9 para 10 questões.

## O que não foi feito

- **Revisão de mérito.** Nenhuma afirmação técnica foi reconferida contra as fontes nesta fase; a nota não diz nada sobre
  correção.
- **Reescrita das 30 aulas.** Acrescentar verificações rápidas (101 conceitos), pontes, vocabulário e código da Unreal é escrita
  pedagógica com fatos a conferir em fonte oficial, aula por aula. Feito às pressas, pioraria a formação; fica como o próximo
  trabalho editorial, na ordem da tabela acima. Um pacote do Content Manager não serve para isso: ele só produz aulas planejadas,
  não altera aulas escritas em TypeScript.

## Verificação

| Portão | Resultado (Windows x64, 2026-12-04) |
| --- | --- |
| `npm run typecheck` | sem erros |
| `npm test` | 83 arquivos aprovados, 6 pulados; 1924 testes aprovados, 577 pulados (inclui o portão de conteúdo com a questão nova) |
| `npm run build` | aprovado |
| `npm run verify:runtime` | 146 aprovados, 114 pulados (toolchains ausentes) — `cli/main.ts` mudou |
| `npm run verify:cpp -- -t "cpp-build-pipeline"` | não necessário: nenhum código de exercício mudou (só uma questão de escolha) |

## Pendências no macOS

- `npm test` e `npm run build` sobre o commit integrado.
