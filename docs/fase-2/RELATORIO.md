# Fase 2 — Interactive Engineering Workbenches: relatório técnico

Validado em 2026-12-03 em um Mac com Apple M5 (macOS 27.2.1), Docker Desktop 29.5.3 (linux/arm64), Node 24.22.0 e Chrome 158.
Implementação: commit `fb3d0a8`, branch `feat/cerne-interactive`, a partir de `b0dd787`.

## Arquitetura

```
src/workbenches/
  types.ts             contrato: objetivo, pré-requisitos, modelo, parâmetros, estado, ações, resultados, limites, investigações, critérios
  provenance.ts        as quatro origens de um número: simulação · calculado pelo modelo · observado · hipótese não verificada
  <bench>/<exp>/       model.ts (puro) → experiment.ts (contrato) → View.tsx (lê o estado e pede outro)
  host/                moldura única: cabeçalho, resultados com A/B, investigações, execução real, modelo e limites
  programs/            19 programas C++ gerados a partir do estado, com os valores que o modelo espera
  observed.ts          lê `chave = valor` da saída real e compara; a plataforma nunca produz essa saída
```

- O estado inteiro, inclusive o passo da simulação, pertence ao experimento. A animação só avança um índice.
- O estado é efêmero. Só o texto das explicações é gravado (rascunhos `workbench/…`). Nada altera progresso ou domínio.
- Reuso: Debugger Workbench, Cerne Runtime, Compiler Explorer, `StepControls`, `LabPanel`, `frameBudget` do laboratório de
  anatomia do frame. Nenhum compilador, debugger, runtime ou biblioteca gráfica novos.
- Cada experimento é carregado sob demanda e fica acessível pelo menu, pela busca global e pelo teclado.

## Experimentos, modelos e simplificações

Cada experimento mostra o modelo e todos os limites na própria página; aqui vão os principais. Todos têm três investigações,
menos Stack e Ownership, com quatro: 68 ao todo, conferidas por teste (`contract.test.ts`).

| Workbench · experimento | Modelo | Simplificação principal | Programa real |
| --- | --- | --- | --- |
| **Memory** · Stack e chamadas | gravador de eventos; frame = 16 B de controle + locais, múltiplo de 16 | tamanho real do frame é do compilador; sem inlining | `pilha` |
| Ponteiros, referências e cópias | regras de C++ com geração por objeto | posições conceituais; para no UB | `aliasing` |
| Heap | lista contígua, cabeçalho de 16 B, first/best/worst-fit, coalescing | não é o alocador de nenhum sistema | `alocador` (não comparado: o modelo não prevê) |
| Ownership | contadores de `unique/shared/weak_ptr` e ordem de destruição | só `make_shared`; uma thread | `ciclo-de-posse` |
| Layout | alinhamento natural por ABI (LP64, LLP64) | sem herança, `virtual`, bitfield, `alignas` | `layout` |
| AoS × SoA | linhas distintas tocadas, bytes úteis ÷ trazidos | não é cache miss nem tempo | `aos-soa` |
| **CPU** · Cache | um nível; LRU, FIFO, aleatória; 3C contra totalmente associativa | sem hierarquia, prefetch, TLB, coerência | `matriz` |
| Localidade | endereços do laço na cache LRU; varredura de tamanhos | taxa de miss, não tempo | `matriz` |
| Instruções | máquina inventada: 8 registradores, 14 instruções | contagem de instruções, não ciclos | `acumulador` |
| Pipeline | 5 estágios em ordem, forwarding, desvio resolvido em EX | livro-texto; sem cache nem fora de ordem | N/A |
| SIMD | lanes, resto, alinhamento, AoS/SoA, sobre valores | operações não são tempo | `simd` (NEON/SSE) |
| **Concurrency** · Escalonador | round-robin com quantum e espera | não é o escalonador de nenhum SO | `contador-atomico` |
| Interleaving | passos indivisíveis; enumera todas as ordens | contagem não é probabilidade | `contador-atomico`, `compra` |
| Deadlock | mutexes sobre a mesma máquina; conta ordens travadas | `scoped_lock` é um passo | `dois-locks` |
| Ordem de memória | enumera execuções consistentes do fragmento de C++20; data race ⇒ UB | sem fences, RMW e laços | `mensagem` |
| Job system | list scheduling; T₁, T∞ e limite de Graham | despacho grátis; não é o Task Graph | `jobs` |
| **Rendering** · Transformações | `clip = P·V·M·local`, destro, z em [0, 1] | só rotação em Y | `mvp` |
| Rasterização | edge functions, 1/16 de pixel, top-left, perspectiva | uma amostra; sem recorte | `cobertura` |
| Depth buffer | `d = far(z − near)/(z(far − near))` quantizado | sem early-Z nem reversed-Z | `profundidade` |
| Texturas | LOD por derivada exata; erro RMS contra 64 amostras | sem anisotrópico | `mips` |
| Iluminação | Lambert, Phong, Blinn-Phong em uma esfera | empírico, não PBR | `brilho` |
| Frame budget | custos **hipotéticos**, Amdahl, vsync | nenhum número é medição | N/A |

Nenhum modelo é atribuído a Unreal, Lumen, Nanite, a um processador ou a uma GPU.

## Integração com execução real

- **Debugger Workbench:** o estado vira código em `/debugger/lab/<programa>`, com breakpoints sugeridos e roteiro. O término
  normal registra a saída como *observada* e volta ao experimento de origem. Código editado é mostrado, mas não comparado.
- **Cerne Runtime:** exporta o manifesto e importa o relatório, conferindo o programa e o hash das fontes.
- **Compiler Explorer:** só por clique. Nada é enviado sozinho.

## Critérios

| Critério | Resultado | Evidência |
| --- | --- | --- |
| Contrato em todos os 22 experimentos | PASS | `contract.test.ts` |
| Modelos corretos, independentes da interface (valores à mão, limites, invariantes) | PASS | 474 testes em `src/workbenches` |
| 68 investigações: solucionáveis, e a resposta não aparece antes | PASS | `contract.test.ts` |
| Todo controle com nome acessível e efeito real | PASS | navegador: 518 controles |
| Uma investigação completa por experimento, só pela interface | PASS | navegador: 22 |
| Pausar, avançar, reiniciar, A/B, estado ao navegar | PASS | navegador |
| Operação por teclado | PASS | navegador: um controle por experimento, vértices SVG, passos e busca global |
| Origem dos números sempre rotulada | PASS | navegador, `contract.test.ts` |
| 19 programas, GCC e Clang, sem warnings, parâmetros de fronteira, GDB lendo o processo | PASS | `verify:debugger` |
| Programas com o compilador nativo | PASS | `verify:runtime` (Apple clang 21) |
| Laboratório → Debugger → observado, 19 programas | PASS | navegador; `alocador` é só observado, sem valores a comparar |
| Código editado não é comparado; relatório de outro programa é recusado | PASS | navegador |
| Manifesto → Cerne Sandbox → relatório importado | PASS | navegador |
| Compiler Explorer por clique (x86-64) | PASS | navegador com `--remote`, um programa (`mips`) |
| Nenhum progresso alterado; rascunhos de exercícios preservados | PASS | navegador (IndexedDB) |
| 1440, 1280, 1024 e 390 px sem rolagem horizontal | PASS | navegador |
| Zero erros de JavaScript; só requisições locais | PASS | navegador (sem `--remote`) |
| Responsividade e memória | PASS | abaixo |
| Debugger e Sandbox em x86-64 nativo | BLOCKED | sem máquina x86-64 |
| Execução real de Pipeline e Frame budget | N/A | o modelo não tem equivalente observável sem profiler |
| Profiler de hardware, benchmarks, GPU, Unreal | N/A | fora do escopo |

## Gates

Em sequência, sem sessão de debugging aberta, sobre `6ac9419`. O commit seguinte muda só o momento de uma captura no roteiro.

| Comando | Resultado | Tempo |
| --- | --- | --- |
| `npm run typecheck` | sem erros | 1 s |
| `npm test` | 1554 aprovados; 571 pulados (suítes `verify:*`, que rodam por seus comandos) | 20 s |
| `npm run build` | concluído | 1 s |
| `npm run verify:runtime` | 145 aprovados, 115 pulados (casos do debugger, que rodam em `verify:debugger`, e os já condicionais) | 2 min 26 s |
| `npm run verify:sandbox` | 68 aprovados | 1 min 11 s |
| `npm run verify:debugger` | 303 aprovados | 4 min 18 s |
| `npm run verify:browser` | 160 aprovados, 0 reprovados | 7 min 9 s |
| `npm run verify:cpp` | não repetido: nenhum exercício mudou | — |

Antes de cada suíte Docker, um container foi iniciado e encerrado (contorno da época; a correção está em "Problemas encontrados").
Reprodução do navegador: `npm run verify:browser -- --shots docs/fase-2`. Saída bruta: [verificacao-navegador.json](verificacao-navegador.json).

## Responsividade e memória

Evento → quadro seguinte concluído, no servidor de desenvolvimento, a 60 Hz (piso de 16,7 ms):

| Cenário | p50 ms | p95 ms | máx ms | n |
| --- | --- | --- | --- | --- |
| Cache · colunas | 17,2 | 18,0 | 19,5 | 40 |
| Localidade · ways | 17,2 | 17,9 | 18,2 | 25 |
| Interleaving · seed (3 threads) | 17,1 | 19,0 | 24,1 | 30 |
| Jobs · workers | 17,7 | 23,7 | 28,4 | 40 |
| Rasterização · w | 17,5 | 35,8 | 41,3 | 40 |
| Texturas 1024, trilinear · câmera | 17,2 | 18,2 | 18,4 | 40 |
| Iluminação · azimute | 17,2 | 23,7 | 23,9 | 40 |
| Depth buffer · near | 17,1 | 17,4 | 20,3 | 35 |

Heap de JavaScript após coleta, seis voltas por todos os experimentos: 75,5 → 75,4 → 75,5 → 75,5 → 75,5 → 75,5 MiB.

## Problemas encontrados

- **Parâmetros fora do estado** (Ponteiros e Heap): "Reiniciar" e a navegação não restauravam um slider. Corrigido.
- Chave React duplicada em Ponteiros e sliders sem nome distinto no Depth buffer. Corrigidos.
- O fim do programa (GDB) e a saída (relay) chegam por caminhos independentes: o registro do observado agora espera a saída
  assentar. Uma sessão de outro parâmetro não é mais atribuída à página atual.
- LOD das texturas junto ao horizonte, `-0` no frame budget e três configurações que mostravam a resposta cedo. Corrigidos.
- No próprio roteiro: assinatura sensível à ordem de atributos, clique em link quebrado em duas linhas e saída da página
  antes de ler a chave do debugger. Corrigidos. Duas reduções declaradas: “Copiar código” (só altera a área de transferência)
  fica fora da varredura de efeito, e restaurar um código editado não é exercitado pelo navegador.
- **Docker ocioso (corrigido depois dos gates acima):** o Docker Desktop chega a negar pelo nome imagens que existem (todas,
  inclusive alheias ao projeto), até algum container iniciar; ainda as lista, e a inspeção pelo ID funciona. `inspectImage`,
  usado pelo Sandbox e pelo Debugger, passa a procurar o ID listado para aquela referência, com o rótulo do contexto
  conferido igual. Sem a imagem, a recusa é a mesma. Prova: cinco testes da decisão, e `debug doctor` e `sandbox doctor` no
  daemon real com a inspeção por nome recusada por um `docker` intermediário (sem a correção, `debug doctor` falhava). A
  negação espontânea não se repetiu em 8 min de espera depois da correção. Suítes repetidas: sandbox 68, debugger 303,
  navegador (só execução real) 31, sem falhas.

## Limitações

- Um modelo correto ainda é um modelo: nenhum prevê tempo, ciclos ou custo de máquina real.
- A verificação de uma explicação escrita é do aluno: a plataforma só a compara, lado a lado, com a referência.
- Pelo navegador, só `mvp` usa os breakpoints sugeridos e só `mvp` tem um segundo estado; nos demais, isso é coberto pelo
  serviço em `verify:debugger`. O Compiler Explorer foi conferido com um programa.
- A varredura prova que cada controle altera o que se vê, não que a alteração é correta: isso é dos testes de modelo.
- Ao recarregar a página, hipóteses, resultados observados e estado se perdem, por decisão.
- As medidas são de uma máquina rápida e do servidor de desenvolvimento, com Chrome headless.

## Capturas

| | |
| --- | --- |
| [Índice](01-indice.webp) | [Investigação concluída](02-investigacao-concluida.webp) |
| [Comparação A/B](03-comparacao-a-b.webp) | [Debugger com o código do experimento](05-debugger-mvp.webp) |
| [Observado ao lado do modelo](06-observado-mvp.webp) | Larguras [1280](largura-1280.webp), [1024](largura-1024.webp), [390](largura-390.webp) |

Os 22 experimentos, um a um: `experimento-<id>.webp`, nesta pasta.
