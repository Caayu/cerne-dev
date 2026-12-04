# Validação no Windows x64 — roteiro

Estado: **não executado**. Nada neste documento é evidência de funcionamento no Windows. A Fase 3 só é concluída depois que
este roteiro for executado no desktop (Ryzen 7 5800X, 32 GB) e o resultado estiver registrado.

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

1. **Detecção.** `node cli/cerne.mjs bench capabilities`: processador, 16 threads lógicas e 64 B de linha batem com a
   máquina; ciclos, instruções e amostragem de pilha aparecem como Indisponível ou Não suportada; WPR/WPA conforme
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
    (`cerne-debugger-*` é de um teste de unidade da Fase 1C que não apaga a própria cópia; não vem do serviço).

## 5. Registrar

Copie para cá o resultado, um por linha, com o motivo do que não for PASS:

| Item | Windows x64 | Observação |
| --- | --- | --- |
| typecheck | pendente | |
| test | pendente | |
| verify:runtime | pendente | |
| verify:sandbox | pendente | |
| verify:debugger | pendente | |
| verify:performance | pendente | |
| verify:browser | pendente | |
| build | pendente | |
| portabilidade | pendente | |
| 4.1 a 4.10 | pendente | |

Depois: medir ao menos um resultado representativo e guardá-lo junto dos do Mac.

```bash
node cli/cerne.mjs bench run colisoes --trust-host-code --out docs/fase-3/resultados/colisoes-win32-x64.cerne-benchmark.json
```

Commit só de `docs/fase-3` na mesma branch. Incompatibilidades confirmadas são corrigidas na branch, e os portões afetados
são repetidos **nas duas** plataformas. Não há merge na `main` antes da revisão externa e da aprovação das duas.
