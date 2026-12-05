# Auditoria final — Cerne 1.0

> **Nota de 2026-12-05.** Este relatório é o registro da auditoria de 2026-12-04 e não foi reescrito. Os critérios da
> `v1.0` mudaram: Windows 11 x64 é a única plataforma-alvo, o macOS está fora de escopo (o bloqueio 1 e o passo 1 de "Para
> a tag" não valem mais) e as 38 aulas já foram revisadas. Os critérios vigentes estão em
> [ROADMAP-EXECUCAO.md](../ROADMAP-EXECUCAO.md), "Critérios de aprovação da v1.0".

**Veredito: a Cerne ainda não recebe a tag `v1.0`.** Todas as fases do plano foram implementadas e integradas na `main`, e os
portões executáveis no Windows passaram, incluindo a compilação, os testes e o trace da Unreal e o Performance Lab. Restam três
bloqueios: o macOS não repetiu as fases 3 a 7, `verify:cpp` não foi rodado inteiro nesta auditoria e 30 das 38 aulas têm faltas
estruturais conhecidas, sem revisão de mérito. Pela regra desta execução, BLOCKED não vira PASS, e a tag espera.

Branch `audit/cerne-1.0`, criada da `main` em `7f230a0` e avançada para `54f71d5` (correção do teste do Debugger). Auditoria feita
no Windows x64 em 2026-12-04. No mesmo dia, depois de preparado o ambiente (`ambiente-windows/README.md`), três bloqueios foram
resolvidos (`a221f5a`, `fb6393f`, `5a8d541`); a seção "Bloqueios" diz quais e com qual evidência. A branch está integrada na
`main` por fast-forward.

## Fases

| Fase | Integrada na main | Estado |
| --- | --- | --- |
| 1A, 1B, 1C, 2 | sim, antes desta execução | integradas; cobertas pelos portões finais abaixo (`verify:runtime`, `verify:sandbox`, `verify:debugger`, `verify:browser`) |
| 3 Performance Lab | `c95ea4f` | aprovação provisória: Windows PASS; repetição no Mac pendente |
| 4 Adaptive Learning 2.0 | `40d21fb` | aprovação provisória: Windows PASS; Mac pendente |
| 5 Content Manager | `2d6ac9f`, correção `20a2004` | aprovação provisória: Windows PASS; Mac pendente |
| 6 Unreal Bridge | `a2666e6`, correção `a221f5a` | Windows PASS: detecção, doctor, sonda, compilação, testes e trace na 5.4.4 e na 5.8.4 (bloqueados na data da auditoria, resolvidos depois); ponte não implementada no Mac |
| 7 Revisão pedagógica | `7f230a0` | auditoria concluída; revisão de mérito e reescrita das aulas pendentes |

## Portões sobre a main integrada

Registro da auditoria, sobre `7f230a0`; o que foi executado depois está em "Bloqueios".

`npm run validate:platform -- --only typecheck,test,verify:runtime,verify:sandbox,verify:debugger,verify:browser,build` sobre a
`main` em `7f230a0`, árvore limpa, Windows x64 (evidência: `validacao-win32-x64-7f230a0.json`, gerada pelo próprio script):

| Portão | Resultado | Duração | Detalhe |
| --- | --- | ---: | --- |
| `typecheck` | PASS | 1 s | |
| `test` | PASS | 51 s | 83 arquivos; 1924 aprovados, 577 pulados |
| `verify:runtime` | PASS | 400 s | 146 aprovados, 114 pulados (toolchains ausentes) |
| `verify:sandbox` | PASS | 161 s | 68 aprovados |
| `verify:debugger` | **FAIL** | 664 s | 1 de 303 reprovado: "SIGINT encerra o serviço e suas sessões" (ver abaixo) |
| `verify:browser` | PASS | 806 s | 185 verificações aprovadas, 0 reprovadas |
| `build` | PASS | 3 s | |

### `verify:debugger`: um teste que não testava o sinal no Windows

O teste mandava `kill('SIGINT')` e `kill('SIGTERM')` ao serviço e conferia, logo depois da saída, que não restava container. No
Windows esses dois `kill` são `TerminateProcess`: o serviço morre sem rodar o encerramento, e o container só some quando percebe
sozinho, como no caso do SIGKILL. O teste virava uma corrida:

- isolado na `main`, reprovou em 2 de 3 execuções; no commit da Fase 3 (`c95ea4f`), também em 2 de 3. **Não é regressão das
  fases 4 a 7**: o defeito existe desde que o teste existe, e a validação PASS da Fase 3 o pegou do lado bom da corrida;
- os eventos do Docker mostram o container morrendo e sendo removido entre 1,4 s e 1,7 s depois do `start`, sozinho, sem
  sobrar nada 20 s depois.

É o mesmo defeito que a Fase 3 corrigiu no teste de SIGINT do Sandbox (`6514579`). A correção (`54f71d5`, integrada na `main`) usa o mesmo
caminho do terminal: no Windows, o serviço nasce num console próprio e oculto e recebe um `CTRL_C_EVENT` real
(`GenerateConsoleCtrlEvent`), que o Node entrega como SIGINT; o teste confere que as sessões saíram **antes** de o processo
terminar, sem espera. Os dois casos com `kill()` continuam valendo onde o sinal existe (Linux e macOS) e são pulados no Windows
com o motivo escrito no teste; SIGTERM não chega a um processo no Windows. O caso do SIGKILL não mudou.

`npm run verify:debugger` completo sobre `54f71d5`, depois da correção: **PASS**, 302 aprovados, 2 pulados (os dois casos com
`kill()`, no Windows), 0 reprovados, 657 s. O teste novo, isolado, passou 3 de 3. Os outros seis portões não foram repetidos: a
correção mexe só neste arquivo de teste, que nenhum deles executa.

## Defeitos encontrados e corrigidos nesta execução

| Onde | Defeito | Correção |
| --- | --- | --- |
| Fase 3 | tar sem `mktemp`, layout LLP64, Assembly do Clang no Windows, Stride no MSVC, inatividade do Debugger, Ctrl+C no Windows, registro da validação, pasta temporária do benchmark | `243f77d`, `225f343`, `828b43f`, `02bcf4b`, `9d24ec6`, `6514579`, `f0b4068`, `c901be6` |
| Fase 5 | o portão reprovou o primeiro import real (teste que supunha o pacote ausente) e o segundo (banco de carreira sem pergunta de entrevista); ambos restaurados | formato ganhou `interview`; testes valem com ou sem pacote (`2d6ac9f`) |
| Fase 5 | `core.autocrlf=true` reescrevia `installed.ts` com CRLF e `content verify` reprovava a `main` | `.gitattributes` `-text` para os arquivos conferidos byte a byte, teste com `git check-attr` (`20a2004`) |
| Fase 6 | o `doctor` dizia "compilar: disponível" com MSVC em disco que o UnrealBuildTool não enxerga; a compilação aparecia como "reprovada" | o `doctor` distingue instalação registrada na API de Setup; falta de ambiente vira BLOQUEADO com a mensagem do UBT (`a2666e6`) |
| Fase 7 | três critérios da própria rubrica davam falso negativo (soluções comentadas, casos de teste sem entrada, `TODO` citado pelo enunciado) | critérios corrigidos com teste antes de publicar a auditoria (`7f230a0`) |
| Fase 7 | `translation-unit` tinha uma só questão de domínio na aula-modelo | questão `m-header-error-repeats` (`7f230a0`) |
| Auditoria | o teste de SIGINT/SIGTERM do Debugger usava `kill()`, que no Windows é `TerminateProcess`: corrida, reprovava 2 de 3 desde a Fase 3 | Ctrl+C real no Windows; `kill()` só onde o sinal existe (`54f71d5`) |

## Bloqueios

### Abertos

1. **macOS (fases 3 a 7):** nenhuma repetição no Mac nesta execução. Lista exata em `docs/ROADMAP-EXECUCAO.md`, "Pendências no
   Mac".
2. **`verify:cpp`:** não rodado nesta auditoria; nenhum código de exercício mudou nas fases 4 a 7 (a Fase 7 acrescentou uma
   questão de escolha). O Compiler Explorer limita requisições (HTTP 429) em execuções completas.
3. **Conteúdo:** 30 aulas com faltas estruturais e nenhuma revisão de mérito (seção seguinte).

### Resolvidos em 2026-12-04, depois da auditoria

| Bloqueio na auditoria | Resolução | Evidência |
| --- | --- | --- |
| Compilação do módulo Unreal: o UnrealBuildTool 5.4 só acha o Visual Studio pela API de Setup, e o registro de instâncias não existia | registro reparado; `unreal build`, `test` (5 de 5) e `trace` (6404 de 6404 eventos) PASS na 5.4.4 | `docs/fase-6/evidencias/6-build-ue54.json`, `7-testes-ue54.json`, `8-trace-ue54.json` |
| Baseline UE 5.8 não instalada | UE 5.8.4 instalada; três defeitos da ponte corrigidos (`a221f5a`); `build`, `test` (5 de 5) e `trace` (6404 de 6404) PASS | `docs/fase-6/evidencias/3-build-ue58.json`, `4-testes-ue58.json`, `5-trace-ue58.json` |
| `verify:performance` não rodado sobre a main final (máquina não ociosa) | máquina ociosa, sobre `fb6393f`: 84 de 84 PASS, nenhum pulado, 54,6 min (MSVC 19.52, clang 22.1.3, Sandbox GCC e Clang) | `docs/ROADMAP-EXECUCAO.md`, "Performance Lab no Windows com o VS 2026" |

Fora do alcance mesmo com a Unreal resolvida: GPU, memória, rede e Mass Entity (editor sem RHI) e o macOS (a ponte não foi
implementada para o Mac).

## Qualidade do conteúdo (Fase 7)

38 de 198 aulas produzidas; média estrutural 82,6/100. Oito aulas entre 95 e 98; trinta entre 75 e 79, com as mesmas faltas:
menos de três verificações rápidas nas seções (101 de 127 conceitos sem nenhuma), sem callout `bridge`, sem callout `english`,
seção `unreal` sem código. A nota não mede correção técnica: essa revisão é humana e não foi feita.

## Para a tag `v1.0`

1. Repetir no Mac a lista de pendências do roadmap (`validate:platform` completo, incluindo os casos de SIGINT/SIGTERM do Debugger,
   backup nos dois sentidos, import do pacote de demonstração com o Sandbox arm64).
2. Rodar `verify:cpp` inteiro (em lotes, por causa do limite do Compiler Explorer).
3. Reescrever as 30 aulas na ordem dos achados da Fase 7 e fazer a revisão de mérito contra as fontes.
4. Só então: tag `v1.0` sobre a `main`.
