# Lote 10 — validação no editor com interface (2026-12-05)

Complemento da [validação sem janela](LEIA-ME.md), feito na UE 5.8.4 (CL 58902052), Win64, `CerneLote10Editor`
Development, no mesmo projeto descartável. O editor foi operado pela área de trabalho. Fontes em [projeto/](projeto/)
(estado final), logs filtrados em [logs/](logs/) (80 a 84: UBT; 90 a 98: editor, horários em UTC) e capturas em
[telas/](telas/), sem a barra de tarefas.

**Cada linha é uma observação, desta versão, neste projeto.** Nada aqui é garantia geral da engine. O que depende de
tipo de dado, de plataforma, de ponteiros em cache, de delegates ou de timers precisa ser conferido no caso concreto.

A coluna "Esperado antes" diz de onde vinha a expectativa: **doc** (página "Using Live Coding…" da documentação 5.8),
**fonte** (código instalado da engine), **previsto** (escrito antes de executar) ou **não escrito**.

## Preparação

Sonda `ALote10LiveProbe`: um padrão no construtor (`CtorDefault`), um no header (`HeaderDefault`), estado refletido
(`ReflectedState`), estado sem `UPROPERTY` (`PlainState`), um botão que escreve tudo no log e um timer de 5 s no PIE.
`ALote10Watcher` guarda o mesmo ator de três jeitos: `UPROPERTY`, `TWeakObjectPtr` e ponteiro cru (só o endereço é
comparado; nunca desreferenciado). A letra `body=` identifica qual versão do corpo executou.

Estado inicial: `Lote10LiveProbe` com `10 / 5 / 2 / 2` (`CtorDefault / HeaderDefault / ReflectedState / PlainState`),
`Lote10LiveProbe2` com `CtorDefault` sobrescrito para 77, CDO `10 / 5`, as três referências apontando para a primeira.

## Live Coding com reinstancing (padrão)

| # | Estado anterior → alteração | Esperado antes | Observado | Evidência |
|---|---|---|---|---|
| 1 | Corpo `A` → `B` | doc: o corpo novo passa a valer sem reiniciar | "No object changes detected"; mesmos endereços e todo o estado; patch em arquivo separado, DLL original intocada | `logs/90` 17:36–17:42 |
| 2 | Padrão no construtor (`.cpp`) 10 → 25 | doc: instâncias existentes não mudam | Existentes seguem 10 e 77; **CDO segue 10**; a instância criada depois nasce com 25 | `logs/90` 17:42, `telas/01` |
| 3 | Padrão no header 5 → 8 | doc: mudança no `.h` atualiza instâncias | "1 package changed"; mesmos endereços; CDO `25 / 8`; quem não tinha sobrescrito passa a `25 / 8`, o 77 fica; estado preservado | `logs/90` 17:45 |
| 4 | `UPROPERTY` nova (`Added = 3`) | doc: instâncias são substituídas | "Re-instancing Lote10LiveProbe"; **endereços novos**; valores refletidos e override preservados; **`PlainState` 2 → 0**; aviso sobre empacotamento | `logs/90` 17:48, `telas/02` |
| 5 | Referências depois do item 4 | doc: ponteiros em cache precisam de tratamento | `UPROPERTY` passou a apontar para o objeto novo; **`TWeakObjectPtr` ficou inválido**; o ponteiro cru manteve o endereço antigo | `logs/90`, linha `[watch]` |
| 6 | Corpo `C` → `D` com o PIE rodando | não escrito | O jogo continuou durante a compilação com o corpo antigo, depois executou `D`; mesmos objetos, estado e timer | `logs/90` 17:50 |
| 7 | `UPROPERTY` nova (`AddedInPie`) com o PIE rodando | não escrito | Instâncias substituídas; o heartbeat continuou nos objetos novos | `logs/90` 17:51 |
| 8 | Corpo `E` → `F` **no mesmo PIE** do item 7 | não escrito | "Live coding succeeded", mas **o timer continuou executando `E`** por mais de 45 s; fora do PIE, e em um PIE novo, `F` | `logs/90` 17:52–17:53 |
| 9 | `UPROPERTY` nova (`ThirdProp`) no PIE, com `BeginPlay` instrumentado | não escrito | **`BeginPlay` rodou de novo nos objetos substitutos**, vendo `ReflectedState = 108` (copiado) e `PlainState = 0` | `logs/90` 17:54 |
| 10 | Corpo `G` → `H` no mesmo PIE do item 9 | repetição do item 8 | O timer ficou em `G` de novo (2 de 2); fora do PIE, `H` | `logs/90` 17:55–17:56 |
| 11 | Renomear a propriedade refletida (valor 42) para `Renamed` | não escrito | Reinstanciado; **o valor se perdeu** (voltou ao padrão 3) | `logs/90` 17:56–17:57 |

Sobre os itens 8 e 10: o item 6 mostra que a troca de corpo durante o PIE funcionou em uma sessão que ainda não tinha
sido reinstanciada. A causa do timer preso ao corpo antigo **não foi investigada**.

## Build com o editor aberto e reinício

| Situação | Esperado antes | Observado | Evidência |
|---|---|---|---|
| Build pelo UBT com o editor aberto (`-WaitMutex -NoHotReloadFromIDE`) | não escrito | Compila e **falha no link** (LNK1104: a DLL está em uso); saída 6 | `logs/81` |
| Salvar `Renamed = 42`, fechar e reabrir **sem build** | não escrito | A DLL original é carregada: corpo `A`, padrões `10 / 5`, propriedades novas ausentes; os patches não são recarregados. Nada foi salvo nesse estado | `logs/91`, `telas/03` |
| Build completo com o editor fechado e reabrir | não escrito | Corpo `I`, padrões `25 / 8`, e **`Renamed = 42` lido do mapa** | `logs/82`, `logs/92`, `telas/04` |

## Reinstancing desativado

Preferência `bEnableReinstancing` desligada só no `Saved/` do projeto descartável e removida ao fim.

| Alteração | Esperado antes | Observado | Evidência |
|---|---|---|---|
| Padrão no header 8 → 9 e corpo `J` | não escrito | "No object changes detected"; a instância existente (mesmo endereço) e **o CDO ficaram em 8**; só a instância criada depois tem 9 | `logs/96`, `telas/13` |
| Mudança de layout (propriedade nova) | fonte e doc: não suportado, queda provável | **Não executado**, de propósito | `LiveCodingModule.cpp`, mensagem "Data type changes with re-instancing disabled is not supported…" |

Comparado com o item 3: o mesmo tipo de mudança atualizou os objetos existentes com reinstancing e não os atualizou
sem ele.

## Quando reiniciar e recompilar (leitura prática, não regra)

- Mudança de layout de tipo refletido, rename de propriedade, ou qualquer resultado que dependa de estado não
  refletido: fechar o editor, compilar e reabrir.
- Antes de confiar em um teste de PIE depois de recompilar: parar o PIE e começar outro.
- Antes de salvar assets depois de patches: um build completo. Reabrir sem build volta à DLL anterior.

## Hierarquia, transforms e Details

| Conferência | Esperado antes | Observado | Evidência |
|---|---|---|---|
| Árvore do `ALote10Rig` | construtor: Base → Arm → Tip; Loose solto | Igual | `telas/05` |
| Ator em (100, 0, 0), yaw 90: `Tip` | previsto: relativo (0, 5, 0), mundo (95, 10, 0) | Igual | `telas/05` |
| Componente sem `SetupAttachment` | previsto: na origem | `Loose` em (0, 0, 0) | — |
| Trocar o menu *Location* para *World* | não escrito | **Não é só exibição:** o componente passou a usar localização absoluta; movendo o ator para X = 300, `Tip` ficou em (95, 10, 0) | `telas/05` |
| Details da instância do cofre | specifiers: `bOpen`/`bLocked` `VisibleInstanceOnly`, `OpenAngle` `EditDefaultsOnly` | *Open* e *Locked* somente leitura; sem *Open Angle*, sem `OpenCount` (sem `UPROPERTY`), sem Transform (sem componente raiz) | `telas/06` |
| Class Defaults do Blueprint | idem | *Open Angle* editável; *Open* e *Locked* ausentes | `telas/07` |

## BlueprintNativeEvent, BlueprintImplementableEvent e invariantes (PIE)

`AllowsOpening` (NativeEvent, nativo devolve `true`) e `OnOpened` (ImplementableEvent) aparecem na lista *Override*
(`telas/08`). Blueprint `Lote10Vault_Blueprint`, com `OnOpened` ligado a um *Print String* (`telas/09`) e override de
`AllowsOpening` (`telas/10`). Sequência no PIE (`logs/93`), prevista antes pela leitura de `TryOpen`:

| Passo | Observado |
|---|---|
| Override devolvendo `false`, cofre destrancado | `TryOpen=0` (o nativo devolveria `true`: o override substituiu) |
| Override devolvendo `true`, cofre trancado | `TryOpen=0`: o Blueprint não fura a regra nativa |
| Destrancado | "BP: OnOpened chamado" dentro da chamada, depois `TryOpen=1 IsOpen=1 OpenCount=1` |
| Chamar de novo | `TryOpen=0`, sem segundo `OnOpened` |

## Asset salvo e Core Redirect

`Lote10Rename_Blueprint` salvo com padrão de classe `ReachDistance = 45`, uma instância no mapa com 33 e
`BeginPlay → Ping` (PIE: `valor=33.0`). Depois, em C++: `ReachDistance → UseDistance` e `Ping → Pulse`.

| Abertura | Observado | Evidência |
|---|---|---|
| **Sem** redirect (nada salvo) | Compilador do Blueprint: `Could not find a function named "Ping"`; nó com `ERROR!`; valor 90 (o padrão C++) na instância e nos Class Defaults | `logs/94`, `telas/11` |
| **Com** `PropertyRedirects` e `FunctionRedirects` | Nó `Pulse`, padrão de classe 45, instância 33, PIE `valor=33.0`; Blueprint compilado e salvo | `logs/95`, `telas/12` |

O Blueprint foi salvo de novo; **o mapa não**, então ainda depende do redirect. Remover o redirect depois de salvar
tudo não foi testado. Sem redirect, a instância também mostrou um `BillboardComponent` no lugar do `DefaultSceneRoot`;
isso foi visto e não investigado.

## Navegador (Cerne)

Chrome 158 headless, perfil temporário, build de produção, sem erros de página.

- `m-review-turret`: a explicação instalada aparece no domínio com "roda de novo para cada nó que consumir o valor"
  (`telas/15`).
- Laboratório `reflection-bridge`, `IsOpen()` como `BlueprintPure` sem `const`: o aviso corrigido aparece (`telas/14`).
  A correção se apoia em `KismetCompiler.cpp` da instalação (**lido, não executado**): o código do nó pure é copiado
  para cada nó com execução que depende dele, direta ou indiretamente.

## Ambiente, quedas e limites

- O projeto desligava todos os plugins padrão. Sem eles o Content Browser e o editor de Blueprint não funcionam
  direito, e duas combinações parciais **derrubaram o editor**: com `ContentBrowserClassDataSource`, ao abrir as classes
  C++ (`logs/97`); sem os padrões, ao abrir o editor completo de um Blueprint, dentro de `UnrealEditor-AnimGraph.dll`
  (`logs/98`). São efeitos dessa montagem artificial, sem relação com Live Coding, e não foram investigados.
- A configuração final volta aos plugins padrão e desliga só `Water` e `ChaosCloth` (este depende do `Water`), no
  `.uproject` descartável. Nenhum plugin foi instalado e nenhuma configuração global mudou. Nenhum relatório de queda
  foi enviado.
- A queda do `Water` registrada na validação sem janela continua sem investigação.
- Um pedido de acesso à janela do `LiveCodingConsole` expirou sem resposta e não foi repetido; os resultados vêm do log
  do editor.
- Compilações disparadas por Ctrl+Alt+F11 nas primeiras execuções e depois pelo comando de console
  `LiveCoding.Compile`.
- Não testado: mudança de layout com reinstancing desativado; `ReloadReinstancingCompleteDelegate`; delegates ligados
  durante uma reinstanciação; objetos que não são atores; Mac; configuração diferente de Development.
- Os 14 testes de automação da validação sem janela não foram repetidos depois das mudanças desta etapa.
- Uma execução de cada cenário, salvo onde indicado. Nenhum benchmark.
