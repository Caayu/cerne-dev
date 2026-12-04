# Fase 3 — Performance Engineering Lab: relatório técnico

**Estado: implementada e validada no macOS ARM64 e no Windows x64. Pendente só o que exige as duas máquinas juntas (backup e
resultado do Windows abertos no Mac) e a repetição no Mac dos portões cujo código mudou no Windows (ver "Pendências no macOS").**

Branch `feat/cerne-performance`, a partir de `aa4691d` (main). Integrada na `main` com **aprovação provisória**: nenhuma falha
conhecida; o que falta exige o Mac (ver "Pendências no macOS") e fica BLOCKED, não PASS.

| Plataforma | Resultado |
| --- | --- |
| macOS 27.2.1, Apple M5 (4 Super + 6 Efficiency), 16 GB, arm64 | **PASS** — os oito portões, sobre `f6eae90` ([evidência](validacao-darwin-arm64.json)) |
| Windows 11 Pro 10.0.26300, Ryzen 7 5800X (8 núcleos, 16 lógicas), 32 GB, x64 | **PASS** — os oito portões e a portabilidade, sobre `c901be6` ([evidência](validacao-win32-x64.json)); conferência manual no [roteiro](VALIDACAO-WINDOWS.md) |

Ambiente do macOS: Apple clang 21.0.0, Node 24.22.0, Docker Desktop 29.5.3 (linux/arm64; GCC 13.3, Clang 18.1), Chrome 158.
Ambiente do Windows: MSVC 19.52 (Visual Studio 18), Clang 22.1.3 (x86_64-pc-windows-msvc), Node 24.12.0, Docker Desktop 29.10.1
(linux/amd64, backend WSL 2; GCC 13.3, Clang 18.1), Chrome.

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

## Reprodução no Ryzen 7 5800X (Windows 11, Cerne Native, Clang 22.1.3 `-O2`)

Os mesmos pedidos, sem mudar uma linha: mesmas fontes, mesmas seeds, mesmo plano (10 rodadas × 5 lotes). Resultados em
[resultados/](resultados) (`*-win32-x64`, e `*-linux-x64` para o Sandbox). Sem contadores de instruções e ciclos: no Windows um
processo comum não os lê, e a Cerne não pede elevação. **Nenhuma razão é calculada entre o Mac e o Ryzen**: comparam-se as
conclusões de cada máquina, não os tempos.

**1. Medição inicial.**

| n | todos contra todos | grade uniforme | ordenar e varrer |
| --- | --- | --- | --- |
| 64 | 1,62 µs | 2,49 µs (0,65×) | 1,22 µs (1,33×) |
| 256 | 25,4 µs | 13,3 µs (1,91×) | 12,8 µs (1,99×) |
| 512 | 103,9 µs | 30,3 µs (3,43×) | 38,1 µs (2,73×) |
| 1.024 | 409 µs | 164 µs (2,50×) | 107 µs (3,82×) |
| 4.096 | 6,45 ms | 971 µs (6,64×) | 1,19 ms (5,42×) |

Aqui a grade já vence o laço ingênuo em n = 256 e vence a varredura em 512 e 4.096, o que no M5 não acontecia. Mas o tempo da
grade cresce 5,4× de 512 para 1.024, com a densidade constante: o trabalho por esfera deveria ficar quase igual.

**2–3. Mesmas hipóteses, nova medição** (speedup sobre a grade original, intervalo de 95 %):

| n | meia vizinhança (H1) | + cópia por célula (H2) | varredura |
| --- | --- | --- | --- |
| 64 | 1,45 [1,44–1,46] | 1,48 [1,47–1,49] | 2,02 |
| 256 | 1,52 [1,52–1,54] | 1,58 [1,56–1,59] | 1,04 |
| 512 | 1,52 [1,51–1,54] | 1,61 [1,59–1,62] | 0,79 |
| 1.024 | 4,12 [4,07–4,17] | 4,29 [4,22–4,35] | 1,53 |
| 4.096 | 2,13 [2,10–2,15] | 2,46 [2,43–2,48] | 0,82 |

- **H1 sustentada:** de 1,45× a 2,1× fora de n = 1.024 — e **4,1×** em 1.024, onde a grade original tinha o salto. Mais do que
  metade do trabalho explicaria, como no M5, mas em outro tamanho (lá o excesso apareceu em 4.096).
- **H2, efeito pequeno e dependente do tamanho:** de 3 % a 6 % até 1.024, cerca de 16 % em 4.096. Mesma leitura do M5: não é o
  "ganho claro" enunciado, exceto no maior tamanho.
- Com a meia vizinhança, a grade vence a varredura de n = 256 em diante; a varredura continua a melhor em n = 64.

**4. O desvio** (pedido 5, a mesma grade com `j > i` sem desvio):

| n | grade | `j > i` sem desvio | meia vizinhança |
| --- | --- | --- | --- |
| 1.024 | 164 µs | 80,9 µs — 2,02× [2,00–2,10] | 39,8 µs — 4,11× |
| 2.048 | 414 µs | 288 µs — 1,43× [1,42–1,44] | 188 µs — 2,21× |
| 4.096 | 973 µs | 765 µs — 1,27× [1,27–1,28] | 461 µs — 2,11× |

Trocar só o desvio recupera metade do tempo exatamente onde está o salto (1.024) e cada vez menos depois. É a mesma direção do
M5, deslocada para um n menor: evidência a favor de H3 também no Zen 3. **Aqui é mais fraca que no Mac:** sem contadores, não há
instruções, ciclos nem IPC para mostrar que o código faz mais e demora menos; erros de previsão, como lá, não foram medidos.

**5. Repetição.**

- **Outra seed e outra ordem** (pedido 3): H1 de 1,42× a 3,83× (3,8× em 1.024 de novo). Em 1.024, a cópia deixa de acrescentar
  algo (3,74× contra 3,83×, intervalos sobrepostos); em 4.096 continua (2,45× contra 2,10×). A grade original desta entrada leva
  44 µs em 512, contra 30 µs com a seed 1: o custo depende da disposição das esferas, não só de n.
- **MSVC 19.52 `/O2`** (pedido 2, outro compilador na mesma máquina): mesmas conclusões — H1 de 1,44× a 2,23× e 3,83× em 1.024;
  a cópia acrescenta de 4 % a 16 %; a varredura perde da grade de 512 em diante, exceto em 1.024.
- **Cerne Sandbox com GCC 13.3, x86-64** (pedido 3 no container): H1 de 1,66× a 2,99×; em 4.096 a cópia ficou **mais rápida** que
  a meia vizinhança sozinha (395 contra 469 µs) — o oposto do Sandbox no M5 (AArch64), onde ficou mais lenta. Confirma que o
  efeito de H2 depende do ambiente.

**O que muda em relação ao M5.** As hipóteses se sustentam nas duas máquinas; o que muda é **onde**: o tamanho em que a grade
passa a valer a pena, o tamanho em que o desvio pesa e se a cópia ajuda no Sandbox. "Qual estrutura é a melhor" não tem resposta
fora de uma máquina, um compilador e uma entrada — que é o que o experimento quer ensinar.

Resultado representativo exportado para importar no Mac: [colisoes-win32-x64](resultados/colisoes-win32-x64.cerne-benchmark.json)
(o experimento como vem, MSVC `/O2`, n = 512, 15 rodadas).

## Evidência por requisito

| Requisito | macOS ARM64 | Windows x64 | Evidência |
| --- | --- | --- | --- |
| Benchmark nativo real, com autorização das fontes exatas | PASS | PASS (MSVC e Clang) | `verify:performance`, navegador |
| Sandbox GCC e Clang, identificado como tal | PASS (AArch64) | PASS (x86-64) | idem |
| Aquecimento fora, região delimitada, amostras preservadas, entradas reproduzíveis | PASS | PASS | `verify:performance` |
| Variante incorreta, instável, que não compila, trava, sai, cala, estoura limite: classe própria e sem tempo | PASS | PASS | `verify:performance`, navegador |
| Proteção contra eliminação | PASS | PASS | o tempo acompanha a entrada; o laço está no Assembly |
| Estatística contra valores independentes | PASS | PASS | `stats.test.ts`, `analysis.test.ts` |
| 31 experimentos, toda variante sem warnings e correta, em cada compilador | PASS | PASS (MSVC, Clang; GCC e Clang no Sandbox) | `verify:performance` |
| Níveis O0–O3 reais, Assembly, SIMD por detecção | PASS (AArch64, NEON) | PASS (MSVC `/Od`–`/O2`, Clang O0–O3, x86-64, SSE e AVX2 medidos, NEON recusado) | `verify:performance` |
| Threads: ponto pedido é o executado, curvas, limites modelados | PASS | PASS (1 a 16) | `verify:performance`, navegador |
| Cancelamento imediato; nenhum processo, pasta ou container deixado | PASS | PASS (600 ms com a medição em andamento) | `verify:performance`, navegador |
| Um benchmark por vez; nunca ao lado do Debugger; chave e origem | PASS | PASS | `verify:performance` |
| Profiling: capacidades por métrica; amostragem real de CPU | PASS | PASS (capacidades; amostragem integrada: Não suportada, exigiria elevação — dito na interface) | `verify:performance`, navegador |
| Histórico, exportação, importação, adulteração recusada, outra máquina sem razão | PASS | PASS | `test`, navegador |
| Arquivo de outra plataforma real, aberto aqui | BLOCKED (o resultado do Windows está em [resultados/](resultados); falta abrir no Mac) | PASS (os cinco do Mac, pelo CLI e pela interface) | portabilidade; a interface foi testada com ambiente sintético, rotulado "(teste)" |
| Backup leva progresso, domínio, notas, cartões e rascunhos | PASS (ida e volta, inclusive CRLF) | PASS na mesma máquina; BLOCKED a transferência entre as duas | `storage.test.ts` |
| Progresso, tentativas, domínio e rascunhos intactos | PASS | PASS | navegador (IndexedDB) |
| Fases 1A, 1B, 1C e 2 sem regressão | PASS | PASS | `verify:runtime`, `sandbox`, `debugger`, `browser` |
| Operação por teclado; 1440, 1024 e 390 px; zero erros; só requisições locais | PASS | PASS | navegador |
| GPU, Unreal Insights | N/A | N/A | fora do escopo |
| Contadores de cache e de desvio | N/A | N/A | não medidos e não estimados |

## Portões

`npm run validate:platform`, em sequência, sem sessão de debugging aberta, com a árvore limpa: no macOS sobre `f6eae90`, no
Windows sobre `c901be6` (terceira execução; as duas primeiras revelaram os defeitos de "Problemas encontrados").

| Comando | macOS ARM64 | Tempo | Windows x64 | Tempo |
| --- | --- | --- | --- | --- |
| `npm run typecheck` | PASS | 1 s | PASS | 1 s |
| `npm test` | PASS: 1812 aprovados, 583 pulados (suítes `verify:*`, que rodam por seus comandos) | 21 s | PASS: 1823 aprovados, 577 pulados | 51 s |
| `npm run verify:runtime` | PASS: 145 aprovados, 115 pulados (casos do debugger e condicionais) | 2 min 25 s | PASS: 146 aprovados, 114 pulados | 6 min 42 s |
| `npm run verify:sandbox` | PASS: 68 | 1 min 14 s | PASS: 68 | 2 min 41 s |
| `npm run verify:debugger` | PASS: 303 | 4 min 22 s | PASS: 303 | 10 min 54 s |
| `npm run verify:performance` | PASS: 66 (Apple clang nativo, GCC e Clang no Sandbox, serviço, CLI) | 17 min 27 s | PASS: 84 (MSVC e Clang nativos, GCC e Clang no Sandbox, serviço, CLI) | 54 min 20 s |
| `npm run verify:browser` | PASS: 186 aprovados, 0 reprovados | 9 min 43 s | PASS: 185 aprovados, 0 reprovados | 13 min 15 s |
| `npm run build` | PASS | 1 s | PASS | 2 s |
| portabilidade (ler resultados medidos na outra plataforma) | N/A: ainda não havia resultado do Windows | — | PASS: os cinco resultados do Mac | 0 s |

Duas ressalvas. A linha "portabilidade: PASS" gravada naquela evidência só leu resultados do próprio Mac e **não conta**; o script foi
corrigido para dizer N/A nesse caso ([repetição](validacao-darwin-arm64-parcial.json)). Depois de `f6eae90` mudaram só essa etapa do
script, este relatório e o roteiro do Windows. **Depois disso, as correções do Windows (`243f77d` a `c901be6`) mudaram código da
interface, do motor e das suítes:** os portões afetados precisam ser repetidos no macOS (ver "Pendências no macOS").

No Windows, `verify:browser` tem uma verificação a menos que no macOS: "pilha amostrada" é N/A, porque a amostragem de CPU exige
elevação e a Cerne não a pede. A interface diz isso no lugar do botão.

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

No Windows (duas execuções completas antes da final; cada defeito foi confirmado, corrigido e o teste repetido isoladamente):

- `243f77d` O teste do tar dependia de `mktemp`, `cat` e `rm`. Agora usa o Node e o tar do sistema; no Windows o modo do arquivo é
  conferido pela listagem do tar, porque o NTFS não guarda bits POSIX.
- `225f343` **Defeito da interface:** a previsão de layout dos Workbenches supunha LP64. O Windows x64 é LLP64 (`long` de 4 bytes),
  e a previsão mostrada contradizia a execução real. Agora é calculada para o modelo de dados do alvo do relatório.
- `828b43f` O Assembly do Clang no Windows (COFF, diretivas CodeView `.cv_file`/`.cv_loc`, símbolos do MSVC entre aspas) não era
  lido: nenhuma função aparecia. Teste com a saída real do Clang 22.1.3.
- `02bcf4b` Stride no MSVC: as duas variantes pediam vetorização desligada, que o MSVC não oferece por arquivo; o experimento
  inteiro era recusado. Quando **todas** as variantes pedem isso, no MSVC elas começam com a vetorização ligada (visível e
  reversível) e o texto do experimento diz que a diferença pode incluir SIMD; quando só algumas pedem, a recusa é o conteúdo.
- `9d24ec6` A inatividade do Debugger contava durante a preparação do container, lenta no Docker Desktop: uma sessão podia
  expirar antes de ficar pronta. A inatividade começa quando a sessão fica pronta; a duração máxima conta desde o pedido.
- `6514579` O teste de interrupção do Sandbox usava `kill('SIGINT')`, que no Windows é `TerminateProcess`: não testava o Ctrl+C.
  Agora gera um Ctrl+C real (console próprio, `AttachConsole` e `GenerateConsoleCtrlEvent`); o container que o teste antigo
  deixava causava os outros 29 FAIL. Caminhos do Windows entravam sem escape em literais C++ de dois testes.
- `f0b4068` A evidência dizia "limpo" mesmo se o código mudasse durante a execução. Agora compara o começo e o fim.
- `c901be6` Falha ao apagar a pasta temporária de um benchmark era descartada em silêncio; agora vira aviso no resultado.

## Limitações

- Windows x64: sem contadores de instruções e ciclos para um processo comum (o ETW exige elevação); a investigação no Ryzen não
  tem a parte de contadores do Mac. A linha de cache não é detectada no Windows ("não informada"). O MSVC não desliga a
  vetorização por arquivo. A amostragem de pilha integrada não existe sem elevação.
- No Assembly do MSVC aparecem, junto de `kernel`, as funções da biblioteca que ele emite no mesmo objeto, com os nomes
  decorados como o compilador os escreve.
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

## Pendências no macOS

Exigem o Mac; nenhuma foi feita nem simulada no Windows.

- Repetir `npm run validate:platform` sobre o commit integrado: o código mudou depois de `f6eae90` (tar, layout LLP64, parser de
  Assembly, builds iniciais do MSVC, inatividade do Debugger, teste de SIGINT, registro da validação, aviso de pasta).
- Abrir no Mac os resultados medidos no Windows (`resultados/*-win32-x64*`, `*-linux-x64*`): devem aparecer como importados,
  com Ryzen, Windows e o compilador, sem razão calculada contra os do Mac.
- Backup entre as máquinas: exportar no Mac e importar no Windows, e o inverso; conferir um rascunho com acentos e o domínio de
  uma aula nos dois.
