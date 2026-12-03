# Cerne

Plataforma local de estudo para uma formação em **Gameplay Engineering com C++ e Unreal Engine** — do arquivo-fonte
à memória, da memória à engine, com foco em RPGs 3D e no trabalho de um Gameplay Engineer em estúdio AAA.

Roda inteiramente no navegador. Não há backend, conta, telemetria nem dependência de serviço pago ou de API de IA.

## Rodar

Requer Node.js 20.19+ (ou 22.12+).

```powershell
npm install
```

```powershell
npm run dev
```

Abra http://localhost:5173. Build de produção: `npm run build` e depois `npm run preview`.

> A pasta do projeto está dentro do OneDrive. Se a sincronização travar ou ficar lenta por causa de
> `node_modules`, exclua essa pasta da sincronização ou mova o projeto para fora do OneDrive.

## Verificar

| Comando | O que faz |
| --- | --- |
| `npm run typecheck` | TypeScript em modo estrito |
| `npm test` | Integridade do conteúdo, modelos dos laboratórios, motor de aprendizagem e persistência |
| `npm run verify:cpp` | Compila **de verdade** cada solução de exercício de C++ no Compiler Explorer e confere a saída (precisa de rede) |
| `npm run verify:runtime` | Compila e executa **na sua máquina**, com cada compilador instalado, os cenários do Cerne Runtime e todas as soluções |
| `npm run verify:sandbox` | Executa de verdade, em containers Docker locais, a suíte do Cerne Sandbox (isolamento, limites, ciclo de vida, sanitizers). Sem Docker, termina bloqueada (código 3), nunca "aprovada" |
| `npm run build` | Typecheck + build de produção |

Para verificar uma aula só: `npm run verify:cpp -- -t "cpp-build-pipeline"`.

## O que existe

- **Painel** — próximos passos derivados do progresso real, domínio por aula, revisões vencidas, conceitos frágeis,
  tempo de estudo.
- **Trilha** — as 14 áreas do currículo, cinco níveis, dez camadas de profundidade por sistema. Aulas ainda não
  produzidas aparecem como *planejadas*, sem conteúdo.
- **Aulas** — problema → intuição → modelo mental → laboratório → aprofundamento → C++ padrão → Unreal → Blueprint,
  com erros comuns, exercícios de compreensão, exercícios de programação, práticas de campo, desafios, avaliação de
  domínio, resumo e referências oficiais.
- **Laboratórios** — simulações com objetivo pedagógico declarado e a lista do que simplificam.
- **Revisão** — flashcards com repetição espaçada (variante do SM-2) e prática cumulativa ponderada pelos erros.
- **Mapa de conceitos** — o grafo de pré-requisitos colorido pelas suas respostas.
- **Glossário** — vocabulário técnico em inglês com frase de uso.
- **Projeto** — vertical slice de RPG 3D, um marco por área, com critérios de aceitação e modelo de portfólio.
- **Carreira** — competências pedidas em vagas AAA (com links), banco de entrevista, code review e debugging.
- **Caderno** e **Configurações** — anotações, favoritos, histórico, exportar/importar e baseline técnica.

Busca global: `Ctrl + K`.

## Como o domínio é medido

Abrir ou ler uma aula não conta. Há quatro evidências independentes:

| Evidência | Critério |
| --- | --- |
| Estudada | todas as seções percorridas |
| Compreendida | todas as questões de compreensão respondidas, com 80% ou mais |
| Praticada | exercícios de programação verificados (ou autoavaliados) e práticas de campo evidenciadas |
| Dominada | 85% ou mais na avaliação de domínio — vale a tentativa mais recente |

A avaliação de domínio feita antes de estudar funciona como diagnóstico: passar permite avançar.

## O que é executado, e onde

- **Questões e laboratórios** rodam no navegador. Laboratórios são modelos simplificados e dizem o que omitem.
- **Compilação real de C++**: só quando você clica em "Compilar e executar". O código do editor é enviado ao
  [Compiler Explorer](https://godbolt.org), compilado com GCC x86-64 (`-std=c++20 -O1 -Wall -Wextra`) e executado no
  sandbox do serviço. Sem rede, nada é compilado e o exercício passa a ser autoavaliado — a plataforma nunca exibe
  um resultado de compilação que não veio de um compilador.
- **Cerne Runtime (execução local, opcional)**: CLI que compila e executa um manifesto com o MSVC, Clang ou GCC já
  instalado (Node 22.18+). Exporte o exercício em "Executar localmente", rode o comando e importe o relatório JSON — ou
  use os projetos de `examples/runtime`:

  ```powershell
  node cli/cerne.mjs run examples/runtime/player/cerne.json --trust-host-code
  ```

  **Não há isolamento**: o programa roda com as suas permissões, e por isso nada é compilado sem `--trust-host-code`.
  Tempo limite, limite de saída, validação de caminhos e ambiente reduzido evitam acidentes, não código malicioso. O
  que o programa deixa rodando é procurado, e só é encerrado o que se confirma ser dele; o que não se confirma é
  avisado e continua vivo. Um descendente cujo pai intermediário já morreu (Windows) ou que saiu do grupo com `setsid`
  (POSIX) pode nem ser encontrado, e encerrar o CLI à força também o deixa vivo. Para código que não é seu, use o
  Compiler Explorer. `node cli/cerne.mjs doctor` mostra o que está instalado. No macOS, o AddressSanitizer da Apple
  não detecta vazamentos de memória; o CLI avisa, e o Cerne Sandbox detecta.
- **Cerne Sandbox (execução local isolada, opcional)**: o mesmo CLI, mas compilando **e** executando dentro de um
  container Docker restrito (`--sandbox`, exclusivo com `--trust-host-code`). Nada é instalado nem baixado
  automaticamente; prepare e confira o ambiente com comandos explícitos:

  ```bash
  node cli/cerne.mjs sandbox doctor          # engine, imagem e prova do isolamento num container real
  node cli/cerne.mjs sandbox build           # constrói a imagem (Ubuntu 24.04, GCC, Clang, ASan, UBSan)
  node cli/cerne.mjs run examples/runtime/use-after-free/cerne.json --sandbox
  node cli/cerne.mjs sandbox list            # containers deste Runtime (por rótulos de propriedade)
  node cli/cerne.mjs sandbox clean           # remove só os órfãos do Runtime; --all remove todos os dele
  ```

  Aplicado em cada container (compilação e cada caso): usuário não root, sem rede, sem capabilities,
  `no-new-privileges`, seccomp derivado do perfil padrão do Docker, rootfs somente leitura, tmpfs limitado, limites
  de CPU, memória, processos e saída, sem socket do Docker, sem montagens do host. Os fontes entram e os artefatos
  saem por tar; o julgamento e as saídas esperadas ficam fora do container. Se uma proteção não puder ser aplicada,
  a execução é **recusada** — nunca há fallback para execução nativa. `--snapshot AAAAMMDDTHHMMSSZ|none` escolhe a
  origem dos pacotes ao construir a imagem. **Limitações:** o container compartilha o kernel do host e não é uma
  garantia absoluta contra código malicioso; o relatório é um arquivo e continua forjável (evidência, não
  atestado); o `ptrace` é mantido porque o LeakSanitizer o exige; cgroup v1 é obsoleto no Docker.

  **Arquitetura.** A imagem é construída na arquitetura do daemon (x86-64 ou AArch64); uma imagem que só rodaria por
  emulação é recusada. O relatório identifica o alvo do compilador (`linux aarch64`, `linux x86_64`), e o Assembly é o
  desse alvo: `-masm=intel` só é usado em x86. No Apple Silicon, portanto, o Assembly é AArch64, e não se compara com
  o x86-64 do Compiler Explorer.

  **Prazos.** O orçamento de build (`buildTimeoutMs`) cobre criação e início do container, transferência, controles de
  sanitizer, compilação, linking, Assembly e extração. Se ele acaba antes de o ambiente estar pronto, não há relatório
  (falha de ambiente). A limpeza tem prazo próprio de 30 s por container, e o `docker create` nunca é interrompido —
  interrompê-lo deixava o daemon criar um container depois da remoção.

  **Limpeza.** `sandbox clean` remove containers do Runtime vencidos, terminados ou parados sem o CLI que os criou;
  os que estão rodando no prazo, ou iniciando por um CLI vivo, ficam.
- **Unreal Engine**: não é executada nem simulada. Práticas que dependem dela são feitas na sua instalação e
  registradas por evidência.

## Dados

O progresso fica no IndexedDB do navegador (banco `cerne`). Em **Configurações** é possível exportar tudo para um
arquivo JSON, importar em outro navegador ou máquina e apagar tudo. Limpar os dados do site no navegador apaga o
progresso — exporte antes.

## Baseline técnica

Unreal Engine 5.8 (hotfix 5.8.4) e C++20, verificadas na documentação oficial da Epic em 2026-12-03. Detalhes de
toolchain em Configurações e em `src/content/baseline.ts`.

## Decisões

- **CodeMirror 6 em vez de Monaco**: mais leve, funciona offline sem workers extras e permite usar o mesmo
  realçador de sintaxe nos blocos estáticos e no editor.
- **Compiler Explorer para compilar**: execução real e isolada sem manter infraestrutura própria; é opcional e
  explícito, e a plataforma funciona sem ele.
- **Conteúdo como dados tipados**: aulas, questões e currículo são objetos TypeScript validados por testes,
  separados dos componentes, dos laboratórios e da persistência.

## Estender

O processo para criar aulas e laboratórios, os princípios pedagógicos, as regras de precisão e a arquitetura estão
em [CLAUDE.md](CLAUDE.md).
