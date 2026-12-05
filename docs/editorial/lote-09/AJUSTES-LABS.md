# Sincronização dos dados didáticos — integração do lote 09

A revisão declarativa preserva os `keep` e `labId`, mas não edita os dados dos laboratórios ou os componentes de figuras. Para que o ensino não repita o caso de domínio antigo, são necessários ajustes pontuais nos dados abaixo, **na mesma branch**, em commit separado e reversíveis por Git (não por `content revert`). Não alterar `lesson.ts`, ids, componentes compartilhados, estrutura de modelos ou contratos de avaliação. Se o código atual divergir do observado em b71890e, reconciliar antes de aplicar.

## Anatomia de um frame

`src/labs/perf-frame-anatomy-trace/sim.ts`: no caso `Gargalo ideal` (somente esse caso), copiar o `code` do bloco de mesmo título da seção `cpp` do JSON `perf-frame-anatomy-revisao.cerne-revision.json`. Saída `11\n`. Passos:

- `11,5,8 ms` — Estágios hipotéticos.
- `max(11,5,8)=11` — Regime ideal sobreposto.
- `11 ms` — Não equivale à latência ponta a ponta.

A figura original é de orçamento em microssegundos e não muda. Os outros dois casos permanecem.

## Metodologia

`src/labs/perf-methodology-trace/sim.ts`: atualizar os dois casos:

- `Mediana ímpar`: copiar `code` da seção `model`, bloco de mesmo título. Saída `13\n`. Passos: `27,6,19,11,13` — Cinco amostras em ms; `6,11,13,19,27` — Ordenação crescente; `13` — Posição central.
- `P95 nearest-rank`: copiar `code` da seção `cpp`, bloco de mesmo título. Saída `27\n`. Manter os dois primeiros passos (`n=5`, `rank=ceil(4.75)=5`); último `27` — P95 é máximo neste conjunto.
- `Redução de tempo`: não alterar código ou resultado. O último texto pode ser reescrito como `25%` — Razão entre a redução e a duração de referência; para converter para taxa, use o inverso da duração. A regra ensinada é necessária; não é preciso esconder o cálculo.

`src/content/lessons/perf-methodology/figures.tsx`: `LessonFigure`, `TraceFigure` mantém título `Mediana ímpar` e usa os mesmos três passos do caso atualizado.

Validar o conteúdo e a saída do laboratório real para os três casos alterados, incluindo legendas e passos. Os programas completos correspondentes já foram compilados localmente em GCC e Clang, mas os arquivos TS do repositório não foram alterados nesta entrega. Conferir se metadados dos labs citam números antigos; mudar apenas se comprovadamente necessário. Não mudar respostas ou rascunhos existentes. A reversão só da revisão declarativa deixa o laboratório novo; registrar esse acoplamento no relatório e reverter por Git se necessário.
