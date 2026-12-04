# Validação no Windows x64 — roteiro

Estado: **executado em 2026-12-04** no desktop (Ryzen 7 5800X, 32 GB, Windows 11 Pro 10.0.26300), sobre `c901be6`. Todos os
portões automáticos PASS ([evidência](validacao-win32-x64.json)); conferência manual na seção 5. Os itens que dependem do Mac ao
mesmo tempo (transferência de backup e resultado Windows → Mac) ficam **BLOCKED** até serem feitos lá.

Regras: mesma branch `feat/cerne-performance`; sem emulação, sem WSL no lugar do nativo, sem compilação cruzada. WSL 2 só
aparece como o backend do Docker Desktop. Um item que não puder ser executado fica **BLOCKED**, com o motivo; um que não se
aplica fica **N/A**. Falha é **FAIL**, mesmo que pareça pequena. A Cerne não instala nada nem pede elevação: o que faltar é
decisão sua.

## 1. Pré-requisitos

| Item | Como conferir | Se faltar |
| --- | --- | --- |
| Windows 11 x64 | `winver` | — |
| Node 22.18+ | `node --version` | os portões do CLI ficam BLOCKED |
| MSVC (Build Tools, "Desktop development with C++") | `node cli/cerne.mjs doctor` lista `msvc` | BLOCKED: nativo MSVC |
| Clang ou GCC para Windows (opcional) | `doctor` lista `clang` ou `gcc` | N/A: nativo Clang/GCC |
| Docker Desktop, containers Linux, engine `linux/amd64` | `docker version` | BLOCKED: Sandbox, Debugger e o que depende deles |
| Chrome (ou Edge: o roteiro procura os dois) | — | BLOCKED: navegador |
| Windows Performance Toolkit (opcional) | `bench capabilities` | a capacidade aparece como Indisponível, o que é correto |

Use um terminal comum (não elevado). A linha de comando abaixo é a mesma no PowerShell e no cmd.

## 2. Preparar

```bash
git fetch origin
```

```bash
git checkout feat/cerne-performance
```

```bash
git pull --ff-only
```

```bash
npm ci
```

Imagens, só se `node cli/cerne.mjs sandbox doctor` e `node cli/cerne.mjs debug doctor` disserem que faltam (baixa pacotes do
Ubuntu; é a única etapa com rede além do `npm ci`):

```bash
node cli/cerne.mjs sandbox build
```

```bash
node cli/cerne.mjs debug build
```

## 3. Portões automáticos

Máquina ociosa, plano de energia fixo, nenhuma sessão do Workbench aberta:

```bash
npm run validate:platform
```

O script roda em sequência `typecheck`, `test`, `verify:runtime`, `verify:sandbox`, `verify:debugger`,
`verify:performance`, `verify:browser`, `build` e a leitura dos resultados medidos no Mac. Grava
`docs/fase-3/validacao-win32-x64.json` (sem caminhos, usuário ou nome do computador) e imprime PASS, FAIL ou BLOCKED por
portão. Espere de 30 a 60 minutos. Para repetir um só (registrado à parte, não substitui a execução completa):

```bash
npm run validate:platform -- --only verify:performance
```

O que cada portão cobre da lista exigida:

| Exigência | Onde é verificada |
| --- | --- |
| Cerne Native | `verify:runtime`, `verify:performance` |
| Sandbox x86-64 | `verify:sandbox` (o relatório identifica `linux x86_64`), `verify:performance` |
| Debugger x86-64: breakpoints, registradores, memória, disassembly | `verify:debugger` |
| Programas dos Workbenches | `verify:runtime` (nativo), `verify:debugger` (GDB), `verify:browser` (ida e volta) |
| Sanitizers por toolchain | `verify:runtime` (MSVC: só ASan; UBSan é recusado, não simulado), `verify:sandbox` |
| Cancelamento e limpeza | `verify:runtime`, `verify:sandbox`, `verify:performance`, `verify:browser` |
| Serviço local (origem, chave, exclusão com sessões) | `verify:performance`, `verify:debugger` |
| Persistência, importação e exportação | `test`, `verify:browser` |
| Assembly x86-64, SSE e AVX2 conforme detecção, NEON recusado | `verify:performance` |
| Resultados do Mac lidos no Windows | portabilidade |

## 4. Conferência manual

1. **Detecção.** `node cli/cerne.mjs bench capabilities`: processador e 16 threads lógicas batem com a máquina (a linha de
   cache só é lida no macOS; no Windows aparece como "não informada", sem valor suposto); ciclos, instruções e amostragem de pilha aparecem como Indisponível ou Não suportada; WPR/WPA conforme
   instalado; nenhuma janela de elevação apareceu.
2. **Interface.** `npm run workbench -- --trust-host-code`, abrir o link, **Performance → Colisões: todos contra todos × grade espacial**: medir com MSVC `-O2`
   (mostrado como `/O2`), ver o Assembly x86-64 e o ambiente. MSVC não oferece `O3` nem desligar a vetorização: as opções
   não aparecem ou a variante é recusada com o motivo.
3. **SIMD.** **Compiler Lab → SIMD explícito**: SSE e AVX2 medidos, NEON recusado.
4. **Threads.** **Parallel Lab → Escala: serial × paralelo**, 1 a 16: sem aviso de núcleos heterogêneos. Com SMT, 8 núcleos físicos.
5. **Cancelar** durante a medição: volta em menos de 1 s; o Gerenciador de Tarefas não mostra o programa.
6. **Cerne Sandbox** pela interface, GCC e Clang: ambiente identificado como container e x86-64.
7. **Debugger** pela interface, em uma variante: parar em breakpoint, registradores x86-64 (`rip`, `rsp`), memória, Assembly.
8. **Backup.** Exportar em Configurações no Mac, importar no Windows: progresso, domínio, notas, flashcards e rascunhos.
   Exportar no Windows e importar no Mac. Conferir um rascunho com acentos e o domínio de uma aula nos dois.
9. **Resultado.** Exportar um `.cerne-benchmark.json` no Windows e importá-lo no Mac: aparece como *importado*, com Ryzen,
   Windows e MSVC; "Outra execução" mostra os dois ambientes lado a lado, sem razão calculada.
10. **Limpeza.** Depois de `Ctrl+C` no serviço: `docker ps` sem containers da Cerne; nenhuma pasta nova `cerne-*` em `%TEMP%`
    (o teste de unidade da Fase 1C que deixava `cerne-debugger-*` passou a apagar a própria cópia).

## 5. Registrar

Terceira execução completa, sobre `c901be6` com a árvore limpa do começo ao fim, Node 24.12.0, Docker Engine 29.10.1
(linux/amd64), MSVC 19.52, Clang 22.1.3 (x86_64-pc-windows-msvc). As duas primeiras revelaram os defeitos listados abaixo; cada
um foi corrigido na branch e o portão inteiro foi repetido.

| Item | Windows x64 | Observação |
| --- | --- | --- |
| typecheck | PASS | 1 s |
| test | PASS | 1823 aprovados, 577 pulados (suítes `verify:*`); 51 s |
| verify:runtime | PASS | 146 aprovados, 114 pulados (casos do debugger e condicionais); 6 min 42 s |
| verify:sandbox | PASS | 68; o relatório identifica `linux x86_64`; Ctrl+C real; 2 min 41 s |
| verify:debugger | PASS | 303; 10 min 54 s |
| verify:performance | PASS | 84 (MSVC e Clang nativos, GCC e Clang no Sandbox, serviço, CLI); 54 min 20 s |
| verify:browser | PASS | 185 aprovados, 0 reprovados; 13 min 15 s |
| build | PASS | 2 s |
| portabilidade | PASS | os cinco resultados do Mac (Apple M5, macOS, nativo e Sandbox) lidos e conferidos aqui |
| 4.1 Detecção | PASS | Ryzen 7 5800X, 16 lógicas, 8 núcleos; instruções e ciclos Indisponível, amostragem de pilha Não suportada (exigiria elevação), WPR instalado mas Indisponível sem elevação, WPA Disponível; nenhuma janela de elevação. A linha de cache aparece como "não informada": a detecção do Windows não a consulta (só a do macOS), e nada é suposto. O roteiro esperava 64 B; corrigido o roteiro, registrado como limitação |
| 4.2 Interface, MSVC | PASS | Colisões medido com MSVC `/O2` (só `/Od /O1 /O2`; sem `O3` nem opção de vetorização). Assembly x64 do MSVC com `kernel` e as funções da biblioteca que o MSVC emite no mesmo objeto, com os nomes decorados como o compilador os escreve; ambiente com Ryzen, Windows e MSVC, plano de energia Alto desempenho, SIMD sse2/sse4.1/avx/avx2 |
| 4.3 SIMD | PASS | SSE e AVX2 medidos (n = 4.096, MSVC `/O2`); NEON recusado antes de compilar, com o motivo, e sem tempo |
| 4.4 Threads | PASS | Escala varrida em 1, 2, 4, 8 e 16 threads; nenhum aviso de núcleos heterogêneos; ambiente com 8 núcleos e 16 lógicos |
| 4.5 Cancelar | PASS | Cancelado com 30 % da medição feita: 600 ms até o estado final, "os processos foram encerrados e nada foi registrado"; nenhum processo do benchmark nem compilador vivo, nenhuma pasta `cerne-*` |
| 4.6 Sandbox | PASS | Colisões com GCC 13.3 e com Clang 18.1 da imagem: "Cerne Sandbox · Docker Engine 29.10.1 · linux/x86_64 · 4 CPUs, 2,00 GiB", sem autorização de código |
| 4.7 Debugger | PASS | Variante "todos contra todos" aberta do experimento: parada em `kernel` (`variant.cpp:5`), GDB 15.1, `x86_64-linux-gnu`; `pairs` "ainda não declarada"; pilha de 3 quadros; `rsp` e `rip` lidos, `rip` igual à instrução marcada no disassembly; memória lida em `rsp` (região `[stack]`); sessão encerrada |
| 4.8 Backup | Windows: PASS · entre as máquinas: BLOCKED | A ida e volta do backup (progresso, domínio, notas, cartões, rascunhos, texto com acentos e CRLF) passou no Windows em `npm test` (`storage.test.ts`). Exportar no Mac e importar no Windows, e o inverso, exige as duas máquinas: pendente |
| 4.9 Resultado | Windows: PASS · Mac: BLOCKED | Resultado do Mac importado na interface do Windows: aparece como *importado*, Apple M5, macOS, Apple clang. "Outra execução" com entradas diferentes recusa a comparação e diz por quê; com o mesmo pedido (investigação 1, Clang no Windows × Apple clang no Mac) mostra os dois ambientes lado a lado, lista processador, arquitetura, sistema, compilador e flags como diferenças e marca toda razão como "não calculada". Abrir no Mac um resultado do Windows: pendente, exige o Mac |
| 4.10 Limpeza | PASS | Depois da execução completa: `docker ps -a` sem containers da Cerne e nenhuma pasta `cerne-*` nova em `%TEMP%`. As sete pastas que havia eram das execuções anteriores às correções (todas anteriores ao início da terceira) e foram apagadas |

### Defeitos encontrados no Windows e corrigidos

| Commit | Defeito |
| --- | --- |
| `243f77d` | O teste do tar usava `mktemp`, `cat` e `rm`, que não existem no Windows. |
| `225f343` | A previsão de layout dos Workbenches supunha LP64; o Windows x64 é LLP64 (`long` de 4 bytes). Defeito da interface, não só do teste. |
| `828b43f` | O Assembly do Clang no Windows (COFF, CodeView, símbolos entre aspas) não era lido: nenhuma função aparecia. |
| `02bcf4b` | Stride no MSVC: as duas variantes pediam vetorização desligada, que o MSVC não oferece; o experimento inteiro era recusado. Agora começa com ela ligada, visível e reversível. |
| `9d24ec6` | A inatividade do Debugger contava durante a preparação do container, lenta no Docker Desktop. |
| `6514579` | O teste de SIGINT usava `kill('SIGINT')`, que no Windows é TerminateProcess; agora gera um Ctrl+C real (console próprio e `GenerateConsoleCtrlEvent`). Os outros 29 FAIL do Sandbox eram cascata do container que esse teste deixava. Caminhos do Windows entravam sem escape em literais C++ dos testes. |
| `f0b4068` | O registro da validação dizia "limpo" mesmo com o código alterado durante a execução. |
| `c901be6` | A falha ao apagar a pasta temporária de um benchmark era descartada em silêncio; agora vira aviso no resultado. |

Resultado representativo medido e guardado junto dos do Mac: [colisoes-win32-x64](resultados/colisoes-win32-x64.cerne-benchmark.json);
a investigação de colisões foi repetida no Ryzen (ver o relatório).

Comando usado:

```bash
node cli/cerne.mjs bench run colisoes --trust-host-code --out docs/fase-3/resultados/colisoes-win32-x64.cerne-benchmark.json
```

Incompatibilidades confirmadas são corrigidas na branch, e os portões afetados são repetidos **nas duas** plataformas.

**Integração.** Os portões afetados passaram no Windows; a repetição no macOS exige o Mac e fica **BLOCKED**, assim como a troca de
backup e de resultados entre as máquinas. Por decisão do dono do projeto para esta execução, a Fase 3 é integrada na `main` com
**aprovação provisória**: nenhuma falha conhecida, e as pendências do Mac registradas no relatório. Se a repetição no Mac
reprovar algo, a correção entra por uma branch nova a partir da `main`.
