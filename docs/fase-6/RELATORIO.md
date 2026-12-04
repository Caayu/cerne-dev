# Fase 6 — Unreal Bridge

**Estado:** implementada e verificada no Windows x64 até onde esta máquina permite. **Compilação do módulo, testes do módulo e
trace do módulo: BLOQUEADO** (o UnrealBuildTool não enxerga nenhum Visual Studio; ver abaixo). Automação, trace e Unreal
Insights: **verificados de verdade** pela sonda, com testes da própria engine. Baseline 5.8: **BLOQUEADO** (não instalada; a
engine desta máquina é a 5.4.4). Integração na main por aprovação provisória, com os bloqueios documentados.

Branch `feat/cerne-unreal-bridge`, criada da main em `20a2004` (Fase 5 e a correção de fim de linha integradas).

## O que existe

| Peça | Onde | Papel |
| --- | --- | --- |
| Detecção | `cli/unreal/detect.ts` | registro (`reg.exe query`, só leitura), lista do Epic Games Launcher, pasta `Epic Games\UE_*` e `--engine`; cada candidata conferida por `Build.version` e pelos binários |
| Toolchain | `cli/unreal/toolchain.ts` | MSVC e Windows SDK classificados pelas regras que a própria engine publica em `Windows_SDK.json`; distingue instalação em disco de instalação **registrada** na API de Setup |
| Projeto isolado | `cli/unreal/workspace.ts` + `unreal/` | o modelo do repositório é copiado para `%LOCALAPPDATA%\Cerne\unreal\<versão>\<projeto>` com marcador; pasta existente sem marcador nunca é tocada |
| Execução | `cli/unreal/run.ts` | UnrealBuildTool (pelo .NET da engine, como o `Build.bat`), UnrealEditor-Cmd e UnrealInsights sem shell, com tempo-limite, cancelamento e log em disco |
| Leitura | `cli/unreal/report.ts` | log do UBT (diagnósticos MSVC, bloqueio do ambiente), `index.json` da automação, CSV do Insights; saneamento de caminhos antes de virar evidência |
| CLI | `cli/unreal/command.ts` | `unreal detect`, `doctor`, `probe`, `build`, `test`, `trace` |
| Projeto educacional | `unreal/CerneBridge` | módulo `CerneBridge`: matemática de cone de visão e lado (dot/cross), `UCernePerceptionComponent`, `UCerneGuardBrainComponent` (Patrol → Chase → Investigate), `ACerneGuard` com os dois como subobjetos padrão, escopo de trace `CerneGuard_Think`, cinco testes de automação `Cerne.Bridge.*` |
| Sonda | `unreal/CerneProbe` | projeto só de conteúdo, sem módulo: verifica a cadeia de ferramentas sem depender do compilador |

### Decisões

- **Nada é instalado, baixado nem reparado.** A ponte só lê o que existe. Projetos pessoais não são abertos: o editor só
  recebe projetos da pasta da Cerne, criados com marcador.
- **Execução explícita.** `probe`, `build`, `test` e `trace` exigem `--trust-host-code`: rodam o editor e o compilador da
  máquina, sem isolamento (a mesma regra do Cerne Native).
- **Linha de comando crua.** A engine lê `-Opcao="valor"` do texto cru (`FParse::Value`, conferido no código-fonte 5.4); a
  citação padrão do Node (`"-Opcao=\"valor\""`) quebraria o valor. Os argumentos são citados pela ponte, que recusa aspas
  vindas de fora, e passados com `windowsVerbatimArguments`.
- **Testes como contrato.** O relatório da automação precisa listar **todos** os testes pedidos em `Success`; um teste que não
  rodou é reprovação. No trace, o Insights precisa contar exatamente 6404 eventos `CerneGuard_Think` (4 chamadas em
  `Npc.Flow` e 64 × 100 em `Npc.Crowd`): a contagem é determinística; os tempos da mesma linha são registrados, não
  comparados.
- **Bloqueio do ambiente não é erro do código.** Quando o UBT diz que não há Visual C++, o resultado é BLOQUEADO (código 3),
  com a mensagem original, e não "compilação reprovada".
- **Evidência sem dados pessoais.** Caminhos da máquina viram `<PROJETO>`, `<ENGINE>`, `<HOME>`, `<LOCALAPPDATA>`; o bloco
  `devices` do relatório da automação (nome da máquina, GPU, CPU) não é copiado.

## Verificação

### Testes automatizados

| Portão | Resultado (Windows x64, 2026-12-04) |
| --- | --- |
| `npx vitest run cli/unreal.test.ts` | 16 testes aprovados (detecção, escolha da engine, regras de toolchain, log do UBT, bloqueio do ambiente com a saída real, `index.json`, CSV do Insights, saneamento, citação de argumentos, projeto isolado e recusa de pasta sem marcador) |
| `npm run typecheck` | sem erros |
| `npm test` | 82 arquivos aprovados, 6 pulados; 1918 testes aprovados, 577 pulados |
| `npm run build` | aprovado |
| `npm run verify:runtime` | 146 aprovados, 114 pulados (toolchains ausentes) — `cli/main.ts` mudou |

### Execuções reais (`evidencias/`)

| Comando | Resultado | Evidência |
| --- | --- | --- |
| `unreal detect` | UE 5.4.4 (CL 35576357) encontrada pela pasta; duas entradas do registro (4.0 e 5.3) apontam para pastas que não existem mais e saem como "pasta inexistente" | `0-detect.txt` |
| `unreal doctor` | MSVC 14.44.35207 (BuildTools 2022), 14.50 e 14.52 (VS 18) dentro das faixas da 5.4, **nenhum registrado na API de Setup**; Windows SDK 10.0.22621 e 10.0.26100 aceitos | `0-doctor.txt` |
| `unreal build` | **BLOQUEADO**: "No Visual C++ installation was found…" (UBT 5.4, código 6) | `1-build-bloqueado.json` |
| `unreal probe` | **aprovado**: 4/4 testes `System.Core.Math.Evaluate.*` em `Success` no editor sem janela (`-nullrhi`), `index.json` lido, trace `cpu,frame` gravado, Insights sem janela exportou 3863 timers (colunas `Name, Count, Incl, I.Min, I.Max, I.Avg, I.Med, Excl, E.Min, E.Max, E.Avg, E.Med`), código 0 | `2-sonda.json` |
| `unreal test`, `unreal trace` | **BLOQUEADO**: dependem do módulo compilado | — |

### O bloqueio da compilação

O UnrealBuildTool 5.4 procura o Visual Studio **só** pela API de Setup (`SetupConfiguration.EnumAllInstances`,
`MicrosoftPlatformSDK.cs`). Nesta máquina o registro de instâncias (`%ProgramData%\Microsoft\VisualStudio\Packages\_Instances`)
não existe: o `vswhere` também não lista nada, embora os três toolsets estejam inteiros em disco (o Cerne Runtime os usa pela
pasta). Reparar o registro é ação do Visual Studio Installer, com privilégio de administrador e efeito global: fora da
autorização desta execução. Contornar a detecção do UBT (registro falso, ambiente forjado) produziria uma evidência que não
vale para uma máquina normal, então não foi feito.

**O código C++ do projeto educacional não foi compilado por nenhum compilador.** As APIs usadas foram conferidas nos headers
da 5.4 (vetores, `FMath`, `UWorld::CreateWorld`, `SpawnActor`, `IMPLEMENT_SIMPLE_AUTOMATION_TEST`, `TestEqual`,
`TRACE_CPUPROFILER_EVENT_SCOPE`), mas isso não substitui a compilação. Até ela acontecer, os testes `Cerne.Bridge.*` e a contagem
do trace são critérios declarados, não resultados.

### Capacidade por funcionalidade

| Funcionalidade | Nesta máquina |
| --- | --- |
| Detectar instalações e versão | PASS |
| Regras de toolchain da engine | PASS |
| Projeto isolado com marcador | PASS (criado em `<LOCALAPPDATA>\Cerne\unreal\5.4\`; pasta sem marcador recusada nos testes) |
| Compilar o módulo `CerneBridge` | BLOCKED (API de Setup do Visual Studio vazia) |
| Testes de automação no editor sem janela | PASS pela sonda (testes da engine); BLOCKED para `Cerne.Bridge.*` |
| Trace `cpu,frame` e leitura pelo Insights sem janela | PASS pela sonda; BLOCKED para o escopo `CerneGuard_Think` |
| Actor/Component, fluxo de NPC | escrito e testável; BLOCKED até compilar |
| GPU, memória, rede, Mass Entity | fora do alcance da ponte (editor sem RHI) |
| Baseline UE 5.8 | BLOCKED (não instalada; a Cerne não instala a engine) |
| macOS | BLOCKED (a ponte recusa fora do Windows; `detect` roda, mas só conhece o Windows) |

## Limitações

- Só Windows x64. O macOS usa outro toolchain (Xcode) e outra estrutura de engine; não foi implementado nem simulado.
- A sonda prova a cadeia de ferramentas, não o código da Cerne.
- Os tempos do CSV do Insights são de uma execução no editor sem RHI, com o editor carregando: não são benchmark.
- A forma das entradas de falha do `index.json` (`entries[].event.type/message`) segue o `USTRUCT` da 5.4; não foi observada
  numa falha real (nenhum teste falhou).
- Atualizar o modelo reescreve os arquivos dele no projeto da Cerne; um arquivo que saiu do modelo continua lá.

## Para desbloquear (ações do responsável pela máquina)

1. Abrir o Visual Studio Installer e reparar (ou modificar sem mudanças) a instalação do Build Tools 2022 com o workload
   "Desenvolvimento para desktop com C++". Depois, `vswhere -all -products *` precisa listar a instalação.
2. `node cli/cerne.mjs unreal doctor` deve mostrar "compilar módulo C++ ... disponível".
3. `node cli/cerne.mjs unreal build --trust-host-code --out docs/fase-6/evidencias/3-build.json`, depois `unreal test` e
   `unreal trace` com `--out` (o trace precisa contar 6404 eventos `CerneGuard_Think`).
4. Com a UE 5.8 instalada pelo Launcher, repetir com `--engine` apontando para ela.

## Atualização de 2026-12-04: bloqueios resolvidos

O texto acima registra o estado da época. Depois disso o Visual Studio foi registrado, a UE 5.8.4 foi instalada e três
defeitos da ponte com a 5.8 foram corrigidos (`a221f5a`). Evidências em `evidencias/`, todas com compilação do zero:

| Engine | `build` | `test` | `trace` |
| --- | --- | --- | --- |
| 5.8.4 (baseline, MSVC 14.50) | PASS, `3-build-ue58.json` | PASS 5/5, `4-testes-ue58.json` | PASS, `5-trace-ue58.json` |
| 5.4.4 (MSVC 14.38) | PASS, `6-build-ue54.json` | PASS 5/5, `7-testes-ue54.json` | PASS, `8-trace-ue54.json` |

Continuam fora do alcance: GPU, memória, rede e Mass Entity (editor sem RHI) e o macOS.
