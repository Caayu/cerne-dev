# Lote editorial 09 — anatomia de um frame e metodologia de benchmarking (integrado em 2026-12-05)

Duas revisões `cerne-content-revision` 1, release 1.0.0, escritas pelo ChatGPT sobre a `main` `b71890e`. Nenhum
`lesson.ts` foi reescrito, nenhum id mudou, nenhum starter, requisito ou caso de teste antigo mudou e nenhuma tentativa
histórica foi recalculada. Documentos do lote: `LEIA-ME.md`, `FONTES-E-REVISAO.md`, `VALIDACAO-LOCAL.txt` (a
verificação do autor, não a da Cerne) e `AJUSTES-LABS.md`. ZIP original preservado em Downloads, SHA-256
`03531a931f93e25250b6cc30d5d33ec1beeff64faf395c6dadb1b360633cc34f`.

As duas passaram em `validate` e em `import --dry-run --sandbox` como vieram, antes de qualquer instalação. As correções
abaixo foram feitas sobre cópias dos JSONs, que passaram de novo. Nenhum hash foi calculado à mão. A revisão de
metodologia foi instalada, retirada com `content revert` e instalada de novo por um achado das práticas;
`history.json` registra a volta. O JSON instalado é o corrigido: uma release nova precisa partir dele, e não do ZIP.

## Por aula

A nota estrutural não mede precisão técnica nem qualidade pedagógica.

| Aula | Rubrica antes → depois | Compreensão c1 / c2 / c3 | Domínio c1 / c2 / c3 | Questões de domínio | Novo | O que reabre |
| --- | --- | --- | --- | --- | --- | --- |
| `perf-frame-anatomy` | 79 → 100 | 2 / 2 / 2 | 5 / 3 / 5 | 10 | `ex-dependent-frame-budget`, três verificações, duas abertas | praticada |
| `perf-methodology` | 79 → 100 | 2 / 3 / 1 | 5 / 5 / 5 | 10 | `ex-run-quantile-budget`, três verificações, duas abertas | praticada |

Exercícios por conceito: anatomia 3 / 3 / 3; metodologia 0 / 4 / 1 (**`perf-methodology-c1`, hipótese e controle, não
tem exercício de programação**). Cobertura geral (`content coverage`): 38 de 198 aulas produzidas, 127 conceitos, 14 com
lacunas.

Média das 38 aulas: 98,6 → 99,7; mínima 79 → 97; máxima 100 (`auditoria.md`). **35 das 38 aulas têm revisão.**

## Laboratórios e figura (commit separado, `2f03e76`)

Conforme `AJUSTES-LABS.md`: caso "Gargalo ideal" (11, 5 e 8 ms), casos "Mediana ímpar" e "P95 nearest-rank" e a figura da
metodologia. A reescrita opcional do último passo de "Redução de tempo" não foi aplicada. **Essas edições são reversíveis
pelo Git, não pelo `content revert`**: reverter só a revisão deixaria o laboratório com os dados novos.

## Correções feitas na integração

| Aula | Problema | Correção |
| --- | --- | --- |
| anatomia | taxa agregada era cobrada (`check-l09-budget`, `m-l09-frame-distribution`) e não era ensinada na aula | o modelo mental ensina intervalos / segundos totais, e que não é a média de 1000/duração |
| anatomia | frase sobre "orçamento de renderização de 14 ms … trabalho de CPU adicional" confusa e errada na leitura natural | reescrita: custo de GPU de 14 ms deixa 2,67 ms de folga da GPU, que não é orçamento de CPU nem latência |
| anatomia | "distribuição" por passes confundia com distribuição estatística; "registre" em minúscula | "divisão hipotética por passes"; capitalização |
| anatomia | `stat unit` sem dizer que os números são suavizados e que há esperas descontadas | parágrafo: média móvel por padrão, `stat raw`, Game e Draw descontam esperas reconhecidas (5.8.4) |
| anatomia | texto da atividade de jobs e nota de "Gargalo ideal" imprecisos | reescritos; a bancada é um modelo, não uma medição |
| anatomia | enunciado de `m-l09-serial-dependencies` (nova) não dizia o instante pedido | "em que instante, no modelo ideal, o consumidor pode começar" |
| metodologia | legenda da figura de quantis citava P50 e a figura não o mostrava | passo `P50 nearest-rank` |
| metodologia | nada impedia anotar valores de `stat unit` como amostras brutas | frase na seção Unreal |
| metodologia | posição por piso ou arredondada passava nos 6 casos de `ex-run-quantile-budget` | sétimo caso "Teto da posição" (exercício novo; nenhum contrato antigo mudou) |
| as duas | expansão da macro de trace sem fonte | registrada como lida no header instalado, e que o fragmento não foi compilado |

## Integridade das avaliações (etapa 08.2)

Conferido contra `docs/editorial/integridade-avaliacoes-restantes/`. As respostas modelo de `m-open` das duas aulas não
aparecem frase a frase no material das duas aulas (comparação automática, 0 de 7 em cada uma).

| Ocorrência | Situação |
| --- | --- |
| anatomia `m-open` (alta) | exemplo de investigação, prática e seção Unreal passaram a outro cenário; o diagnóstico de GPU continua ensinado |
| anatomia `m-multi` ("FPS cost") | corrigido para tempo de frame, mesma alternativa correta |
| metodologia `m-open` (alta) | problema e prática mudaram de cenário; o modelo agora formula hipótese, orçamento e cobre a rubrica |
| metodologia `m-lines` (média) | dados da aula, figura e laboratório trocados; o enunciado ganhou uma clarificação (preservar a ordem recebida na linha 1; marcar o cálculo prematuro). Código e linha correta `[2]` iguais |
| metodologia `m-multi` (média) | distribuição explicada por dependência entre repetições; feedbacks específicos |

Residuais, mantidos porque corrigir exigiria mudar contratos antigos ou criar item novo:

- `m-predict-3`: o requisito de `ex-quantile` continua dando o índice 8 de P90 com N = 10.
- `ex-1` de metodologia continua usando os dados de `m-lines` (30, 8, 14, 10, 12) e o starter é o próprio defeito.
- Anatomia: a compreensão `q3` (CPU 8, GPU 24) segue próxima de `m-open`; `m-lines` tem uma única linha candidata, e o
  simulador de orçamento abre com os valores dela (6, 4, 14).
- `m-choice` e `m-order` continuam fracas nas duas.
- As justificativas das alternativas de compreensão seguem genéricas em boa parte ("não corresponde à regra
  demonstrada").

Nenhum conhecimento necessário para resolver as avaliações foi retirado.

## Revisão técnica

Fontes reabertas por um agente de leitura: sincronização de baixa latência, `FStatUnitData` (5.8), referência do Unreal
Insights, renderização em thread separada, Unreal Insights, Lumen, NIST (percentis), página da Microsoft sobre D3D12 e
`std::sort`; o guia e o random interleaving do Google Benchmark e a página da GPUOpen carregaram depois, por `curl`.

- A referência do Insights confirma o canal `cpu` e o header, e **não cita** `TRACE_CPUPROFILER_EVENT_SCOPE`.
- A página do NIST descreve convenções R6/R7/R8, **não** o nearest-rank; o `ceil(p × N)` da aula é a convenção declarada
  pela própria aula.
- Warm-up vem desligado por padrão no Google Benchmark; intercalar variantes reduz a variância entre execuções.

Headers e código da Unreal 5.8.4 instalada (leitura; **nada foi compilado com o UBT**):
`ProfilingDebugging/CpuProfilerTrace.h` linha 453 define `TRACE_CPUPROFILER_EVENT_SCOPE(Name)`, que converte o nome em
texto; `CPUPROFILERTRACE_ENABLED` exige `UE_TRACE_ENABLED` e não-Shipping, e fora disso a macro é vazia.
`FStatUnitData` filtra com 0,9 / 0,1 (`UnrealClient.cpp`); o tempo de Game desconta esperas; o de render desconta o tempo
ocioso. Os fragmentos continuam ilustrativos.

Atividades conferidas no código: `rendering/frame-budget` (custos hipotéticos), `concorrencia/jobs` e
`benchmark/controle-aa`. O texto da investigação A/A chama o erro A/A de limite do que a bancada distingue, com a nota de
que vale só para aquela execução; é anterior ao lote e não mudou.

É revisão assistida por IA, não revisão independente.

## Práticas (`praticas.txt`)

MSVC 19.52 e Clang 22.1.3 (VS 2026) e MSVC 14.38 e Clang 19.1.5 (VS 2022), x64, Windows, `/W4 /WX` e
`-Wall -Wextra -Werror`. Zero falhas nos quatro.

- Os 6 exemplos e os 6 casos de laboratório imprimem o esperado; as 8 soluções passam em todos os casos; nenhum starter
  passa em todos (o de `ex-quantile` passa em 1 de 3, anterior ao lote).
- `ex-dependent-frame-budget`: 414 entradas iguais a um oráculo independente (caminho crítico por relaxação do maior
  caminho e busca do orçamento em `BigInt`), com ramos seriais e paralelos, limite por CPU e por GPU, empate, tempos zero
  e margem negativa; 7 entradas inválidas recusadas; 11 soluções erradas reprovadas.
- `ex-run-quantile-budget`: 534 entradas iguais a um oráculo por contagem, sem ordenação, com P1, P50, P99, P100,
  tamanhos par e ímpar, repetidos, igualdade ao orçamento e entradas fora de ordem; contagem de atrasos e soma
  conferidas; 10 inválidas recusadas; 9 soluções erradas reprovadas.

**O que a saída não prova:**

- `ex-dependent-frame-budget`: sem validar o domínio, ou com `int` no lugar de `long long`, passa em tudo.
- `ex-run-quantile-budget`: ordenar a coleta original sem cópia, não validar o domínio ou somar em `int` passa em tudo;
  o teto em ponto flutuante passa nos 7 casos públicos e diverge em 2 das 534 entradas.

O importador repetiu soluções, starters e exemplos novos ou alterados no Sandbox (g++ 13.3). Os dois exercícios novos
foram compilados pela interface (Compiler Explorer): starter reprovado, solução aprovada.

## Medições

Nenhum benchmark foi executado, nem a investigação A/A, e nenhum número de desempenho foi acrescentado. Os tempos das
aulas, dos laboratórios e dos exercícios são modelos hipotéticos.

## Navegador (`preservacao.txt`)

Chrome 158 instalado nesta máquina, headless, por DevTools Protocol, com **perfil temporário** (não o do usuário):

- As duas aulas em 1440, 1280 e 390 px: 11 figuras e 4 editores em cada, sem rolagem horizontal da página e, no
  desktop, nenhum bloco de código com rolagem própria. No celular os blocos largos rolam por dentro. Capturas conferidas
  por amostragem.
- Os 6 casos de laboratório percorridos (passos, setas do teclado e saída) e a figura nova da metodologia.
- As 6 verificações rápidas respondidas pela interface; persistem após recarregar.
- As 3 atividades abrem e voltam à seção de origem (`#model`, `#dependencies`, `#reporting`).
- Avaliação de domínio das duas aulas respondida pela interface, com `Page.reload` imediatamente após "Concluir
  correção", sem pausa: 10 de 10 tentativas gravadas em cada uma.
- Nenhum erro de página.

## Preservação de progresso

Progresso semeado na build da `main` antiga e build nova servida na mesma origem: tentativas (12), cartões (6), rascunhos,
notas, favoritos, marcos e entrevista idênticos; as tentativas anteriores continuam iguais ao fim. Os rascunhos antigos
aparecem nos editores. Estudada, compreendida (as 6 respostas continuam contando) e dominada não mudam de critério;
**praticada reabre** nas duas pelo exercício novo (3 de 4). Os flashcards foram reescritos com a agenda mantida, e várias
etiquetas de conceito mudaram; a agenda adaptativa, recalculada, passa a usá-las e não foi testada à parte.

Parte do progresso semeado foi gravada direto no IndexedDB (exercícios, práticas, domínio anterior, cartões e notas); as
respostas de compreensão e os rascunhos foram feitos pela interface antiga.

## Gates

- `content verify`: 0 pacotes e 35 revisões, coerentes.
- `content audit`: `auditoria.json` e `auditoria.md`.
- `verify:cpp` filtrado às duas aulas: 16 testes aprovados.
- `typecheck` e `build` aprovados (o aviso de chunk acima de 500 kB continua).
- `npm test`: 2014 aprovados, 678 pulados, nenhuma falha.

Nenhuma infraestrutura foi modificada.

## Limitações e pendências

- Revisão de mérito independente.
- Fragmentos e práticas de campo da Unreal **não compilados nem executados**.
- Os residuais de avaliação acima pedem questões ou exercícios substitutos.
- `perf-methodology-c1` sem exercício de programação.
- A confirmação de gravação pela tela de resultado, outros navegadores e Mac continuam pendentes desde a etapa 08.2.
- Validação no Mac, junto das pendências acumuladas do roadmap.
