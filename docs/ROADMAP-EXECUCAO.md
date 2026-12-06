# Roadmap de execução — checkpoint

Arquivo de retomada. Atualizado a cada marco. Se a sessão for interrompida, comece pela **Próxima ação exata**.

## Estado

| Campo | Valor |
| --- | --- |
| Fase atual | Lotes editoriais 01 a 10 e etapas 08.1 e 08.2 integrados (38 das 38 aulas produzidas com revisão; mínima 97 na rubrica); sem tag `v1.0` |
| Branch atual | `main` |
| main | contém o lote editorial 10, o complemento de validação no editor, a correção sobre nós pure e os critérios da v1.0 |
| Plataforma-alvo | Windows 11 x64, e só ela (2026-12-05) |
| Validação técnica da v1.0 | 2026-12-06 em `ad1e865`: **8 de 8 portões PASS** (critério 1 atendido) após corrigir a corrida em `Container.remove()`; `verify:cpp` 256/256 (de `80ff08b`, reaproveitado); `content verify` coerente; critérios 4 e 5 abertos; tag não criada (`docs/release/v1.0/VALIDACAO-WINDOWS.md`) |
| Atualizado em | 2026-12-06 (horário local do Windows) |

## Fases

| Fase | Branch | Estado |
| --- | --- | --- |
| 1A, 1B, 1C, 2 | — | integradas na main |
| 3 Performance Lab | `feat/cerne-performance` | integrada na main (`c95ea4f`); Windows PASS |
| 4 Adaptive Learning 2.0 | `feat/cerne-adaptive-learning` | integrada na main (`40d21fb`); Windows PASS |
| 5 Content Manager | `feat/cerne-content-manager` | integrada na main (`2d6ac9f`, correção de fim de linha em `20a2004`); Windows PASS |
| 6 Unreal Bridge | `feat/cerne-unreal-bridge` | integrada na main (`a2666e6`); detecção, doctor, sonda, compilação, testes e trace PASS na UE 5.4.4 e 5.8.4 (ver "Fase 6 — bloqueios resolvidos") |
| 7 Revisão pedagógica | `feat/cerne-pedagogical-revision` | auditoria estrutural concluída; 38 de 38 aulas revisadas (lotes 01 a 10); revisão de mérito humana ou independente pendente |
| Correção | `fix/debugger-ctrl-c-windows` | integrada na main (`54f71d5`): Ctrl+C real no teste de encerramento do Debugger |
| Auditoria 1.0 | `audit/cerne-1.0` | concluída e integrada (`docs/auditoria-final/RELATORIO.md`); veredito na data: sem tag `v1.0` (Mac, `verify:cpp` e conteúdo); o Mac saiu dos critérios em 2026-12-05 |

## Fase 3 — concluído no Windows

- Sandbox e Debugger conferidos por `sandbox doctor` e `debug doctor`; nada reconstruído.
- Defeitos encontrados e corrigidos: `243f77d` (tar sem `mktemp`), `225f343` (layout LLP64), `828b43f` (Assembly do Clang no
  Windows), `02bcf4b` (Stride no MSVC), `9d24ec6` (inatividade do Debugger), `6514579` (Ctrl+C real no teste do Sandbox),
  `f0b4068` (registro da validação), `c901be6` (pasta temporária do benchmark).
- Terceira execução completa de `validate:platform` sobre `c901be6`, árvore limpa: os oito portões e a portabilidade PASS
  (`docs/fase-3/validacao-win32-x64.json`).
- Conferência manual 4.1–4.10: PASS no Windows; troca de backup e de resultado com o Mac BLOCKED na data (hoje fora de escopo).
- Investigação de colisões repetida no Ryzen (Clang, MSVC e Sandbox GCC), resultados em `docs/fase-3/resultados/`.
- Limitação registrada: a linha de cache não é detectada no Windows ("não informada").

## Fase 4 — concluído no Windows

- Modelo por conceito e competência, lacunas, retenção, sessões de estudo e página Aprendizado (`docs/fase-4/RELATORIO.md`).
- Investigações dos Workbenches viram tentativas de contexto `investigation`; ajuda em exercício (dica, solução) registrada sem
  criar registro de exercício. Backup v2 com migração do v1.
- typecheck, `npm test` (1867 aprovados), build e `verify:browser` (185/0) aprovados.

## Fase 5 — concluído no Windows

- Pacotes editoriais declarativos (`cerne-content-package` 1), validação, plano, import transacional com compilação real,
  `verify`, inventário e cobertura; bloco `activity` com "Voltar à aula" (`docs/fase-5/RELATORIO.md`).
- Import real isolado em worktree: duas reprovações restauradas (o portão achou defeitos de verdade) e uma aprovação.
- typecheck, `npm test` (1901 aprovados), build, `verify:runtime` (146/0) e `verify:browser` (185/0) aprovados; `content verify`
  coerente.

- Defeito achado depois da integração: `core.autocrlf=true` reescrevia `installed.ts` com CRLF e `content verify` reprovava;
  `.gitattributes` com `-text` para os arquivos conferidos byte a byte, teste com `git check-attr` (`20a2004`).

## Fase 6 — registro anterior à resolução dos bloqueios

- `cli/unreal` (detect, doctor, probe, build, test, trace) e os projetos `unreal/CerneBridge` e `unreal/CerneProbe`
  (`docs/fase-6/RELATORIO.md`).
- Sonda real aprovada: testes da engine no editor sem janela, trace, Insights sem janela (3863 timers exportados).
- Compilação BLOQUEADA: o UBT 5.4 só acha o Visual Studio pela API de Setup, e o registro de instâncias desta máquina não existe;
  reparar é ação do Visual Studio Installer (administrador, global), fora da autorização.

## Fase 6 — bloqueios resolvidos (2026-12-04)

- Registro do Visual Studio reparado e UE 5.8.4 instalada (`ambiente-windows/README.md`).
- Três defeitos da ponte achados com a 5.8 e corrigidos: pasta do .NET embutido (`DotNet/10.0/win-x64`), `uint32` nas flags de
  teste do `CerneBridge` e MSVC classificado pelo nome da pasta (o UBT usa a versão do `cl.exe`); mais o aviso que dizia a
  baseline "não instalada" com `--engine`.
- `unreal build`, `test` (5/5) e `trace` (6404 de 6404 eventos) PASS na 5.4.4 (MSVC 14.38) e na 5.8.4 (MSVC 14.50), com
  evidência em `docs/fase-6/evidencias/` (3 a 8).

## Fase 7 — auditoria concluída no Windows

- Rubrica estrutural de 100 pontos (`src/content/audit/rubric.ts`), `content audit`, auditoria e matriz de conceitos em
  `docs/fase-7/`. Três defeitos da própria rubrica achados ao conferir os resultados e corrigidos com teste.
- 8 aulas entre 95 e 98; 30 entre 75 e 79, com as mesmas faltas (verificações rápidas, `bridge`, `english`, código da Unreal).
- `cpp-build-pipeline` ganhou uma questão de domínio para `translation-unit` (tinha uma só).

## Auditoria final — concluída no Windows

- `validate:platform --only` (sete portões) sobre `7f230a0`: seis PASS; `verify:debugger` reprovou 1 de 303 testes.
- Causa: o teste de SIGINT/SIGTERM usava `kill()`, que no Windows é `TerminateProcess`, e virava corrida (2 de 3 reprovações na
  main e em `c95ea4f`; pré-existente). Corrigido com Ctrl+C real (`54f71d5`); `verify:debugger` completo: 302 aprovados, 2
  pulados, 0 reprovados.
- Evidência: `docs/auditoria-final/validacao-win32-x64-7f230a0.json`.

## Performance Lab no Windows com o VS 2026 (2026-12-04)

- `npm run verify:performance` sobre `fb6393f`, máquina ociosa: 84 de 84 PASS, nenhum pulado, 54,6 min. Cerne Native com
  MSVC 19.52 (toolset 14.52.37025) e clang 22.1.3; Sandbox com GCC e Clang.

## Etapa 8C — concluída no Windows (2026-12-04)

- `cerne-content-revision` 1: revisão declarativa de aulas em TypeScript, com `export`, conflito por hash, preservação,
  dry-run, compilação real, transação com restauração e `revert`. Especificação em `docs/editorial/REVISOES.md`; relatório e
  evidências em `docs/fase-8c/`.
- Demonstração isolada com `cpp-copy-move`; nenhuma aula do repositório foi revisada.
- Realce de sintaxe nas bancadas de rastreamento (`f769eb3`).

## Lote editorial 01 — integrado no Windows (2026-12-04)

- `cerne-intro-first-program`, `-types`, `-conditions` e `-loops` revisadas: 79 → 99, 98, 100 e 100.
- Três textos corrigidos na integração; preservação de progresso e passada em Chrome real aprovadas.
- Relatório e pendências em `docs/editorial/lote-01/`.

## Lote editorial 02 — integrado no Windows (2026-12-04)

- `cerne-intro-functions`, `-scope`, `-objects`, `-addresses` e `-files` revisadas: 79 → 100 nas cinco (rubrica estrutural).
- Oito correções de texto na integração; prática multiarquivo com MSVC e clang; preservação e navegador real aprovados.
- Observado no Debugger: depois do `for` de `condicoes-loops`, `hp` e `turn` apareciam também como "fora de escopo"
  (corrigido em seguida; seção abaixo).
- Relatório e pendências em `docs/editorial/lote-02/`.

## Debugger: identidade e escopo das variáveis — corrigido no Windows (2026-12-04)

- Causa: a chave de cada variável usava a distância até o bloco atual; passou a identificar o bloco da declaração.
- Também corrigidos: lista incompleta não declara saída de escopo; a comparação não atravessa uma chamada vista terminar;
  o texto de "fora de escopo" distingue `static` e referência.
- `typecheck`, `npm test`, `verify:debugger` (319, 2 pulados), `build` e interface real aprovados.
- A imagem do debugger mudou: rodar `node cli/cerne.mjs debug build` e reiniciar o `npm run workbench`.
- Limitações (static de bloco no clang, entre outras) em `docs/debugger-identidade/RELATORIO.md`.

## Lote editorial 03 — integrado no Windows (2026-12-04)

- `cpp-build-pipeline`, `-types-memory`, `-stack-heap-lifetime`, `-pointers-references` e `-classes-objects` revisadas:
  95 → 100, 97 → 99, 95 → 100, 97 → 99 e 98 → 100 (rubrica estrutural).
- Correções técnicas e de coerência na integração; prática multiarquivo com MSVC e Clang, preservação de progresso e
  navegador real aprovados.
- Relatório e pendências em `docs/editorial/lote-03/`.

## Lote editorial 04 — integrado no Windows (2026-12-04)

- `cpp-functions-overloading`, `-const-correctness`, `-raii-ownership`, `-copy-move` e `-smart-pointers` revisadas:
  79 → 100, 79 → 100, 75 → 100, 75 → 100 e 79 → 100 (rubrica estrutural).
- Correções técnicas e de coerência na integração; prática de `inline` em duas TUs com MSVC e Clang, preservação de
  progresso, navegador e Debugger reais aprovados.
- Relatório e pendências em `docs/editorial/lote-04/`.

## Lote editorial 05 — integrado no Windows (2026-12-04)

- `cpp-polymorphism-deep`, `-stl-containers`, `-undefined-behavior` e `-debugging-native` revisadas: 79 → 100 nas quatro
  (rubrica estrutural; média das 38 aulas 90,8 → 93,1).
- Correções técnicas e de coerência na integração, com fontes reabertas; cura com UBSan, regressão com GDB real,
  preservação de progresso e navegador aprovados. Nenhum benchmark executado.
- Relatório e pendências em `docs/editorial/lote-05/`.

## Lote editorial 06 — integrado no Windows (2026-12-04)

- `cpp-templates`, `-lambdas-callables`, `-value-categories` e `-error-handling` revisadas: 79 → 100 nas quatro
  (rubrica estrutural; média das 38 aulas 93,1 → 95,3).
- Uma revisão recusada pelo `validate` como veio (cobertura de compreensão) e corrigida; fontes reabertas, headers da
  Unreal 5.8.4 lidos, instanciação explícita com MSVC e Clang, preservação de progresso, navegador e Debugger aprovados.
  Nenhum benchmark executado.
- Pendência de cobertura: `cpp-lambdas-callables-c1` tem só 2 questões de domínio.
- Relatório e pendências em `docs/editorial/lote-06/`.

## Lote editorial 07 — integrado no Windows (2026-12-04)

- `cpp-generic-design`, `-metaprogramming` e `-memory-layout` revisadas: 79 → 100 nas três (rubrica estrutural; média das
  38 aulas 95,3 → 96,9).
- Revisão integral: 30 das 38 aulas.
- Correções na integração (SFINAE que a saída não demonstrava, etiquetas forçadas, definição de false sharing); práticas
  com MSVC e Clang, preservação de progresso e navegador aprovados. Nenhum benchmark executado.
- Pendência das 10 aulas de Modern C++: a resposta modelo da questão aberta de domínio aparece no texto da aula.
- Relatório e pendências em `docs/editorial/lote-07/`.

## Lote editorial 08 — integrado no Windows (2026-12-04)

- `cpp-allocators`, `-data-oriented` e `-concurrency` revisadas: 79 → 100 nas três (rubrica estrutural; média das 38 aulas
  96,9 → 98,6).
- Revisão integral: 33 das 38 aulas.
- Correções na integração (jthread sem handler, caso de teste que faltava na compactação, entre outras); práticas com MSVC
  e Clang contra oráculos independentes, preservação de progresso e navegador aprovados. Nenhum benchmark executado.
- As três aulas não exibem mais a resposta modelo da questão aberta; as outras 7 de Modern C++ ainda exibem.
- Relatório e pendências em `docs/editorial/lote-08/`.

## Etapa 08.1 — integridade das avaliações de Modern C++, no Windows (2026-12-05)

- As 10 aulas de Modern C++ em release 1.1.0: 60 exposições de resposta (32 literais, 28 quase literais) retiradas do que se
  vê antes da avaliação; 9 modelos completados para cobrir a própria rubrica. Enunciados, respostas e rubricas não mudaram.
- Progresso preservado no Chrome (156 verificações); nenhuma evidência reabriu. Revisão assistida por IA, sem revisão humana.
- Relatório, evidências e varredura em `docs/editorial/integridade-avaliacoes/`.

## Etapa 08.2 — integridade das avaliações das demais aulas, no Windows (2026-12-05)

- As 28 aulas fora de Modern C++ lidas por inteiro (246 questões de domínio): 155 coincidências (34 altas, 30 médias, 91
  baixas).
- 21 aulas em release 1.1.0; 30 ocorrências altas e médias corrigidas ou corrigidas em parte, 12 mantidas com
  justificativa; 16 modelos completados ou corrigidos. 25 arquivos de laboratório e figura editados direto no código.
- Progresso preservado no Chrome; nenhuma evidência reabriu. Revisão assistida por IA, sem revisão humana.
- Relatório e inventário em `docs/editorial/integridade-avaliacoes-restantes/`.
- Antes da integração: corrigida a perda de tentativas ao recarregar ou fechar logo depois de concluir uma avaliação
  (`33f78eb`, defeito anterior à etapa), com testes de regressão em `src/storage/persistence.test.ts`.
- As 25 edições de laboratório e figura são reversíveis pelo Git, não pelo `content revert`.

## Lote editorial 09 — integrado no Windows (2026-12-05)

- `perf-frame-anatomy` e `perf-methodology` revisadas: 79 → 100 nas duas (rubrica estrutural; média das 38 aulas
  98,6 → 99,7).
- Revisão integral: 35 das 38 aulas.
- Correções na integração (taxa agregada cobrada sem ser ensinada, caso de teste que faltava no quantil, entre outras);
  práticas com MSVC e Clang contra oráculos independentes, preservação de progresso e navegador aprovados. Nenhum
  benchmark executado.
- Praticada reabre nas duas pelo exercício novo. Os laboratórios e a figura (`2f03e76`) são reversíveis pelo Git.
- Residuais: `m-predict-3` (contrato de `ex-quantile`), `ex-1` de metodologia com os dados de `m-lines` e
  `perf-methodology-c1` sem exercício de programação.
- Relatório e pendências em `docs/editorial/lote-09/`.

## Lote editorial 10 — integrado no Windows (2026-12-05)

- `ue-project-anatomy`, `ue-actors-components` e `ue-blueprint-cpp-bridge` revisadas, com as revisões escritas localmente
  por IA: rubrica 98 → 98, 97 → 97 e 98 → 97 (média das 38 aulas 99,7; mínima 97).
- Revisão integral: 38 das 38 aulas produzidas.
- Validação com UBT, UHT e testes no editor sem janela (UE 5.8.4), complementada em `fix/cerne-unreal-validation-final` com
  Live Coding, reinstancing, PIE, Blueprint e rename com Core Redirect no editor (`docs/editorial/lote-10/unreal/EDITOR.md`).
- `m-review-pickup` afirmava que um `new UStaticMeshComponent()` compila; não compila, e foi corrigido.
- Praticada e estudada reabrem nas três. Nenhum laboratório, figura ou infraestrutura foi editado.
- Residuais: `m-wrong-target`, `m-needs-tick`, `m-isvalid`, `m-ctor-count` (médias), `e-build-cs` próximo de
  `m-review-build-cs`.
- A ponte está na release 1.1.0: a frequência de avaliação de um nó pure passou a ser explicada pelos nós que consomem o
  valor e por quantas vezes rodam (código da 5.8.4 lido; laboratório corrigido em `4cbb290`). Revisão editorial encerrada.
- Relatório e pendências em `docs/editorial/lote-10/`.

## Defeitos de avaliação que exigem mudar a questão (registrados na etapa 08.2)

- `m-classify-c2065`, `m-order` de copy-move e de intro-files, compreensão `q4` de intro-files, `m-lines` de
  debugging-native e de intro-types, `m-explain-scope-exit`, `m-order-virtual-delete`, `task-console`, dica de `ex-2` de
  intro-loops. Detalhes no relatório da etapa 08.2.

## Pendências editoriais (registradas na etapa 08.1, sem alteração)

- **Exercícios que passam sem utilizar a técnica solicitada** (a verificação só compara stdout e código de saída):
  `ex-constrained-score`, `ex-dependent-branch`, `ex-line-intervals`, `ex-frame-batch`, `ex-compact-identity`,
  `ex-joined-proposals`, `ex-1` de `cpp-concurrency`, `ex-forward-three-overloads`, `ex-purchase-optional`; do lote 05,
  `ex-regression-hit` (saída constante). Não prometer verificar técnica por stdout.
- **Falta de exercício de programação para `cpp-data-oriented-c2`** (bytes úteis e linhas tocadas).
- **Cobertura de domínio de `cpp-lambdas-callables-c1`:** só 2 questões.
- **Exercícios suscetíveis a comportamento indefinido que aparentam produzir a saída correta:** `ex-stored-damage`
  (capturar por referência o parâmetro local).
- O desafio de investigação repete o enunciado de `m-open` nas 10 aulas de Modern C++.
- **Exposições fora de Modern C++:** tratadas na etapa 08.2. Mantidas dentro do escopo da 08.1: `m-debug` de
  `cpp-generic-design` e de `cpp-concurrency`.

## Critérios de aprovação da v1.0

**Windows 11 x64 é a única plataforma-alvo.** Não há gate no macOS nem em outro sistema, e não se executam testes
multiplataforma. A compatibilidade que já existe fica no código, sem investimento em mantê-la ou testá-la. Os containers
Linux do Sandbox, do Debugger e do Performance Lab fazem parte da experiência no Windows e continuam nos portões.

Prioridades, nesta plataforma: estabilidade, desempenho e experiência de aprendizagem. Não há limiar numérico definido
para desempenho nem para experiência de aprendizagem; nenhum é critério enquanto não for definido.

Todos sobre a `main` com árvore limpa, no Windows 11 x64; BLOCKED não vale como PASS:

1. `npm run validate:platform` completo, com os oito portões PASS (`typecheck`, `test`, `verify:runtime`, `verify:sandbox`,
   `verify:debugger`, `verify:performance`, `verify:browser`, `build`). A linha `portabilidade`, que só relê resultados de
   outra plataforma já gravados, não é critério.
2. `npm run verify:cpp` inteiro, em lotes.
3. `node cli/cerne.mjs content verify` coerente.
4. Decisão registrada sobre as "Pendências editoriais", os defeitos de avaliação e os residuais dos lotes.
5. Revisão de mérito humana ou independente.

A tag `v1.0` só é criada com 1 a 5 atendidos.

## Validação técnica da v1.0 no Windows (2026-12-05/06)

Relatório: `docs/release/v1.0/VALIDACAO-WINDOWS.md`; evidências em `docs/release/v1.0/evidencias/`.

- **Primeira rodada (`80ff08b`):** sete portões PASS; `verify:debugger` FAIL intermitente (6 de 345, todos na asserção de
  limpeza de containers de `cli/debugger.verify.test.ts:84`).
- **Causa:** `Container.remove()` tratava "removal already in progress" como removido e voltava antes de o daemon destruir o
  container (medido com `docker events`: retorno do `rm` antes do `destroy` em 67 de 150 ciclos sob carga, mediana −13 ms);
  segundo defeito: uma segunda chamada simultânea de `remove()` voltava na hora. A asserção original **não foi reproduzida**;
  a causa é inferência sustentada pela medição, não captura da falha.
- **Correção (`ad1e865`):** `remove()` compartilha uma promessa e, em "already in progress", espera `docker container
  inspect` até o container sumir, limitada por `CLEANUP_TIMEOUT_MS`; falha do Docker não é tratada como ausência.
  15 testes unitários com Docker falso (antes: 9 reprovados; depois: 15 aprovados) e 1 teste em Docker real.
  Asserção, timeouts, thresholds e critérios intactos.
- **Rodada final (`ad1e865`):** `verify:sandbox` 69/69, `verify:debugger` 343 (2 ignorados), `verify:performance` 84/84 e,
  uma única vez, `validate:platform` completo: **oito portões PASS**, árvore limpa. **Critério 1 atendido.**
- `verify:cpp` 256/256 em `80ff08b`, não repetido: o diff até `ad1e865` só toca `cli/sandbox/*` e seu teste, nenhuma aula,
  exercício ou o mecanismo de verificação. Critério 2 atendido. `content verify` repetido: coerente (critério 3).
- Tag `v1.0` não criada.

## Próxima ação exata

1. Critério 4: decidir e registrar as "Pendências editoriais", os defeitos de avaliação e os residuais dos lotes.
2. Critério 5: revisão de mérito humana ou independente das aulas produzidas.
3. Com 1 a 5 atendidos (e `verify:cpp` refeito se aulas, exercícios ou o mecanismo mudarem), criar a tag `v1.0`.

Não há mais lote de revisão das aulas existentes. As 160 aulas planejadas não foram iniciadas.

## Pendências Unreal

- Lote 10: não executada a mudança de layout com reinstancing desativado; não testado remover um Core Redirect depois de
  salvar todos os assets; não investigados o timer preso ao corpo antigo em PIE reinstanciado, a violação de acesso em
  `UnrealEditor-Water.dll` e as duas quedas por combinação de plugins no projeto descartável.

## Fora de escopo: macOS

Encerrado em 2026-12-05 por decisão do aluno. As pendências acumuladas (validação das fases 3 a 7, backup e resultados
entre máquinas, Sandbox e Debugger em linux/arm64, testes, build e navegador dos lotes, ponte Unreal para o Mac) **não
serão executadas**. A lista que estava aqui continua no histórico do Git deste arquivo (até `80fffd4`). O que nunca foi
conferido no Mac continua não conferido: nada disso vira PASS.

## Decisões

- O teste do tar não pressupõe bits POSIX no NTFS: no Windows o modo é conferido pela listagem do tar, que lê o cabeçalho.
- A previsão de layout é calculada para o alvo do relatório (`dataModelOf`), não para a máquina que mostra a página.
- No MSVC, um experimento cujas variantes **todas** pedem vetorização desligada começa com ela ligada (visível, reversível);
  quando só algumas pedem, a recusa é o conteúdo e continua.
- A inatividade do Debugger começa quando a sessão fica pronta; a duração máxima conta desde o pedido.
- A linha de cache no Windows fica "não informada" em vez de uma nova detecção: só aparece na tela, e mudar `cli/bench` pediria
  repetir `verify:performance`.
- Integração provisória da Fase 3 com as pendências do Mac documentadas, conforme a autorização daquela execução.
- 2026-12-05: Windows 11 x64 como única plataforma-alvo; gates e pendências do macOS encerrados como fora de escopo. Vale
  sobre as menções ao Mac nos relatórios anteriores, que ficam como registro.
