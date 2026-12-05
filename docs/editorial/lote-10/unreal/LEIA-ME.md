# Lote 10 — validação na Unreal Engine

Projeto descartável `CerneLote10`, criado em `%LOCALAPPDATA%\Cerne\lote10\`, fora dos projetos pessoais. A cópia em
[projeto/](projeto/) contém só arquivos escritos para esta validação; nenhum header nem arquivo da engine foi copiado.

## Ambiente

| Item | Valor |
|---|---|
| Engine | 5.8.4 (CL 58902052), instalação do Launcher |
| Compilador | MSVC 14.50.35740 (`cl.exe` da pasta 14.50.35717, Visual Studio 2026 Community) |
| Windows SDK | 10.0.22621.0 |
| Plataforma | Win64 |
| Targets | `CerneLote10Editor` (Development e DebugGame) e `CerneLote10` (Game, Development) |
| UBT | `UnrealBuildTool.dll` pelo .NET embutido na engine, `-WaitMutex -NoHotReloadFromIDE` |
| Paralelismo | `MaxParallelActions=4`, configuração do usuário, não alterada |

Comando de build (o mesmo da Unreal Bridge):

```
dotnet.exe <Engine>\Binaries\DotNET\UnrealBuildTool\UnrealBuildTool.dll <Target> Win64 <Config> -Project="<PROJETO>\CerneLote10.uproject" -WaitMutex -NoHotReloadFromIDE
```

Testes de automação no editor sem janela:

```
UnrealEditor-Cmd.exe <PROJETO>\CerneLote10.uproject -ExecCmds="Automation RunTests Cerne.Lote10;Quit" -unattended -nullrhi -nosplash -nosound -nopause -stdout -FullStdOutLogOutput -ReportExportPath=<pasta>
```

## Como ler os rótulos

- **Compilado**: o UBT, o UHT, o MSVC ou o linker aceitaram ou recusaram.
- **Executado**: o código rodou em um Automation Test no editor sem janela (`-nullrhi`).
- **Inspecionado**: lido em arquivo que o UBT ou o UHT geraram.
- **Header/fonte**: lido no código-fonte da instalação, sem execução própria.
- **BLOCKED**: exige interação manual que não foi feita.

Nada aqui foi observado no editor com interface (nenhum clique, nenhum PIE, nenhum Blueprint salvo em disco).

## Anatomia de projeto

| Afirmação | Evidência | Resultado |
|---|---|---|
| Build do editor com três módulos (dois Runtime, um Editor) | Compilado — `logs/01`, `logs/34`, `logs/37` | Passa sem warnings; um `.obj` por `.cpp` do projeto, um para o código do UHT e um `PerModuleInline.gen.cpp` por módulo |
| `.cpp` alterado | Compilado — `logs/06` | 1 compilação + link do módulo |
| Header incluído por dois `.cpp` | Compilado — `logs/07` | 2 compilações + link; o módulo dependente não é recompilado |
| Módulo pequeno não usa unity por padrão | Header/fonte (`MinGameModuleSourceFilesForUnityBuild = 32`) e `logs/01` | Confirmado nesta instalação |
| Com unity, não há um object file por `.cpp` | Compilado — `inspecao-unity.txt`, `logs/50` | Um único `Module.Lote10Game.cpp.obj` para 6 `.cpp` e o código gerado |
| Unity adaptativo | Compilado — `logs/51`, `logs/52`, `logs/13`, `logs/14` | 1ª edição recompila a unidade e o arquivo; as seguintes, só o arquivo. Com `.h` gravável, o `.cpp` de mesmo nome fica fora da unidade (`logs/08` a `logs/11`) |
| Macro de exportação é `DLLEXPORT` no dono e `DLLIMPORT` em quem depende | Inspecionado — `inspecao-ubt.txt` | Confirmado; o módulo de editor não recebe a macro de um módulo que só é dependência privada de outro |
| Dependência privada não propaga include | Compilado — `logs/20` | C1083 |
| Dependência pública propaga include, **não** o link | Compilado — `logs/21` | Compila e falha com LNK2019 |
| Dependência direta no consumidor resolve | Compilado — `logs/22` | Linka |
| Função sem macro de exportação, target de editor (DLLs) | Compilado — o mesmo erro está em `logs/23` | LNK2019 |
| A mesma chamada no target `Game` (um executável) | Compilado — `logs/24` | Linka: o defeito só aparece no build modular |
| Build `Game` não linka DLLs do editor nem compila o módulo Editor | Compilado — `logs/24` | O log não mostra DLL do editor sendo linkada. Os horários posteriores das DLLs não foram guardados (`logs/24-editor-dlls-antes.txt` só tem os anteriores) |
| Header de `Private/` de outro módulo: pelo nome | Compilado — `logs/69` | C1083 |
| O mesmo header pelo caminho inteiro a partir de `Source/` | Compilado — `logs/68`; restauração em `logs/72` | **Compila**: a pasta não é uma barreira do compilador |
| `Debug` e `Test` na engine do Launcher | Compilado — `logs/70`, `logs/71` | Recusados pelo UBT: "cannot be built in the … configuration with this engine distribution" |
| Client e Server na engine do Launcher | Header/fonte (`BaseEngine.ini`, `InstalledPlatformConfigurations`) | Não aparecem para Win64. Não executado |
| `UnrealEd` em módulo Runtime | Compilado — `logs/25` e `logs/26` | Editor compila; `Game` falha: "Unable to instantiate UnrealEd module for non-editor targets." |
| Binários por configuração | Compilado — `logs/40` | `UnrealEditor-<Módulo>-Win64-DebugGame.dll` ao lado dos de Development |
| Live Coding e reinstancing | **BLOCKED** | Ver abaixo |

## Actors e Components

| Afirmação | Evidência | Resultado |
|---|---|---|
| `new UStaticMeshComponent()` compila? | Compilado — `logs/27` | **Não**: C2665, `UStaticMeshComponent::operator new`. `new` em `UCLASS` do projeto também não (`logs/28`) |
| CDO existe antes de qualquer spawn | Executado | 1 construção antes; 2 spawns somaram 2. É uma observação desta execução, não uma regra de contagem |
| A sequência de lifecycle depende do caminho | Executado | Spawn em mundo em jogo, spawn antes do `BeginPlay` do mundo e spawn adiado produziram sequências diferentes |
| `EndPlay` por `Destroy` | Executado | Chega por dentro de `Destroyed()`, e `IsValid(this)` ainda é verdadeiro nele |
| Composição de transforms e escala herdada | Executado | Posições calculadas e observadas coincidem |
| Componente nativo sem `SetupAttachment` | Executado | Fica sem pai, na origem |
| `NewObject`, registro e anexo são passos distintos | Executado | Dono vem do Outer; registrar não anexa |
| O que retém no GC | Executado | `UPROPERTY` retém; ponteiro cru não; ser Outer não retém um `UObject` comum; componente com Outer = Actor é retido pela lista de componentes do Actor |
| Depois de `Destroy` e antes do GC | Executado | Ponteiro não nulo, `IsValid` falso, `TWeakObjectPtr` inválido |
| Depois do GC | Executado | `UPROPERTY` que apontava para o Actor ficou nulo; o weak pointer ficou *stale*. Nenhum ponteiro morto foi desreferenciado |
| Tick desligado e timer | Executado | 0 chamadas de Tick, 1 disparo do timer; ligado, um Tick por frame |
| Delegate dinâmico com ouvinte coletado | Executado | A inscrição não reteve o ouvinte; `IsBound` ainda respondeu verdadeiro e o `Broadcast` não falhou |
| `CreateDefaultSubobject` fora do construtor | Executado — `logs/teste-fatal.txt` | Erro fatal "No object initializer found during construction." (o editor encerra) |
| Exemplos novos da aula (elevador, fogueira, alavanca e armadilha, marcador, memória de guarda, sonda de retenção) | Compilado — `logs/60` | Passam sem warnings |
| Sonda de retenção (`TObjectPtr` e `TWeakObjectPtr` antes de `Destroy`, depois dele e depois do GC) | Executado — linhas `[sonda]` de `logs/testes-automacao.txt` | `1 1 1`, depois `1 0 0` (duas vezes), depois `0 0 0` |
| Elevador que desliga o próprio Tick ao chegar | Executado | Parou de ticar depois de chegar |
| Fogueira com timer | Executado | Instanciada por spawn adiado e chegou ao `BeginPlay`; o disparo do timer **dela** não foi conferido (ver a linha "Tick desligado e timer") |
| Alavanca e armadilha, marcador de quest, memória de guarda | **Só compilado** | Não executados |
| `GetActorLocation` sem componente raiz devolve a origem | Header/fonte (`Actor.h`) | Não executado isoladamente |
| `GetWorldTimerManager` é o gerenciador do mundo | Header/fonte (`Actor.cpp`) | Confirmado por leitura |
| `AWeatherDirector` (erro comum de timer no construtor) | **Fragmento ilustrativo** | Não compilado |

## Blueprint e C++

| Afirmação | Evidência | Resultado |
|---|---|---|
| UHT declara `_Implementation` mesmo sem a declaração no header | Inspecionado — `inspecao-ubt.txt` | Confirmado |
| `BlueprintNativeEvent` sem override não passa por `ProcessEvent` | Inspecionado — `inspecao-ubt.txt` | O código gerado chama `_Implementation` direto quando a função encontrada é de classe nativa |
| `const` + `BlueprintCallable` vira pura; `BlueprintPure=false` não | Executado (flags da `UFunction`) | Confirmado |
| `UPROPERTY` e specifiers viram flags; membro sem macro não tem `FProperty` | Executado | Confirmado |
| `ClampMin`/`ClampMax` não limitam escrita em runtime | Executado | Escrita por reflexão (400) e `ImportText` (500) passaram do limite 180 |
| Override em Blueprint não fura a regra nativa | Executado | Blueprint criado e compilado no teste: o override é obedecido, mas o cofre trancado não abre |
| Core Redirects de função e propriedade são lidos | Executado | `FCoreRedirects` resolve os nomes. **Não** foi testado recarregar um asset salvo depois de um rename |
| Definir o corpo de um evento no `.cpp` | Compilado — `logs/29`, `logs/30`, `logs/32` | Sem unity: LNK2005 contra o `.gen.cpp`. Com unity: C2084 já na compilação |
| `BlueprintReadOnly` em membro privado sem `AllowPrivateAccess` | Compilado — `logs/31` | O UHT recusa |
| Exemplos com `USTRUCT` | Compilado — `logs/62`, `logs/64` | Passam |
| `UFUNCTION` dentro de `USTRUCT` | Compilado — `logs/63` | O UHT recusa: "Invalid use of keyword 'UFUNCTION'" |
| Referência dentro de struct (`logs/66`) | Executado | Retida só com os dois níveis refletidos. Coletada quando falta o `UPROPERTY` no membro que guarda a struct, e também quando falta no ponteiro interno |
| Nome da struct na reflexão e suas propriedades | Executado | `OfferingCost`, com `ItemId` e `Count` |
| Corpos de `ADoor`, `ComputeCarriedWeight` e `GetStacks` | **Fragmentos ilustrativos** | Não compilados nesta validação |
| Formas simplificadas do código gerado | Inspecionado e **simplificado** — `inspecao-ubt.txt` | A aula as rotula como simplificadas |
| Nó pure roda de novo para cada nó que consome o valor, não para cada fio | Header/fonte (`KismetCompiler.cpp`) | O compilador junta, por nó consumidor, o conjunto de nós puros de que ele depende e insere o código deles ali. Não executado |

Nenhuma medição de custo foi feita: o lote não afirma fator de velocidade entre Blueprint e C++.

## Observações de ambiente

- Com os plugins padrão da engine ligados, compilar um Blueprint no editor sem janela terminou em violação de acesso
  dentro de `UnrealEditor-Water.dll` (`logs/falha-plugin-water.txt`). O projeto passou a usar
  `"DisableEnginePluginsByDefault": true`; a causa não foi investigada.
- A numeração dos logs é a ordem das execuções. `logs/testes-automacao.txt` é a última execução completa (14 testes,
  todos aprovados).
- O filtro de automação casa por prefixo: o teste fatal precisa de um nome fora de `Cerne.Lote10`.
- O editor acrescenta seções ao `Config/DefaultEngine.ini` do projeto; só `[CoreRedirects]` foi versionada.

## BLOCKED — Live Coding e reinstancing

Exige o editor com interface e um atalho de teclado. Procedimento pendente:

1. Abrir `CerneLote10.uproject` no editor (5.8.4) e conferir que o Live Coding está ligado.
2. Alterar o corpo de `ALote10Vault::TryOpen`, compilar com Ctrl+Alt+F11 e conferir o novo comportamento no PIE.
3. Alterar o construtor (por exemplo o valor de `OpenAngle`), repetir e conferir o valor em uma instância já colocada
   e em uma recém-criada.
4. Acrescentar uma `UPROPERTY` ao header, repetir e anotar o que o editor avisa.

Até isso ser feito, o que a aula diz sobre Live Coding vem só da documentação oficial.
