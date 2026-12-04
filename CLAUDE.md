# Cerne — formação em Gameplay Engineering (C++ e Unreal Engine)

Plataforma web de estudo, privada e local, de um único aluno: desenvolvedor web sênior (TypeScript/React/Node) que
não domina C++ nem desenvolvimento de jogos. Todo o conteúdo é em pt-BR, preservando os nomes técnicos em inglês.

## Direção da formação (decisão definitiva)

- **Objetivo profissional:** atuar como **Gameplay Engineer em um estúdio AAA, em especial a Obsidian
  Entertainment** — RPGs 3D, sistemas de gameplay, arquitetura, internals da engine e performance.
- **Não é** um curso de HD-2D, Paper2D, pixel art ou jogos 2D. Não proponha conteúdo nessa direção.
- Especialização principal: Gameplay Engineering com C++ e Unreal. Complementares: Game Systems, Engine
  Programming, Game AI, Performance, Graphics e Tools Programming.
- C++ e Unreal **não são cursos isolados**: a aplicação na engine aparece desde as primeiras aulas (toda aula tem
  uma seção `unreal`).
- Jogos como Avowed, The Outer Worlds e Skyrim servem como referência de **problemas de engenharia**; nunca copie
  assets nem presuma detalhes de implementação não documentados.
- As competências são ancoradas em vagas oficiais (Obsidian e outros estúdios AAA com Unreal), registradas em
  `src/content/career.ts` com link e data de leitura. Parafraseie; confira a redação no link antes de citar.
- O aluno deve aprender a programar, **não a pedir que uma IA programe**. Exercícios, desafios e o projeto são
  feitos sem IA; nenhuma funcionalidade da plataforma depende de API de IA.

### Currículo permanente: 14 áreas (`src/content/curriculum.ts`)

1 C++ Foundations · 2 Modern C++ Engineering · 3 Unreal Engine Foundations · 4 3D Mathematics for Games ·
5 Character & Movement Engineering · 6 Combat & Animation Engineering · 7 Gameplay Ability System · 8 Game AI
Engineering · 9 RPG Systems Engineering · 10 Professional Gameplay Architecture · 11 Unreal Engine Internals ·
12 Graphics & Performance Engineering · 13 Production Engineering · 14 AAA Gameplay Portfolio.

Cada área declara objetivo, competências mensuráveis, áreas pré-requisito, especializações, aulas (com
pré-requisitos explícitos), a entrega para a vertical slice e um problema aberto de defesa.

### Profundidade obrigatória

Cinco **níveis** (`Tier`): fundamental, intermediário, avançado, profissional, especialista.

Todo sistema relevante é ensinado progressivamente em dez **camadas** (`DepthLayer`), e cada aula declara quais cobre:

1. fundamentos matemáticos e computacionais
2. algoritmos e estruturas de dados
3. implementação independente em C++ padrão
4. implementação profissional na Unreal Engine
5. funcionamento interno da engine
6. trade-offs arquiteturais
7. custos de CPU, GPU e memória
8. debugging, profiling e otimização
9. problemas de produções reais
10. testes e critérios de qualidade

O currículo já contempla, com pré-requisitos: IA avançada (Utility AI, GOAP, HSM, Behavior Trees, StateTree, EQS,
pathfinding, steering, crowds, IA tática, memória de NPC, rotinas, comportamento emergente, multiagente, LOD de
IA); C++ avançado (metaprogramação, memória, allocators, SIMD, concorrência, data-oriented design, leitura de
Assembly, otimizações do compilador); Unreal avançada (gráficos, shaders, RHI, RDG, Mass Entity, networking,
física, animação, ferramentas de editor, leitura do código-fonte); sistemas de RPG (diálogo não linear, quests,
facções, reputação, persistência, interações sistêmicas, ferramentas para designers).

Profundidade **não é volume de texto**. Aulas avançadas exigem rigor apoiado em documentação oficial, literatura
técnica, código-fonte verificável e palestras (GDC, Unreal Fest). Os exercícios evoluem de questões fechadas para
**problemas abertos**: projetar, implementar, testar e defender a solução, sem IA.

### Projeto longitudinal e carreira

- `src/content/projects.ts`: vertical slice de RPG 3D, um marco por área; cada sistema vira peça de portfólio
  (decisões, demonstração, limitações, métricas **medidas**).
- `src/content/career.ts`: matriz de competências das vagas, banco de entrevista (perguntas em inglês), code
  review e debugging, vocabulário. Só cobre o que as aulas produzidas ensinam; o resto fica rotulado "planejado".

## Princípios pedagógicos

1. Prioridades, nesta ordem: qualidade pedagógica → correção e profundidade técnica → retenção e aplicação
   prática → interatividade → acabamento visual → quantidade. Dez aulas excelentes valem mais que cem rasas.
2. Trate o aluno como engenheiro experiente. Use TypeScript como ponte **e diga onde a analogia quebra**
   (callout `bridge`).
3. Progressão de cada conceito: problema real → intuição → modelo mental → visualização interativa → explicação
   técnica profunda → C++ padrão → aplicação na Unreal → correspondência com Blueprint → experimentação →
   exercício independente → revisão e avaliação de domínio.
4. Nunca introduza função, macro, tipo ou sintaxe sem explicar. Explique por que o código é escrito assim, as
   alternativas e as implicações (`notes` dos blocos de código explicam o porquê, não o quê).
5. Uma página de aula nunca é só texto: há figura, laboratório, código anotado, verificações rápidas.
6. Vocabulário técnico em inglês é ensinado de propósito (glossário com frase de uso, callout `english`).
7. Abrir ou ler não gera domínio. Quatro evidências independentes: **estudada** (todas as seções percorridas),
   **compreendida** (≥ 80% na compreensão, tudo respondido), **praticada** (exercícios verificados ou
   autoavaliados + práticas de campo evidenciadas), **dominada** (≥ 85% na avaliação de domínio mais recente).
   A avaliação feita antes do estudo é o diagnóstico que permite avançar.

## Regras de precisão (inegociáveis)

- **Baseline:** Unreal Engine **5.8 (hotfix 5.8.4)** e **C++20**, verificadas em 2026-12-03 — ver
  `src/content/baseline.ts`. Ao mudar a baseline, revise as aulas afetadas e atualize `verifiedOn`.
- Fontes primárias: documentação oficial da Epic (use as chaves de `epicDocs`; as URLs levam
  `?application_version=5.8`, porque a URL sem versão serve a documentação mais nova), cppreference e C++ Core
  Guidelines.
- **Não invente** APIs, assinaturas, comportamento interno nem números de benchmark. Se não foi confirmado em fonte
  oficial, descreva o objetivo e aponte a documentação, ou marque explicitamente como não confirmado.
- Distinga sempre: fato documentado · simplificação pedagógica (callout `simplification`, campo `simplified` das
  figuras, `simplification` dos labs) · comportamento dependente de plataforma/versão/compilador.
- **Nunca simule uma compilação.** Diferencie com rótulo visível: questão conceitual, simulação (laboratório),
  compilação real de C++ (Compiler Explorer, só por clique do aluno) e prática que depende da Unreal instalada.
  A Unreal não é executada nem simulada no navegador.
- Todo exercício `target: 'cpp'` tem `expectedStdout`, e sua solução precisa compilar sem warnings e produzir essa
  saída (`npm run verify:cpp`). O código inicial não pode já resolver o exercício.
- Nada de botão falso, funcionalidade cenográfica ou dado inventado apresentado como real. O que não existe aparece
  como **planejado**, sem controles.

## Arquitetura

Stack: React 19, TypeScript (strict), Vite, Tailwind CSS 4 (tokens em `src/index.css`), zustand + IndexedDB (`idb`),
CodeMirror 6 (editor e realce de sintaxe), Vitest. Sem backend, sem autenticação, sem serviços pagos.

```
src/
  content/        DADOS tipados — nenhuma lógica de interface
    schema.ts       tipos: Lesson, Section, Block, Question, CodeExercise, UnrealTask, Area…
    curriculum.ts   as 14 áreas e todas as aulas (produzidas e planejadas), trilha recomendada
    concepts.ts     conceitos e seus pré-requisitos (grafo acíclico)
    baseline.ts     versões e URLs oficiais verificadas
    debugDemos/     programas demonstrativos do debugger (dados; os breakpoints são achados por trecho único)
    activities.ts   Workbenches, Debugger e Performance Lab → conceitos (curado; o teste confere com os catálogos)
    lessons/<id>/   lesson.ts (+ figures.tsx) de cada aula produzida; index.ts é o registro
    glossary.ts     derivado das aulas     projects.ts, career.ts
    packages/       Fase 5: pacotes editoriais — format.ts, validate.ts e plan.ts (puros, usados pelo CLI), materialize.tsx,
                    report.ts (inventário e cobertura); installed/<id>.json, lock.json, installed.ts (GERADO) e history.json
                    são escritos só por `content import`
    revisions/      Etapa 8C: revisão de aulas em TypeScript por JSON declarativo — format, apply, view (hashes), validate,
                    plan e brief (puros); revised.ts (GERADO), lock.json, installed/ e history.json só por `content import|revert`
  debug/          contrato do Debugger Workbench: estados, operações, validação, comparação de paradas — puro, usado pelo serviço e pela interface
  runtime/        contrato de execução (contract.ts), manifesto, diagnósticos, veredito e relatório — puro, usado também pelo CLI
  labs/<id>/      meta.ts (objetivo, simplificação, experimentos) · sim.ts (modelo puro) · sim.test.ts · index.tsx
    registry.ts     registro com carregamento sob demanda      shared/  LabHost, StepControls, parts
  workbenches/    Fase 2: contrato de experimento (types.ts), catálogo, moldura (host/), um model.ts puro por experimento e os
                  programas C++ que levam o estado à execução real (programs/)
  performance/    Fase 3: contrato, estatística, análise, moldura de medição (C++), validação e os 31 experimentos — puro, usado pelo CLI
  learning/       lógica pura e testada: grading, srs (SM-2), mastery (evidências), recommend
    adaptive/       Fase 4: grafo de conhecimento, competências por conceito, retenção, lacunas, sessões — recalculado do
                    registro a cada leitura, nunca gravado (só a sessão em andamento e o resumo das encerradas)
  storage/        db.ts (IndexedDB) · store.ts (zustand, gravação com debounce) · backup.ts (exportar/importar)
  features/       debugger/ (Workbench: conexão, estado efêmero da sessão, editor e painéis) · lesson/ (página e blocos) · assessment/ (questões, avaliação de domínio) · editor/ (CodeMirror,
                  ExerciseView, compilerExplorer.ts e seu executor, LocalRuntime, ExecutionResult)
  pages/          painel, trilha, aprendizado (adaptativo), revisão, mapa, glossário, laboratórios, projeto, carreira, caderno,
                  configurações
  app/            Shell (navegação), CommandPalette + searchIndex (busca global), progress (hooks e marcas de domínio)
  ui/             primitives, RichText (marcação em linha), CodeBlock + highlight, diagram, BlueprintGraph
```

`cli/` é o Cerne Runtime local (Node, TypeScript por type stripping, sem dependências); `examples/runtime/` traz projetos
de exemplo. O navegador nunca executa nada na máquina: exporta manifesto e importa relatório, e um relatório importado
não altera progresso. O executor local **não é isolado**: exige `--trust-host-code`, não usa shell, só aceita a configuração
enumerada do contrato e nunca degrada um pedido (sanitizer sem suporte é recusa). Imports dentro de `src/runtime` e `cli`
levam `.ts`.

`cli/debugger/` é o serviço local do Debugger Workbench (`npm run workbench`; loopback, origem e chave verificadas): uma
sessão por container, com o perfil do Sandbox sem permissão a mais, GDB por GDB/MI e inspeção pela API Python
(`docker/debugger/`). O navegador só envia as operações enumeradas em `src/debug/contract.ts`; só o serviço monta comandos
do GDB. Os painéis mostram apenas o que o GDB leu: sem valor confiável, mostra-se o estado (ainda não declarada, otimizada,
ilegível…), nunca um número. O estado do debugger é efêmero (`debugStore`), não entra no IndexedDB e não altera progresso.
Mudar um arquivo de `docker/debugger/` exige `node cli/cerne.mjs debug build`. Uma demonstração nova precisa de saída
esperada e das afirmações do roteiro conferidas em `cli/debugger.verify.test.ts`.

`src/workbenches` separa modelo (`model.ts`, puro e testado), contrato (`experiment.ts`: estado, `observe`, investigações) e
apresentação (`View.tsx`, que lê o estado e pede outro; todo parâmetro vive no estado, para reiniciar, navegar e comparar
A/B). Todo valor na tela leva uma das quatro origens de `provenance.ts`. O estado é efêmero; só o texto das explicações é
gravado, em rascunhos `workbench/…`. A única evidência é a previsão conferida e a verificação em situação nova de uma
investigação: viram tentativas de contexto `investigation` (id `workbench:…`), ligadas aos conceitos de
`content/activities.ts`; nenhuma aula, cartão ou domínio muda. Um experimento novo entra no catálogo, em `activities.ts`, em
`contract.test.ts` (o estado que resolve cada investigação) e em `scripts/browser/experiments.mjs`; um programa novo é
verificado por `cli/workbenches.verify.test.ts`.

`src/performance` (puro) e `cli/bench` (motor) formam o Performance Lab; a interface fica em `src/features/performance`. Os
benchmarks usam o mesmo serviço, chave e origem do Debugger, uma medição por vez e nunca junto de uma sessão. O Cerne Native
exige `--trust-host-code` no serviço e a autorização daquelas fontes (digest) na página. Regras: toda variante é conferida
com a referência antes de ser medida, e a incorreta não tem tempo; nenhuma amostra é removida; superioridade só se o
intervalo a sustenta; ambientes ou entradas diferentes não têm razão calculada; nenhum contador é estimado; nada é elevado nem
instalado; nenhum código comum depende de um sistema (adaptadores em `cli/bench/{host,machine,capabilities,profiler}.ts`).
O resultado é versionado (`validate.ts` recalcula e recusa o incoerente) e fica em um banco próprio, limitado, separado do
progresso; só textos e código do aluno são rascunhos `performance/…`. Um experimento novo entra em `experiments/` e é coberto
por `experiments.test.ts` e por `cli/performance.verify.test.ts`; nenhum teste exige tempo absoluto ou speedup.

Regras de dependência: `content` não importa `features`/`pages`/`storage`; `learning` é puro (sem React, sem
IndexedDB); componentes leem o estado persistido só pelo `useStore`.

`cli/content/` é o Content Manager (`node cli/cerne.mjs content validate|inspect|import|verify|inventory|coverage|audit|export|revert|schema`). `audit`
aplica a rubrica estrutural de 100 pontos (`src/content/audit/rubric.ts`): mede o contrato que o portão não cobra e nunca pontua
mérito técnico; não é portão e não substitui `content.test.ts`. Um pacote
(`cerne-content-package` 1, JSON, exemplo em `examples/content/`) só produz aulas **planejadas** cujos pré-requisitos já estão
produzidos, nunca sobrescreve conteúdo de outro dono e não traz código: figuras declarativas e laboratórios de rastreamento
guiado. O import exige `--sandbox` ou `--trust-host-code` e compila de verdade soluções, códigos iniciais (que não podem passar)
e casos de laboratório; escreve com backup em `.cerne/content-backups/`, roda `vitest run src/content` e `tsc` e restaura tudo
se falharem. Nada sai por omissão (`removals` com motivo). Não edite `installed.ts`, `lock.json` nem `installed/` à mão:
`content verify` confere. Aulas, conceitos, laboratórios e perguntas de entrevista instalados entram nos registros normais
(`lessons`, `concepts`, `labs`, `interviewQuestions`, fim da `recommendedPath`) e passam pelos mesmos testes.

Uma aula escrita em TypeScript é revisada por `cerne-content-revision` 1 (especificação em `docs/editorial/REVISOES.md`;
esquemas gerados por `content schema`), uma camada aplicada em `lessons/index.ts` — o `lesson.ts` não é reescrito. A revisão
só acrescenta ou substitui por id, declara em `expects` o hash do que substitui, mantém figuras por referência (`keep`) e
nunca muda o que o progresso usa (ids, formato de questão, casos de exercício, evidências de prática, laboratórios). O import
compila de verdade o que mudou e usa a mesma transação dos pacotes. Mudou o formato? Mude os combinadores em
`packages/shape.ts`, rode `content schema`, atualize `REVISOES.md` e o exemplo. Editar um `lesson.ts` num trecho revisado é
conflito: reconcilie com `content export --without <id>`.

`cli/unreal/` é a Unreal Bridge (`node cli/cerne.mjs unreal detect|doctor|probe|build|test|trace`; só Windows x64). Só lê o que
está instalado: nada é instalado, baixado nem reparado. Os projetos de `unreal/` (`CerneBridge`, com módulo e testes
`Cerne.Bridge.*`; `CerneProbe`, só conteúdo) são copiados para `%LOCALAPPDATA%\Cerne\unreal\<versão>\` com marcador; pasta sem
marcador nunca é tocada. `probe`, `build`, `test` e `trace` exigem `--trust-host-code`. A engine lê a linha de comando crua: os
argumentos são citados pela ponte (`option`/`quoteArg`, que recusam aspas de fora). Falta de ambiente (o UBT sem Visual
Studio) é BLOQUEADO, nunca reprovação nem aprovação. Evidência gravada passa por `sanitize` (sem caminhos pessoais nem o bloco
`devices` da automação), e evidência de outra versão da engine diz a versão: a baseline continua sendo a de `baseline.ts`.
`CerneBridge` precisa compilar na 5.4 e na 5.8 (o que muda entre elas, como a pasta do .NET embutido e o tipo das flags de
teste, não pode ser fixado em uma versão). A classificação do MSVC no `doctor` segue o UnrealBuildTool: banimento e mínimo
pela versão do `cl.exe`, preferência pelo nome da pasta.

Bloco `activity` (`{ type: 'activity', kind, id, text }`): leva a uma atividade de `content/activities.ts`; a página aberta mostra
"Voltar à aula" (`?voltar=/aula/<id>#<seção>`, só endereços de aula existentes).

Marcação em linha (`Inline`): `` `código` ``, `**forte**`, `*ênfase*`, `[rótulo](https://…)`, `[[termo-id]]`,
`[[termo-id|rótulo]]`. Strings de código usam a template tag `code` de `content/helpers.ts`.

Persistência: fatias em `kv` (lessons, cards, notes, favorites, history, milestones, interview, drafts, adaptive) e log
append-only `attempts`. Mudou o formato persistido? Aumente a versão em `backup.ts`/`db.ts` e escreva a migração.

## Design

Interface escura única, sóbria e densa; referências de espírito: documentação moderna, Linear, Brilliant — sem
copiar. Um acento (âmbar). Cores semânticas têm significado fixo: info/azul = stack, automático, fluxo de execução;
violeta = heap, dinâmico, Blueprint; teal = estático, gerado por ferramenta, custo; accent = foco atual;
danger = erro/UB; ok = válido/dominado. Tipografia: IBM Plex Sans e JetBrains Mono. Classe `.label` só para
metadados.

Proibido: gradientes decorativos, glassmorphism, cards sem função, emojis, texto promocional, badges irrelevantes,
animação ornamental. Toda animação de laboratório é controlável (pausar, avançar, voltar, alterar parâmetros).
Acessibilidade: tudo operável por teclado, foco visível, `aria-*` em controles customizados, `prefers-reduced-motion`.

## Padrões de qualidade e verificação

```
npm run typecheck     # tsc --noEmit, sem erros
npm test              # vitest: integridade do conteúdo, labs, motor de aprendizagem, persistência
npm run verify:cpp    # compila DE VERDADE todas as soluções de C++ (rede; Compiler Explorer)
npm run verify:runtime # executa o Cerne Runtime com os compiladores desta máquina (ao mexer em cli/ ou src/runtime)
npm run verify:sandbox  # isolamento real em Docker (ao mexer em cli/sandbox ou docker/sandbox)
npm run verify:debugger # GDB e Docker reais (ao mexer em src/debug, cli/debugger, docker/debugger ou nas demonstrações)
npm run verify:performance # benchmarks reais, nativo e Docker (ao mexer em src/performance ou cli/bench); máquina ociosa
npm run verify:browser  # Chrome, Docker e GDB reais (ao mexer em src/workbenches, na Performance ou na página do Debugger)
node cli/cerne.mjs content verify   # pacotes e revisões coerentes (ao mexer em content/packages, content/revisions, lesson.ts revisado ou cli/content)
npm run build         # typecheck + build de produção
```

`src/content/content.test.ts` é o portão de qualidade de uma aula: estrutura mínima, conceitos cobertos por
compreensão e por domínio, avaliação de domínio variada (≥ 4 habilidades, ≥ 4 formatos, uma questão aberta, sem
repetir enunciados da compreensão), exercícios verificáveis, referências https, termos do glossário resolvidos.
Não afrouxe o teste para uma aula passar.

Antes de dar algo por pronto: os quatro comandos acima e uma passada no navegador (`npm run dev`) — navegação,
laboratórios respondendo, persistência após recarregar.

## Como criar uma aula

1. A aula já deve existir em `curriculum.ts` (id, nível, camadas, pré-requisitos). Declare os conceitos novos em
   `concepts.ts`, com `requires`.
2. Verifique os fatos nas fontes oficiais **antes** de escrever; registre URLs novas em `baseline.ts`.
3. Crie `src/content/lessons/<id>/lesson.ts` exportando `lesson: Lesson`, usando `cpp-build-pipeline` como modelo:
   objetivos, pré-requisitos, duração; seções na ordem da progressão pedagógica (a primeira é `problem`; há
   `model`/`intuition`, laboratório e `unreal`); erros comuns com sintoma, causa e correção; ≥ 6 questões de
   compreensão; ≥ 2 exercícios de programação (ao menos um `cpp` com `expectedStdout`, dicas progressivas e solução
   comentada); ≥ 2 práticas de campo (ao menos uma na Unreal, com evidências observáveis); desafios, sendo um
   problema aberto; ≥ 8 questões de domínio inéditas; resumo; ≥ 8 flashcards; glossário (com `usage` em inglês);
   ≥ 5 referências oficiais.
4. Figuras em `figures.tsx` com `@/ui/diagram` ou `@/ui/BlueprintGraph`; se abstraem o real, preencha `simplified`.
5. Registre a aula em `lessons/index.ts` e, se entrar na sequência, em `recommendedPath`.
6. Rode `npx vitest run src/content -t "<id>"` e `npm run verify:cpp -- -t "<id>"`; leia a aula inteira no navegador.

## Como criar um laboratório

1. Defina o objetivo pedagógico em uma frase: o que o aluno passa a entender que o texto sozinho não mostra.
2. `sim.ts`: modelo puro e determinístico, sem React; `sim.test.ts` cobre o comportamento ensinado.
3. `index.tsx` (export default): controles reais — alterar parâmetros e, quando houver passos, pausar, avançar e
   voltar (`useStepper`/`StepControls`). Use `LabPanel`, `LabNarration`, `Legend`.
4. `meta.ts`: `objective`, `simplification` (o que foi omitido em relação ao real — obrigatório) e ≥ 3 experimentos
   no formato prever → fazer → observar.
5. Registre em `labs/registry.ts` e referencie na aula com `{ type: 'lab', labId }`.


## Contrato de progressão pedagógica — introdução obrigatória

- Experiência em TypeScript não implica domínio de sintaxe, semântica ou toolchain de C++.
- O aluno inicia pela introdução Cerne 00; não exija conceitos C++/Unreal antes de ensiná-los.
- Defina termos novos no contexto da primeira ocorrência e explique sintaxe necessária antes do código. Glossário é reforço, não substituição.
- Antecipações explícitas são opcionais e não podem ser exigidas na avaliação antes do pré-requisito.
- Aumente a dificuldade pela profundidade do raciocínio, não pelo número de termos novos simultâneos.
- Toda aula nova precisa respeitar os contratos do schema e os testes existentes; não reduza critérios para aprovar conteúdo.


## Contrato de comentários em exercícios (obrigatório em toda aula, nova ou revisada)

Vale para `starter` e `solution.code` de todo exercício. Antes de comentar, releia a aula, os pré-requisitos, o nível,
o enunciado, os requisitos, o starter, a solução e os casos de teste daquele exercício. Revise um a um: sem
substituição global por regex e sem texto repetido entre exercícios.

**Starter**

- Proibido comentário genérico (`// TODO`, `// Coloque seu código aqui`, `// Acrescente aqui o necessário`). Um rótulo
  numerado só é aceito quando o enunciado o cita, e ainda assim com instrução específica.
- A instrução fica exatamente onde o aluno implementa ou altera a operação. Várias operações significativas pedem um
  comentário cada, seguido de espaço para o código. A solução do aluno não precisa ter o mesmo número de linhas.
- Oriente o raciocínio sem entregar a sintaxe. Em exercícios avançados, de debug ou de revisão, descreva etapas,
  responsabilidades e perguntas: não revele o algoritmo, a decisão arquitetural nem o defeito que o aluno deve achar.
- Quando o próprio código é o objeto de um code review e qualquer comentário entregaria os problemas, deixe o starter
  sem comentários novos.

**Solução**

- Comente cada operação relevante: o que faz, por que é necessária e, quando pertinente, a relação com memória,
  performance ou comportamento da linguagem.
- Use só o que o aluno já aprendeu até aquele ponto, ou explique o termo no próprio comentário.

**Ao editar**

- Mudou as linhas de uma solução? Atualize `solution.notes[].line` e os textos que citam número de linha.
- Preserve IDs, enunciados, requisitos e casos de teste. Rascunhos salvos continuam valendo sobre o starter novo.
- O starter continua sem resolver o exercício e a solução continua sem warnings (`npm run verify:cpp`).

## Contrato Cerne — revisão 02 e verificação por casos

- Ao produzir exercício com entrada variável, declare testCases (stdin, expectedStdout, label), com casos de fronteira e pelo menos duas entradas distintas. expectedStdout continua refletindo o primeiro caso.
- Verificação exige compilação sem warnings, execução completa, exitCode zero e todas as saídas. Casos públicos não impedem fraude deliberada nem provam a implementação: revisão e defesa continuam obrigatórias.
- Preserve IDs de conteúdo existente, acrescente novos exercícios quando ampliar objetivos e evite invalidar rascunhos.
- Laboratórios devem ter parâmetros significativos e modelos puros testados quando o assunto permite; rastreamento fixo é aceitável apenas quando explica algo que não pede variação. Não apresente modelos como hardware ou engine reais.
- Revisão 02: 10 aulas Modern C++ produzidas, cinco ainda planejadas (job systems, SIMD, Assembly, otimizações de compilador, design de APIs). Não marque as cinco como disponíveis sem conteúdo.
