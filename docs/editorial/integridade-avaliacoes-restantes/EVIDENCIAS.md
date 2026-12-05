# Etapa 08.2 — Evidências: inventário das ocorrências

Gerado a partir da auditoria feita **antes** de qualquer mudança (leitura integral das 28 aulas, com figuras e laboratórios) e das decisões da etapa. Os trechos citados são os do conteúdo anterior.

Natureza: **B** literal (frase, código ou valor idêntico à resposta); **C** quase literal ou o mesmo caso resolvido. Gravidade: **alta** acerta sem compreender; **média** comparar ou reconhecer basta, com um passo trivial; **baixa** o aluno ainda precisa raciocinar, ou o próprio enunciado determina a resposta. A gravidade é a atribuída na auditoria; a decisão é a da etapa e nem sempre segue a recomendação do auditor.

## Totais

| Gravidade | Total | Corrigida | Corrigida em parte | Trecho trocado | Mantida | Registrada (lotes 09/10) |
|---|---|---|---|---|---|---|
| alta | 34 | 17 | 2 | 0 | 4 | 11 |
| média | 30 | 10 | 1 | 0 | 8 | 11 |
| baixa | 91 | 0 | 0 | 2 | 74 | 15 |
| soma | 155 | 27 | 3 | 2 | 86 | 37 |

Questões de domínio nas 28 aulas: 246, das quais 38 abertas. Questões com ocorrência: 155.

## Por aula

| Aula | Questões de domínio | Alta | Média | Baixa | Corrigidas (inclui em parte) | Estado |
|---|---|---|---|---|---|---|
| cerne-intro-first-program | 8 | 0 | 1 | 4 | 0 | revisada |
| cerne-intro-types | 8 | 2 | 1 | 3 | 3 | revisada |
| cerne-intro-conditions | 8 | 0 | 1 | 3 | 0 | revisada |
| cerne-intro-loops | 8 | 1 | 0 | 5 | 1 | revisada |
| cerne-intro-functions | 8 | 1 | 2 | 1 | 2 | revisada |
| cerne-intro-scope | 9 | 0 | 1 | 4 | 0 | revisada |
| cerne-intro-objects | 9 | 1 | 0 | 4 | 0 | revisada |
| cerne-intro-addresses | 8 | 1 | 0 | 2 | 1 | revisada |
| cerne-intro-files | 10 | 0 | 1 | 5 | 1 | revisada |
| cpp-classes-objects | 10 | 2 | 1 | 4 | 1 | revisada |
| ue-actors-components | 10 | 4 | 3 | 1 | 0 | sem revisão: registrada |
| ue-blueprint-cpp-bridge | 9 | 2 | 3 | 3 | 0 | sem revisão: registrada |
| perf-methodology | 8 | 2 | 2 | 3 | 0 | sem revisão: registrada |
| perf-frame-anatomy | 8 | 1 | 0 | 5 | 0 | sem revisão: registrada |
| cpp-const-correctness | 8 | 0 | 2 | 2 | 1 | revisada |
| cpp-types-memory | 11 | 3 | 1 | 3 | 3 | revisada |
| cpp-stack-heap-lifetime | 10 | 1 | 1 | 2 | 2 | revisada |
| cpp-build-pipeline | 10 | 2 | 1 | 4 | 2 | revisada |
| cpp-functions-overloading | 9 | 2 | 2 | 4 | 3 | revisada |
| cpp-raii-ownership | 8 | 1 | 0 | 5 | 1 | revisada |
| cpp-copy-move | 9 | 1 | 0 | 6 | 1 | revisada |
| cpp-pointers-references | 9 | 0 | 1 | 2 | 0 | revisada |
| ue-project-anatomy | 9 | 2 | 3 | 3 | 0 | sem revisão: registrada |
| cpp-smart-pointers | 8 | 1 | 1 | 5 | 2 | revisada |
| cpp-polymorphism-deep | 9 | 3 | 0 | 1 | 3 | revisada |
| cpp-stl-containers | 8 | 0 | 1 | 3 | 1 | revisada |
| cpp-undefined-behavior | 8 | 0 | 1 | 2 | 1 | revisada |
| cpp-debugging-native | 9 | 1 | 0 | 2 | 1 | revisada |

## Alta e média

### cerne-intro-first-program

#### `m6` — média, C — mantida

- Onde: seção problem; seção model "Regra de dano" (código, tabela, figura); seção unreal; laboratório cerne-intro-trace.
- Visível: "começar com 100 pontos, perder 25 e observar 75. A linguagem permite testar essa regra sozinha"; `int health = 100; health = health - 25; std::cout << health << "\n"; return 0;`
- Por que conta: o modelo da questão (20 menos 8, sem Unreal) é o mesmo programa com dois números trocados.
- Decisão: O que se avalia na primeira aula é escrever o esqueleto mínimo de um programa C++. Qualquer exemplo que o ensine tem a mesma forma; trocar o domínio do exemplo condutor reescreveria aula, figura, laboratório e exercícios sem exigir mais do aluno.

### cerne-intro-types

#### `m-lines` — alta, B — corrigida

- Onde: seção cpp, "Conversão antes e depois" (e "Divisão fracionária"); seção unreal.
- Visível: `int hp{75}; double late = hp / 100; double early{hp / 100.0};` com nota "Primeiro calcula o quociente inteiro."
- Por que conta: o trecho da questão é `int hp{75}; double ratio = hp / 100;` — a linha defeituosa e a corrigida estão lado a lado.

#### `m-open` — alta, C — corrigida

- Onde: tabela "Tipo / Exemplo / Uso"; check-type-count; seção problem; seção unreal; glossário Boolean.
- Visível: "Qual tipo expressa melhor se uma porta está trancada" (bool); `int hp{75}; double ratio{hp / 100.0};`; "The boolean indicates whether a door is open."
- Por que conta: os três tipos pedidos (vida, porcentagem, porta) e a justificativa estão prontos para o mesmo caso.

#### `m-predict-1` — média, C — corrigida

- Onde: seção cpp "Resto de munição"; laboratório, caso "Resto de munição".
- Visível: `int rounds{17}; ... rounds % 5` e "Sobram dois após três grupos completos."
- Por que conta: mesmos números (17 e 5) e o quociente 3 está escrito; basta ligar `/` a "grupos completos".

### cerne-intro-conditions

#### `m-choice` — média, C — mantida

- Onde: seção cpp "Porta com chave"; seção unreal; tabela verdade da seção model; laboratório.
- Visível: `if (key && !combat)`; `hasKey && !inCombat`.
- Por que conta: a resposta `key && !locked` é o molde com uma variável renomeada.
- Decisão: A forma `condição && !impedimento` é a própria regra ensinada. Escolher a alternativa certa exige distinguir `&&` de `||` e ler a negação, seja qual for o nome das variáveis.

### cerne-intro-loops

#### `m-open` — alta, B — corrigida

- Onde: seção cpp, "Recompensa com quantidade variável" e parágrafo seguinte.
- Visível: `for (int i = 0; i < enemies; ++i) { xp += 7; }`; "Para entrada 4, a saída esperada é 28. Os casos 0 e 1 são úteis"
- Por que conta: mesmo problema (7 XP por inimigo, n variável) com código, acumulador em zero e os três testes da rubrica prontos.

### cerne-intro-functions

#### `m-lines` — alta, B — corrigida

- Onde: seção cpp "Capturando o retorno"; check-return-consumed; laboratório; starter de ex-2.
- Visível: `int reduce(int hp) { return hp - 5; } ... hp = reduce(hp);`; "[ ] reduce(hp); -- O resultado é descartado."
- Por que conta: função, nome, valor 20 e correção idênticos; o starter de ex-2 é o próprio trecho com defeito. Comparar basta (a linha 1 seria a distração para quem não entende cópia).

#### `m-multi` — média, B — corrigida

- Onde: resumo (linhas 3 e 5); seção deep; compreensão q4 e q5.
- Visível: "Um int por valor é independente do argumento original."; "void não impede efeitos, apenas não fornece um valor."; "o tipo de retorno não permite sozinho diferenciar overloads"
- Por que conta: as quatro alternativas se resolvem por reconhecimento (ou negação) de frases quase idênticas, três delas no resumo ou no objetivo visível durante a avaliação.

#### `m-open` — média, C — mantida

- Onde: exercício ex-function-cases (enunciado, requisitos, starter); solução pedida.
- Visível: "Implemente heal(hp,amount,maximum) para retornar hp+amount limitado ao maximum." / "Use if para limitar resultado."
- Por que conta: a assinatura e a regra pedidas no projeto são o exercício; restam os dois testes.
- Decisão: A assinatura parecida está no exercício `ex-function-cases`, que o aluno precisa resolver. Mudar o exercício alteraria um contrato com rascunhos e casos de teste.

### cerne-intro-scope

#### `m-open` — média, C — mantida

- Onde: seção model; seção cpp "Dois sistemas"; seção unreal; ex-1; laboratório.
- Visível: `namespace combat { int points() ... } namespace quest { int points() ... }`
- Por que conta: o projeto (quest::score e combat::score) é o exemplo com `points` renomeado.
- Decisão: Duas funções de mesmo nome em dois namespaces é o único modelo possível do recurso. Só o modelo de resposta foi completado.

### cerne-intro-objects

#### `m-open` — alta, C — mantida

- Onde: seção cpp "Método protege estado"; laboratório; exercício ex-two-stamina (enunciado e starter); challenge-open.
- Visível: `class Health { int hp{100}; public: void hit(int amount) { ... if (hp < 0) hp = 0; } int read() }`; "Implemente a classe Stamina com energia privada ... spend ... limitando a zero e método read()"
- Por que conta: o projeto (Stamina sem negativos) tem solução visível com outro nome e o desenho inteiro descrito, já com o nome Stamina.
- Decisão: O exemplo de seção é de outro domínio (vida, não stamina), e o nome `Stamina` aparece em `ex-two-stamina`, que o aluno precisa resolver. É o caso mantido de maior risco residual: quem resolveu o exercício já praticou o desenho pedido.

### cerne-intro-addresses

#### `m-open` — alta, B — corrigida

- Onde: seção deep (parágrafo e tabela "Parâmetro / Chamada / Efeito"); seção cpp `hit(Stats*)` e `restore(int&)`; seção unreal `HitOptional`.
- Visível: "Use uma referência int& para indicar um objeto obrigatório que a função pode modificar; use int* quando representar ausência de alvo faz parte do contrato." / "Testar um ponteiro diferente de nullptr não prova que o objeto ainda existe."
- Por que conta: os três itens da rubrica e a aplicação a reduzir vida estão prontos.

### cerne-intro-files

#### `m-open` — média, C — corrigida em parte

- Onde: seção cpp (damage.h, damage.cpp, main.cpp, comandos); "Duas regras" (`int heal(int);`, `hp+5`); challenge-open.
- Visível: `g++ -std=c++20 -Wall -Wextra main.cpp damage.cpp -o game`; "Crie manualmente heal.h, heal.cpp e main.cpp"
- Por que conta: o projeto pedido é o exemplo completo com damage renomeado para heal.
- Decisão: O bloco "Duas regras" deixou de usar o nome `heal` pedido pela questão. O projeto `damage.*` fica: é o único modelo de build com três arquivos, e a questão pede repeti-lo para outra função. `check-declaration-contract` e `ex-2` (avaliação e exercício) ainda usam `heal`.

### cpp-classes-objects

#### `m-design-item-holder` — alta, C — corrigida em parte

- Onde: compreensão c-compose-or-inherit (alternativas e explicações); seção composicao-heranca ("Qual das duas?"); seção virtual, consequência 4; check-is-a.
- Visível: "Já existe uma classe `Inventory` com `add`, `remove` e `clear`" / "Todo código do jogo passaria a poder chamar `clear()` no mercador" / "`class Character : public Inventory` daria a todo código do jogo o direito de tratar um personagem como uma lista de itens."
- Por que conta: mesmo caso (mercador, jogador, add/remove/clear, membro privado com buy/sell) já resolvido; o slicing em vector também está dito.
- Decisão: A frase de seção que resolvia o caso do jogador passou a usar `QuestTracker` e `Timeline`. A coincidência principal está em `c-compose-or-inherit`, questão de compreensão com resposta gravada, que não foi mudada.

#### `m-unreal-bp-silent` — alta, B — mantida

- Onde: seção diagnostico (última linha da tabela); pitfall "Esquecer Super::BeginPlay()"; erro comum "Na Unreal"; seção blueprint.
- Visível: "o **Event BeginPlay** do Blueprint derivado não dispara. | A classe C++ sobrescreveu `BeginPlay` e não chamou `Super::BeginPlay()`."
- Por que conta: mesmo sintoma, causa e primeiro passo; basta localizar a linha.
- Decisão: A regra de chamar `Super::BeginPlay()` é ensinada de propósito na seção Unreal, no aviso, no erro comum e na prática de campo `t-super-beginplay`. Esconder o sintoma seria remover conteúdo correto que o aluno precisa para trabalhar na engine.

#### `m-explain-scope-exit` — média, C — mantida

- Onde: seção destruicao (ArenaLock, parágrafo de RAII e ponte com TypeScript).
- Visível: "Uma terceira saída acrescentada no futuro estará coberta"; "Em C++ a chave que fecha o escopo já é o `finally` ... quem decide o que acontece é o autor do tipo, uma única vez."
- Por que conta: os itens 2 a 4 da rubrica estão quase literais; resta transpor portão para arquivo.
- Decisão: A garantia de destruição na saída do escopo é o centro da aula, com a comparação com `try`/`finally` exigida pelo contrato de pontes. Só se resolveria removendo ensino correto.

### ue-actors-components

#### `m-design-door` — alta, C — registrada para os lotes 09/10

- Onde: seção custo, bloco "Door.cpp — pagar Tick só enquanto há movimento" e a tabela "Situação | Ferramenta" antes dele; glossário "Scene Component"; solução e-review-chest (última frase); laboratório actor-composer (preset Baú e experimento da Sentinela).
- Visível: `Hinge->SetRelativeRotation(FRotator(0.0, CurrentYaw, 0.0));` com `bStartWithTickEnabled = false` e `SetActorTickEnabled(false)`; nota "Girar `Hinge` gira tudo o que está anexado a ele — a folha da porta, a maçaneta"; "Precisa só durante uma ação (uma porta abrindo)"; "Use a plain scene component as a pivot for the door hinge."; "foi o desenho da porta nesta aula"; preset: "O corpo é a raiz; a tampa gira em torno da dobradiça; uma esfera detecta o jogador; a vida é um componente de lógica."
- Por que conta: os itens 2 (pivô na dobradiça, folha filha) e 5 (Tick só durante o movimento) estão prontos para a própria porta. Os itens 1, 3 e 4 estão resolvidos no baú, que é o mesmo desenho (peça que gira, raiz fixa, zona presa à raiz, vida como lógica); o experimento da Sentinela diz que girar a raiz giraria a esfera de detecção. O aluno monta a resposta sem projetar nada.

#### `m-needs-tick` — alta, C — registrada para os lotes 09/10

- Onde: seção unreal-torch, `Torch.cpp` (Tick); seção custo, tabela "Situação | Ferramenta" e `Door.cpp`.
- Visível: `Flame->SetIntensity(BaseIntensity * (1.0f + 0.15f * Wave));` e "Door.cpp — pagar Tick só enquanto há movimento".
- Por que conta: as duas alternativas corretas são os dois códigos de Tick da aula (tocha que oscila, porta que tica só ao girar); as três erradas casam linha a linha com a tabela (timer, evento de colisão, evento de dano).

#### `m-isvalid` — alta, C — registrada para os lotes 09/10

- Onde: seção ciclo-de-vida, bloco "Usar um Actor que pode ter sido destruído" e nota; laboratório actor-lifecycle, experimento 4.
- Visível: `void ATurret::Tick` com `if (IsValid(Target))`; "`if (Target)` só cobre o primeiro caso"; experimento: "o ponteiro não é nulo, então `if (Torch)` passa".
- Por que conta: mesma classe de cenário (torre, membro `Target`, `Tick`) e as duas respostas (`true`, `false`) ditas para o ponteiro guardado.

#### `m-investigate-light` — alta, C — registrada para os lotes 09/10

- Onde: seção diagnostico, tabela, linha "Um componente fica na origem do mundo em vez de acompanhar o Actor".
- Visível: "Não foi anexado: sem pai (...) o relativo dele vale como transform de mundo" e "Existe `SetupAttachment` para ele? O Actor tem RootComponent?"
- Por que conta: sintoma, hipótese principal, segunda hipótese (raiz) e verificação no código estão prontos para "componente na origem". O erro comum "Confundir transform relativo com transform de mundo" dá a terceira.

#### `m-ctor-count` — média, C — registrada para os lotes 09/10

- Onde: laboratório actor-lifecycle, experimento 1 (`meta.ts`).
- Visível: "quantas vezes o construtor `ATorch::ATorch()` roda até o primeiro `Tick`" / "Duas: uma para o CDO (...) e uma para a instância do nível."
- Por que conta: é a mesma pergunta, com a mesma classe e 1 instância; a questão pede 3 instâncias (somar 2).

#### `m-debug-startup` — média, C — registrada para os lotes 09/10

- Onde: erro comum 1, `Spawner.cpp`; também seção problema e primeira linha da tabela de diagnóstico.
- Visível: `ASpawner::ASpawner()` com `GetWorld()->SpawnActor<AEnemy>(...)` e "Quebra na criação do CDO: GetWorld() devolve nullptr."
- Por que conta: a questão usa `AEnemySpawner` + `SpawnActor` no construtor; basta reconhecer o spawner. O enunciado ainda exige ler o call stack, por isso não é alta.

#### `m-destroy-order` — média, C — registrada para os lotes 09/10

- Onde: laboratório actor-lifecycle, cenário "Destroy() em jogo"; seção ciclo-de-vida, "Destruir não é liberar".
- Visível: passos `Destroy()` → `EndPlay(Destroyed)` → `IsValid(Torch) == false` → `BeginDestroy()` → `FinishDestroy`.
- Por que conta: a ordem inteira aparece enumerada para o mesmo evento.

### ue-blueprint-cpp-bridge

#### `m-order-safe-rename` — alta, B — registrada para os lotes 09/10

- Onde: erro comum "Renomear um membro exposto como se fosse código comum", campo correção.
- Visível: "Antes de renomear, descubra quem usa (...). Renomeie e acrescente o Core Redirect correspondente em `DefaultEngine.ini`. Abra e salve os assets afetados e só então considere remover o redirect."
- Por que conta: é o procedimento ordenado inteiro; só falta o passo óbvio "compilar e conferir".

#### `m-investigate-linker` — alta, B — registrada para os lotes 09/10

- Onde: seção na-unreal/ufunction, nota L13 do `Door.cpp`; erro comum "Escrever o corpo de um evento..."; seção diagnostico, linha "Erro de linking citando uma função de evento".
- Visível: "Você definiu `OnOpened` ou `CanOpen` no `.cpp` (duas definições: a sua e a gerada)"; "Não existe `ADoor::CanOpen` neste arquivo, nem `ADoor::OnOpened`. Se você escrever um, haverá duas definições".
- Por que conta: mesma classe, mesma função, mesmo erro; causa, correção e a alternativa `_Implementation` prontas.

#### `m-explain-cost` — média, C — registrada para os lotes 09/10

- Onde: seção custos, parágrafo da granularidade, comparação "API granular x API por intenção" e recomendações da página oficial.
- Visível: "o grafo precisa de um `For Each` com uma travessia por inimigo"; "usar timers ou delegates no lugar de `Tick`, e medir com o Unreal Insights".
- Por que conta: laço sobre inimigos com uma chamada nativa por inimigo é o cenário da questão; trocar `ApplyRadialDamage` por uma função de alerta é o único passo.

#### `m-raw-pointer-effects` — média, B — registrada para os lotes 09/10

- Onde: seção modelo, pitfall "O ponteiro que a engine não vê"; erro comum "Guardar um UObject em ponteiro cru"; laboratório (`LastOpener`).
- Visível: "o ponteiro continua guardando o endereço antigo"; "ela não conta como motivo para mantê-lo vivo".
- Por que conta: o caso (`AActor*` membro sem macro) e as três consequências estão escritos.

#### `m-clamp-runtime` — média, C — registrada para os lotes 09/10

- Onde: seção uproperty, warning "ClampMin protege o campo de texto"; erro comum "Tratar ClampMin/ClampMax como validação".
- Visível: "Uma propriedade com `ClampMax = "180.0"` aparece com 400 durante o jogo."
- Por que conta: mesmo sintoma, causa e correção, com outro nome e outros números.

### perf-methodology

#### `m-predict-3` — alta, C — registrada para os lotes 09/10

- Onde: exercício ex-quantile (enunciado, requisitos, starter e dicas).
- Visível: "índice ceil(0.9*10)-1 = 8 após ordenar"; "Use índice 8 e 9".
- Por que conta: mesmo percentil, mesmo N; a posição 1-based é o 8 mais 1.

#### `m-open` — alta, C — registrada para os lotes 09/10

- Onde: seção problem; seção unreal; prática field-unreal; e, na aula anterior (pré-requisito), perf-frame-anatomy, seção dependencies, "Exemplo de investigação".
- Visível: "Em cena fixa, capture A e B alterando somente uma opção, repita e compare distribuição de frame time e tempos CPU/GPU."; "alterando só sombras ou resolução"; (aula anterior) "altere só sombras, capture novamente".
- Por que conta: o plano pedido, para sombras, está pronto; os três itens da rubrica se copiam.

#### `m-lines` — média, C — registrada para os lotes 09/10

- Onde: seção model, código "Mediana ímpar" (bloco 2); figura; laboratório "Mediana ímpar"; ex-1 (starter é o próprio defeito).
- Visível: `std::vector<int> t{30,8,14,10,12};` `std::sort(t.begin(),t.end());` `std::cout<<t[2]<<"\n";`
- Por que conta: mesmos nomes e valores; a diferença para a versão correta é a linha do `sort`, que diz que a linha 1 está certa e que o problema é a leitura de `t[2]`.

#### `m-multi` — média, B — registrada para os lotes 09/10

- Onde: seção deep; erro comum "P99 instável"; laboratório e nota do código "Redução de tempo".
- Visível: "Frames adjacentes podem ser correlacionados"; "P99 de poucas amostras fica instável"; "não significa aumento de 25% em FPS".
- Por que conta: as duas corretas são a frase da aula e o contrário de uma errada está escrito; as outras erradas se eliminam por "qualquer" e "sozinho".

### perf-frame-anatomy

#### `m-open` — alta, C — registrada para os lotes 09/10

- Onde: seção model; compreensão q3; seção dependencies, "Exemplo de investigação"; seção unreal.
- Visível: "Um frame com GPU 24 ms e CPU 8 ms sugere começar por GPU, mas confirme no trace."; "Com CPU 8 e GPU 24 ms, por onde investigar primeiro?"; "identifique passes caros com GPU profiler, altere só sombras, capture novamente."
- Por que conta: o cenário (CPU baixa, GPU alta; a questão usa 8/6/22) e os três itens da rubrica estão prontos.

### cpp-const-correctness

#### `m-predict-1` — média, C — mantida

- Onde: seção intuition bloco 0; check-l04-1; seção cpp "Alias const"; laboratório "Alias const".
- Visível: `int hp{100}; const int& view = hp; hp = 80;` → `80`; "`int hp=100; const int& read=hp; hp=70;` Qual valor read observa?"
- Por que conta: mesma forma, mesmo nome `hp`; responder é repetir o último valor atribuído.
- Decisão: A forma "referência const observa a alteração feita pelo nome original" é a própria regra, e a coincidência mais próxima é uma verificação. O enunciado já traz o código inteiro.

#### `m-open` — média, C — corrigida

- Onde: seção unreal (`FInventoryView`); check-l04-2 e check-l04-3; seção problem; ex-readonly-inventory.
- Visível: `int32 Count() const { return ItemIds.Num(); }`
- Por que conta: "inventário com consulta de quantidade const" está pronto; resta dizer que adicionar não é const.

### cpp-types-memory

#### `m-signed-unsigned` — alta, B — corrigida

- Onde: seção inteiros, subseção "Misturar tipos com e sem sinal" (bloco de código, nota L4 e saída do GCC)
- Visível: `int balance = -1; unsigned int price = 100; if (balance < price) { // nunca executa }` e a nota "não é menor que 100"
- Por que conta: o código é idêntico; o comentário diz que o `if` nunca executa, logo a saída é a do `else`. Basta copiar. A mensagem "bug" ainda sugere a resposta.

#### `m-endian-order` — alta, B — corrigida

- Onde: seção objetos-e-tamanhos, "Em que ordem os bytes ficam"
- Visível: "o `std::uint32_t` de valor `0x0A0B0C0D` aparece na memória como `0D 0C 0B 0A`"
- Por que conta: valor e ordem pedidos estão escritos literalmente.

#### `m-max-exact-int` — alta, B — mantida

- Onde: seção ponto-flutuante, tabela float/double ("Todos os inteiros são exatos até 16 777 216 (2^24)"); flashcard f-float-precision. Reforço indireto: comparação typed arrays (`16'777'216.0f`), verificação check-float-exact, figura ponto-flutuante#1, tabela de passos (168 km), laboratório bit-inspector (preset e experimento 5)
- Visível: "Inteiros exatos até 16 777 216."
- Por que conta: é recordação do número impresso; não é preciso ligar o limite aos 24 bits de precisão.
- Decisão: O número 16 777 216 é o fato que a aula quer fixar. Retirá-lo da tabela esconderia conhecimento correto; a questão mede recordação por desenho, e o enunciado não muda nesta etapa.

#### `m-timer-drift` — média, C — corrigida

- Onde: seção custo, último item da lista; seção ponto-flutuante, callout "float ou double?" e nota L6 de float.cpp; desafio ch-time-drift
- Visível: "Somar 1/60 de segundo em um `float` durante uma hora de jogo (216 000 frames) resulta em 3597,2 em vez de 3600." e "`double` para posições de mundo e acumulações longas"
- Por que conta: mesmo cenário e mesmos números; o desafio ainda enumera as duas correções (`double` e contador inteiro de frames). Resta explicar a relação entre erro e magnitude, que a aula ensina em geral.

### cpp-stack-heap-lifetime

#### `m-unreal-spawn` — alta, B — corrigida

- Onde: seção unreal, nota L8 de EnemySpawner.cpp
- Visível: "`Enemy` é só um ponteiro local: quando a função retornar, o ponteiro morre e o Actor **continua no mundo**."
- Por que conta: mesma classe, mesmo `SpawnActor<AEnemy>`, mesmo ponteiro local e a conclusão escrita.

#### `m-investigate-hitch` — média, C — corrigida

- Onde: seção problema, segundo relato; reforço na tabela de diagnóstico
- Visível: "a cada onda de inimigos o jogo dá uma pequena travada, e depois de duas horas de sessão o consumo de memória dobrou. O profiler aponta para uma função que cria um buffer temporário com `new`"
- Por que conta: é o mesmo relato (travada por onda e memória crescendo) já com a causa apontada; com a tabela, o plano quase se monta por cópia.

### cpp-build-pipeline

#### `m-lnk-hypotheses` — alta, B — corrigida em parte

- Onde: seção na-unreal, callout "Três hipóteses para LNK2019 em um projeto Unreal"; reforço na tabela de diagnóstico
- Visível: "Declarou e não definiu ... O módulo que define o símbolo não está nas dependências do seu `.Build.cs` ... falta a macro `NOMEDOMODULO_API`"
- Por que conta: são as três hipóteses do modelo, na mesma situação, com o lugar de verificação de cada uma.
- Decisão: O quadro "Três hipóteses" virou um diagnóstico resolvido de outro caso, e cada mecanismo passou a ser ensinado onde pertence. Resíduo: a tabela de diagnóstico e o resumo ainda nomeiam as categorias de causa; são referência legítima.

#### `m-forward-decl` — alta, B — corrigida

- Onde: seção custo-de-build, primeiro item da lista e comparação Weapon.h; flashcard f-forward
- Visível: `class AEnemy;   // "existe uma classe com este nome"` seguido de `AEnemy* Target = nullptr;`
- Por que conta: mesmo tipo, mesma forma (header com membro ponteiro) e a resposta escrita.

#### `m-header-error-repeats` — média, B — mantida

- Onde: seção translation-unit, explicação da verificação check-count-tus
- Visível: "(É por isso que um erro dentro de um header aparece várias vezes, uma para cada `.cpp` que o inclui.)"
- Por que conta: a explicação antecipa o caso; resta ligar três mensagens a três arquivos.
- Decisão: A frase está na explicação de uma verificação, que só aparece depois de o aluno respondê-la. Verificações têm respostas gravadas e não foram mudadas.

### cpp-functions-overloading

#### `m-choice` — alta, B — mantida

- Onde: verificação check-l04-2; callout em inglês da seção deep; erro comum 3
- Visível: "“The compiler did not inline the call” fala de código gerado, não de uma violação do especificador inline."
- Por que conta: é o mesmo caso (marcada `inline`, chamada não expandida) com o veredito escrito.
- Decisão: "`inline` não garante inlining" é a regra central e o erro que a aula combate. Não há como ensiná-la sem enunciá-la.

#### `m-open` — alta, C — corrigida

- Onde: seção unreal (texto sobre `HitValue`); seção problema; códigos `damage(int)`/`damage(double)`; seção deep (ambiguidade)
- Visível: "a alternativa de design é usar nomes explícitos como HitInteger e HitScaled"
- Por que conta: as duas funções de dano com tipos diferentes, os testes com `4` e `4.0` e a saída por nomes distintos já estão prontos.

#### `m-predict-1` — média, C — corrigida

- Onde: seção model, "Correspondência exata"; laboratório; figura model#1; exercício ex-1; trecho Unreal
- Visível: `int damage(int v) { return v*2; }` / `double damage(double v) { return v*1.5; }` com `damage(4)` imprimindo 8
- Por que conta: mesmas funções e mesmas fórmulas; só muda o argumento.

#### `m-predict-2` — média, C — corrigida

- Onde: seção cpp, "Argumento double"; laboratório
- Visível: `std::cout << damage(4.0)` com saída 6
- Por que conta: o mesmo molde da anterior para o caso `double`.

### cpp-raii-ownership

#### `m-predict-1` — alta, B — corrigida

- Onde: seção cpp, "Ordem de liberação"; laboratório (segundo caso); exercício ex-2 e solução
- Visível: `{ Guard a{1}; Guard b{2}; }` com saída `1 2 -2 -1`
- Por que conta: mesmos ids, mesma ordem de construção e a destruição impressa.

### cpp-copy-move

#### `m-l04-zero-inventory` — alta, B — corrigida

- Onde: seção operations, segundo parágrafo; exemplo "Regra de zero em inventário"; verificação check-l04-3
- Visível: "Não implemente destrutor só para imprimir logs em tipo de produção: um destrutor declarado impede a declaração implícita das operações de movimento"
- Por que conta: mesmo tipo (`Inventory` com vector), mesmo defeito (destrutor só para log) e a consequência escrita.

### cpp-pointers-references

#### `m-isvalid-window` — média, C — mantida

- Onde: seção na-unreal, "if (Ptr) × IsValid(Ptr)"; nota L14 do bloco TraceProbe.cpp; flashcard f-isvalid
- Visível: "Nesse intervalo, um `AActor*` para ele é **não nulo** [...] `if (Ptr)` passa. `IsValid(Ptr)` não."
- Por que conta: o cenário é o mesmo e basta reconhecer a frase. O enunciado já declara o ponteiro não nulo; resta a definição de `IsValid`.
- Decisão: O cenário é a definição da API. Não há outro caso que a ensine sem repetir a regra.

### ue-project-anatomy

#### `m-review-build-cs` — alta, C — registrada para os lotes 09/10

- Onde: seção modulos, "Lendo um .Build.cs" (bloco de código); erro comum "Alcançar a pasta Private de outro módulo"; exercício e-build-cs (starter e solução); compreensão c-private-dep; seção modulos, warning "Dependências em uma só direção"
- Visível: `PublicDependencyModuleNames.AddRange(new string[] { "Core", "CoreUObject", "Engine" });` e `PrivateDependencyModuleNames.AddRange(new string[] { "MyInventory" });`
- Por que conta: a aula mostra a versão correta do mesmo arquivo, mesmo módulo `MyGame` e mesma dependência `MyInventory`. Por diferença visual saem as três linhas: `UnrealEd` sobra na lista pública, `MyInventory` está na lista errada e `PrivateIncludePaths` não existe no correto (e o erro comum o nomeia).

#### `m-wrong-target` — alta, B — registrada para os lotes 09/10

- Onde: seção targets-e-configuracoes (pitfall "Compilou, mas o editor não mudou" e parágrafo seguinte); erro comum "Compilar o target errado"; tabela da seção diagnostico
- Visível: "a caixa está em `Development`, o build termina com sucesso e o editor continua com o comportamento antigo. Você compilou outro programa"
- Por que conta: mesmo sintoma, mesmo valor da caixa e mesmo diagnóstico, escritos três vezes. Não há transferência.

#### `m-invalidated` — média, C — registrada para os lotes 09/10

- Onde: laboratório project-explorer, cenário `add-member` (`sim.ts`); seção ciclo-de-iteracao (tabela, linha do header); flashcard f-what-rebuilds; resumo 8
- Visível: "Em Enemy.h, você acrescentou uma variável marcada com UPROPERTY à classe AEnemy. Dois outros .cpp do módulo incluem Enemy.h."
- Por que conta: o laboratório resolve quase o mesmo caso, com os arquivos afetados em `touches`. Os distratores restantes (fonte e asset) são fáceis.

#### `m-commit-binaries` — média, C — registrada para os lotes 09/10

- Onde: laboratório project-explorer, `vcsNote` de `Binaries/`; seção blueprint (último item da lista); seção industria ("Builds automatizados de todos os targets")
- Visível: "distribuem binários pré-compilados do editor a quem não compila (artistas, designers), mas por um canal próprio — não como parte do código-fonte."
- Por que conta: a proposta e a distinção política x mecanismo (itens 4 e 5 da rubrica) estão prontas para o mesmo público. Os custos (itens 2 e 3) ainda pedem raciocínio.

#### `m-live-coding-ctor` — média, C — registrada para os lotes 09/10

- Onde: seção ciclo-de-iteracao, "Uma armadilha documentada"; flashcard f-live-coding
- Visível: "valores iniciais atribuídos no *construtor* [...] não são atualizados nos objetos que **já existem**. Faz sentido: o construtor deles já rodou."
- Por que conta: resposta e motivo prontos; só falta ligar "código de inicialização" a construtor.

### cpp-smart-pointers

#### `m-open` — alta, C — corrigida

- Onde: seção deep, primeiro parágrafo e "Ciclo de posse"
- Visível: "se a Party possui o inventário e não precisa dividir sua duração de vida, prefira um membro por valor [...] a relação de volta vira weak_ptr, promovido com lock no momento do uso, ou um acesso emprestado quando o lifetime estiver garantido."
- Por que conta: o mesmo dono (`Party`) e as duas opções do modelo, com a justificativa, estão prontos. Trocar inventário por Member é passo trivial.

#### `m-lines` — média, B — corrigida

- Onde: seção cpp, "Observador expira"; laboratório e exercício ex-2 (solução)
- Visível: `auto a=std::make_shared<int>(9); std::weak_ptr<int> w=a; a.reset(); if (w.lock()) {...}`
- Por que conta: três linhas idênticas e a quarta já corrigida; comparar basta. Não é alta porque o enunciado ("a leitura deve ser segura") já aponta a única linha que lê.

### cpp-polymorphism-deep

#### `m-lines` — alta, B — corrigida

- Onde: exercício ex-1 (starter, linha idêntica, com dica "Use const Enemy&") e ex-attack-reference; seção cpp, "Interface reutilizável" (versão corrigida); erro comum "Slicing"; laboratório
- Visível: `int attack(Enemy e){return e.damage();}` no starter e `int attack(const Enemy& e){return e.damage();}` na seção
- Por que conta: o aluno vê o defeito, a correção e o mesmo `Boss`. Comparar basta.

#### `m-choice` — alta, B — corrigida

- Onde: seção cpp, "Interface reutilizável"; exercício ex-1 (dica); laboratório ("Contrato de leitura polimórfica.")
- Visível: `int attack(const Enemy& e){return e.damage();}`
- Por que conta: a alternativa correta é a assinatura idêntica da aula; reconhecer basta.

#### `m-dispatch-investigation` — alta, C — corrigida

- Onde: seção deep, atividade performance/benchmark/npcs; check-virtual-cost
- Visível: "mantenha entrada, compilador, flags e plano iguais [...] compare medianas e incerteza. Não atribua toda diferença à chamada virtual: ordenação e representação dos dados também podem mudar."
- Por que conta: mesmo cenário (NPCs, virtual contra por tipo) com os três itens da rubrica respondidos.

### cpp-stl-containers

#### `m-lines` — média, C — corrigida

- Onde: seção model, "Vector e capacidade"; laboratório e figura; erro comum "Tamanho errado"; check-vector-reserve
- Visível: `std::vector<int> v; v.reserve(5); v.push_back(7);`
- Por que conta: versão corrigida quase idêntica (muda só a capacidade, 5 contra 10); `v[0]=7` contra `v.push_back(7)` marca a linha. O enunciado também a aponta.

### cpp-undefined-behavior

#### `m-lines` — média, C — corrigida

- Onde: seção model, "Índice validado"; laboratório e figura; exercício ex-1
- Visível: `int a[3]{10,20,30}; int index{3}; if(index>=0 && index<3){ std::cout<<a[index]...`
- Por que conta: mesmo array e mesmo índice 3, já protegidos. Comparar mostra que a linha a mudar é a do acesso, e não a do valor.

### cpp-debugging-native

#### `m-lines` — alta, B — corrigida

- Onde: seção cpp, "Chamada duplicada" (o trecho defeituoso) e seção model, "Regra correta" (o corrigido); laboratório e figura; exercício ex-1 (starter idêntico, dica "Remova segunda aplicação")
- Visível: `int hp=100; hp=hit(hp,30); hp=hit(hp,30);`
- Por que conta: código e valores idênticos, com a correção ao lado. Marca-se a linha 3 sem investigar nada.

## Baixa

| Aula | Questão | Natureza | Decisão | Por quê |
|---|---|---|---|---|
| cerne-intro-first-program | `m1` | C | mantida | os próprios itens determinam a ordem; é a regra de execução sequencial, que não muda com o exemplo. |
| cerne-intro-first-program | `m4` | B | mantida | é um fato de nomenclatura; não há como ensiná-lo sem dizê-lo. |
| cerne-intro-first-program | `m7` | C | mantida | só troca a palavra, mas o código da própria questão já determina a resposta. |
| cerne-intro-first-program | `m8` | C | mantida | regra básica; os distratores absurdos já determinam a alternativa. |
| cerne-intro-types | `m-order` | B | trecho trocado | O código citado mudou junto com a correção de `m-lines`. |
| cerne-intro-types | `m-choice` | C | mantida | é a regra central; as alternativas erradas já determinam a certa. |
| cerne-intro-types | `m-predict-2` | B | mantida | a expressão é literal, mas o resultado não está escrito e os parênteses já determinam a conta. |
| cerne-intro-conditions | `m-lines` | B | mantida | literal, mas o item tem 2 linhas e só uma pode ser a resposta; trocar o material não muda o resultado. |
| cerne-intro-conditions | `m-order` | B | mantida | os itens já dizem que o teste é false e a ordem é evidente. |
| cerne-intro-conditions | `m-multi` | B | mantida | são regras gerais da linguagem; as alternativas falsas se denunciam. |
| cerne-intro-loops | `m-choice` | B | mantida | literal, mas os distratores (n=1000, medir FPS) já determinam; é a regra de teste que se quer ensinar. |
| cerne-intro-loops | `m-predict-3` | B | mantida | o enunciado já determina a resposta. |
| cerne-intro-loops | `m-order` | B | mantida | a ordem é a semântica do `for`; trocar o exemplo não mudaria a resposta. |
| cerne-intro-loops | `m-lines` | C | mantida | mesmo molde, mas há uma única linha com limite; o item determina. |
| cerne-intro-loops | `m-multi` | B | mantida | regras gerais; distratores formulados como universais. |
| cerne-intro-functions | `m-order` | C | mantida | é o próprio mecanismo; os itens já determinam a ordem. |
| cerne-intro-scope | `m-lines` | B | mantida | idêntico, mas o enunciado ("alterar ... para 20, não criar uma variável nova") já determina a linha; a correção não aparece na página. |
| cerne-intro-scope | `m-choice` | B | mantida | o enunciado já escreve `ui::update` e `combat::update`, o que determina a resposta. |
| cerne-intro-scope | `m-multi` | B | mantida | fatos gerais; as alternativas falsas são evidentes. |
| cerne-intro-scope | `m-header-diagnosis` | B | mantida | literal, mas os distratores (classe cout, extensão .exe) já determinam; é diagnóstico que deve ser ensinado. |
| cerne-intro-objects | `m-lines` | B | mantida | é a correção literal, mas o item (herói recebe 80, a linha escreve em enemy) já se resolve pelo enunciado. |
| cerne-intro-objects | `m-predict-3` | C | mantida | o enunciado já diz que o método limita a zero. |
| cerne-intro-objects | `m-multi` | B | mantida | fatos gerais; as falsas são universais evidentes. |
| cerne-intro-objects | `m-access-contract` | B | mantida | literal, mas os distratores já determinam; é a regra de encapsulamento. |
| cerne-intro-addresses | `m-choice` | B | mantida | fato de sintaxe que precisa ser dito. |
| cerne-intro-addresses | `m-multi` | B | mantida | regras gerais; as falsas ("com segurança", "sempre") são evidentes. |
| cerne-intro-files | `m-lines` | C | mantida | correção idêntica, mas o item (comentário "somar 5" ao lado de `base-5`) já determina. |
| cerne-intro-files | `m-choice` | B | mantida | regra do tema; os distratores já determinam. |
| cerne-intro-files | `m-order` | C | mantida | o enunciado diz "contrato primeiro" e o build é obviamente o último. |
| cerne-intro-files | `m-multi` | B | mantida | fatos gerais; as falsas são evidentes. |
| cerne-intro-files | `m-build-missing-definition` | B | mantida | literal, mas o próprio enunciado diz que o build omite damage.cpp. |
| cpp-classes-objects | `m-debug-leak` | C | mantida | é a regra avaliada; ainda é preciso descartar três mecanismos plausíveis (vtable, override, slicing) num caso renomeado. |
| cpp-classes-objects | `m-order-virtual-delete` | C | mantida | mesmas classes, mas a ordem é invariante da linguagem (outro exemplo daria a mesma lista) e os membros de Weapon exigem aplicar a regra recursivamente. |
| cpp-classes-objects | `m-virtual-in-ctor` | C | mantida | a primeira palavra sai por molde, a segunda exige transferência (função não virtual chamando virtual), e o molde de check-static-vs-dynamic induziria ao erro. |
| cpp-classes-objects | `m-true-statements` | B | mantida | seis garantias gerais espalhadas pela aula; é preciso julgar todas, e enunciá-las é o próprio ensino. |
| ue-actors-components | `m-scene-vs-actor-component` | C | registrada | o motivo está quase escrito, mas é a regra geral; o aluno ainda a aplica a outro componente (facção, 5.000 inimigos). |
| ue-blueprint-cpp-bridge | `m-design-chest-api` | B | registrada | entrega o item 3 da rubrica no mesmo domínio (preço, vendedor); os outros cinco ainda exigem projeto. |
| ue-blueprint-cpp-bridge | `m-const-callable` | C | registrada | é regra de API, sem outra forma de ensinar; o aluno ainda a aplica a outra função. |
| ue-blueprint-cpp-bridge | `m-debug-silent-event` | C | registrada | a regra está literal, mas o próprio enunciado mostra a chamada a `_Implementation`. |
| perf-methodology | `m-choice` | C | registrada | as duas erradas são absurdas; o enunciado e as alternativas já determinam a resposta. A fraqueza é da questão, não do material. |
| perf-methodology | `m-predict-1` | C | registrada | a resposta coincide (12), mas a lista da questão já vem ordenada e o enunciado determina o elemento central. Se m-lines for corrigida trocando dados, convém que o exemplo do modelo também deixe de ter mediana 12. |
| perf-methodology | `m-order` | C | registrada | os itens se ordenam pela própria lógica. A duplicação entre as duas avaliações só se resolve mudando uma delas, fora do escopo desta etapa. |
| perf-frame-anatomy | `m-lines` | C | registrada | números e regra literais, mas só a linha 2 define `idealInterval` e o enunciado diz o que ela pretende; o código visível não muda o resultado. |
| perf-frame-anatomy | `m-multi` | C | registrada | uma correta é quase literal; a outra (textura e VRAM) ainda exige interpretar o que a aula diz sobre texturas. |
| perf-frame-anatomy | `m-choice` | C | registrada | é a técnica ensinada; as erradas são absurdas e o enunciado já aponta a resposta. |
| perf-frame-anatomy | `m-order` | C | registrada | paráfrase do procedimento; os itens se ordenam pela lógica. |
| perf-frame-anatomy | `m-predict-1` | B | registrada | só aparece se o aluno escolher a opção, e nenhum experimento a pede; a conta é a regra ensinada (1000/f). |
| cpp-const-correctness | `m-lines` | B | mantida | a suspeita se confirma (a questão é o mesmo código sem o `const`), mas o trecho tem uma única linha candidata: a 2 é o objeto const que o enunciado exige e a 3 é comentário. O material visível não muda o resultado; a fraqueza é da questão. |
| cpp-const-correctness | `m-multi` | C | mantida | são paráfrases das regras centrais; o aluno ainda precisa julgar as quatro afirmações. |
| cpp-types-memory | `m-which-ub` | C | mantida | a alternativa correta espelha o exemplo, mas é o exemplo canônico da regra; o distrator `int8_t` ainda exige entender a promoção. |
| cpp-types-memory | `m-uninitialized` | C | mantida | o sintoma coincide, mas o código do enunciado (`int bonus;` atribuído só em um ramo) já determina a resposta. |
| cpp-types-memory | `m-long-save` | C | mantida | o enunciado nomeia o membro `long` e as duas plataformas; ainda é preciso ligar tamanho a deslocamento. É a regra central. |
| cpp-stack-heap-lifetime | `m-review-dangling` | C | mantida | `strongest` é o espelho de `weakestHealth`, mas reconhecer `return &local` é o próprio conceito; `makeCounter` e a linha da desreferência ainda exigem distinguir os casos. |
| cpp-stack-heap-lifetime | `m-explain-to-ts-dev` | C | mantida | as peças são o ensino central; o aluno ainda precisa compor a explicação e propor uma previsão verificável. |
| cpp-build-pipeline | `m-classify-c2065` | C | mantida | a própria mensagem do enunciado ("undeclared identifier") determina a resposta; é tabela de referência legítima. |
| cpp-build-pipeline | `m-symbol-kind` | C | mantida | é a notação a aprender; ainda é preciso reconhecer que `quest.o` só referencia o símbolo. |
| cpp-build-pipeline | `m-inline-meaning` | C | mantida | pergunta de definição; a regra precisa ser ensinada assim e os distratores testam equívocos. |
| cpp-build-pipeline | `m-ue-chain` | B | mantida | a ordem da cadeia de build é o conteúdo; qualquer ensino a enumera, e as dependências permitem deduzi-la. |
| cpp-functions-overloading | `m-predict-3` | C | mantida | o enunciado traz a função; a resposta é a conta (a questão pouco mede `constexpr`, e mudar a aula não alteraria isso). |
| cpp-functions-overloading | `m-order` | B | mantida | a ordem é o próprio algoritmo a ensinar e decorre das dependências entre os passos. |
| cpp-functions-overloading | `m-lines` | B | mantida | o enunciado diz que `twice` deve duplicar e só a linha 1 calcula; o código visível não muda nada. |
| cpp-functions-overloading | `m-multi` | C | mantida | são as regras da aula; cada alternativa ainda precisa ser julgada (várias vêm invertidas). |
| cpp-raii-ownership | `m-lines` | B | mantida | a versão corrigida está visível, mas `~Scope(){}` é o único corpo vazio e o enunciado já indica o fim do escopo. Mudar a aula não mudaria a dificuldade. |
| cpp-raii-ownership | `m-choice` | C | mantida | as alternativas já determinam a resposta (só uma é um guard); é a regra central. |
| cpp-raii-ownership | `m-predict-2` | C | mantida | o enunciado diz que o destrutor imprime 0; o trecho visível não acrescenta nada. |
| cpp-raii-ownership | `m-order` | B | mantida | a ordem é a própria definição de RAII e é logicamente forçada. |
| cpp-raii-ownership | `m-multi` | C | mantida | são as regras da aula; os distratores se descartam pelo conceito. |
| cpp-copy-move | `m-lines` | B | mantida | o enunciado diz que o problema é ler um elemento da origem; só a linha 3 lê. |
| cpp-copy-move | `m-predict-1` | C | mantida | mesmo molde com outros valores, mas o enunciado diz "por cópia", o que determina a independência. |
| cpp-copy-move | `m-predict-2` | C | mantida | o enunciado diz que o conteúdo foi movido para `b`. |
| cpp-copy-move | `m-predict-3` | C | mantida | a atribuição do enunciado determina a resposta sozinha. |
| cpp-copy-move | `m-multi` | C | mantida | são as regras da aula; as alternativas absolutas ainda precisam ser julgadas. |
| cpp-copy-move | `m-open` | C | mantida | o critério é o ensino central; a rotina e os testes ainda precisam ser projetados. |
| cpp-pointers-references | `m-review-api` | C | mantida | resolve por analogia um dos cinco itens (`findLowestHealth`). É exercício e compreensão que o aluno precisa resolver, e os outros quatro itens exigem raciocínio. |
| cpp-pointers-references | `m-reference-facts` | C | mantida | as seis alternativas são fatos ensinados quase literalmente. É a regra da linguagem; `&r != nullptr` ainda pede inferência. |
| ue-project-anatomy | `m-order-clean-build` | C | registrada | a ordem está enumerada, mas os próprios itens a determinam (cada um lê o que o anterior escreveu). É a regra central da aula. |
| ue-project-anatomy | `m-intellisense` | C | registrada | três alternativas têm apoio quase literal; as de `Binaries/` e dos colegas ainda exigem raciocínio. A tabela de sintomas é material legítimo. |
| ue-project-anatomy | `m-target-class-name` | C | registrada | substituição por molde, mas a regra de nomes é trivial e qualquer exemplo dela seria o mesmo molde. |
| cpp-smart-pointers | `m-choice` | B | mantida | literal, mas os distratores já se eliminam pelo enunciado ("evita ciclo"). É a regra central. |
| cpp-smart-pointers | `m-predict-1` | C | mantida | o enunciado determina a resposta (dois donos menos um). |
| cpp-smart-pointers | `m-predict-2` | C | trecho trocado | O exemplo "Observador expira" mudou junto com a correção de `m-lines`. |
| cpp-smart-pointers | `m-order` | C | mantida | a ordem está narrada, mas a dependência lógica entre os itens já a determina. |
| cpp-smart-pointers | `m-multi` | B | mantida | fatos e regras; ensiná-los literalmente é legítimo. |
| cpp-polymorphism-deep | `m-multi` | B | mantida | fatos da linguagem; os distratores são absolutos e fáceis. |
| cpp-stl-containers | `m-predict-3` | C | mantida | mesmo caso com outras chaves, mas o enunciado determina (uma chave, busca falha), e até a intuição de quem não conhece `operator[]` dá 1. |
| cpp-stl-containers | `m-multi` | B | mantida | regras do contrato dos containers. |
| cpp-stl-containers | `m-open` | C | mantida | o cenário é o da aula, mas a escolha justificada não está montada; o aluno combina regras separadas. |
| cpp-undefined-behavior | `m-predict-3` | B | mantida | valores idênticos, mas o enunciado determina (110 limitado a 100). Trocar os valores da aula é opcional e barato. |
| cpp-undefined-behavior | `m-open` | C | mantida | a validação está pronta como regra; o conjunto de testes (inclusive coleção vazia) e as limitações ainda precisam ser montados. |
| cpp-debugging-native | `m-choice` | B | mantida | literal, mas o enunciado já determina (a função calcula corretamente) e os distratores são absurdos. |
| cpp-debugging-native | `m-order` | C | mantida | a ordem está narrada, mas é o método da aula e a lógica dos itens a determina. |

## Modelos, erros técnicos e itens relevantes mantidos, como saíram da auditoria

Estado **anterior** às mudanças. O que foi corrigido e o que ficou está no [RELATORIO.md](RELATORIO.md).

### cerne-intro-first-program

Modelos x rubrica: m6 ok.

Erros técnicos: nenhum na avaliação. Menor: task-console pede "Registrei o valor original 50", mas 40 é o valor inicial e 50 é a saída original.

Relevantes mantidos como A/D: check-update-twice (mesmo molde de m2/m5 com outros valores); e-health e challenge1 (aluno ainda resolve).

Sem ocorrências: m2, m3, m5.

### cerne-intro-types

Modelos x rubrica: m-open cobre os três itens; ressalva: a rubrica exige "divisor não inteiro" e o modelo aceita "pelo menos um operando double".

Erros técnicos: em m-lines, trocar a linha 1 para `double hp{75};` também corrige o cálculo, mas o gabarito só aceita a linha 2.

Relevantes mantidos como A/D: m-multi usa regras ensinadas com valores novos; check-late-convert (9/4); ex-1 (50/100) o aluno ainda resolve.

Sem ocorrências: m-predict-3, m-multi.

### cerne-intro-conditions

Modelos x rubrica: m-open ok.

Erros técnicos: nenhum.

Relevantes mantidos como A/D: check-guard-zero (curto-circuito, outro caso); ex-2 (hp zero) o aluno ainda resolve; m-open usa cenário inédito (poção).

Sem ocorrências: m-predict-1, m-predict-2, m-predict-3, m-open.

### cerne-intro-loops

Modelos x rubrica: m-open NÃO cobre explicitamente "Inicializar soma em zero" (só diz "i=0" e "acumule sete"); n=0, 1 e 4 aparecem apenas implícitos pelos resultados 0, 7 e 28.

Erros técnicos: nenhum na avaliação. Menor: a dica de ex-2 diz "Mantenha a condição count > 0", mas o starter tem `count > 1`.

Relevantes mantidos como A/D: check-accumulated-three; ex-patrol-rewards (aluno ainda resolve).

Sem ocorrências: m-predict-1, m-predict-2.

### cerne-intro-functions

Modelos x rubrica: m-open cobre receber três valores e os dois testes; "sem depender de console" fica só implícito na assinatura.

Erros técnicos: nenhum. m-order tem enunciado genérico ("aplicar o mecanismo ... no caso estudado").

Relevantes mantidos como A/D: check-value-copy; m-predict-3 repete o molde de "Capturando o retorno" com outros valores.

Sem ocorrências: m-choice, m-predict-1, m-predict-2, m-predict-3.

### cerne-intro-scope

Modelos x rubrica: m-open NÃO cobre "Explicar por que nomes genéricos podem conflitar" (o modelo só desaconselha diretivas using).

Erros técnicos: nenhum. m-order é vago ("aplicar o mecanismo").

Relevantes mantidos como A/D: check-shadow-outer e m-predict-1/2 (mesma regra, outros nomes e valores).

Sem ocorrências: m-predict-1, m-predict-2, m-predict-3, m-order.

### cerne-intro-objects

Modelos x rubrica: m-open NÃO diz explicitamente que `consume` limita a zero (o item "Método de consumo com limite" só se deduz do resultado 0).

Erros técnicos: nenhum.

Relevantes mantidos como A/D: check-distinct-instances (m-predict-1); m-choice (regra ensinada, alternativas autoevidentes).

Sem ocorrências: m-choice, m-predict-1, m-predict-2, m-order.

### cerne-intro-addresses

Modelos x rubrica: m-open ok (lifetime citado como "o alvo deve continuar vivo", sem dizer que é responsabilidade do chamador).

Erros técnicos: nenhum.

Relevantes mantidos como A/D: m-lines (o código "Ausência segura" tem as mesmas primeiras linhas, mas o defeito não aparece); ex-2 versus m-predict-2 (outros valores).

Sem ocorrências: m-predict-1, m-predict-2, m-predict-3, m-order, m-lines.

### cerne-intro-files

Modelos x rubrica: m-open ok.

Erros técnicos: (1) m-order aceita uma única ordem embora os passos 2 e 3 sejam permutáveis (a explicação admite). (2) Fora do domínio: compreensão q4 diz que o compilador "pode verificar a declaração e definição"; parâmetros divergentes declaram um overload sem diagnóstico na compilação (só o tipo de retorno divergente é acusado), e o problema surge na ligação. A mesma nuance toca a alternativa certa de m-header-shared-contract.

Relevantes mantidos como A/D: m-header-shared-contract (próximo de q4, mas pede o motivo na mudança de parâmetros).

Sem ocorrências: m-predict-1, m-predict-2, m-predict-3, m-header-shared-contract.

### cpp-classes-objects

Modelos x rubrica: m-design-item-holder cobre os cinco itens; m-explain-scope-exit cobre os quatro.

Erros técnicos: (1) modelo de m-explain-scope-exit diz que o destrutor roda "por qualquer caminho"; vale para saídas do escopo (return, desenrolamento por exceção capturada), não para `std::exit`/`abort` — o próprio resumo faz a ressalva. (2) m-order-virtual-delete apresenta leitura de vptr/vtable como passo certo sem dizer "implementação comum".

Relevantes mantidos como A/D: m-design-api (getter/setter e `int&` aparecem em c-invariant-api, mas Quiver exige aplicar); m-review-inventory (checklist de revisão ensina critérios, código inédito); m-trace-base-members (programa inédito).

Sem ocorrências: m-trace-base-members, m-review-inventory, m-design-api.

### ue-actors-components

Modelos x rubrica:
- m-design-door: itens 1, 2, 3 e 5 cobertos (o 5 fala de começar a abrir; o fechar fica implícito). Item 4 parcial: o modelo põe vida e tranca "fora da hierarquia", mas não justifica por que não têm transform (justifica só componente x booleano da tranca).
- m-investigate-light: os quatro itens cobertos.

Erros técnicos:
- m-review-pickup: o enunciado diz "Ele compila", mas `Glow` não está entre os membros mostrados no trecho "(membros)", que lista só `Trigger` e `Mesh`.
- m-review-pickup, a confirmar (não verifiquei na engine): `new UStaticMeshComponent()` pode nem compilar, porque as classes refletidas declaram `operator new` próprio. Se confirmado, contradiz "Ele compila".
- Pistas entre questões (a avaliação não deve mudar nesta etapa; só registro): uma alternativa de m-needs-tick entrega o item 5 de m-design-door; o item 2 de m-destroy-order entrega metade de m-isvalid; a alternativa correta de m-debug-startup lembra o CDO de m-ctor-count.

Relevantes mantidos como A/D:
- m-review-pickup: erro comum "Ponteiro sem UPROPERTY", feedback de c-create-component (`new`) e tabela (CreateDefaultSubobject fora do construtor) são três regras em outra classe; o aluno precisa achar as três.
- m-transform-chain: check-transform-compose e c-transform-predict usam outros números e um nível a menos; a escala herdada pelo neto exige cálculo. D.

Sem ocorrências: m-transform-chain, m-review-pickup

### ue-blueprint-cpp-bridge

Modelos x rubrica:
- m-design-chest-api: itens 1, 4, 5 e 6 cobertos. Item 2 parcial: "valida e devolve se a compra aconteceu" não nomeia dinheiro suficiente nem item disponível. Item 3 parcial: diz quem sobrescreve, não diz quem chama `GetPriceFor`.
- m-explain-cost: itens 1, 2, 4 e 5 cobertos. Item 3 parcial: propõe medir o tempo do Tick, mas não manda observar o número de iterações.
- m-investigate-linker: os quatro itens cobertos.

Erros técnicos:
- m-review-turret: a resposta mistura linha de membro (13) com linhas de macro (15 e 18) e o enunciado não diz qual convenção usar; marcar 16 ou 19 reprova um aluno que achou o defeito. (c-review-header diz "linhas de macro"; esta não.)
- m-design-chest-api, redação do modelo: "private, com `UPROPERTY()` (...) e `VisibleInstanceOnly`" descreve como duas coisas o que é um único `UPROPERTY(VisibleInstanceOnly)`.

Relevantes mantidos como A/D:
- m-review-turret: e-review-pickup e c-review-header têm os mesmos três tipos de defeito em outras classes; o aluno ainda precisa reconhecê-los. D.
- m-design-chest-api: e-native-event (baú, ouro validado) e a tabela "base nativa x Blueprint" são análogos que exigem transferência.

Sem ocorrências: m-review-turret

### perf-methodology

Modelos x rubrica (m-open):
- Item 1 parcial: o modelo diz "baseline e variante", mas não diz que só as sombras mudam.
- Item 2 parcial: cena controlada e GPU aparecem; build não é citada.
- Item 3 parcial: há distribuição e variabilidade; a repetição das capturas não é pedida explicitamente.
- Além da rubrica: o enunciado pede hipótese e fixa 60 FPS; o modelo não formula hipótese nem usa o orçamento de 16,67 ms.

Erros técnicos:
- m-lines: o enunciado admite marcar a linha 1 (a sequência declarada não está ordenada); o gabarito só aceita a 2.

Relevantes mantidos como A/D:
- m-predict-2: fórmula ensinada com 20→15; a questão usa 25→20 e exige escolher o denominador. D.

Sem ocorrências: m-predict-2

### perf-frame-anatomy

Modelos x rubrica (m-open): os três itens cobertos (a "distribuição" aparece só como P99).

Erros técnicos:
- m-multi: "Textura pode pressionar VRAM sem aumentar FPS cost proporcionalmente" é frase sem sentido ("FPS cost"); FPS não é um custo. O provável intento é "custo de frame time".

Relevantes mantidos como A/D:
- m-predict-2: exige a conversão inversa (1000/20), não escrita para esse valor. D.

Sem ocorrências: m-predict-2, m-predict-3

### cpp-const-correctness

Modelos x rubrica (m-open): itens 1 e 2 cobertos. Item 3 ("Não retornar acesso mutável sem necessidade") **não coberto**: o modelo não fala de retorno nem de acesso mutável.

Erros técnicos: nenhum evidente. Observação: o enunciado de m-order ("no caso estudado") não identifica caso algum, e a ordem dos passos 1 e 2 é discutível.

Relevantes mantidos como A/D:
- m-choice: o feedback de q4 ("`Stats& s` -- Permite mutar") é a regra, e a questão pede aplicá-la a outra função.

Sem ocorrências: m-choice, m-predict-2, m-predict-3, m-order

### cpp-types-memory

Modelos x rubrica:
- m-design-projectile: lacuna no item 2. O modelo justifica `float` para a velocidade pela magnitude, mas do tempo de vida diz só "`float`", sem justificativa. Demais itens ok (offsets, 48 bytes, 9,6 MB e alternativa de 36 bytes conferem).
- m-timer-drift: os quatro itens estão cobertos.

Erros técnicos:
- m-timer-drift (modelo): "o erro em uma hora cai para a ordem de 10^−8 s" só vale se o incremento somado for o `double` 1/60. Com `DeltaTime` em `float` (o caso comum, inclusive na Unreal) acumulado em `double`, o desvio calculado em 216 000 somas é de cerca de 2 × 10^−4 s (conferido com `Math.fround`).

Relevantes mantidos como A/D:
- m-review-quests: c-review-health tem o mesmo padrão `current / max`, mas é questão a resolver e outro cenário.
- m-two-point-five: tabela de conversões e check-conversion-before-storage usam outras expressões.
- m-design-projectile: preset "Projétil" do laboratório struct-layout e `FVector` em `double` não trazem tipos, faixas nem cálculo pedidos.

Sem ocorrências: m-review-quests, m-sizeof-item, m-design-projectile, m-two-point-five

### cpp-stack-heap-lifetime

Modelos x rubrica: m-investigate-hitch ok (5 itens); m-explain-to-ts-dev ok (5 itens).

Erros técnicos: nenhum evidente. Observação de desenho (não é vazamento): em m-asan-report a alternativa correta é muito mais longa que as outras e a única que não começa por "Em arquivo:linha".

Relevantes mantidos como A/D:
- m-static-trace: o cenário "static" do laboratório memory-machine tem o mesmo contraste, com outros valores e sem o laço com soma.
- m-design-scratch: a lista da seção industria dá a regra de decisão; falta aplicá-la e descartar o array `static`.
- m-alive-objects e m-count-leaks: check-automatic-count, cenários do laboratório e e-leak-paths usam outros programas.

Sem ocorrências: m-static-trace, m-design-scratch, m-alive-objects, m-order-of-death, m-asan-report, m-count-leaks

### cpp-build-pipeline

Modelos x rubrica: m-lnk-hypotheses ok (4 itens).

Erros técnicos: m-classify-c2065, justificativa da alternativa "definido duas vezes": definir uma classe em duas TUs não produz `LNK2005` por si (tipos não geram símbolo; a divergência é violação de ODR sem diagnóstico obrigatório). `LNK2005` vale para funções e variáveis. Contradiz o próprio texto da aula sobre tipos repetidos entre TUs.

Relevantes mantidos como A/D:
- m-extern e m-odr-two-files: c-global-in-header, c-review-header e o laboratório usam outros cenários.
- m-macro-expand: e-macro-text usa outra macro e outra expressão.

Sem ocorrências: m-odr-two-files, m-extern, m-macro-expand

### cpp-functions-overloading

Modelos x rubrica:
- m-open: item 1 coberto só em parte (fala em "dano inteiro e multiplicador", mas não define tipos de entrada nem a semântica de cada função); itens 2 e 3 ok.
- m-l04-inline-odr: itens 1 e 2 ok; item 3 fraco. O modelo manda ver o pré-processamento e diz que o `call` é independente, mas não explica como investigar a chamada no assembly (flags, artefato, `call`/`bl`), como o enunciado pede.

Erros técnicos: m-open (modelo): nomes distintos (`damagePoints`, `scaledDamage`) não impedem a conversão implícita; `damagePoints(2.5)` ainda compila e trunca. A pergunta "como impedir conversões" fica sem resposta efetiva.

Relevantes mantidos como A/D:
- m-l04-inline-odr: a exigência de mesmos tokens está na seção deep, mas o caso da macro por TU exige aplicá-la.

Sem ocorrências: m-l04-inline-odr

### cpp-raii-ownership

Modelos x rubrica:
- m-open: item 1 ok; item 2 não está dito (o modelo manda manter o objeto no escopo, mas não afirma que o destrutor fecha o arquivo nas saídas normais); item 3 coberto de forma vaga ("teste sucesso e erro", sem citar o retorno cedo).

Erros técnicos: m-open (modelo): o enunciado fala em arquivo temporário; um stream da biblioteca padrão fecha o arquivo, mas não o apaga. O modelo não trata a remoção. A aula também não ensina nenhum tipo de stream de arquivo.

Relevantes mantidos como A/D:
- m-open: a aula só mostra guards de log e de slot; o caso de arquivo exige transferência.

Sem ocorrências: m-predict-3, m-open

### cpp-copy-move

Modelos x rubrica:
- m-open: itens 1, 2 e 3 ok (o modelo não propõe a interface da rotina, que a rubrica não cobra).
- m-l04-zero-inventory: item 1 só implícito ("mantenha a composição por vector", sem dizer que o vector é o dono dos elementos); itens 2 e 3 ok.

Erros técnicos: m-order: os passos 3 (observar o destino) e 4 (reinicializar a origem) não dependem um do outro, então a ordem inversa também é válida. O próprio exemplo "Reutilizar origem" reinicializa `a` antes de observar `b`. A explicação afirma uma dependência que não existe.

Relevantes mantidos como A/D:
- m-choice: ponte TS e glossário ensinam alias contra cópia; a questão pede aplicar isso a uma interface (as alternativas erradas, porém, se contradizem sozinhas).

Sem ocorrências: m-choice, m-order

### cpp-pointers-references

Modelos x rubrica: m-review-api cobre os itens 1 a 5. O item 6 (distinguir "nulo é entrada válida" de "nulo é bug do chamador") só aparece de forma implícita: o modelo fala de "nenhum" representável e de medir distância até "ninguém", mas nunca diz que nulo seria bug do chamador.

Erros técnicos: nenhum evidente.

Relevantes mantidos como A/D:
- m-order-pointer-call: `healIfPresent` tem a assinatura da seção parametros (corpo diferente) e o modo "Chamada de função" do laboratório mostra cópia e desreferência; a ordem não está enumerada com esses passos.
- m-offset-from-address: figura validade#2 e flashcard f-small-address usam outro tipo e outro offset.
- m-pointer-arithmetic: mesmo array da seção const (que imprime 30 por `*(p + 2)`, coincidência), operações diferentes.
- m-const-declaration: tabela de const é a regra; o cenário exige aplicá-la.
- m-find-defects: `findBoss` lembra e-find-weakest; os dois defeitos exigem aplicar a regra.

Sem ocorrências: m-three-ways-one-call, m-find-defects, m-order-pointer-call, m-offset-from-address, m-const-declaration, m-pointer-arithmetic

### ue-project-anatomy

Modelos x rubrica: m-commit-binaries cobre os itens 1 a 4. O item 5 (política x mecanismo) fica implícito: o modelo nunca separa "quem recebe binários" de "onde eles ficam".

Erros técnicos:
- A explicação de m-commit-binaries admite "binários do editor em uma área separada do repositório", em tensão com o item 5 da rubrica ("repositório de código não é o lugar").
- m-invalidated trata o object file de cada `.cpp` como arquivo separado. Com unity build, comum no UBT, isso pode não valer; a simplificação não é sinalizada. Não confirmei em fonte externa nesta auditoria.

Relevantes mantidos como A/D:
- m-visible-headers: regra de Public/Private aplicada a quatro arquivos novos; a dependência privada é distrator real.

Sem ocorrências: m-visible-headers

### cpp-smart-pointers

Modelos x rubrica: m-open ok (três itens cobertos).

Erros técnicos: nenhum evidente.

Relevantes mantidos como A/D:
- m-predict-3: o `int` 4 aparece no starter de ex-1 sem mostrar a resposta; o enunciado determina.

Sem ocorrências: m-predict-3

### cpp-polymorphism-deep

Modelos x rubrica:
- m-open: FALHA. Item 1 (contrato claro e override): o modelo não menciona `override`. Item 2 (preservar identidade sem slicing): não menciona slicing, referência nem ponteiro. Item 3 (composição se não for is-a): cita composição sem dar o critério is-a. O enunciado pede comparar herança e composição, e o modelo não compara.
- m-dispatch-investigation: ok.

Erros técnicos: nenhum evidente. O `Enemy` de m-lines não tem destrutor virtual, ao contrário das seções; não há `delete`, então não é defeito do trecho, mas pode distrair.

Relevantes mantidos como A/D:
- m-predict-1, m-predict-2, m-predict-3: mesmos mecanismos com outros valores ou outra montagem.
- m-open: cenário da seção problem e composição citada na seção unreal; nenhuma solução pronta.

Sem ocorrências: m-predict-1, m-predict-2, m-predict-3, m-order, m-open

### cpp-stl-containers

Modelos x rubrica: m-open cobre os três itens. O enunciado pede justificar complexidade, e o modelo não diz nenhuma (índice constante, logarítmica, média constante).

Erros técnicos: nenhum evidente.

Relevantes mantidos como A/D:
- m-predict-1: `reserve` e `push_back` com outros valores e outra contagem.

Sem ocorrências: m-choice, m-predict-1, m-predict-2, m-order

### cpp-undefined-behavior

Modelos x rubrica: m-open cobre o item 1. Item 2 incompleto: diz "fronteiras e coleção vazia", sem listar -1, 0, size-1 e size. Item 3: "registrar limitações" só implícito.

Erros técnicos: nenhum evidente. Em m-lines, alterar a linha 2 (o valor do índice) também eliminaria o acesso inválido; o enunciado ("impedir acesso") favorece a linha 3, mas há margem para contestação.

Relevantes mantidos como A/D:
- m-multi: regras ("relatório limpo não prova ausência") com distratores absolutos.
- m-choice, m-predict-1, m-predict-2: regra aplicada ou determinada pelo enunciado.

Sem ocorrências: m-choice, m-predict-1, m-predict-2, m-order, m-multi

### cpp-debugging-native

Modelos x rubrica:
- m-open: item 3 coberto. Itens 1 e 2 só implícitos: "duas pausas para o mesmo evento" e "compare os chamadores" não dizem para estabelecer uma abertura esperada antes, nem nomeiam breakpoint na operação ou call stack.
- m-debug-control: ok.

Erros técnicos: m-lines é ambígua. As linhas 2 e 3 são idênticas e remover qualquer uma produz o mesmo programa, mas o gabarito aceita só a 3. Não se resolve pelo material de ensino; registrar para uma etapa que possa tocar a avaliação.

Relevantes mantidos como A/D:
- m-predict-3: o 70 coincide com o valor recorrente da aula, mas é 90 − 20.
- m-open: porta que abre duas vezes é transferência do método; challenge-open e field-regression-trace ainda precisam ser feitos.
- m-debug-control: definições de Step Into, Step Out e call stack; a atividade debugger/funcoes é prática do aluno.
- m-multi: regras sobre otimização, watch, call stack e threads.

Sem ocorrências: m-predict-1, m-predict-2, m-predict-3, m-multi, m-open, m-debug-control

