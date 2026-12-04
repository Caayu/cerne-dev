# Fase 3 — Performance Engineering Lab: relatório técnico

**Estado: implementada e validada no macOS ARM64; validação no Windows x64 pendente. A Fase 3 não está concluída.**

Branch `feat/cerne-performance`, a partir de `aa4691d` (main). Sem merge na main.

| Plataforma | Resultado |
| --- | --- |
| macOS 27.2.1, Apple M5 (4 Super + 6 Efficiency), 16 GB, arm64 | **PASS** — os oito portões, sobre `f6eae90` ([evidência](validacao-darwin-arm64.json)) |
| Windows x64, Ryzen 7 5800X, 32 GB | **BLOCKED** — a máquina não está disponível neste ambiente. Nada foi emulado ou simulado em lugar dela. [Roteiro](VALIDACAO-WINDOWS.md) |

Ambiente do macOS: Apple clang 21.0.0, Node 24.22.0, Docker Desktop 29.5.3 (linux/arm64; GCC 13.3, Clang 18.1), Chrome 158.

## Arquitetura

```
src/performance/            puro: usado pelo navegador e pelo CLI
  contract.ts               pedido, resultado, falhas, limites, capacidades (formatos versionados)
  harness.ts                a moldura de medição em C++20 (a mesma para toda variante; Clang, GCC e MSVC)
  stats.ts · analysis.ts    estatística; comparação, vereditos, compatibilidade entre execuções
  plan.ts                   estimativa, diagnósticos de uma execução
  assembly.ts               leitura do Assembly AArch64 e x86-64 (GNU, MASM)
  validate.ts               recalcula e confere um resultado lido de arquivo ou do histórico
  experiments/              31 experimentos em quatro ambientes
cli/bench/                  motor: engine (ciclo), host (nativo e Sandbox), machine, capabilities, profiler, service, command
src/features/performance/   Benchmark Workbench, gráficos em SVG próprios, histórico
```

Reuso, sem segundo serviço nem segunda infraestrutura: os benchmarks são rotas do serviço local do Debugger (mesma porta de
loopback, mesma verificação de origem e de chave), o Sandbox usa o mesmo perfil com outro conjunto de limites (4 CPUs, 2 GiB,
256 processos), os compiladores são os do Cerne Runtime, e abrir uma variante no Debugger usa o Workbench da Fase 1C.
Benchmark e sessão de debugging se excluem: cada um recusa (409) enquanto o outro existe.

O que muda por sistema fica em adaptadores: `host.ts` (processos), `machine.ts` (`sysctl`; PowerShell/CIM; `/proc`),
`capabilities.ts`, `profiler.ts`, `flags.ts` (MSVC × GCC/Clang) e os trechos `_WIN32`/`_MSC_VER` da moldura. O contrato é um só.

**Contratos anteriores.** `OPTIMIZATIONS` ganhou `O3`; manifestos e relatórios antigos continuam válidos. MSVC não tem `O3`
nem flag que desligue a vetorização de uma unidade: os pedidos são recusados, não traduzidos. `stdin`, limites e formatos do
Runtime, do Sandbox e do Debugger não mudaram; nenhum arquivo de `docker/` mudou, nem o esquema do banco `cerne`.

## Metodologia

- **Região medida:** só o laço de `iterations` chamadas a `kernel(world)`, entre duas leituras de `std::chrono::steady_clock`. Criação
  do processo, preparação da entrada, conferência, aquecimento e escrita do resultado ficam fora; nada é impresso durante as
  medições. Os tempos de compilação, calibração, preparo, processos e total são informados à parte.
- **Isolamento do otimizador:** `variant.cpp` é compilada separada da moldura, sem LTO. `cerne::keep`/`clobber` mantêm o
  resultado observável; `volatile` não é usado para isso. O limite é dito na página: se as entradas forem constantes na variante,
  o compilador ainda pode dobrar o cálculo (experimentos `eliminacao` e `constantes`).
- **Equivalência antes de medir:** cada variante é executada e seus valores conferidos com uma referência independente, em cada
  processo. Incorreta ou não determinística não tem tempo, e o que já tinha medido é descartado.
- **Estrutura:** processo novo por rodada; em cada rodada todas as variantes, em ordem alternada ou sorteada com seed registrada;
  aquecimento configurável, guardado à parte; iterações calibradas até a região mínima (ou fixadas).
- **Entradas:** SplitMix64 próprio, igual em todo compilador; a seed vai no resultado.
- **Threads:** criadas e paradas fora da região (o experimento `despacho` mede a criação de propósito, e diz); a divisão do
  trabalho é registrada (início e fim por executor); nunca mais threads que as lógicas disponíveis.
- **Interferência:** não há afinidade nem prioridade elevada. O resultado registra energia, carga e, no Apple Silicon, quanto
  dos ciclos foi em núcleos de desempenho. Diagnósticos automáticos: CV alto, aquecimento curto, deriva entre rodadas, processo
  desalojado, núcleos lentos, região menor que a pedida, virtualização do Docker. Não há promessa de isolamento perfeito.

## Critérios estatísticos

| Item | Definição |
| --- | --- |
| Amostra | um lote de `iterations` chamadas: **média de lote**, não latência de uma chamada (a página diz) |
| Percentis | interpolação linear, tipo 7 |
| P95 e P99 | marcados *fracos* com menos de 5 observações esperadas além deles e *insuficientes* com menos de 1 |
| Dispersão | variância e desvio amostrais (n − 1), IQR, MAD, CV |
| Estimador | mediana por rodada; depois, mediana das rodadas (a rodada é a unidade independente) |
| Intervalo de 95 % | bootstrap percentil, 2.000 reamostragens **de rodadas**, pareado no speedup, seed fixa; mínimo de 6 rodadas |
| Veredito | intervalo cruza 1 → *inconclusivo*; efeito < 3 % → *desprezível*; senão *mais rápida* ou *mais lenta* |
| Controle A/A | se presente e "significativo", diferenças de até o dobro dele voltam a inconclusivas |
| Outliers | cercas de Tukey só destacam; nada é removido |
| Entre execuções | só com mesmo ambiente, compilador, flags, entrada e plano; senão, lado a lado e sem razão |
| Escala | speedup, eficiência, Karp–Flatt (observados); Amdahl e limite linear (modelos, rotulados) |

Os testes comparam com valores calculados fora do código (à mão e por implementação independente), não consigo mesmos.

## Experimentos

| Ambiente | Experimentos |
| --- | --- |
| Benchmark Workbench | `livre`, `controle-aa`, `colisoes`, `npcs`, `busca-entidade`, `desvios` |
| Memory Lab | `percurso`, `stride`, `linhas-colunas`, `aos-soa`, `selecao-atributos`, `padding`, `alocacao`, `vector-crescimento`, `banda` |
| Parallel Lab | `escala`, `balanceamento`, `contencao`, `false-sharing`, `granularidade`, `despacho`, `particionamento` |
| Compiler Lab | `niveis`, `inlining`, `constantes`, `eliminacao`, `desenrolar`, `autovetorizacao`, `simd`, `abstracoes`, `funcoes-pequenas` |

Todos seguem prever → implementar → medir → analisar → otimizar → medir de novo → explicar. A discussão só abre depois de
medir e explicar, e nenhuma pede que uma implementação vença em toda máquina. Todos têm "Sua variante", editável. Programas
concorrentes não têm data race na variante correta. Bytes são lógicos; nenhum texto afirma cache miss sem contador.

**Compiler Lab:** Assembly real por variante, com linha do C++, contagem de instruções, vetoriais e desvios, tamanho da função no
objeto, flags, compilador e alvo; relatório do compilador (`-Rpass…`, `-fopt-info`, `/Qvec-report:2`). AArch64/NEON medidos no
Mac; x86-64 com SSE/AVX2 só depois de detectar processador **e** sistema. Sanitizers nunca entram em benchmark. A compilação
cruzada `clang -arch x86_64` de 93 das 94 variantes (a 94ª é a NEON) passou sem warnings: prova só que o código compila
para x86-64, **não** que funciona no Windows.

## Profiling: o que esta máquina oferece

Por `bench capabilities`, na própria máquina (o Windows tem a sua lista, descoberta lá):

| Métrica | Estado no macOS | Fonte |
| --- | --- | --- |
| Tempo de parede; tempo de CPU; page faults; memória de pico | Disponível | `steady_clock`, `getrusage` |
| Instruções, ciclos, parcela nos núcleos de desempenho, IPC | Disponível | `proc_pid_rusage` (processo, sem privilégio) |
| Amostragem de pilha **integrada** | Disponível | `/usr/bin/sample`, 1 ms, sem privilégio |
| Instruments Time Profiler e CPU Counters | Disponível, por comando do usuário; **não importado** (o `.trace` guarda nome do dispositivo e do usuário) | `xctrace` |
| DTrace, energia e frequência (`powermetrics`) | Indisponível: exigem root | — |
| Cache misses, erros de desvio, tráfego físico | Não medida | — |
| Unidades de execução | Não medida e não inferida | — |
| Contadores no Sandbox | Não suportada: o container não acessa a PMU, e nada é afrouxado | — |
| GPU | Não medida: fase futura | — |

Nada foi instalado, e nenhum privilégio foi pedido. No Windows, ciclos e instruções aparecem como indisponíveis (o TSC não é
apresentado como ciclos do núcleo), e a pilha, como não suportada sem elevação; WPR, WPA e o profiler do Visual Studio são
detectados e deixados ao usuário.

## Investigação completa (Apple M5, Cerne Native, Apple clang 21, `-O2`)

Broadphase de colisões (`colisoes`): contar pares de esferas que se tocam. Pedidos em [investigacao/](investigacao) e resultados
brutos, com todas as amostras, em [resultados/](resultados). 10 rodadas × 5 lotes ≥ 5 ms, 120 ms de aquecimento, ordem sorteada.
Reprodução: `node cli/cerne.mjs bench run docs/fase-3/investigacao/2-mudanca.json --trust-host-code`.

**1. Código correto e medição inicial.** Mediana por chamada; todas as variantes conferem com a referência.

| n | todos contra todos | grade uniforme | ordenar e varrer |
| --- | --- | --- | --- |
| 64 | 0,753 µs | 2,28 µs (0,33×) | 0,590 µs (1,28×) |
| 256 | 11,4 µs | 12,9 µs (0,88×) | 6,85 µs (1,66×) |
| 512 | 44,6 µs | 28,8 µs (1,55×) | 21,5 µs (2,08×) |
| 1.024 | 177,6 µs | 63,4 µs (2,80×) | 61,1 µs (2,91×) |
| 4.096 | 2.830 µs | 696 µs (4,06×) | 583 µs (4,85×) |

A grade, "a estrutura certa", **perde** do laço ingênuo até n = 256 e nunca vence a varredura nos tamanhos medidos.

**2. Hipóteses.** H1: a grade gasta o tempo visitando 27 células por esfera para contar cada par uma vez; visitar só a metade
"à frente" deve dar ao menos 1,5×. H2: copiar as esferas na ordem das células (sem índice) deve dar mais um ganho claro, por localidade.

**3. Mudança e nova medição** (speedup sobre a grade original, com intervalo de 95 %):

| n | meia vizinhança (H1) | + cópia por célula (H2) | varredura |
| --- | --- | --- | --- |
| 64 | 2,00 [1,95–2,07] | 2,01 [1,98–2,09] | 3,82 |
| 256 | 2,03 [1,99–2,07] | 2,12 [2,07–2,18] | 1,87 |
| 512 | 1,95 [1,92–1,98] | 2,15 [1,99–2,19] | 1,33 |
| 1.024 | 2,12 [2,08–2,16] | 2,29 [2,26–2,34] | 1,03 |
| 4.096 | 3,25 [3,20–3,33] | 3,92 [3,79–4,05] | 1,19 |

- **H1 sustentada, mas incompleta:** perto de 2× até 1.024, e mais de 3× em 4.096 — mais do que metade do trabalho explicaria.
- **H2 refutada como enunciada:** até 1.024 a cópia acrescenta de 0 a 10 % (em n = 64, os intervalos se sobrepõem). Só em 4.096
  o efeito é claro (cerca de 20 %).
- A varredura continua a melhor em n = 64. Nenhuma estrutura vence em todos os tamanhos.

**4. Por que 3× em 4.096?** Contadores reais do processo, por esfera: a grade original passa de 1.014 instruções e 266 ciclos
(n = 1.024, IPC 3,8) para 1.257 e 735 (n = 4.096, IPC **1,7**). As instruções crescem 24 %, os ciclos 2,8×. H3: o desvio
`if (j > i && …)`, que a meia vizinhança elimina, fica imprevisível. Teste: a **mesma** grade, com a condição sem desvio.

| n | grade | `j > i` sem desvio | instruções por esfera | ciclos por esfera | IPC |
| --- | --- | --- | --- | --- | --- |
| 1.024 | 62,5 µs | 49,6 µs — 1,26× [1,25–1,28] | 1.014 → 1.204 | 265 → 210 | 3,8 → 5,7 |
| 2.048 | 234 µs | 116 µs — 2,03× [2,01–2,06] | 1.098 → 1.314 | 497 → 243 | 2,2 → 5,4 |
| 4.096 | 690 µs | 359 µs — 1,92× [1,89–1,94] | 1.257 → 1.526 | 732 → 379 | 1,7 → 4,0 |

**Mais instruções e menos tempo.** Uma mudança que só troca o desvio recupera cerca de metade dos ciclos: evidência experimental a
favor de H3. **Não é prova:** erros de previsão não foram medidos (sem contador, sem privilégio), a troca também muda o código
gerado, e o IPC em 4.096 continua abaixo do de 2.048, o que H3 não explica.

**5. Repetição.** Outra seed de entrada e outra ordem: mesmas conclusões, speedups a até 5 % dos anteriores (a varredura em 1.024
passa de 1,03× a *inconclusiva*). **Cerne Sandbox com GCC 13** (outro compilador, outro ambiente, sem razão entre os dois): H1 se
repete (1,74× a 3,45×), mas em 4.096 a cópia ficou **mais lenta** que a meia vizinhança sozinha (243 contra 213 µs), com avisos
de deriva entre rodadas. O efeito de H2 depende do ambiente e não é uma conclusão geral.

**Limite importante:** a entrada é a mesma em toda chamada. Em n pequeno, o preditor pode aprender o padrão inteiro, o que um jogo
com esferas em movimento não ofereceria. O próprio experimento declara isso.

## Evidência por requisito

| Requisito | macOS ARM64 | Windows x64 | Evidência |
| --- | --- | --- | --- |
| Benchmark nativo real, com autorização das fontes exatas | PASS | BLOCKED | `verify:performance`, navegador |
| Sandbox GCC e Clang, identificado como tal | PASS (AArch64) | BLOCKED (x86-64) | idem |
| Aquecimento fora, região delimitada, amostras preservadas, entradas reproduzíveis | PASS | BLOCKED | `verify:performance` |
| Variante incorreta, instável, que não compila, trava, sai, cala, estoura limite: classe própria e sem tempo | PASS | BLOCKED | `verify:performance`, navegador |
| Proteção contra eliminação | PASS | BLOCKED | o tempo acompanha a entrada; o laço está no Assembly |
| Estatística contra valores independentes | PASS | BLOCKED | `stats.test.ts`, `analysis.test.ts` |
| 31 experimentos, toda variante sem warnings e correta, em cada compilador | PASS | BLOCKED | `verify:performance` |
| Níveis O0–O3 reais, Assembly, SIMD por detecção | PASS (AArch64, NEON) | BLOCKED (MSVC, x86-64, SSE, AVX2) | `verify:performance` |
| Threads: ponto pedido é o executado, curvas, limites modelados | PASS | BLOCKED | `verify:performance`, navegador |
| Cancelamento imediato; nenhum processo, pasta ou container deixado | PASS | BLOCKED | `verify:performance`, navegador |
| Um benchmark por vez; nunca ao lado do Debugger; chave e origem | PASS | BLOCKED | `verify:performance` |
| Profiling: capacidades por métrica; amostragem real de CPU | PASS | BLOCKED (amostragem integrada: N/A, exigiria elevação) | `verify:performance`, navegador |
| Histórico, exportação, importação, adulteração recusada, outra máquina sem razão | PASS | BLOCKED | `test`, navegador |
| Arquivo de outra plataforma real, aberto aqui | BLOCKED (não há resultado do Windows) | BLOCKED | portabilidade; a interface foi testada com ambiente sintético, rotulado "(teste)" |
| Backup leva progresso, domínio, notas, cartões e rascunhos | PASS (ida e volta, inclusive CRLF) | BLOCKED (transferência entre as máquinas) | `storage.test.ts` |
| Progresso, tentativas, domínio e rascunhos intactos | PASS | BLOCKED | navegador (IndexedDB) |
| Fases 1A, 1B, 1C e 2 sem regressão | PASS | BLOCKED | `verify:runtime`, `sandbox`, `debugger`, `browser` |
| Operação por teclado; 1440, 1024 e 390 px; zero erros; só requisições locais | PASS | BLOCKED | navegador |
| GPU, Unreal Insights | N/A | N/A | fora do escopo |
| Contadores de cache e de desvio | N/A | N/A | não medidos e não estimados |

## Portões no macOS

`npm run validate:platform`, em sequência, sem sessão de debugging aberta, sobre `f6eae90` com a árvore limpa.

| Comando | macOS ARM64 | Tempo | Windows x64 |
| --- | --- | --- | --- |
| `npm run typecheck` | PASS | 1 s | BLOCKED |
| `npm test` | PASS: 1812 aprovados, 583 pulados (suítes `verify:*`, que rodam por seus comandos) | 21 s | BLOCKED |
| `npm run verify:runtime` | PASS: 145 aprovados, 115 pulados (casos do debugger e condicionais) | 2 min 25 s | BLOCKED |
| `npm run verify:sandbox` | PASS: 68 | 1 min 14 s | BLOCKED |
| `npm run verify:debugger` | PASS: 303 | 4 min 22 s | BLOCKED |
| `npm run verify:performance` | PASS: 66 (Apple clang nativo, GCC e Clang no Sandbox, serviço, CLI) | 17 min 27 s | BLOCKED |
| `npm run verify:browser` | PASS: 186 aprovados, 0 reprovados | 9 min 43 s | BLOCKED |
| `npm run build` | PASS | 1 s | BLOCKED |
| portabilidade (ler resultados medidos na outra plataforma) | N/A: ainda não há resultado do Windows | — | BLOCKED |

Duas ressalvas. A linha "portabilidade: PASS" gravada naquela evidência só leu resultados do próprio Mac e **não conta**; o script foi
corrigido para dizer N/A nesse caso ([repetição](validacao-darwin-arm64-parcial.json)). Depois de `f6eae90` mudaram só essa etapa do
script, este relatório e o roteiro do Windows: nenhum código da plataforma, do motor ou das suítes.

Uma execução anterior de `verify:browser` ficou parada e foi interrompida (ver "Problemas encontrados"); a da tabela é completa e
posterior à correção.

`verify:cpp` não foi repetido: nenhum exercício mudou.

## Interface

Medido pelo roteiro do navegador, com um resultado aberto: trocar de aba até a tela ser redesenhada, p50 16,3 ms, p95 25,2 ms, máximo 28,4 ms (n = 30; piso de 16,7 ms a 60 Hz). Cancelar uma medição: 93 ms. Os oito cenários da Fase 2 seguem com p50 entre 17,1 e 17,7 ms, e o heap, estável em seis voltas (79,7 → 80,0 MiB).
Os controles da configuração são conferidos pelo corpo do pedido que chega ao serviço. Nada executa ao abrir uma página.
O código dos experimentos é carregado sob demanda (172 kB, 40 kB com gzip), fora do pacote inicial.

Capturas reais em [capturas/](capturas): [comparação](capturas/03-comparacao.webp), [amostras](capturas/04-amostras.webp),
[Assembly](capturas/05-assembly.webp), [variante incorreta](capturas/09-incorreta.webp), [pilha amostrada](capturas/10-pilha.webp),
[memória](capturas/11-memoria.webp), [escala com Amdahl](capturas/13-escala-amdahl.webp), [compilador](capturas/14-compilador.webp),
[Sandbox](capturas/15-sandbox.webp), [Debugger](capturas/16-debugger.webp), [histórico](capturas/17-historico.webp) e larguras. Vêm do
roteiro, com planos curtos: os avisos de aquecimento curto e de ruído são verdadeiros. A entrada "Processador de teste ·
Windows 11 (teste)" no histórico é o arquivo sintético que o roteiro importa para testar a identificação de outra
máquina; **não** é uma medição no Windows.

## Problemas encontrados e corrigidos

- Cancelar no Sandbox era classificado como falha de infraestrutura. Corrigido no motor.
- Depois de medir, a página podia dizer que outra medição estava em andamento (resposta de estado velha). Corrigido.
- Textos do aluno eram gravados só ao sair do campo. Agora a cada mudança.
- A coluna do veredito saía da vista em tabelas largas; histogramas grossos demais; rótulos de borda cortados. Corrigidos.
- **O roteiro do navegador podia ficar parado sem prazo:** no macOS, o Chrome do usuário e o headless do teste são o mesmo
  aplicativo, e uma aba aberta nele ocultou a página testada, que deixou de desenhar quadros. Uma execução ficou parada assim e
  foi interrompida. Agora a página é mantida visível e toda chamada tem prazo; provado abrindo abas por cima.

## Limitações

- Windows x64: nada foi executado (acima). As flags do MSVC, o Assembly MASM e as capacidades têm testes de unidade; a detecção por CIM só existe no código. Nada disso rodou na máquina.
- Sem afinidade de núcleo: no Apple Silicon o sistema escolhe o núcleo; a parcela em núcleos de desempenho é registrada.
- Contadores do macOS são do processo inteiro e incluem o pouco que a moldura executa entre as leituras. A documentação pública
  não detalha sua granularidade.
- Cada amostra é uma média de lote: caudas de latência por chamada não são observáveis.
- O bootstrap percentil com poucas rodadas é aproximado; abaixo de 6 rodadas não há intervalo.
- O Cerne Native não isola nada. O resultado é um arquivo: a validação recusa incoerências, mas não é um atestado.
- A amostragem de pilha não existe no Windows (exigiria elevação) nem no Sandbox.
- Os testes exigem comportamento, não tempos: uma regressão de desempenho da própria plataforma não os reprova.

## Arquivos alterados

`git diff --stat aa4691d..feat/cerne-performance`. Novos: `src/performance/`, `cli/bench/`, `src/features/performance/`, quatro páginas,
`cli/performance.verify.test.ts`, `scripts/{verify-performance,validate-platform}.mjs`, `scripts/browser/performance.mjs`, `docs/fase-3/`.
Alterados, com mudanças localizadas: `cli/{main,process,toolchains}.ts`, `cli/debugger/{server,command}.ts`,
`cli/sandbox/{profile,environment}.ts`, `src/runtime/contract.ts`, `src/features/debugger/{Workbench.tsx,connection.ts}`, `src/App.tsx`,
`src/app/{Shell.tsx,searchIndex.ts}`, `scripts/{workbench,verify-browser}.mjs`, `scripts/browser/cdp.mjs`, testes, `package.json`,
`README.md`, `CLAUDE.md`. Nenhuma aula, exercício, ID ou arquivo de `docker/` mudou. Nenhuma dependência nova.
