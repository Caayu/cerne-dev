# Fase 1C — Debugger Workbench: relatório técnico

Validado em 2026-12-03 em um Mac com Apple M5 (macOS 27.2.1), Docker Desktop 29.5.3 (linux/arm64, kernel
6.12.76-linuxkit) e Node 24.22.0. Implementação: commit `e132a38`, branch `feat/cerne-runtime-1c`, a partir de `2a0c245`.

## Arquitetura

```
navegador (React, CodeMirror) ── HTTP em 127.0.0.1 ── serviço local (Node) ── docker ── container por sessão
  src/features/debugger            src/debug (contrato)     cli/debugger                  GDB 15.1 · programa · relay
```

- **Contrato** (`src/debug/`): operações enumeradas, validação por lista de permissão, nove estados e as operações aceitas
  em cada um. Não há campo para comando, expressão ou caminho.
- **Serviço** (`cli/debugger/`): só loopback; confere Host, Origin e chave aleatória por execução. Comandos por POST e
  eventos por NDJSON. Até 3 sessões.
- **Sessão**: container próprio; compila com `-g -fno-omit-frame-pointer` e `-O0` por padrão; fala GDB/MI (parser da
  gramática documentada, sem raspar terminal); variáveis por comandos MI somente leitura em Python (`cerne_inspect.py`).
- **Entrada e saída**: `relay.c` dá ao programa dois pseudoterminais e encerra o container quando perde o serviço.
- **Interface**: estado efêmero (zustand), fora do IndexedDB; nada altera progresso.

## Versões e imagem

| Item | Valor |
| --- | --- |
| Imagem | `cerne-debugger:1-3bf724720b80` (`sha256:acab3acb1dd5…`), derivada de `cerne-sandbox:1-ecac1d8c45b8`, que não mudou |
| GDB | 15.1 (Ubuntu 15.1-1ubuntu1~24.04.1), com API Python e pretty-printers da libstdc++ |
| GCC · Clang · ld | 13.3.0 · 18.1.3 · 2.42 |
| Perfil | `cerne-debugger/1`: mesmo seccomp e mesmas flags do Sandbox, **nenhuma permissão a mais**; 2 CPUs, 1536 MiB, 256 processos |

O ASLR fica ligado: desligá-lo exigiria liberar `personality` no seccomp.

## Iniciar e usar

`node cli/cerne.mjs debug build` (uma vez), depois `npm run workbench` e abrir o link impresso. Detalhes no README.

## Critérios

| Critério | Resultado | Evidência |
| --- | --- | --- |
| Compilação com símbolos, GCC e Clang, vários arquivos, stdin | PASS | `verify:debugger` |
| Breakpoints (resolvido, deslocado, não resolvido), continuar, pausar, parar, reiniciar | PASS | `verify:debugger`, navegador |
| Step Into, Over, Out (valor devolvido) e Instruction | PASS | `verify:debugger`, navegador |
| Variáveis, parâmetros, expansão, estados, mudanças | PASS | `verify:debugger`, navegador |
| Call stack, seleção de frame, recursão | PASS | `verify:debugger`, navegador |
| Memória: bytes, região, mudança, ilegível | PASS | `verify:debugger`, navegador |
| Registradores AArch64 | PASS | `verify:debugger` (pc, sp e x30 cruzados com os frames) |
| Disassembly e correspondência fonte–instrução | PASS | `verify:debugger` (bytes iguais aos do `objdump` e da memória) |
| Histórico e comparação de paradas | PASS | unitários, navegador |
| Código desatualizado sinalizado | PASS | navegador |
| Erro de compilação e de linking, falha (SIGSEGV), fim normal | PASS | `verify:debugger`, navegador |
| Cancelar (preparando, compilando, executando, esperando), inatividade, duração, limite de execução | PASS | `verify:debugger` |
| Desconexão, reconexão, encerramento e SIGKILL do serviço, sem container abandonado | PASS | `verify:debugger`, navegador |
| Independência e teto de sessões; cliques repetidos | PASS | `verify:debugger`, navegador |
| Comandos inválidos, origem, Host e chave recusados | PASS | `verify:debugger`, unitários |
| Isolamento do container e do programa depurado | PASS | `verify:debugger` (`docker inspect` e chamadas de sistema recusadas) |
| Dez demonstrações: sem warnings, breakpoints atingidos, afirmações do roteiro conferidas | PASS | `verify:debugger`, GCC e Clang |
| Exercícios de C++ existentes, sem modificação | PASS | `verify:debugger` (todas as soluções), navegador |
| Nenhum progresso alterado pelo debugger | PASS | navegador (nenhuma tentativa gravada) |
| Funcionalidade da Fase 1B | PASS | `verify:sandbox` e execução simultânea |
| x86-64 nativo | BLOCKED | sem máquina x86-64: o código prevê, mas não foi executado |
| Unreal, depuração remota, execução reversa, edição de memória | N/A | fora do escopo |

## Gates

| Comando | Resultado |
| --- | --- |
| `npm run typecheck` | sem erros |
| `npm test` | 1080 aprovados; os 458 pulados são as suítes `verify:*`, que só rodam por seus comandos |
| `npm run verify:runtime` | 35 aprovados, 2 pulados (o mesmo caso, "um processo deixado pelo programa", nas duas toolchains; já era condicional antes desta fase) |
| `npm run verify:sandbox` | 68 aprovados |
| `npm run verify:debugger` | 190 aprovados |
| `npm run build` | concluído |

Navegador: 46 verificações automatizadas no Chromium, sobre a plataforma e o serviço reais, sem erro de JavaScript. O
roteiro delas não faz parte do repositório.

## Responsividade

| Medida | Valor |
| --- | --- |
| Abrir uma sessão (container · compilação · GDB), GCC, programa com `<iostream>` | 662 ms (175 · 342 · 144) |
| Comando → parada recebida no navegador, p50 / p95 (n = 40, Step Instruction) | 9 / 21 ms |
| Comando → painéis completos, p50 / p95 | 10 / 21 ms |
| Clique → quadro pintado, p50 / p95 | 18 / 34,6 ms |

## Defeitos que os testes reais acharam

- A demonstração de RAII afirmava que a textura morria no fim de `consume`; com um parâmetro por valor, nesta ABI, quem a
  destrói é quem chamou. O programa e o roteiro foram corrigidos.
- A barra de estado mudava de altura a cada parada, e a primeira tecla digitada trocava o editor pela visão compilada.
- Um reinício enfileirado atrás de outra operação podia interromper um programa já parado.
- O bit SS de `cpsr` muda por efeito do passo a passo; a interface passou a explicar.

## Limitações

Só a thread da parada é mostrada. Step Into não entra em `std::` (um callback chamado de lá precisa de breakpoint). O GDB
não sabe se uma variável sem inicializador já foi escrita. Duas chamadas seguidas do mesmo ponto têm a mesma identidade na
comparação. stdout e stderr são pseudoterminais e a entrada é fixada antes de iniciar. Sanitizers não se combinam com o
debugger. Um SIGKILL no serviço durante a compilação deixa o container até o próximo `debug serve` (que o remove) ou até o
prazo de 1 h. `verify:sandbox` não pode rodar com uma sessão de debugging aberta.

## Capturas

| | |
| --- | --- |
| [Serviço desconectado](01-servico-desconectado.webp) | [Catálogo](02-catalogo.webp) |
| [Exercício existente](03-exercicio-existente.webp) | [Vários arquivos e call stack](04-funcoes-call-stack.webp) |
| [CPU e Assembly](05-cpu-assembly.webp) | [Histórico](06-historico.webp) |
| [Fim e console](07-finalizado-console.webp) | [Código desatualizado](08-codigo-desatualizado.webp) |
| [Ponteiros e memória](09-ponteiros-memoria.webp) | [Ponteiro nulo](10-ponteiro-nulo.webp) |
| [Recursão](11-recursao.webp) | [Smart pointers](12-smart-pointers.webp) |
| [Executando](13-executando.webp) | [Erro de compilação](14-erro-de-compilacao.webp) |
| [SIGSEGV](15-sigsegv.webp) | Larguras [1280](16-largura-1280.webp) e [1024](16-largura-1024.webp) |
| [Reconectando](17-reconectando.webp) | [Serviço indisponível](18-servico-indisponivel.webp) |
