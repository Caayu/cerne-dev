# Lote editorial 10 — anatomia do projeto, Actors e Components, ponte C++/Blueprint (2026-12-05)

Três revisões `cerne-content-revision` 1, release 1.0.0, escritas **localmente por IA** sobre a `main` `37a2849` (não houve
ZIP externo). São as três últimas aulas sem revisão: **38 das 38 aulas produzidas têm revisão**. Nenhum `lesson.ts` foi
reescrito, nenhum id mudou, nenhum starter, requisito, gabarito ou caso de teste antigo mudou e nenhuma tentativa
histórica foi recalculada. Nenhum laboratório, figura ou infraestrutura foi editado.

Depois da integração, a ponte recebeu a release **1.1.0** (última seção), que encerra a revisão editorial.

Na integração, a validação na Unreal era só de compilação com UBT/UHT e testes sem janela. O complemento do fim deste
relatório fez o que estava BLOCKED (Live Coding, reinstancing e editor com interface). Detalhes em
[unreal/LEIA-ME.md](unreal/LEIA-ME.md) e [unreal/EDITOR.md](unreal/EDITOR.md).

## Como foi instalado

Os dossiês foram exportados com `content export`; os `expects` das revisões são os hashes desses dossiês, nenhum foi
calculado ou inventado. As três passaram em `validate` e em `import --dry-run --sandbox` antes de qualquer instalação, e
foram instaladas com `import --sandbox`. Os JSONs em [revisoes/](revisoes/) são idênticos aos instalados.

A instalação foi **refeita duas vezes antes do commit** (quebra de linhas longas de código; uma frase imprecisa na
explicação de `m-review-turret`): os arquivos gerados, ainda não commitados, foram devolvidos ao estado da `main` pelo Git
e as três passaram de novo por dry-run e import. Por isso `history.json` mostra uma instalação por revisão, sem `revert`.

## Por aula

A nota estrutural não mede precisão técnica nem qualidade pedagógica. **Ela não subiu neste lote.**

| Aula | Rubrica antes → depois | Duração (min) | Compreensão por conceito | Domínio por conceito | Domínio (questões) | Exercícios | Práticas obrigatórias | Cartões |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ue-project-anatomy` | 98 → 98 | 80 → 100 | 4 / 2 / 2 / 2 | 3 / 4 / 5 / 4 | 9 → 11 | 4 → 5 | 4 → 5 | 12 → 15 |
| `ue-actors-components` | 97 → 97 | 110 → 135 | 4 / 2 / 3 / 1 / 2 | 5 / 3 / 3 / 4 / 6 | 10 → 12 | 4 → 5 | 3 → 4 | 15 → 18 |
| `ue-blueprint-cpp-bridge` | 98 → 97 | 90 → 125 | 2 / 2 / 2 / 2 | 5 / 4 / 5 / 4 | 9 → 11 | 4 → 5 | 3 → 4 | 12 → 15 |

Conceitos, na ordem das colunas: anatomia — `ue-project-layout`, `ue-modules`, `ue-build-chain`, `ue-iteration-loop`;
actors — `uobject-basics`, `actor-model`, `component-composition`, `transform-hierarchy`, `actor-lifecycle`; ponte —
`reflection-system`, `uproperty-exposure`, `ufunction-exposure`, `bp-cpp-boundary`. Todo conceito tem compreensão e ao
menos três questões de domínio. **`ue-project-layout` e `ue-iteration-loop` continuam sem exercício de programação.**

A ponte perdeu 1 ponto e actors continua com 9/10 em progressão: a ordem das seções novas não segue a sequência que a
rubrica procura. As três continuam sem atividade ligada (Workbench, Debugger ou Performance Lab). Nada foi reordenado nem
ligado só pela nota. Média das 38 aulas: 99,7; mínima 97 (`auditoria.md`).

**O que reabre:** "praticada" nas três (um exercício e uma prática novos em cada) e "estudada" nas três (seções novas).
Compreendida e dominada não mudam de critério.

## O que entrou

- **Anatomia:** investigação com três módulos (dois Runtime, um Editor), dependência pública e privada, arquivos gerados,
  `DLLEXPORT`/`DLLIMPORT`; seção sobre UHT e unidades de compilação (unity e unity adaptativo); `UnrealEd` e target de
  editor com o erro real do UBT; configurações que a engine do Launcher recusa; estado que sobrevive ao Live Coding;
  distribuição de binários. Exercício `e-diagnose-ubt` (diagnóstico, **autoavaliado**: o alvo é a Unreal), prática
  `t-two-modules`.
- **Actors e Components:** seções sobre posse, attachment e retenção pelo GC (com `IsValid` e `TWeakObjectPtr`) e sobre
  Tick, timers e delegates; `NewObject` + registro + anexo. Exercício `e-mark-reachable` (C++ padrão, 6 casos: um modelo
  de alcançabilidade, **não** o GC da Unreal), prática `t-retention-log`.
- **Ponte:** seções sobre `USTRUCT`, código gerado e invariante com ponto de extensão (cofre que um Blueprint estende sem
  furar a regra); compatibilidade de assets e Core Redirects. Exercício `e-guard-invariant` (C++ padrão, 6 casos), prática
  `t-invariant-override`.

## Correções no conteúdo que já existia

| Aula | Problema | Correção |
| --- | --- | --- |
| actors | `m-review-pickup` dizia "Ele compila"; `new UStaticMeshComponent()` **não compila** na 5.8.4 (C2665, `logs/27`) e `Glow` não estava entre os membros | enunciado, trecho e explicação corrigidos; linhas marcadas iguais (5, 13, 20) |
| actors | componente criado fora do construtor sem o passo de anexar | `NewObject` + `RegisterComponent` + `AttachToComponent` |
| actors | glossário afirmava que todo componente de cena é anexado à raiz | "devem ser anexados"; um componente solto lê o relativo no mundo |
| actors | sintoma de componente sem `UPROPERTY` impreciso; "pending kill" sem explicação | reescritos |
| actors | contagem de construtores podia ser lida como regra geral | `m-ctor-count` diz que a conta é daquele cenário |
| ponte | nó pure "roda uma vez por conexão" | roda para cada **nó** que consome o valor (`KismetCompiler.cpp`, lido; não executado) |
| ponte | metadado tratado sem o alcance exato | aviso e teste: escrita por reflexão e `ImportText` passam do `ClampMax` |
| anatomia | a pasta `Private/` parecia uma barreira | o include por caminho **compila** (`logs/68`); só o include pelo nome falha (`logs/69`) |
| anatomia | `Debug`, `Test`, Client e Server apresentados sem dizer o que a engine do Launcher monta | dito, com a recusa real do UBT |
| anatomia | modelo de `m-commit-binaries` não separava política de mecanismo | modelo e explicação reescritos |

## Integridade das avaliações (critérios 08.1 e 08.2)

"Corrigida" quer dizer que o material passou a outro cenário; "mantida", que a regra continua visível.

| Questão | Situação |
| --- | --- |
| anatomia `m-review-build-cs` | **corrigida em parte**: o exemplo de `.Build.cs` passou ao módulo de diálogo; o exercício antigo `e-build-cs` continua usando `MyGame` e `MyInventory` (contrato preservado) |
| anatomia `m-wrong-target` | mantida (média): o cenário ainda se repete no material |
| anatomia `m-invalidated` | em parte: o enunciado agora declara que não há unity build (mesmas respostas); o laboratório tem um caso parecido |
| anatomia `m-commit-binaries` | em parte: modelo completado; o ensino de distribuição se sobrepõe e o item do laboratório é anterior |
| anatomia `m-live-coding-ctor` | corrigida: o material usa estado preenchido no `BeginPlay` e remete à documentação para valores padrão |
| actors `m-design-door` | resíduo baixo; modelo completado e a porta saiu do exemplo de custo |
| actors `m-needs-tick` | mantida (média): a evidência da prática anterior ainda descreve a tocha que oscila |
| actors `m-isvalid` | mantida (média): a tabela de retenção e o laboratório ensinam a regra com as mesmas respostas |
| actors `m-investigate-light` | em parte: a regra geral continua visível, porque precisa ser ensinada |
| actors `m-ctor-count` | mantida (média): o experimento do laboratório diz "Duas"; a contagem não foi observada em nível carregado nem em jogo empacotado |
| actors `m-debug-startup` | resíduo baixo |
| actors `m-destroy-order` | mantida por decisão (já era caso a manter) |
| actors `m-review-pickup` | gabarito técnico corrigido (acima) |
| ponte `m-order-safe-rename` | corrigida: o erro comum deixou de enumerar o procedimento |
| ponte `m-investigate-linker` | corrigida: a nota da porta, o erro comum e o diagnóstico mudaram; a explicação cita o C2084 com unity |
| ponte `m-explain-cost` | corrigida: a comparação passou a inventário; modelo completado |
| ponte `m-raw-pointer-effects` | mantida: o laboratório mostra o caso |
| ponte `m-clamp-runtime` | mantida: a regra precisa ser ensinada (já era caso a manter) |
| ponte `m-design-chest-api` | resíduo baixo; modelo completado |
| ponte `m-review-turret` | ambiguidade resolvida no enunciado: uma linha por problema, a da macro que o causa; sem macro, a da declaração. Linhas corretas iguais (13, 15, 18) |

Resíduos menores: `m-actor-root` (nova) é caso limítrofe; pistas entre questões registradas na 08.2 continuam;
`m-const-callable` e `m-debug-silent-event` (baixas) não mudaram; três figuras anteriores sem `simplified`; o starter de
`e-editor-only` quase entrega a correção.

## Exercícios novos

Os dois de C++ foram compilados no Sandbox com `-Wall -Wextra -Wpedantic`: as soluções passam nos 6 casos sem warnings;
o starter e **cada variante errada** (cofre: aviso antes do estado, regra no ponto de extensão, ouro sem validação,
só confere a tranca, só confere se já abriu, ignora a extensão; alcançabilidade: segue referência fraca, percorre uma vez
só, conta anulações de donos coletados, ignora a marcação de destruído) falham em pelo menos um caso. A comparação é de saída e código de saída: não prova a
técnica usada. Nenhum dos dois prova comportamento da Unreal.

## Validação na Unreal

UE 5.8.4 (CL 58902052), MSVC 14.50.35740, Windows SDK 10.0.22621.0, Win64; targets de editor (Development e DebugGame) e
Game (Development). Projeto descartável fora dos projetos pessoais; só arquivos próprios foram copiados para
[unreal/projeto/](unreal/projeto/). A tabela afirmação por afirmação está em [unreal/LEIA-ME.md](unreal/LEIA-ME.md).

| Rótulo | Cobre |
| --- | --- |
| Compilado | três módulos, dependências e erros reais (C1083, LNK2019, LNK2005, C2084, C2665, recusas do UBT e do UHT), unity, exemplos novos |
| Executado | 14 testes de automação, todos aprovados na última execução (`logs/testes-automacao.txt`): CDO, lifecycle, transforms, Tick e timer, GC e referência fraca (sem desreferenciar objeto destruído), delegates, reflexão, `ClampMax`, override em Blueprint criado pelo teste, Core Redirects lidos, retenção em `USTRUCT` |
| Observado no editor | nada na integração; depois, o descrito em [unreal/EDITOR.md](unreal/EDITOR.md) |
| Documentação, header ou fonte | `UnrealEd`/unity por padrão, Client e Server, `GetWorldTimerManager`, `GetActorLocation` sem raiz, nó pure |
| Só compilado | alavanca e armadilha, marcador de quest, memória de guarda |
| Ilustrativo, não compilado | `ADoor`, `ComputeCarriedWeight`/`GetStacks`, `AWeatherDirector` |

Com os plugins padrão, compilar um Blueprint sem janela
derrubou o editor dentro de `UnrealEditor-Water.dll`; o projeto desligou os plugins padrão e a causa não foi investigada.
Nenhuma medição de desempenho foi feita.

## Fontes reabertas

Documentação da Epic, `application_version=5.8`
(`https://dev.epicgames.com/documentation/en-us/unreal-engine/<página>`): `unreal-engine-modules`,
`module-properties-in-unreal-engine`, `unreal-engine-build-tool-target-reference`,
`build-configurations-reference-for-unreal-engine`, `unreal-build-tool-in-unreal-engine`,
`build-configuration-for-unreal-engine`, `using-live-coding-to-recompile-unreal-engine-applications-at-runtime`,
`unreal-game-sync-ugs-for-unreal-engine`, `unreal-object-handling-in-unreal-engine`, `objects-in-unreal-engine`,
`object-pointers-in-unreal-engine`, `unreal-engine-actor-lifecycle`, `components-in-unreal-engine`,
`gameplay-timers-in-unreal-engine`, `dynamic-delegates-in-unreal-engine`, `multicast-delegates-in-unreal-engine`,
`ufunctions-in-unreal-engine`, `unreal-engine-uproperties`, `structs-in-unreal-engine`,
`core-redirects-in-unreal-engine`.

Não carregaram: `unreal-smart-pointer-library` (página sem conteúdo) e `metadata-specifiers-in-unreal-engine` (falha de
DNS nas duas tentativas). As demais referências listadas nas aulas são anteriores ao lote e não foram reabertas, entre
elas a de `AllowPrivateAccess` (a recusa do UHT foi conferida na compilação).

## Revisão

Três subagentes de IA leram as aulas materializadas, uma cada; os achados foram conferidos e aplicados antes da
instalação. **Não houve revisão humana.**

## Navegador (`preservacao.txt`)

Chrome 158 instalado, headless, perfil temporário, build antiga e nova na mesma origem: 58 verificações, nenhuma falha.

- 1440, 1280 e 390 px sem rolagem horizontal da página; 13, 14 e 15 seções, 29, 46 e 38 figuras, 5 editores em cada.
  Blocos largos (código anterior, saída real do UBT, comparação em duas colunas) rolam por dentro. Capturas conferidas por
  amostragem.
- Um laboratório de cada aula responde; 4, 6 e 8 verificações rápidas corretas persistem após recarregar.
- Os dois exercícios de C++: starter reprovado e solução verificada pela interface; `e-diagnose-ubt` autoavaliado persiste.
- Avaliações de domínio: 11, 12 e 11 tentativas gravadas com recarga imediata, sem pausa.
- Nenhuma das três aulas tem atividade ligada, então não há navegação de retorno de atividade a conferir nelas.
- Preservação: 11 tentativas, 9 cartões, 3 rascunhos, notas, favoritos, marcos e entrevista idênticos. Parte do progresso
  semeado foi gravada direto no IndexedDB; respostas de compreensão e rascunhos foram feitos pela interface antiga.

A passada no navegador foi feita antes da troca da frase na explicação de `m-review-turret`; ela não foi repetida para
essa mudança de texto.

## Gates (sobre o conteúdo final instalado)

- `content verify`: 0 pacotes e 38 revisões, coerentes.
- `content audit`: `auditoria.json` e `auditoria.md`.
- `content coverage`: 38 de 198 aulas produzidas, 127 conceitos, 12 com lacunas (eram 14).
- `verify:cpp` direcionado, um filtro por aula: 6 + 8 + 6 = 20 testes aprovados.
- `typecheck` e `build` aprovados (o aviso de chunk acima de 500 kB continua).
- `npm test`: 2014 aprovados, 684 pulados, nenhuma falha.
- Unreal: 14 testes de automação aprovados.

## Limitações e pendências

- Revisão de mérito independente e humana.
- A figura de `BlueprintNativeEvent` simplifica o caminho e é corrigida pelo parágrafo seguinte; não foi editada.
- `ue-project-layout` e `ue-iteration-loop` sem exercício de programação.
- Resíduos de avaliação acima pedem questões ou exercícios substitutos.
- Outros navegadores não conferidos. macOS está fora de escopo (critérios da v1.0 no roadmap).

## Complemento: validação no editor (2026-12-05)

Branch `fix/cerne-unreal-validation-final`, sobre `31dd696`. Evidências em [unreal/EDITOR.md](unreal/EDITOR.md).

- **Live Coding e reinstancing:** observados no editor 5.8.4. Padrão de construtor não chegou às instâncias existentes nem
  ao CDO; padrão de header chegou; propriedade nova substituiu as instâncias, zerou o estado não refletido, invalidou o
  `TWeakObjectPtr` e não tratou o ponteiro cru; rename de propriedade perdeu o valor; reabrir sem build voltou à DLL
  anterior. No PIE já reinstanciado, o timer continuou no corpo antigo depois de um patch (2 de 2).
- **Editor:** hierarquia, transforms, Details, `BlueprintNativeEvent`, `BlueprintImplementableEvent`, override e
  invariante nativa em PIE conferidos.
- **Core Redirect:** asset salvo antes do rename quebrou sem redirect e abriu com os valores preservados com ele.
- **Laboratório `reflection-bridge`:** explicação do nó pure corrigida em commit próprio (`4cbb290`).
- **Navegador:** o laboratório corrigido e a explicação de `m-review-turret` conferidos.
- **Não executado:** mudança de layout com reinstancing desativado. Duas quedas do editor durante a preparação, por
  combinação de plugins do projeto descartável; não investigadas.

São observações de uma versão e de um projeto. As afirmações das aulas sobre Live Coding não foram reabertas.

## Correção pontual: quando um nó pure é avaliado (release 1.1.0, 2026-12-05)

Branch `fix/editorial-blueprint-pure-semantics`, sobre `5f6cae8`. Só `ue-blueprint-cpp-bridge` mudou; `lesson.ts` não foi
reescrito.

**Problema.** Trechos anteriores ao lote, e alguns do próprio lote, ligavam a quantidade de chamadas de uma função pure ao
número de conexões ou prometiam um número sem dizer o contexto de execução.

**Base.**

- Código instalado da 5.8.4, `Engine/Source/Editor/KismetCompiler/Private/KismetCompiler.cpp`: os nós pure saem da lista
  linear de execução e os comandos deles são copiados para cada nó com execução que depende deles, direta ou por uma cadeia
  de nós pure; o conjunto é por nó, não por fio. A busca no mesmo código não achou cache de resultado. **Lido, não executado
  nem medido.**
- Documentação da Epic (`application_version=5.8`): a página de funções de Blueprint diz que a função pure é chamada uma vez
  por nó conectado; a de `UFUNCTION` diz que funções pure não guardam o resultado e recomenda cautela com trabalho não
  trivial. Nenhuma das duas fala em chamadas por quadro.

**O que mudou (10 campos, comparados entre os dossiês de antes e de depois):** dois trechos da seção de `UFUNCTION`, um item
e uma nota de código da seção de custos, a causa de um erro comum, a explicação de `c-pure-count`, a explicação de
`m-review-turret`, o verso de `f-callable-pure` e, no glossário, a definição de `blueprint-pure` e a frase de uso de
`data-pin`. A explicação passou a ser: o resultado não é guardado; cada nó com execução que depende do valor o avalia de
novo quando roda; o total depende do grafo e do caminho percorrido.

**Preservado:** ids, respostas aceitas, linhas corretas, rubricas, casos de teste, contratos e cartões. As tentativas de
`c-pure-count` continuam valendo e a agenda de `f-callable-pure` foi mantida.

**Sem mudança:** o resumo da aula, a figura (só cita nós pure), a seção sobre o que um Blueprint é por baixo (já
coerente) e o laboratório `reflection-bridge` (corrigido em `4cbb290`). Em `cpp-const-correctness` e
`cerne-intro-conditions`, que mencionam nós pure, não há afirmação de frequência: **nenhuma contradição encontrada nas
outras aulas.**

**Gates:** `content validate` sem erros (um aviso sobre o starter numerado de `e-native-event`, anterior e citado pelo
enunciado); `import --dry-run --sandbox` e `import --sandbox` aprovados (rubrica 97 → 97); `content verify` com 0 pacotes e
38 revisões coerentes; testes direcionados (8 da aula, 25 do laboratório); `typecheck`; `npm test` com 2014 aprovados e 684
pulados; `build`.

**Chrome** 158, headless, perfil temporário, build antiga e nova na mesma origem: 19 verificações, nenhuma falha. A resposta
e a tentativa gravadas antes ficaram intactas; os trechos novos aparecem na aula, no glossário e na correção do domínio, e
os antigos sumiram; sem rolagem horizontal em 1440 e 390 px. O verso do cartão não é exibido na página da aula e foi
conferido pelo dossiê exportado. O editor Unreal não foi reaberto e o Live Coding não foi repetido.

Com esta correção, a **revisão editorial do lote está encerrada**. As pendências de avaliação acima seguem registradas no
roadmap.
