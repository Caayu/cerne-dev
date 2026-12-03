import type { Lesson } from '../../schema';
import { code } from '../../helpers';
import { epicDoc, epicDocs } from '../../baseline';
import { CallPathsFigure, DoorBoundaryFigure, ReflectionPipelineFigure } from './figures';

export const lesson: Lesson = {
  id: 'ue-blueprint-cpp-bridge',
  areaId: 'ue-foundations',
  title: 'A ponte entre C++ e Blueprint',
  subtitle:
    'Reflexão, UPROPERTY e UFUNCTION: como o editor fica sabendo que o seu C++ existe — e como decidir o que cada lado da fronteira deve enxergar.',
  tier: 'fundamental',
  layers: ['unreal', 'internals', 'tradeoffs', 'custos'],
  duration: 90,
  objectives: [
    'Explicar por que um membro C++ comum é invisível para o editor e o que o sistema de reflexão acrescenta para torná-lo visível.',
    'Prever, lendo um UPROPERTY, onde a propriedade aparece, se pode ser editada, se o Blueprint a lê ou grava, se é serializada e se o garbage collector a enxerga.',
    'Escolher entre BlueprintCallable, BlueprintPure, BlueprintImplementableEvent e BlueprintNativeEvent a partir de quem chama e de quem implementa.',
    'Descrever o caminho de uma chamada nos dois sentidos: do grafo até o C++ e do C++ até o grafo.',
    'Descrever o que um Blueprint é por baixo: uma classe gerada, com grafos compilados em bytecode e executados por uma VM.',
    'Projetar e defender a fronteira entre uma classe base nativa e seus Blueprints derivados, pesando iteração, manutenção, depuração e custo de execução.',
  ],
  prerequisites: [
    { lessonId: 'ue-actors-components', text: 'Actors, Components, construtor, CDO e ciclo de vida.' },
    { lessonId: 'ue-project-anatomy', text: 'A cadeia UBT → UHT → compilador e o papel de `GENERATED_BODY()`.' },
    { lessonId: 'cpp-classes-objects', text: 'Classes, funções virtuais e despacho dinâmico.' },
    { text: 'Noção de uso do editor de Blueprint (do curso que você faz em paralelo): criar um Blueprint, abrir o grafo, ligar nós.' },
  ],
  concepts: ['reflection-system', 'uproperty-exposure', 'ufunction-exposure', 'bp-cpp-boundary'],

  sections: [
    /* ------------------------------------------------------------------ */
    {
      id: 'problema',
      title: 'A porta que só o programador consegue abrir',
      kind: 'problem',
      blocks: [
        {
          type: 'p',
          text: 'Você escreveu a primeira classe de gameplay da slice: uma porta. Ela compila e, em C++, funciona — outro Actor chama `Open()` e a porta abre.',
        },
        {
          type: 'code',
          context: 'unreal',
          title: 'Door.h',
          code: code`
            UCLASS()
            class MYGAME_API ADoor : public AActor
            {
                GENERATED_BODY()

            public:
                void Open();

                float OpenAngle = 90.0f;
                bool bIsOpen = false;
            };
          `,
        },
        {
          type: 'p',
          text: 'A level designer cria um Blueprint derivado, `BP_Door_Vault`, para a porta do cofre. Ela quer que essa porta abra só 45 graus e que toque um rangido ao abrir. Dez minutos depois, volta com três perguntas:',
        },
        {
          type: 'list',
          items: [
            'No painel Details não existe nenhum campo `Open Angle`. Onde eu mudo o ângulo?',
            'No grafo, procuro por `Open` e não aparece nó nenhum. Como eu abro a porta a partir de uma alavanca?',
            'Onde eu ligo o som? Não existe evento de “a porta abriu”.',
          ],
        },
        {
          type: 'p',
          text: 'Nada disso é bug. `OpenAngle` e `Open` existem, são `public`, e qualquer `.cpp` do módulo os usa. Mas o editor e o Blueprint não leem C++: para eles, `ADoor` é uma classe sem membro nenhum.',
        },
        {
          type: 'p',
          text: 'A reação mais comum é pular para o extremo oposto. Você descobre duas macros e as cola em tudo:',
        },
        {
          type: 'code',
          context: 'unreal',
          title: 'Door.h — “agora aparece tudo”',
          code: code`
            UFUNCTION(BlueprintCallable)
            void Open();

            UPROPERTY(EditAnywhere, BlueprintReadWrite)
            float OpenAngle = 90.0f;

            UPROPERTY(EditAnywhere, BlueprintReadWrite)
            bool bIsOpen = false;
          `,
          highlight: [7],
        },
        {
          type: 'p',
          text: 'Aparece tudo, e a designer segue em frente. Três semanas depois chega um bug: em uma sala, a porta está visualmente fechada, mas a IA atravessa o vão como se estivesse aberta. Em algum dos quarenta Blueprints que usam portas, alguém ligou um nó `Set Is Open` — sem passar por `Open()`, sem rotação, sem som. O estado da porta deixou de ser seu.',
        },
        {
          type: 'callout',
          tone: 'insight',
          title: 'As duas perguntas desta aula',
          text: 'Primeiro: como o editor fica sabendo que um membro C++ existe, se um programa compilado não guarda nomes? Segundo: entendido o mecanismo, **o que** deve atravessar a ponte — e em que sentido?',
        },
      ],
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'intuicao',
      title: 'Um programa C++ não sabe nada sobre si mesmo',
      kind: 'intuition',
      blocks: [
        {
          type: 'p',
          text: 'Em TypeScript, os três pedidos da designer seriam triviais, porque em JavaScript todo objeto carrega a própria descrição. Em C++, essa descrição não existe.',
        },
        {
          type: 'compare',
          left: {
            label: 'JavaScript: o objeto se descreve',
            context: 'typescript',
            code: code`
              class Door {
                openAngle = 90;
                open() { /* ... */ }
              }

              const door = new Door();

              Object.keys(door);        // ['openAngle']
              (door as any)['open']();  // chamada por nome
              JSON.stringify(door);     // '{"openAngle":90}'
            `,
          },
          right: {
            label: 'C++: sobram bytes e endereços',
            context: 'cpp-standard',
            code: code`
              struct Door {
                  float openAngle = 90.0f;
                  void open();
              };

              // Depois de compilado:
              //   openAngle -> "4 bytes no início do objeto"
              //   open      -> um endereço de código
              //
              // Não existe lista de campos.
              // Não existe door["open"]().
            `,
          },
          note: 'Um editor de propriedades, um formato de save e uma linguagem de script precisam exatamente do que a coluna da direita não tem: nomes e tipos consultáveis enquanto o programa roda.',
        },
        {
          type: 'p',
          text: 'Você viu isso por outro ângulo na primeira aula: o compilador transforma cada [[translation-unit]] em código de máquina, e os nomes só sobrevivem como [[symbol|símbolos]] para o [[linker]] resolver. Depois do linking, `OpenAngle` não é mais um nome: é uma distância em bytes a partir do início do objeto, embutida nas instruções que o acessam.',
        },
        {
          type: 'p',
          text: 'E no entanto o editor da Unreal lista propriedades pelo nome, salva seus valores em disco e deixa uma designer chamar, em um grafo criado **depois** de o C++ ter sido compilado, uma função escolhida em um menu. Alguém precisa construir, em runtime, a tabela que a linguagem não fornece.',
        },
        { type: 'define', termId: 'reflection' },
        {
          type: 'p',
          text: 'A Unreal constrói essa tabela **gerando código C++ durante o build**. Você já conhece a ferramenta: o [[uht]], que roda antes do compilador e escreve os arquivos `.generated.h` e `.gen.cpp`. O que faltava era saber o que há dentro deles e quem usa o resultado.',
        },
        {
          type: 'figure',
          render: ReflectionPipelineFigure,
          wide: true,
          caption:
            'O UHT lê as macros do header e gera código. Compilado junto com o seu, esse código roda quando o módulo é carregado e registra uma descrição da classe. Editor, serialização, garbage collector, rede e Blueprint consultam essa descrição — nenhum deles lê o seu C++.',
          simplified:
            'A “tabela” é, na engine, um objeto `UClass` com uma lista de propriedades e outra de funções. O formato exato dos arquivos gerados muda entre versões; o que é estável é a ideia: macros no header → código gerado → registro em runtime.',
        },
        {
          type: 'callout',
          tone: 'bridge',
          title: 'Ponte com TypeScript: decorators e reflect-metadata',
          text: 'Se você usou Angular, NestJS ou TypeORM, já escreveu algo parecido: `@Column()` em cima de um campo grava, em um registro global, “esta classe tem um campo chamado X do tipo Y”, e um framework consulta esse registro depois. `UPROPERTY(...)` em cima de um membro tem o mesmo papel. A analogia quebra em três pontos:',
          items: [
            '**Quem executa.** Um decorator é uma função que roda no seu programa. `UPROPERTY` não é código: para o compilador a macro some. Quem a interpreta é outro programa, o UHT, antes de a compilação começar.',
            '**O que existe sem a anotação.** Em JS, um campo sem decorator continua aparecendo em `Object.keys`. Em C++, um membro sem `UPROPERTY` simplesmente não existe para a engine.',
            '**O que cabe dentro dos parênteses.** Um decorator recebe qualquer expressão. Os [[specifier|specifiers]] são um vocabulário fechado que o UHT reconhece; você não calcula nem inventa um.',
          ],
        },
        {
          type: 'check',
          question: {
            id: 'k-why-invisible',
            kind: 'choice',
            skill: 'explain',
            concepts: ['reflection-system'],
            prompt: 'Na primeira versão de `ADoor`, `float OpenAngle = 90.0f;` é `public`. Por que o painel Details não o mostra?',
            options: [
              {
                text: 'Porque não há nenhuma linha sobre `OpenAngle` na descrição da classe que o editor consulta: sem a macro, o UHT não gera o registro desse membro.',
                correct: true,
                why: 'O editor não lê headers. Ele percorre a lista de propriedades registradas, e só membros marcados entram nela.',
              },
              {
                text: 'Porque o editor só mostra membros `protected`.',
                why: 'O nível de acesso de C++ não decide a presença no Details. O que decide é o membro estar registrado e ter um specifier de edição.',
              },
              {
                text: 'Porque o valor padrão foi escrito no header em vez de no construtor.',
                why: 'Onde o valor padrão é escrito não muda nada: o membro continua sem registro.',
              },
              {
                text: 'Porque faltou recompilar o Blueprint derivado.',
                why: 'Recompilar o Blueprint não cria informação que o código gerado nunca registrou.',
              },
            ],
            explanation:
              'O editor, o Blueprint e a serialização trabalham sobre a descrição gerada, não sobre o código-fonte. `public` é uma regra do compilador para outros arquivos C++; a exposição ao editor é uma decisão separada, escrita com specifiers.',
          },
        },
      ],
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'modelo',
      title: 'Dois leitores para o mesmo header',
      kind: 'model',
      blocks: [
        {
          type: 'p',
          text: 'Todo [[header-file|header]] de uma classe refletida é lido por dois programas, e cada um presta atenção em coisas diferentes. O modelo mental desta aula é separar mentalmente o que cada um enxerga.',
        },
        {
          type: 'table',
          head: ['No header', 'O que o compilador vê', 'O que o UHT vê'],
          rows: [
            [
              '`UCLASS(...)`',
              'Um trecho de código gerado para aquela linha (muitas vezes vazio).',
              '“Registre esta classe.” Os specifiers dizem, por exemplo, se ela pode ser base de um Blueprint.',
            ],
            [
              '`GENERATED_BODY()`',
              'As declarações que o UHT escreveu para esta classe, coladas dentro dela pelo [[preprocessor|pré-processador]].',
              'O ponto onde o código gerado deve entrar. Obrigatória em toda `UCLASS` e `USTRUCT`.',
            ],
            [
              '`UPROPERTY(...)`',
              'Nada. A macro expande para vazio; sobra a declaração do membro.',
              '“Registre este membro: nome, tipo, posição no objeto e estes specifiers.”',
            ],
            [
              '`UFUNCTION(...)`',
              'Nada. Sobra a declaração da função.',
              '“Registre esta função e gere o código que permite chamá-la sem conhecê-la em tempo de compilação.”',
            ],
            ['`USTRUCT(...)`, `UENUM(...)`', 'Nada.', '“Registre este struct / este enum”, para que possam ser tipos de propriedades e de pinos.'],
          ],
          caption:
            'O que cada macro expande para o compilador é comportamento observado em `ObjectMacros.h` e nos arquivos gerados; abra o `.generated.h` do seu projeto para conferir (há uma tarefa para isso no fim da aula).',
        },
        { type: 'define', termId: 'specifier' },
        {
          type: 'p',
          text: 'Os specifiers são a parte que você escreve dessa tabela. Há dois formatos: palavras soltas, que ligam um comportamento (`EditAnywhere`), e pares chave–valor (`Category = "Door"`). Um terceiro grupo vai dentro de `meta = (...)`: são os [[metadata-specifier|metadata specifiers]], lidos apenas pelo editor. A documentação é direta sobre eles: metadados só existem no editor, e lógica de jogo não deve depender deles.',
        },
        {
          type: 'code',
          context: 'unreal',
          title: 'Door.h — lido pelos dois',
          code: code`
            UCLASS()
            class MYGAME_API ADoor : public AActor
            {
                GENERATED_BODY()

            public:
                UFUNCTION(BlueprintCallable, Category = "Door")
                void Open();

                UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Door",
                          meta = (ClampMin = "0.0", ClampMax = "180.0"))
                float OpenAngle = 90.0f;

            private:
                UPROPERTY()
                TObjectPtr<AActor> LastOpener;

                float SecondsSinceOpened = 0.0f;
            };
          `,
          notes: [
            { line: 1, text: '`UCLASS()` sem specifiers: `ADoor` herda de `AActor` a permissão de ser base de Blueprints. A classe passa a existir para a engine.' },
            { line: 7, text: 'Para o compilador, esta linha é vazia. Para o UHT, é a ordem de registrar `Open` e gerar o código de chamada. `Category` decide em que grupo o nó aparece no menu do grafo.' },
            { line: 10, text: 'Dois specifiers, dois públicos: `EditDefaultsOnly` fala com o painel Details; `BlueprintReadOnly` fala com o grafo. São decisões independentes.' },
            { line: 11, text: '`meta = (...)` carrega metadados de editor. `ClampMin`/`ClampMax` limitam o valor que pode ser **digitado** no painel.' },
            { line: 15, text: '`UPROPERTY()` vazio: não aparece em lugar nenhum, mas o membro está registrado. Para uma referência a objeto, isso muda o comportamento do garbage collector.' },
            { line: 18, text: 'Membro C++ comum. Legítimo: nem tudo precisa ser refletido. Não é salvo, não aparece, não é conhecido pela engine.' },
          ],
        },
        {
          type: 'p',
          text: 'Repare na linha 15. É o caso que mais contraria a intuição de quem vê `UPROPERTY` como “a macro que mostra coisas no editor”: **registrar** um membro e **expor** um membro são coisas diferentes. O registro, sozinho, já tem dois efeitos que não têm nada a ver com interface:',
        },
        {
          type: 'list',
          items: [
            '**Serialização.** Segundo a documentação de object handling, os valores de todas as propriedades refletidas são escritos e lidos automaticamente, a menos que sejam marcadas como `Transient` ou que o valor seja igual ao padrão da classe. É por isso que o ângulo ajustado em `BP_Door_Vault` sobrevive a fechar o editor.',
            '**Garbage collector.** A mesma página afirma que uma referência a objeto guardada em um ponteiro cru é desconhecida da engine: não impede a coleta do objeto e não é anulada quando ele é destruído. Para manter um objeto vivo, em geral você precisa de uma referência `UPROPERTY`.',
          ],
        },
        {
          type: 'callout',
          tone: 'pitfall',
          title: 'O ponteiro que a engine não vê',
          text: 'Um `AActor* LastOpener;` sem `UPROPERTY` compila, funciona nos testes e quebra em produção: quando o Actor apontado é destruído, o ponteiro continua guardando o endereço antigo. Com `UPROPERTY()`, a engine conhece a referência e a anula. A regra prática: **todo membro que aponta para um `UObject` leva `UPROPERTY`**, mesmo que ninguém precise vê-lo. A aula sobre criação e destruição de UObjects aprofunda o mecanismo.',
        },
        {
          type: 'p',
          text: 'Com isso, um `UPROPERTY` responde a quatro perguntas independentes. Mantenha-as separadas e os specifiers deixam de parecer uma lista para decorar:',
        },
        {
          type: 'table',
          head: ['Pergunta', 'Quem pergunta', 'Respondida por'],
          rows: [
            ['A engine sabe que este membro existe?', 'Serialização, garbage collector', 'A presença da macro `UPROPERTY`'],
            ['Aparece em um painel Details? Pode ser editado?', 'Quem configura assets e levels', '`Edit…` ou `Visible…`'],
            ['Em qual painel: o da classe ou o de cada instância?', 'Quem configura assets e levels', 'O sufixo: `Anywhere`, `DefaultsOnly`, `InstanceOnly`'],
            ['Um grafo pode ler? Pode gravar?', 'Quem escreve lógica em Blueprint', '`BlueprintReadOnly` ou `BlueprintReadWrite`'],
          ],
        },
        {
          type: 'check',
          question: {
            id: 'k-bare-uproperty',
            kind: 'multi',
            skill: 'explain',
            concepts: ['reflection-system', 'uproperty-exposure'],
            prompt: 'Uma classe tem `UPROPERTY() int32 TimesOpened = 0;` — a macro sem nenhum specifier. O que passa a valer?',
            options: [
              { text: 'O valor é salvo e carregado junto com o objeto.', correct: true, why: 'Propriedades refletidas são serializadas automaticamente, salvo `Transient`.' },
              { text: 'O membro tem uma entrada na descrição da classe, com nome e tipo.', correct: true, why: 'É exatamente o que a macro pede ao UHT.' },
              { text: 'Aparece no painel Details como somente leitura.', why: 'Para aparecer é preciso um specifier `Visible…` ou `Edit…`.' },
              { text: 'O grafo ganha um nó Get.', why: 'Nós de leitura exigem `BlueprintReadOnly` ou `BlueprintReadWrite`.' },
            ],
            explanation:
              'Refletir não é expor. A macro registra; os specifiers decidem quem vê. Esse registro “silencioso” é comum para estado interno que precisa ser salvo ou para referências que o garbage collector precisa conhecer.',
          },
        },
      ],
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'laboratorio',
      title: 'Laboratório: escreva o header, veja quem enxerga o quê',
      kind: 'lab',
      blocks: [
        {
          type: 'p',
          text: 'O laboratório coloca os dois lados da ponte lado a lado. À esquerda, o header de `ADoor`, que você altera escolhendo specifiers. À direita, os consumidores da tabela de reflexão: os dois painéis Details, a serialização, o garbage collector e os nós que a designer encontra no grafo.',
        },
        {
          type: 'p',
          text: 'Use-o como um instrumento de previsão: antes de mexer em um controle, diga em voz alta o que vai mudar à direita. Os experimentos guiados pedem exatamente isso. Algumas combinações ainda não foram explicadas — as próximas seções existem para explicar o que você observar aqui.',
        },
        { type: 'lab', labId: 'reflection-bridge' },
        {
          type: 'callout',
          tone: 'note',
          title: 'Leia a origem de cada diagnóstico',
          text: 'Cada aviso do laboratório traz a origem da regra: **documentação** (está na referência da 5.8), **observado** (comportamento do UHT ou do editor que você deve confirmar no seu projeto) ou **critério de projeto** (uma decisão de engenharia que a engine não verifica). Na prática profissional, a terceira categoria é a que mais importa — e é a única que nenhum compilador vai apontar para você.',
        },
      ],
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'uproperty',
      title: 'UPROPERTY: dois eixos e um efeito colateral',
      kind: 'deep',
      blocks: [
        { type: 'h', text: 'Eixo 1 — o painel Details' },
        {
          type: 'p',
          text: 'Os seis specifiers de edição são o produto de duas escolhas: **o que** se pode fazer (`Edit` ou `Visible`) e **onde** (`Anywhere`, `DefaultsOnly`, `InstanceOnly`). A documentação usa as palavras *archetypes* e *instances*: o arquétipo é o padrão da classe — o que você edita em **Class Defaults** de um Blueprint, e que vive no CDO —, e a instância é um Actor específico colocado no level.',
        },
        {
          type: 'table',
          head: ['Specifier', 'Class Defaults (arquétipo)', 'Instância no level', 'Uso típico'],
          rows: [
            ['`EditAnywhere`', 'editável', 'editável', 'Valor com padrão por tipo, mas que cada instância pode ajustar.'],
            ['`EditDefaultsOnly`', 'editável', 'não aparece', 'Tuning por tipo: toda `BP_Door_Vault` abre 45°.'],
            ['`EditInstanceOnly`', 'não aparece', 'editável', 'Dado que só faz sentido por instância: qual alavanca abre *esta* porta.'],
            ['`VisibleAnywhere`', 'somente leitura', 'somente leitura', 'Components criados no construtor; estado para inspeção.'],
            ['`VisibleDefaultsOnly`', 'somente leitura', 'não aparece', 'Raro: informação fixa do tipo.'],
            ['`VisibleInstanceOnly`', 'não aparece', 'somente leitura', 'Estado de runtime que ajuda a depurar com o jogo rodando.'],
          ],
          caption: '`Edit…` e `Visible…` são mutuamente exclusivos, segundo a referência de property specifiers.',
        },
        {
          type: 'callout',
          tone: 'pitfall',
          title: 'VisibleAnywhere em um ponteiro para Component',
          text: 'O padrão para components criados no construtor é `UPROPERTY(VisibleAnywhere)` — e, mesmo assim, você edita as propriedades do mesh no painel. Não há contradição (comportamento observado no editor): `Visible` protege **o ponteiro** — ninguém troca *qual* component está ali —, e o editor continua mostrando as propriedades do objeto apontado, cada uma com seus próprios specifiers. `EditAnywhere` em um ponteiro de component permitiria substituí-lo pelo painel, o que quase nunca é o que você quer.',
        },
        { type: 'h', text: 'Eixo 2 — o grafo' },
        {
          type: 'p',
          text: '`BlueprintReadOnly` cria o nó de leitura (Get). `BlueprintReadWrite` cria leitura e escrita (Get e Set). Os dois são incompatíveis entre si e totalmente independentes do eixo 1: uma propriedade pode ser editável no painel e invisível no grafo, ou legível no grafo e ausente de todos os painéis.',
        },
        {
          type: 'code',
          context: 'unreal',
          title: 'Quatro propriedades, quatro intenções',
          code: code`
            // Tuning por tipo: a designer ajusta no Blueprint; o grafo consulta.
            UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Door",
                      meta = (ClampMin = "0.0", ClampMax = "180.0"))
            float OpenAngle = 90.0f;

            // Configuração por instância: esta porta começa trancada?
            UPROPERTY(EditInstanceOnly, Category = "Door")
            bool bStartsLocked = false;

            // Estado de runtime: visível para depurar, alterado só pela classe.
            UPROPERTY(VisibleInstanceOnly, Category = "Door|Debug")
            bool bIsOpen = false;

            // Estado interno: salvo e conhecido pela engine, invisível para todos.
            UPROPERTY()
            TObjectPtr<AActor> LastOpener;
          `,
          notes: [
            { line: 2, text: '`BlueprintReadOnly` e não `ReadWrite`: se um grafo pudesse gravar `OpenAngle` durante o jogo, o valor ajustado pela designer deixaria de ser confiável.' },
            { line: 7, text: 'Sem specifier de Blueprint: o grafo não precisa saber disso. A classe lê o valor em `BeginPlay`.' },
            { line: 11, text: '`Category = "Door|Debug"`: a barra vertical cria uma subcategoria no painel.' },
            { line: 12, text: 'A alternativa `BlueprintReadWrite` é o bug do início da aula. Quem precisa saber se a porta está aberta pergunta por uma função.' },
          ],
        },
        {
          type: 'callout',
          tone: 'warning',
          title: 'ClampMin protege o campo de texto, não a variável',
          text: 'A referência descreve `ClampMin` como o menor valor que pode ser **digitado** para a propriedade, e avisa que metadados só existem no editor. A consequência, que você deve confirmar no seu projeto: uma atribuição em C++ ou um nó Set grava qualquer valor, ignorando o limite. Se o intervalo é uma regra do jogo, valide no código — com `FMath::Clamp` em uma função que seja o único caminho de escrita.',
        },
        { type: 'h', text: 'Acesso C++ × acesso Blueprint' },
        {
          type: 'p',
          text: '`private`, `protected` e `public` continuam valendo para o compilador e não decidem nada no painel Details: uma propriedade `private` com `EditAnywhere` aparece normalmente. Com os specifiers de Blueprint há uma interação. Comportamento observado no UHT: `BlueprintReadOnly` ou `BlueprintReadWrite` em um membro `private` é recusado, a menos que você acrescente `meta = (AllowPrivateAccess = "true")`. Esse metadado não está descrito na referência de specifiers da 5.8, mas aparece em todo o código da engine — o padrão clássico é o de components `private` que o Blueprint pode ler.',
        },
        {
          type: 'check',
          question: {
            id: 'k-edit-scope',
            kind: 'predict',
            skill: 'trace',
            concepts: ['uproperty-exposure'],
            prompt:
              'Uma propriedade é declarada com `UPROPERTY(EditInstanceOnly, BlueprintReadOnly, Category = "Door")`. A designer abre **Class Defaults** de `BP_Door_Vault`. A propriedade aparece nesse painel? Responda `sim` ou `não`.',
            accept: ['não', 'nao', 'Não', 'Nao', 'NÃO', 'NAO', 'n'],
            placeholder: 'sim ou não',
            explanation:
              '`InstanceOnly` restringe a edição a instâncias colocadas no level; nos padrões da classe a propriedade não aparece. O `BlueprintReadOnly` não muda isso: ele cria o nó Get no grafo, que é outro eixo.',
          },
        },
      ],
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'ufunction',
      title: 'UFUNCTION: quatro maneiras de atravessar',
      kind: 'deep',
      blocks: [
        {
          type: 'p',
          text: 'Para funções, a pergunta que organiza tudo é: **quem chama e quem implementa?** Há dois sentidos de travessia e, em cada um, duas variações.',
        },
        {
          type: 'table',
          head: ['Specifier', 'Quem chama', 'Quem implementa', 'No grafo'],
          rows: [
            ['`BlueprintCallable`', 'Blueprint (e C++)', 'C++', 'Nó com pinos de execução.'],
            ['`BlueprintPure`', 'Blueprint (e C++)', 'C++', 'Nó sem pinos de execução: só dados.'],
            ['`BlueprintImplementableEvent`', 'C++', 'Blueprint, se quiser', 'Evento que o Blueprint derivado pode implementar.'],
            ['`BlueprintNativeEvent`', 'C++', 'C++ por padrão; Blueprint pode substituir', 'Evento ou função que o Blueprint derivado pode sobrescrever.'],
          ],
        },
        { type: 'h', text: 'Blueprint chama C++: Callable e Pure' },
        {
          type: 'p',
          text: '`BlueprintCallable` é o caso direto: a função pode ser executada em um grafo. O nó tem um pino de execução de entrada e um de saída, porque chamar a função é um **passo** na sequência — ela pode mudar o mundo, e a ordem importa.',
        },
        {
          type: 'p',
          text: '`BlueprintPure` é uma promessa: a função não altera o objeto dono. Em troca, o nó não tem pinos de execução; ele é avaliado quando outro nó precisa do valor. Dois detalhes da documentação decidem como você usa isso:',
        },
        {
          type: 'list',
          items: [
            'Uma função `const` exposta com `BlueprintCallable` vira pure **por padrão**. Para manter os pinos de execução em uma função `const`, declare `BlueprintPure = false`.',
            'Funções pure **não guardam o resultado**. A página de funções de Blueprint diz que um nó pure é chamado uma vez para cada nó ao qual está conectado. Ligar o mesmo nó pure a três entradas executa a função três vezes.',
          ],
        },
        {
          type: 'callout',
          tone: 'cost',
          title: 'Pure é barato de ligar e fácil de pagar caro',
          text: 'Como o nó pure não aparece na linha de execução, o custo dele some da leitura do grafo. Um `Get All Interactables In Radius` marcado como pure e ligado a um laço é reexecutado a cada uso. A própria referência recomenda cautela com trabalho não trivial em funções pure e sugere evitar que devolvam arrays. Critério prático: **pure para consultas baratas** (um getter, uma conta); **callable para tudo que custa** — mesmo que não altere estado —, para que a chamada fique visível e o resultado seja guardado em uma variável.',
        },
        { type: 'h', text: 'C++ chama Blueprint: os dois eventos' },
        {
          type: 'p',
          text: 'O sentido inverso é o que transforma uma classe C++ em uma **base extensível**. O código nativo decide *quando* algo acontece; o Blueprint decide *o que fazer* a respeito.',
        },
        {
          type: 'code',
          context: 'unreal',
          title: 'Door.h — os dois ganchos',
          code: code`
            // C++ avisa; o Blueprint reage se quiser. Não existe corpo em C++.
            UFUNCTION(BlueprintImplementableEvent, Category = "Door")
            void OnOpened();

            // C++ tem uma resposta padrão; o Blueprint pode trocá-la.
            UFUNCTION(BlueprintNativeEvent, Category = "Door")
            bool CanOpen(const AActor* Opener) const;
            virtual bool CanOpen_Implementation(const AActor* Opener) const;
          `,
          notes: [
            { line: 3, text: 'Você declara `OnOpened` e **não a define**. O corpo é escrito pelo UHT no `.gen.cpp`: ele procura, na classe do objeto, uma implementação feita em Blueprint e a executa.' },
            { line: 7, text: 'Também aqui o corpo de `CanOpen` é gerado. Você chama `CanOpen(Opener)` normalmente em C++.' },
            { line: 8, text: 'A sua lógica vai nesta função, de nome fixo: o da original mais `_Implementation`. Segundo a referência, o código gerado a chama quando nenhum Blueprint sobrescreve o evento. `virtual` permite que subclasses C++ também a substituam.' },
          ],
        },
        {
          type: 'code',
          context: 'unreal',
          title: 'Door.cpp',
          code: code`
            void ADoor::Open(AActor* Opener)
            {
                if (bIsOpen || !CanOpen(Opener))
                {
                    return;
                }

                bIsOpen = true;
                LastOpener = Opener;
                OnOpened();
            }

            bool ADoor::CanOpen_Implementation(const AActor* Opener) const
            {
                return !bIsLocked;
            }
          `,
          notes: [
            { line: 3, text: 'Chame sempre `CanOpen`, nunca `CanOpen_Implementation` diretamente: é a versão sem sufixo que consulta o Blueprint. Chamar a `_Implementation` ignoraria o override da designer.' },
            { line: 10, text: 'Uma chamada C++ comum. Se nenhum Blueprint implementar `OnOpened`, ela não faz nada — por isso o evento serve para apresentação (som, efeitos), nunca para algo de que a regra dependa.' },
            { line: 13, text: 'Não existe `ADoor::CanOpen` neste arquivo, nem `ADoor::OnOpened`. Se você escrever um, haverá duas definições do mesmo símbolo: a sua e a gerada.' },
          ],
        },
        {
          type: 'p',
          text: 'A página oficial que compara Blueprint e C++ resume os dois specifiers com um paralelo que você já domina: `BlueprintImplementableEvent` é como uma função virtual pura que se implementa em Blueprint, e `BlueprintNativeEvent` é como uma função virtual que o Blueprint pode opcionalmente sobrescrever.',
        },
        { type: 'h', text: 'Então por que não usar funções virtuais?' },
        {
          type: 'p',
          text: 'Porque o despacho virtual de C++ é resolvido com informação que só o compilador tem. Uma chamada virtual vira “pegue a função na posição *N* da tabela desta classe”, e tanto *N* quanto as tabelas são fixados na compilação. `BP_Door_Vault` foi criada meses depois, por alguém sem compilador: não existe tabela virtual de C++ para ela, nem código de máquina para o seu “override”.',
        },
        {
          type: 'p',
          text: 'Os eventos resolvem o mesmo problema — *decidir em runtime qual corpo executar* — por outro mecanismo: a busca **pelo nome**, na descrição da classe do objeto. Como a classe gerada pelo Blueprint também tem uma descrição, ela pode registrar ali a sua própria `CanOpen`, cujo corpo é bytecode. É mais lento que um salto por tabela e é o que torna possível estender C++ sem recompilar.',
        },
        { type: 'define', termId: 'thunk' },
        {
          type: 'figure',
          render: CallPathsFigure,
          wide: true,
          caption:
            'Os dois sentidos da travessia. Em ambos existe uma peça gerada pelo UHT no meio do caminho: do grafo para o C++, um [[thunk]] que converte o frame da VM em argumentos; do C++ para o grafo, o corpo da função de evento, que procura a implementação pelo nome.',
          simplified:
            'Comportamento observado nos arquivos gerados: o thunk de `Open` costuma se chamar `execOpen`, e o corpo gerado dos eventos chama `ProcessEvent`. Esses nomes não fazem parte da documentação pública e podem mudar; o desenho omite a busca na hierarquia de classes e o tratamento de parâmetros de saída.',
        },
        {
          type: 'callout',
          tone: 'bridge',
          title: 'Ponte com TypeScript: bindings nativos',
          text: 'Um módulo nativo de Node expõe funções C++ ao JavaScript por uma camada de cola: cada função exportada tem um wrapper que recebe os argumentos como valores do motor JS, converte-os para tipos C++, chama a função real e converte o retorno de volta. O thunk gerado pelo UHT é essa cola, com a VM do Blueprint no lugar do V8. A diferença: em Node você escreve (ou gera com outra ferramenta) a cola e um `.d.ts` separado; na Unreal, a declaração no header **é** a fonte única, e a cola nunca fica fora de sincronia com ela.',
        },
        {
          type: 'check',
          question: {
            id: 'k-which-spec',
            kind: 'choice',
            skill: 'design',
            concepts: ['ufunction-exposure'],
            prompt:
              'Um baú precisa decidir quanto ouro entrega ao ser aberto. A regra padrão é uma fórmula em C++, mas o time de design quer poder trocá-la em baús especiais sem pedir código. Qual declaração atende?',
            options: [
              {
                text: '`UFUNCTION(BlueprintNativeEvent) int32 RollGold() const;` com a fórmula em `RollGold_Implementation`.',
                correct: true,
                why: 'Há um padrão nativo e um ponto de substituição opcional — exatamente o contrato de um NativeEvent.',
              },
              {
                text: '`UFUNCTION(BlueprintCallable) int32 RollGold() const;`',
                why: 'O Blueprint poderia chamar a função, mas não substituí-la: a fórmula continuaria fixa em C++.',
              },
              {
                text: '`UFUNCTION(BlueprintImplementableEvent) int32 RollGold() const;`',
                why: 'Sem implementação em Blueprint, não haveria fórmula nenhuma: todo baú comum teria de implementar o evento.',
              },
              {
                text: '`virtual int32 RollGold() const;` sem macro.',
                why: 'Só uma subclasse C++ conseguiria sobrescrever; para o Blueprint a função não existe.',
              },
            ],
            explanation:
              'A escolha sai das duas perguntas: quem chama (C++, ao abrir o baú) e quem implementa (C++ por padrão, Blueprint opcionalmente). Isso é `BlueprintNativeEvent`.',
          },
        },
      ],
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'cpp-puro',
      title: 'Reflexão em quarenta linhas de C++ padrão',
      kind: 'cpp',
      blocks: [
        {
          type: 'p',
          text: 'Para tirar o que resta de mágica, vamos construir à mão a menor versão possível do mecanismo: uma tabela que associa **nomes** a membros e funções de uma classe, e um “script” que só conhece os nomes. Quatro peças da linguagem e da biblioteca padrão aparecem aqui pela primeira vez:',
        },
        {
          type: 'list',
          items: [
            '`std::string` — texto com dono. Parecido com a `string` de TypeScript, com uma diferença que importa: é um objeto mutável, copiado por valor quando passado sem `&`.',
            '`std::unordered_map<K, V>` — tabela hash, o `Map<K, V>` de JavaScript. `find(chave)` devolve um iterador; se ele for igual a `end()`, a chave não existe. `at(chave)` lança exceção nesse caso.',
            '**Ponteiro para função**, `void (*)(Door&)` — uma variável que guarda o endereço de uma função com essa assinatura. Uma lambda sem capturas converte-se para esse tipo.',
            '**Ponteiro para membro**, `float Door::*` — guarda *qual* membro `float` de `Door`, sem dizer de qual objeto. Usa-se com `objeto.*ponteiro`. Por baixo, é essencialmente a posição do membro dentro do objeto.',
          ],
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'mini_reflection.cpp',
          code: code`
            #include <iostream>
            #include <string>
            #include <unordered_map>

            struct Door {
                float openAngle = 90.0f;
                bool isOpen = false;

                void open() { isOpen = true; }
                void close() { isOpen = false; }
            };

            // O que o programa passa a saber sobre Door em runtime.
            struct DoorClass {
                std::unordered_map<std::string, float Door::*> floats;
                std::unordered_map<std::string, void (*)(Door&)> functions;
            };

            DoorClass registerDoor() {
                DoorClass c;
                c.floats["OpenAngle"] = &Door::openAngle;
                c.functions["Open"] = [](Door& d) { d.open(); };
                c.functions["Close"] = [](Door& d) { d.close(); };
                return c;
            }

            int main() {
                const DoorClass meta = registerDoor();
                Door door;

                // Um "painel Details": altera a propriedade conhecendo só o nome.
                door.*meta.floats.at("OpenAngle") = 45.0f;

                // Um "grafo": uma lista de nomes escolhidos depois da compilação.
                for (const std::string name : {"Open", "Close", "Explode"}) {
                    const auto it = meta.functions.find(name);
                    if (it == meta.functions.end()) {
                        std::cout << name << ": funcao desconhecida\n";
                        continue;
                    }
                    it->second(door);
                    std::cout << name << " -> isOpen=" << door.isOpen << '\n';
                }
                std::cout << "openAngle=" << door.openAngle << '\n';
            }
          `,
          notes: [
            { line: 14, text: '`DoorClass` faz o papel da `UClass`: uma descrição de `Door` que existe como dado, e que o programa pode percorrer.' },
            { line: 15, text: 'Nome → onde o membro está. É o que um `UPROPERTY` registra (com tipo, tamanho e specifiers a mais).' },
            { line: 16, text: 'Nome → função de assinatura **uniforme**. Todas as entradas têm o mesmo tipo, não importa qual função de `Door` chamem: é isso que permite guardá-las na mesma tabela.' },
            { line: 19, text: 'Na Unreal ninguém escreve esta função: o UHT a gera a partir das macros, e ela roda quando o módulo é carregado.' },
            { line: 22, text: 'A lambda é um thunk: recebe a forma genérica (`Door&`) e traduz para a chamada concreta. A chave `"Open"` e o nome C++ `open` são independentes — guarde isso para quando falarmos de renomear.' },
            { line: 32, text: '`.*` aplica o ponteiro para membro a um objeto concreto. O “editor” não tem `openAngle` escrito em lugar nenhum: tem uma string.' },
            { line: 36, text: 'A busca por nome acontece em runtime e pode falhar. Uma chamada C++ direta falharia na compilação. Essa é a troca central da reflexão: flexibilidade em troca de erros mais tardios.' },
          ],
        },
        {
          type: 'code',
          context: 'output',
          title: 'Saída',
          code: code`
            Open -> isOpen=1
            Close -> isOpen=0
            Explode: funcao desconhecida
            openAngle=45
          `,
        },
        {
          type: 'p',
          text: 'Tudo que a Unreal faz a mais é generalização disto: propriedades de qualquer tipo, funções com parâmetros e retorno (que viajam em um frame, como no segundo exercício), herança entre descrições de classes, specifiers guardados ao lado de cada entrada — e, principalmente, o fato de que `registerDoor` é escrita por uma ferramenta, e por isso nunca fica dessincronizada do header.',
        },
        {
          type: 'callout',
          tone: 'simplification',
          text: 'Este exemplo guarda um ponteiro para membro com tipo conhecido (`float Door::*`). A engine precisa tratar propriedades de tipos que ela só conhece em runtime, então guarda a posição em bytes e um objeto que descreve o tipo (como copiar, comparar, serializar). O princípio — nome → posição — é o mesmo.',
        },
        {
          type: 'check',
          question: {
            id: 'k-mini-rename',
            kind: 'choice',
            skill: 'trace',
            concepts: ['reflection-system'],
            prompt:
              'No programa acima, você renomeia o método `open` para `swingOpen` na `struct` e dentro da lambda da linha 22, mas mantém a chave `"Open"` na tabela. O que acontece com o “grafo” que usa o nome `"Open"`?',
            options: [
              { text: 'Continua funcionando: o grafo depende da chave registrada, não do nome C++.', correct: true, why: 'A tabela é a única ligação entre os dois mundos. Enquanto a chave existir, quem chama por nome não percebe a mudança.' },
              { text: 'Deixa de compilar, porque `"Open"` não corresponde mais a nenhum método.', why: 'O compilador não relaciona o conteúdo de uma string com nomes de métodos.' },
              { text: 'Compila, mas imprime `Open: funcao desconhecida`.', why: 'Isso aconteceria se a **chave** tivesse mudado, não o método.' },
            ],
            explanation:
              'Na Unreal, a chave é derivada automaticamente do nome C++: renomear a função muda a chave, e os Blueprints que guardavam o nome antigo ficam sem alvo. Os Core Redirects, que você verá adiante, são uma segunda tabela “nome antigo → nome novo” consultada ao carregar assets.',
          },
        },
      ],
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'na-unreal',
      title: 'ADoor completa: a base nativa',
      kind: 'unreal',
      blocks: [
        {
          type: 'p',
          text: 'Juntando as peças, esta é a versão da porta que resolve os três pedidos da designer sem repetir o bug do `Set Is Open`. Leia o header como um documento de projeto: cada membro está em uma seção de acesso e tem specifiers escolhidos por um motivo.',
        },
        {
          type: 'code',
          context: 'unreal',
          title: 'Door.h',
          code: code`
            #pragma once

            #include "CoreMinimal.h"
            #include "GameFramework/Actor.h"
            #include "Door.generated.h"

            class UStaticMeshComponent;

            UCLASS(Abstract)
            class MYGAME_API ADoor : public AActor
            {
                GENERATED_BODY()

            public:
                ADoor();

                /** Tenta abrir. Não faz nada se já estiver aberta ou se CanOpen negar. */
                UFUNCTION(BlueprintCallable, Category = "Door")
                void Open(AActor* Opener);

                UFUNCTION(BlueprintCallable, Category = "Door")
                void SetLocked(bool bNewLocked);

                UFUNCTION(BlueprintPure, Category = "Door")
                bool IsOpen() const;

            protected:
                virtual void BeginPlay() override;

                /** Regra de abertura. Padrão: abre se não estiver trancada. */
                UFUNCTION(BlueprintNativeEvent, Category = "Door")
                bool CanOpen(const AActor* Opener) const;
                virtual bool CanOpen_Implementation(const AActor* Opener) const;

                /** Chamado depois que o estado mudou. Para som, animação e efeitos. */
                UFUNCTION(BlueprintImplementableEvent, Category = "Door")
                void OnOpened();

                UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Door",
                          meta = (ClampMin = "0.0", ClampMax = "180.0"))
                float OpenAngle = 90.0f;

                UPROPERTY(EditInstanceOnly, Category = "Door")
                bool bStartsLocked = false;

                UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Door")
                TObjectPtr<UStaticMeshComponent> DoorMesh;

            private:
                UPROPERTY(VisibleInstanceOnly, Category = "Door|Debug")
                bool bIsOpen = false;

                UPROPERTY(VisibleInstanceOnly, Category = "Door|Debug")
                bool bIsLocked = false;

                UPROPERTY()
                TObjectPtr<AActor> LastOpener;
            };
          `,
          notes: [
            { line: 5, text: 'Continua sendo o último `#include`, pelo motivo visto em anatomia de projeto: é ele que define as macros que `GENERATED_BODY()` vai usar.' },
            { line: 9, text: '`Abstract`: a classe não pode ser colocada diretamente em um level. `ADoor` não tem mesh nem som; quem vai para o mundo é um Blueprint derivado. O specifier transforma essa intenção em regra.' },
            { line: 18, text: 'A única porta de entrada para mudar o estado. Callable, com pinos de execução: abrir é um passo com efeitos.' },
            { line: 24, text: 'Consulta barata e `const`: pure. É o substituto correto para expor `bIsOpen` com `BlueprintReadOnly` — a classe pode mudar a representação interna sem quebrar nenhum grafo.' },
            { line: 31, text: 'Ponto de extensão com padrão. Um `BP_Door_Vault` pode exigir que quem abre carregue uma chave, sem tocar em C++.' },
            { line: 36, text: 'Ponto de extensão sem padrão: C++ não sabe nada sobre sons. Responde à terceira pergunta da designer.' },
            { line: 39, text: 'Responde à primeira pergunta: ajustável por tipo de porta, legível pelo grafo, nunca gravável em runtime.' },
            { line: 46, text: '`protected` basta para `BlueprintReadOnly`. O grafo precisa do component para animá-lo; não pode trocá-lo por outro.' },
            { line: 50, text: 'Estado de runtime: `private`, sem acesso pelo Blueprint, visível no painel da instância para depuração durante o jogo.' },
          ],
        },
        {
          type: 'code',
          context: 'unreal',
          title: 'Door.cpp',
          code: code`
            #include "Door.h"

            #include "Components/SceneComponent.h"
            #include "Components/StaticMeshComponent.h"

            ADoor::ADoor()
            {
                PrimaryActorTick.bCanEverTick = false;

                SetRootComponent(CreateDefaultSubobject<USceneComponent>(TEXT("Root")));

                DoorMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("DoorMesh"));
                DoorMesh->SetupAttachment(GetRootComponent());
            }

            void ADoor::BeginPlay()
            {
                Super::BeginPlay();
                bIsLocked = bStartsLocked;
            }

            void ADoor::Open(AActor* Opener)
            {
                if (bIsOpen || !CanOpen(Opener))
                {
                    return;
                }

                bIsOpen = true;
                LastOpener = Opener;
                OnOpened();
            }

            void ADoor::SetLocked(bool bNewLocked)
            {
                bIsLocked = bNewLocked;
            }

            bool ADoor::IsOpen() const
            {
                return bIsOpen;
            }

            bool ADoor::CanOpen_Implementation(const AActor* Opener) const
            {
                return !bIsLocked;
            }
          `,
          notes: [
            { line: 8, text: 'A porta não precisa de `Tick`. A animação de abertura fica no Blueprint, disparada pelo evento.' },
            { line: 12, text: 'O component é criado em C++, vazio. Qual mesh ele usa é decisão do Blueprint derivado: nenhum caminho de asset fica escrito no código.' },
            { line: 19, text: 'A configuração (`bStartsLocked`, editável por instância) é copiada para o estado (`bIsLocked`, privado). Separar os dois evita que alguém “configure” um valor que o jogo sobrescreve.' },
            { line: 24, text: 'A regra passa pelo ponto de extensão. O estado só muda se a regra — nativa ou sobrescrita — permitir.' },
            { line: 31, text: 'Notificação por último, com o estado já consistente: quando o grafo rodar e perguntar `IsOpen`, a resposta é verdadeira.' },
          ],
        },
        {
          type: 'p',
          text: 'O Blueprint derivado, `BP_Door_Vault`, fica pequeno. Em **Class Defaults**, `Open Angle` = 45. No component `DoorMesh`, o mesh do cofre. No grafo, uma implementação de `On Opened`. E, se a regra pedir, um override de `Can Open`. Tudo que ele faz está apoiado em nomes que a classe nativa decidiu oferecer.',
        },
        { type: 'h', text: 'Specifiers de classe que controlam a ponte' },
        {
          type: 'table',
          head: ['Specifier', 'Efeito', 'Observação'],
          rows: [
            ['`Blueprintable`', 'A classe pode ser base de Blueprints.', 'O padrão é `NotBlueprintable`, salvo se herdado. Subclasses herdam — por isso derivar de `AActor` já basta.'],
            ['`NotBlueprintable`', 'Proíbe Blueprints derivados.', 'Útil para fechar uma classe cuja extensão você não quer sustentar.'],
            ['`BlueprintType`', 'A classe pode ser tipo de variável em Blueprints.', 'Necessário, por exemplo, para um `USTRUCT` ou uma classe derivada direto de `UObject` aparecer como tipo de pino.'],
            ['`Abstract`', 'A classe não pode ser instanciada em levels.', 'Declara que ela existe para ser derivada.'],
          ],
          caption: 'Descrições resumidas da referência de class specifiers da 5.8.',
        },
      ],
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'blueprint',
      title: 'O que um Blueprint é por baixo',
      kind: 'blueprint',
      blocks: [
        {
          type: 'p',
          text: 'O curso de Blueprint que você faz em paralelo ensina a usar o editor. Aqui interessa o outro lado: o que existe, do ponto de vista da engine, depois que a designer aperta **Compile**.',
        },
        { type: 'define', termId: 'blueprint-class' },
        {
          type: 'p',
          text: 'Quando a designer cria `BP_Door_Vault` com `ADoor` como pai, ela está criando **uma classe**. O asset guarda os grafos e os valores padrão; compilá-lo gera uma classe derivada de `ADoor`, com a sua própria descrição no sistema de reflexão. As variáveis criadas no editor são propriedades dessa descrição; os eventos e funções do grafo são funções dela, cujo corpo não é código de máquina. Três consequências diretas:',
        },
        {
          type: 'list',
          items: [
            '**Class Defaults é o CDO da classe gerada.** Ele parte dos valores do CDO de `ADoor` e guarda só o que foi alterado. “Open Angle = 45” é um valor serializado no asset, aplicado sobre o padrão nativo.',
            '**A herança funciona como em C++.** Tudo que `ADoor` registrou e expôs aparece no derivado. O que não foi exposto continua existindo no objeto — `bIsOpen` está lá — e continua inacessível ao grafo.',
            '**A dependência tem um sentido só.** O Blueprint conhece `ADoor`. O C++ de `ADoor` foi compilado antes de `BP_Door_Vault` existir e não pode citá-la pelo tipo. É por isso que C++ fala com Blueprint por eventos declarados na base nativa: a base define o contrato, o derivado o preenche.',
          ],
        },
        { type: 'define', termId: 'blueprint-vm' },
        {
          type: 'p',
          text: 'A documentação oficial descreve a diferença em uma frase: C++ é compilado para código de máquina; Blueprints são compilados para bytecode, executado por uma máquina virtual. O grafo que a designer desenha é o código-fonte. O bytecode é uma sequência de instruções — chamar tal função, ler tal variável, saltar se falso — que a VM percorre, uma por uma, em runtime.',
        },
        { type: 'h', text: 'Dois tipos de fio' },
        { type: 'define', termId: 'exec-pin' },
        { type: 'define', termId: 'data-pin' },
        {
          type: 'p',
          text: 'Ler um grafo é separar duas perguntas. Os fios brancos de execução respondem **em que ordem** as coisas acontecem. Os fios coloridos de dados respondem **de onde vem cada valor**, e são resolvidos de trás para frente: quando a execução chega a um nó, a VM avalia o que está ligado às entradas dele. Nós pure só existem nessa segunda rede — por isso não aparecem na linha de execução.',
        },
        {
          type: 'figure',
          render: DoorBoundaryFigure,
          wide: true,
          caption:
            'A API de `ADoor` (acima) e o grafo de `BP_Door_Vault` que a consome (abaixo). O evento vermelho foi **declarado em C++** e é disparado por `ADoor::Open`. A linha branca fixa a ordem: som, depois rotação. Os nós sem pinos de execução — `Get Actor Location`, `Make Rotator` e as duas variáveis — são avaliados quando o nó de execução à direita precisa do valor.',
          simplified:
            'O desenho é um esquema, não uma captura do editor: pinos como `Sweep` e `Teleport` de `Set Relative Rotation` foram omitidos, e uma porta real giraria ao longo do tempo com uma Timeline em vez de saltar para o ângulo final.',
        },
        {
          type: 'p',
          text: 'Repare no que o grafo **não** faz: não decide se a porta pode abrir, não guarda se está aberta, não impede abrir duas vezes. Tudo isso já aconteceu em C++ antes de o evento disparar. O grafo cuida de apresentação, com dados (`Open Angle`, `Door Mesh`) que a base nativa entregou como somente leitura.',
        },
        { type: 'h', text: 'O nome exposto é um contrato' },
        {
          type: 'p',
          text: 'O bytecode não guarda endereços de funções C++ — eles mudam a cada build. Guarda **nomes**: “chamar a função `Open` da classe `Door`”. Daí vem o risco mais caro desta ponte. Se você renomear `Open` para `TryOpen`, o compilador fica satisfeito (ele não enxerga assets) e todos os grafos que usavam o nó passam a apontar para uma função que não existe. Com propriedades é pior, porque é silencioso: a documentação de object handling diz que propriedades removidas são ignoradas ao carregar. O “45” do cofre desaparece e a porta volta a abrir 90 graus.',
        },
        {
          type: 'p',
          text: 'A ferramenta para mudar um nome sem perder dados são os **Core Redirects**: uma tabela “nome antigo → nome novo”, no `DefaultEngine.ini`, que a engine consulta ao carregar assets. A documentação é explícita: renomear e recompilar, sem redirect, causa perda considerável de dados.',
        },
        {
          type: 'code',
          lang: 'ini',
          context: 'config',
          title: 'Config/DefaultEngine.ini',
          code: code`
            [CoreRedirects]
            +FunctionRedirects=(OldName="Door.Open",NewName="Door.TryOpen")
            +PropertyRedirects=(OldName="Door.OpenAngle",NewName="Door.MaxOpenAngle")
          `,
          notes: [
            { line: 2, text: 'Os nomes são os que o sistema de reflexão usa: sem o prefixo `A` de `ADoor`.' },
            { line: 3, text: 'Sem esta linha, todo Blueprint que alterou `OpenAngle` perderia o valor na próxima vez em que fosse carregado e salvo.' },
          ],
        },
        {
          type: 'callout',
          tone: 'insight',
          title: 'Por que expor pouco é uma decisão técnica, não estética',
          text: 'Cada nome exposto pode ser gravado dentro de um asset binário que você não lê em um diff e que talvez nem saiba que existe. A partir daí, mudar esse nome custa um redirect, um teste em todos os Blueprints que o usam e uma conversa com quem os mantém. Um membro não exposto você renomeia com o atalho da IDE. **A superfície exposta é a parte do seu código que você não controla mais sozinho.**',
        },
        {
          type: 'check',
          question: {
            id: 'k-call-order',
            kind: 'order',
            skill: 'trace',
            concepts: ['ufunction-exposure', 'reflection-system'],
            prompt: 'A designer liga o nó `Open` ao evento de uma alavanca e inicia o jogo. Ordene o que acontece quando a alavanca é acionada.',
            items: [
              'A VM chega à instrução de bytecode que referencia a função `Open` da classe da porta.',
              'A VM avalia os pinos de entrada e guarda os argumentos no frame da chamada.',
              'O thunk gerado pelo UHT lê os argumentos do frame e chama `ADoor::Open` em código nativo.',
              '`ADoor::Open` muda o estado e chama `OnOpened()`, cujo corpo gerado procura a implementação pelo nome.',
              'A VM executa o bytecode do grafo `On Opened` de `BP_Door_Vault`.',
            ],
            explanation:
              'Uma única ação atravessa a fronteira duas vezes: do grafo para o C++ pelo thunk, e de volta para o grafo pelo evento. Entre as duas travessias, a lógica que protege o estado roda em código nativo.',
          },
        },
      ],
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'custos',
      title: 'De onde vem o custo',
      kind: 'cost',
      blocks: [
        {
          type: 'p',
          text: 'A documentação da Epic afirma as duas coisas ao mesmo tempo: a execução de Blueprint é mais lenta que a de C++, e a diferença costuma ser insignificante e depende do contexto. As duas frases só se conciliam quando você sabe **onde** o custo aparece. Ele tem quatro origens, todas visíveis no modelo desta aula:',
        },
        {
          type: 'list',
          items: [
            '**Interpretação.** Cada nó vira uma ou mais instruções de bytecode que a VM lê, decodifica e despacha, uma por vez. A mesma lógica em C++ foi transformada pelo compilador em instruções de máquina, muitas vezes com funções pequenas embutidas no ponto de chamada.',
            '**Cópia de parâmetros.** Antes de uma chamada, os valores dos pinos são avaliados e copiados para o frame da VM; o thunk os lê de lá. Para um `float`, é irrelevante. Para um struct grande ou um array passado por valor, é trabalho proporcional ao tamanho.',
            '**Travessia.** Cada chamada do grafo para o C++ passa por um thunk; cada evento do C++ para o grafo passa por uma busca pelo nome. O custo é **por travessia**, não pelo trabalho feito do outro lado.',
            '**Ausência de otimização entre nós.** O compilador C++ enxerga uma função inteira e a reorganiza. A VM executa nó a nó; um nó pure ligado a três entradas roda três vezes.',
          ],
        },
        {
          type: 'p',
          text: 'A consequência prática está na terceira origem. Um nó que chama uma função nativa pesada **uma vez** custa quase o mesmo que chamá-la de C++: paga-se uma travessia e o resto é código de máquina. Um laço de cinco mil iterações desenhado em nós paga interpretação e travessia cinco mil vezes. O que decide o custo é a **granularidade da API** que você expõe.',
        },
        {
          type: 'compare',
          left: {
            label: 'API granular: o laço fica no grafo',
            context: 'unreal',
            code: code`
              UFUNCTION(BlueprintPure, Category = "Combat")
              TArray<AActor*> GetEnemiesInRadius(float Radius) const;

              UFUNCTION(BlueprintCallable, Category = "Combat")
              void ApplyDamageTo(AActor* Target, float Amount);
            `,
          },
          right: {
            label: 'API por intenção: o laço fica em C++',
            context: 'unreal',
            code: code`
              /** Aplica dano a todos os inimigos no raio. Devolve quantos foram atingidos. */
              UFUNCTION(BlueprintCallable, Category = "Combat")
              int32 ApplyRadialDamage(float Radius, float Amount);
            `,
          },
          note: 'À esquerda, o grafo precisa de um `For Each` com uma travessia por inimigo — e o nó pure que devolve o array é reavaliado a cada uso, exatamente o que a referência de `BlueprintPure` recomenda evitar. À direita, uma travessia. A segunda também é mais difícil de usar errado.',
        },
        {
          type: 'p',
          text: 'A página oficial lista os casos em que a diferença de execução mais pesa: infraestrutura de baixo nível, laços apertados, grandes volumes de dados, classes que dependem de `Tick` e têm muitas instâncias, e trabalho em várias threads — que Blueprint não suporta. E dá duas recomendações antes de qualquer conversão: usar timers ou delegates no lugar de `Tick`, e medir com o Unreal Insights para atacar o gargalo real.',
        },
        {
          type: 'callout',
          tone: 'cost',
          title: 'Não existe “Blueprint é N vezes mais lento”',
          text: 'Qualquer número assim descreve um grafo específico, em uma versão específica, em uma máquina específica. O que se pode afirmar é o mecanismo: custo por nó executado e por travessia. Antes de mover algo para C++ por desempenho, **meça**; e ao medir, conte quantos nós rodam por frame, não quantos existem no grafo.',
        },
        { type: 'h', text: 'Os custos que não aparecem no profiler' },
        {
          type: 'table',
          head: ['Dimensão', 'Blueprint', 'C++'],
          rows: [
            ['Iteração', 'Compila em segundos, dentro do editor. A documentação lista “faster iteration” como vantagem.', 'Ciclo de compilação mais longo; mudanças em headers refletidos tocam o código gerado.'],
            ['Quem consegue mexer', 'Designers e artistas técnicos (“broader accessibility”).', 'Programadores.'],
            ['Diff, merge e review', 'Asset binário. Existe uma ferramenta de diff própria no editor, mas dois autores no mesmo asset é um problema de processo.', 'Texto: diff, merge e code review com as ferramentas de sempre (“smoother collaboration”).'],
            ['Depuração', 'Breakpoints e inspeção de valores no próprio grafo.', 'Debugger nativo, call stack completa, acesso a tudo (“better debugging”).'],
            ['Refatoração', 'Renomear o que está exposto exige redirects; encontrar usos exige buscar dentro de assets.', 'Ferramentas da IDE; o compilador aponta o que quebrou.'],
            ['Carregamento e memória', 'Um Blueprint que referencia outro pelo tipo arrasta o asset referenciado e o que ele referencia.', 'Referenciar a classe base nativa não carrega nenhum asset.'],
          ],
          caption:
            'As expressões entre aspas são da página “Coding in Unreal Engine: Blueprint vs. C++”. A última linha é comportamento observado: confira no seu projeto com o Reference Viewer e o Size Map — a aula sobre cadeias de referência aprofunda o tema.',
        },
        {
          type: 'callout',
          tone: 'insight',
          title: 'A base nativa também quebra cadeias de referência',
          text: 'Se a alavanca guarda uma variável do tipo `BP_Door_Vault`, carregar a alavanca carrega o Blueprint do cofre, seu mesh, seus sons. Se ela guarda um `ADoor` e chama `Open`, depende apenas de código. Ter uma classe nativa com o contrato não serve só para desempenho de CPU: serve para que os Blueprints conversem entre si sem se referenciarem.',
        },
      ],
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'diagnostico',
      title: 'Quando a ponte falha',
      kind: 'debug',
      blocks: [
        {
          type: 'p',
          text: 'Os defeitos desta área quase nunca são de lógica. São de **registro**: algo que você acredita estar na tabela não está, ou está com outro nome. Antes de qualquer hipótese sofisticada, localize o sintoma em uma das etapas que você já conhece.',
        },
        {
          type: 'table',
          head: ['Sintoma', 'Etapa', 'Causas a verificar, em ordem'],
          rows: [
            [
              'O build para antes do compilador, citando um `.h`, uma linha e um specifier.',
              'UHT',
              'Specifier inexistente ou com grafia errada; combinação incompatível (`Edit…` com `Visible…`, `BlueprintReadOnly` com `BlueprintReadWrite`); macro sem `GENERATED_BODY()` na classe; `.generated.h` que não é o último include.',
            ],
            [
              'Erro de linking citando uma função de evento.',
              '[[linker|Linker]]',
              'Você definiu `OnOpened` ou `CanOpen` no `.cpp` (duas definições: a sua e a gerada), ou declarou um `BlueprintNativeEvent` e não definiu a `_Implementation` (nenhuma definição).',
            ],
            [
              'O nó não aparece no menu do grafo.',
              'Registro',
              'Falta `UFUNCTION` com um specifier de Blueprint; o editor está rodando um binário anterior à mudança; o menu está filtrando pelo contexto (o nó exige um alvo do tipo `Door`).',
            ],
            [
              'A propriedade não aparece no Details.',
              'Registro',
              'Falta `Edit…`/`Visible…`; o sufixo restringe ao outro painel (`DefaultsOnly` × `InstanceOnly`); você está olhando a instância de uma classe diferente da que pensa.',
            ],
            [
              'Um valor ajustado no Blueprint voltou ao padrão.',
              'Carregamento de asset',
              'A propriedade foi renomeada ou removida em C++ sem redirect; o tipo mudou; o valor padrão em C++ foi alterado e o asset nunca tinha guardado um valor próprio.',
            ],
            [
              'O evento implementado no grafo nunca dispara.',
              'Runtime',
              'O C++ chama `X_Implementation` em vez de `X`; a instância no level é da classe nativa ou de outro Blueprint; a condição que antecede a chamada falha (ponha um breakpoint em C++, na linha da chamada).',
            ],
          ],
        },
        {
          type: 'p',
          text: 'Para o primeiro caso, a regra é a mesma dos erros de build da primeira aula: **leia quem emitiu a mensagem**. Um erro do UHT acontece antes de o compilador rodar; os erros de compilação que eventualmente apareçam depois dele são ruído — o código gerado não existe ou está desatualizado. Corrija o header e compile de novo antes de ler o resto.',
        },
        {
          type: 'callout',
          tone: 'note',
          title: 'Depurando através da fronteira',
          text: 'Um breakpoint em `ADoor::Open` mostra, no call stack do Visual Studio, de onde a chamada veio. Se veio de um grafo, entre a sua função e a base da pilha aparecem quadros da engine que você agora sabe nomear: a VM executando bytecode e o thunk da função (comportamento observado; os nomes dos quadros variam entre versões). O caminho inverso também existe: um breakpoint em um nó do grafo pausa o jogo no editor de Blueprint, com os valores dos pinos visíveis.',
        },
        {
          type: 'callout',
          tone: 'english',
          title: 'Vocabulário para a conversa com o time',
          text: 'Estes são os termos que aparecem em code reviews, em tickets de design e nas mensagens do editor. Use-os em inglês:',
          items: [
            '**to expose (something) to Blueprint** — “Can you expose `OpenAngle` to Blueprint as read-only?”',
            '**specifier** — “You’re missing a property specifier; that’s why it doesn’t show up in the Details panel.”',
            '**native base class / Blueprint subclass** — “Keep the rules in the native base class and let the Blueprint subclass handle presentation.”',
            '**pure node, exec pin** — “This getter should be pure; it doesn’t need exec pins.”',
            '**to override an event** — “Design can override `CanOpen` in the vault door Blueprint.”',
            '**Class Defaults, instance** — “That value is set in Class Defaults, not per instance.”',
            '**to reparent** — trocar a classe pai de um Blueprint: “Reparent it to `ADoor` once the C++ class is in.”',
            '**redirect** — “I renamed the function; I’ve added a core redirect so existing graphs don’t break.”',
            '**hard reference** — “Casting to `BP_Door_Vault` creates a hard reference; cast to the native class instead.”',
          ],
        },
      ],
    },

    /* ------------------------------------------------------------------ */
    {
      id: 'industria',
      title: 'A fronteira como decisão de engenharia',
      kind: 'industry',
      blocks: [
        {
          type: 'p',
          text: 'A página oficial que compara as duas ferramentas não declara vencedor — diz que não existe escolha certa. O enquadramento que ela propõe é mais útil que qualquer regra: **programar** é definir sistemas; **fazer scripting** é definir comportamentos apoiando-se em sistemas que já existem. C++ é melhor na primeira atividade, Blueprint na segunda, e um jogo precisa das duas.',
        },
        {
          type: 'p',
          text: 'A recomendação geral da mesma página é a arquitetura que você acabou de construir: usar C++ como fundação e construir classes de Blueprint sobre ela. Na prática dos estúdios, isso costuma se dividir assim:',
        },
        {
          type: 'table',
          head: ['Fica na classe base nativa', 'Fica no Blueprint derivado'],
          rows: [
            ['**Dados**: quais propriedades existem, com que tipo e com que limites.', '**Valores**: o ângulo desta porta, o dano desta arma.'],
            ['**Contratos**: quais funções e eventos existem e o que garantem.', '**Assets**: meshes, sons, efeitos, animações.'],
            ['**Regras e invariantes**: o que nunca pode ficar inconsistente.', '**Sequenciamento leve**: tocar isto, esperar, mostrar aquilo.'],
            ['**Lógica pesada**: laços, busca, matemática, tudo que roda muito.', '**Variações**: o caso especial do cofre, o inimigo que reage diferente.'],
          ],
        },
        {
          type: 'p',
          text: 'A fronteira não é fixa. A página sobre expor C++ a Blueprints descreve o fluxo que a própria Epic usa: criadores de conteúdo montam um Blueprint complexo, um programador percebe que boa parte daquilo cabe em um nó novo, e move esse trecho para uma função C++. Prototipar em Blueprint e **consolidar** em C++ o que estabilizou — ou o que o profiler apontou — é o caminho normal, não um sinal de erro no projeto.',
        },
        { type: 'h', text: 'Os extremos, e por que todos falham' },
        {
          type: 'list',
          items: [
            '**Nada exposto.** Todo ajuste de valor passa por um programador e por uma recompilação. Caminhos de assets ficam escritos em C++. O time de design fica bloqueado, e você vira o gargalo do projeto.',
            '**Tudo exposto.** Cada propriedade com `EditAnywhere, BlueprintReadWrite`, cada função `BlueprintCallable`. A classe não garante mais nada sobre o próprio estado, e toda a sua estrutura interna virou contrato com assets que você não vê.',
            '**Tudo em Blueprint.** Regras de jogo espalhadas em grafos que não passam por code review nem por merge. Lógica pesada em `Tick`. Blueprints que se referenciam em cadeia.',
            '**C++ exposto em migalhas.** Dezenas de nós minúsculos (`Get`, `Set`, `Add`) que obrigam a designer a reconstruir no grafo o algoritmo que deveria estar atrás de um nó só.',
          ],
        },
        {
          type: 'p',
          text: 'Para cada membro, o teste é o mesmo do laboratório: **quem precisa disto, e para fazer o quê?** Se ninguém fora da classe precisa, não exponha. Se a designer precisa ajustar, é dado de edição. Se o grafo precisa consultar, é leitura — de preferência por uma função. Se o grafo precisa reagir, é evento. Se o grafo precisa mudar o estado, é uma função que valida antes de mudar.',
        },
        {
          type: 'callout',
          tone: 'industry',
          title: 'O que as vagas pedem, com outras palavras',
          text: 'A vaga de Senior Gameplay Engineer da Obsidian, registrada na seção de carreira desta plataforma, fala em iterar *game feel* com designers e animadores e em construir sistemas flexíveis e data-driven para armas, inimigos e encounters. Nenhuma das duas coisas é possível sem esta aula: “flexível e data-driven” significa uma base nativa cujos dados e pontos de extensão estão expostos com critério; “iterar com designers” significa que eles conseguem mudar o jogo sem esperar por você. Em uma entrevista, a pergunta raramente é “o que faz `BlueprintNativeEvent`?”. É “como você dividiria este sistema entre C++ e Blueprint, e por quê?”.',
        },
      ],
    },
  ],

  /* ==================================================================== */
  mistakes: [
    {
      title: 'Expor estado de runtime com BlueprintReadWrite',
      symptom: 'O objeto entra em estados que o seu código nunca produz: porta “aberta” sem ter girado, baú “saqueado” que ainda entrega ouro. O bug só aparece em alguns levels.',
      cause: 'Um nó Set gravou a variável diretamente, pulando a função que mantém o resto do estado coerente. Como o nó está em um asset binário, a escrita não aparece em nenhuma busca de texto no código.',
      fix: 'Estado é `private`, no máximo `VisibleInstanceOnly` para depuração. Leitura por uma função `BlueprintPure`; alteração por uma função `BlueprintCallable` que valida antes de mudar.',
      code: {
        context: 'unreal',
        code: code`
          // Antes
          UPROPERTY(EditAnywhere, BlueprintReadWrite)
          bool bIsOpen = false;

          // Depois
          UFUNCTION(BlueprintPure, Category = "Door")
          bool IsOpen() const;

          UPROPERTY(VisibleInstanceOnly, Category = "Door|Debug")
          bool bIsOpen = false;   // em private:
        `,
      },
    },
    {
      title: 'Guardar um UObject em ponteiro cru sem UPROPERTY',
      symptom: 'Crash intermitente ao usar um ponteiro que “estava válido agora há pouco”, normalmente depois de trocar de level ou de destruir um Actor.',
      cause: 'Sem `UPROPERTY`, a referência não está na descrição da classe. A engine não a anula quando o objeto é destruído, e ela não conta como motivo para mantê-lo vivo.',
      fix: 'Todo membro que aponta para um `UObject` leva ao menos `UPROPERTY()` vazio (e, em código novo, é declarado como `TObjectPtr<T>`). Se a intenção é observar sem manter vivo, a documentação aponta `TWeakObjectPtr` como alternativa.',
    },
    {
      title: 'Escrever o corpo de um evento, ou chamar a _Implementation diretamente',
      symptom: 'No primeiro caso, erro de linking por definição duplicada. No segundo, tudo compila e o override feito em Blueprint nunca roda.',
      cause: 'Em `BlueprintImplementableEvent` e `BlueprintNativeEvent`, a função com o nome original é gerada pelo UHT: é ela que consulta o Blueprint. A `_Implementation` é apenas o padrão nativo.',
      fix: 'Nunca defina a função original. Defina só `Nome_Implementation` (em NativeEvent) e, no código que usa o evento, chame sempre `Nome(...)`. A exceção legítima é uma subclasse C++ chamando `Super::Nome_Implementation(...)` dentro do próprio override.',
    },
    {
      title: 'Renomear um membro exposto como se fosse código comum',
      symptom: 'Depois de um refactor que compilou sem erros, Blueprints mostram nós quebrados, ou — pior — valores ajustados por designers voltam silenciosamente ao padrão.',
      cause: 'Assets guardam nomes, não endereços. O compilador não lê assets, então não avisa. Propriedades que deixaram de existir são ignoradas ao carregar.',
      fix: 'Antes de renomear, descubra quem usa (Reference Viewer; busca em Blueprints). Renomeie e acrescente o Core Redirect correspondente em `DefaultEngine.ini`. Abra e salve os assets afetados e só então considere remover o redirect.',
    },
    {
      title: 'Marcar como BlueprintPure uma função cara ou com efeito colateral',
      symptom: 'Um grafo aparentemente simples pesa no profiler, ou uma função “de consulta” produz resultados diferentes conforme o número de fios ligados a ela.',
      cause: 'Um nó pure é avaliado para cada conexão que usa seu valor e não guarda resultado. Se ele faz uma busca, a busca se repete; se ele altera algo, altera várias vezes.',
      fix: 'Reserve pure para consultas baratas e realmente sem efeito — e declare-as `const`, para o compilador conferir a promessa. Para o resto, `BlueprintCallable`: a chamada aparece na linha de execução e o resultado é guardado.',
    },
    {
      title: 'Tratar ClampMin/ClampMax como validação',
      symptom: 'Uma propriedade com `ClampMax = "180.0"` aparece com 400 durante o jogo.',
      cause: 'Metadados de editor limitam o que se digita no painel. Código C++ e nós Set escrevem na variável sem passar por eles.',
      fix: 'Se o limite é regra de jogo, a única escrita possível deve passar por uma função sua, que faz o clamp. O metadado continua útil como conforto de edição.',
    },
  ],

  /* ==================================================================== */
  comprehension: [
    {
      id: 'c-two-readers',
      kind: 'choice',
      skill: 'explain',
      concepts: ['reflection-system'],
      prompt: 'O que o compilador C++ recebe, depois do pré-processamento, da linha `UPROPERTY(EditAnywhere, Category = "Door")` que antecede `float OpenAngle = 90.0f;`?',
      options: [
        { text: 'Nada: a macro expande para vazio, e só a declaração do membro chega ao compilador.', correct: true, why: 'Quem lê os specifiers é o UHT, antes da compilação. O efeito deles está no código gerado, não nesta linha.' },
        { text: 'Um atributo que o compilador grava no object file junto com o membro.', why: 'O compilador não conhece specifiers da Unreal; não há nada para gravar.' },
        { text: 'Uma chamada de função que registra o membro quando o objeto é construído.', why: 'O registro acontece uma vez por classe, em código gerado em outro arquivo, quando o módulo é carregado — não a cada objeto.' },
        { text: 'Um erro, se `EditAnywhere` não for um identificador declarado.', why: 'Os argumentos de uma macro que expande para vazio são descartados pelo pré-processador; o compilador nunca os vê.' },
      ],
      explanation:
        'É a separação dos “dois leitores”. O compilador vê um membro comum. O UHT vê um pedido de registro com dois specifiers, e escreve o código que fará esse registro em runtime.',
    },
    {
      id: 'c-order-pipeline',
      kind: 'order',
      skill: 'trace',
      concepts: ['reflection-system'],
      prompt: 'Você acrescenta `UPROPERTY(EditAnywhere)` a um membro e compila. Ordene o que acontece até a propriedade aparecer no painel Details.',
      items: [
        'O UHT lê o header e encontra a macro com seus specifiers.',
        'O UHT escreve, nos arquivos gerados, o código que descreve a propriedade.',
        'O compilador compila o seu código e o código gerado; o linker produz a DLL do módulo.',
        'O módulo é carregado e o código gerado registra a classe com sua lista de propriedades.',
        'O painel Details percorre as propriedades registradas e mostra as que têm specifier de edição.',
      ],
      explanation:
        'Nenhuma etapa lê o seu C++ em runtime. A informação sai do header durante o build, vira código, e esse código constrói a descrição que o editor consulta.',
    },
    {
      id: 'c-details-matrix',
      kind: 'multi',
      skill: 'trace',
      concepts: ['uproperty-exposure'],
      prompt: 'Uma propriedade `protected` é declarada com `UPROPERTY(VisibleInstanceOnly, BlueprintReadOnly, Category = "Door")`. Marque o que é verdade.',
      options: [
        { text: 'Aparece, sem poder ser editada, no Details de uma instância selecionada no level.', correct: true, why: '`Visible` + `InstanceOnly`.' },
        { text: 'O grafo de um Blueprint derivado tem um nó Get para ela.', correct: true, why: '`BlueprintReadOnly` cria a leitura, independentemente do eixo do editor.' },
        { text: 'Seu valor é serializado com o objeto.', correct: true, why: 'Toda propriedade refletida é serializada, salvo `Transient`.' },
        { text: 'Aparece em Class Defaults do Blueprint derivado.', why: '`InstanceOnly` a exclui dos painéis de arquétipo.' },
        { text: 'O grafo tem um nó Set para ela.', why: 'Set exigiria `BlueprintReadWrite`.' },
      ],
      explanation:
        'Três perguntas, três respostas independentes: painel (visível, só em instâncias), grafo (só leitura) e registro (serializada). Ler um `UPROPERTY` é responder a cada uma separadamente.',
    },
    {
      id: 'c-pure-count',
      kind: 'predict',
      skill: 'trace',
      concepts: ['ufunction-exposure'],
      prompt:
        'Um nó pure `Get Nearest Enemy` tem seu pino de saída ligado a três nós diferentes, e cada um desses três nós é executado uma vez. Segundo a documentação, quantas vezes a função C++ por trás do nó pure é executada?',
      accept: ['3', 'três', 'tres', '3 vezes', 'três vezes', 'tres vezes'],
      placeholder: 'um número',
      explanation:
        'A página de funções de Blueprint diz que uma função pure é chamada uma vez para cada nó ao qual está conectada, e a referência de `BlueprintPure` reforça que o resultado não é guardado. Se a função faz uma busca, a busca roda três vezes — motivo para deixá-la `BlueprintCallable` e guardar o resultado em uma variável.',
    },
    {
      id: 'c-event-body',
      kind: 'choice',
      skill: 'explain',
      concepts: ['ufunction-exposure'],
      prompt: '`ADoor` declara `UFUNCTION(BlueprintNativeEvent) bool CanOpen(const AActor* Opener) const;`. Onde está o corpo da função `ADoor::CanOpen`?',
      options: [
        { text: 'No código gerado pelo UHT. Ele procura um override em Blueprint e, se não houver, chama `CanOpen_Implementation`.', correct: true, why: 'Você escreve a `_Implementation`; a função com o nome original é a peça gerada que escolhe qual corpo executar.' },
        { text: 'No `Door.cpp`, escrito por você, com a lógica padrão.', why: 'A lógica padrão vai em `CanOpen_Implementation`. Definir `CanOpen` duplicaria a definição gerada.' },
        { text: 'Em lugar nenhum: é uma função virtual pura.', why: 'Ela tem corpo — gerado — e pode ser chamada normalmente em C++.' },
        { text: 'No Blueprint derivado, obrigatoriamente.', why: 'Em um NativeEvent, o override em Blueprint é opcional.' },
      ],
      explanation:
        'O corpo gerado é o que torna possível o despacho para uma classe que não existia quando o C++ foi compilado. É também por isso que chamar `CanOpen_Implementation` diretamente ignora o Blueprint.',
    },
    {
      id: 'c-review-header',
      kind: 'lines',
      skill: 'review',
      concepts: ['uproperty-exposure', 'bp-cpp-boundary'],
      prompt: 'Você está revisando este header. Marque as linhas de **macro** que permitem a um grafo colocar a alavanca em um estado que a função `Pull` nunca produziria.',
      code: {
        context: 'unreal',
        title: 'Lever.h',
        code: code`
          UCLASS()
          class MYGAME_API ALever : public AActor
          {
              GENERATED_BODY()

          public:
              UFUNCTION(BlueprintCallable, Category = "Lever")
              void Pull(AActor* User);

              UPROPERTY(EditInstanceOnly, Category = "Lever")
              TObjectPtr<ADoor> TargetDoor;

              UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Lever")
              bool bIsPulled = false;

              UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Lever")
              float CooldownSeconds = 1.0f;

              UPROPERTY(BlueprintReadWrite, Category = "Lever")
              int32 TimesPulled = 0;
          };
        `,
      },
      correctLines: [13, 19],
      explanation:
        'As linhas 13 e 19 dão ao grafo um nó Set para estado que só `Pull` deveria alterar: a alavanca pode ficar “puxada” sem ter aberto a porta, ou com uma contagem falsa. As demais são exposição legítima: uma ação (7), configuração por instância (10) e tuning somente leitura (16).',
    },
    {
      id: 'c-boundary-split',
      kind: 'choice',
      skill: 'design',
      concepts: ['bp-cpp-boundary'],
      prompt:
        'Um sistema de armadilhas tem: (a) a regra de quem é atingido e quanto dano recebe; (b) o som e as partículas do disparo; (c) o tempo de recarga de cada tipo de armadilha. Qual divisão segue o padrão “base nativa, Blueprint derivado”?',
      options: [
        {
          text: '(a) em C++; (b) no Blueprint, disparado por um evento declarado em C++; (c) como propriedade declarada em C++ e ajustada no Blueprint.',
          correct: true,
          why: 'Regra e contrato na base; apresentação no derivado; o dado existe em C++ e o valor é escolhido pelo designer.',
        },
        { text: 'Tudo em C++, para ter o melhor desempenho.', why: 'Cada troca de som ou ajuste de recarga exigiria um programador e uma recompilação, sem ganho mensurável.' },
        { text: 'Tudo em Blueprint, para iterar mais rápido.', why: 'A regra de dano ficaria fora de code review e de merge, e não haveria contrato estável para outros sistemas usarem.' },
        { text: '(a) no Blueprint; (b) e (c) em C++.', why: 'Inverte os papéis: a parte que precisa de garantias vai para onde é mais difícil garanti-las, e a apresentação fica presa ao código.' },
      ],
      explanation:
        'O critério não é “o que é mais rápido”, e sim quem define o sistema e quem define o comportamento sobre ele. A propriedade (c) mostra que “dado em C++” e “valor no Blueprint” não se contradizem.',
    },
  ],

  /* ==================================================================== */
  exercises: [
    {
      id: 'e-call-by-name',
      title: 'Um interpretador de nomes',
      kind: 'implement',
      target: 'cpp',
      concepts: ['reflection-system'],
      prompt:
        'O programa abaixo tem uma `DoorClass` — a descrição de `Door` em runtime — e uma função `run`, que executa um “script”: uma lista de nomes de funções. Do jeito que está, ele compila e **termina com uma exceção** assim que encontra um nome que não está na tabela. Complete o registro e torne `run` tolerante a nomes desconhecidos, como uma VM que encontra um nó cuja função foi renomeada.',
      requirements: [
        'A função `toggle` e a propriedade `timesOpened` passam a constar na descrição da classe, registradas em `registerDoor`.',
        '`run` não usa `at`: procura o nome com `find`; se não existir, imprime `? nome`, conta o erro e segue para o próximo comando.',
        '`run` devolve a quantidade de nomes desconhecidos.',
        'Nenhuma função de `Door` é chamada diretamente em `run` ou em `main`: só por meio da tabela.',
      ],
      starter: code`
        #include <iostream>
        #include <string>
        #include <unordered_map>
        #include <vector>

        struct Door {
            bool isOpen = false;
            int timesOpened = 0;

            void open() {
                if (!isOpen) {
                    isOpen = true;
                    ++timesOpened;
                }
            }
            void close() { isOpen = false; }
            void toggle() {
                if (isOpen) close();
                else open();
            }
        };

        using Thunk = void (*)(Door&);

        struct DoorClass {
            std::unordered_map<std::string, Thunk> functions;
            std::unordered_map<std::string, int Door::*> ints;
        };

        DoorClass registerDoor() {
            DoorClass c;
            c.functions["open"] = [](Door& d) { d.open(); };
            c.functions["close"] = [](Door& d) { d.close(); };
            // Torne a alternância alcançável por nome, no mesmo formato das entradas
            // acima.

            // Descreva também a propriedade inteira, para ser lida sem citar um objeto
            // específico.

            return c;
        }

        // Executa cada nome do script. Devolve quantos nomes eram desconhecidos.
        int run(const DoorClass& meta, Door& door, const std::vector<std::string>& script) {
            int unknown = 0;
            for (const std::string& name : script) {
                // Procure o nome na tabela sem provocar exceção quando ele faltar.
                // A linha com at, abaixo, é o que precisa ser substituído.

                // Se não existir, avise no formato pedido, contabilize e passe ao próximo.

                // Se existir, execute a entrada encontrada sobre a porta.
                meta.functions.at(name)(door);
                std::cout << name << " -> " << (door.isOpen ? "aberta" : "fechada") << '\n';
            }
            return unknown;
        }

        int readInt(const DoorClass& meta, const Door& door, const std::string& name) {
            return door.*meta.ints.at(name);
        }

        int main() {
            const DoorClass meta = registerDoor();
            Door door;
            const int unknown = run(meta, door, {"open", "toggle", "jump", "toggle", "open", "close"});
            std::cout << "desconhecidas: " << unknown << '\n';
            std::cout << "timesOpened: " << readInt(meta, door, "timesOpened") << '\n';
        }
      `,
      expectedStdout: 'open -> aberta\ntoggle -> fechada\n? jump\ntoggle -> aberta\nopen -> aberta\nclose -> fechada\ndesconhecidas: 1\ntimesOpened: 2\n',
      hints: [
        'Compile e execute antes de mudar qualquer coisa. O programa aborta citando `unordered_map::at` — e nem a primeira linha aparece, porque o buffer de `std::cout` não chega a ser descarregado. Qual é o primeiro nome do script que não está na tabela?',
        '`meta.functions.find(name)` devolve um iterador. Compare-o com `meta.functions.end()` para saber se o nome existe; `it->second` é o thunk.',
        'O registro de uma propriedade usa o endereço do membro, sem objeto: `&Door::timesOpened`.',
        'Por que `timesOpened` termina em 2 e não em 3? Siga o script à mão: o terceiro `open` encontra a porta já aberta.',
      ],
      solution: {
        code: code`
          #include <iostream>
          #include <string>
          #include <unordered_map>
          #include <vector>

          struct Door {
              bool isOpen = false;
              int timesOpened = 0;

              void open() {
                  if (!isOpen) {
                      isOpen = true;
                      ++timesOpened;
                  }
              }
              void close() { isOpen = false; }
              void toggle() {
                  if (isOpen) close();
                  else open();
              }
          };

          // Um único tipo de ponteiro de função permite guardar ações diferentes juntas.
          using Thunk = void (*)(Door&);

          struct DoorClass {
              std::unordered_map<std::string, Thunk> functions;
              std::unordered_map<std::string, int Door::*> ints;
          };

          DoorClass registerDoor() {
              DoorClass c;
              c.functions["open"] = [](Door& d) { d.open(); };
              c.functions["close"] = [](Door& d) { d.close(); };
              // Uma lambda sem captura converte para ponteiro de função; ela é a cola entre o
              // nome e o método.
              c.functions["toggle"] = [](Door& d) { d.toggle(); };
              // Ponteiro para membro: identifica o campo dentro de qualquer Door, não um
              // endereço de um objeto concreto.
              c.ints["timesOpened"] = &Door::timesOpened;
              return c;
          }

          // Executa cada nome do script. Devolve quantos nomes eram desconhecidos.
          int run(const DoorClass& meta, Door& door, const std::vector<std::string>& script) {
              int unknown = 0;
              for (const std::string& name : script) {
                  // find devolve um iterador e não insere nem lança quando a chave falta.
                  const auto it = meta.functions.find(name);
                  // end() indica ausência: é um caso normal do fluxo.
                  if (it == meta.functions.end()) {
                      std::cout << "? " << name << '\n';
                      // Registra a falha e segue, sem interromper o script.
                      ++unknown;
                      continue;
                  }
                  // Chama o thunk já localizado, sem repetir a busca. O custo inclui o hashing da
                  // string e uma chamada indireta.
                  it->second(door);
                  std::cout << name << " -> " << (door.isOpen ? "aberta" : "fechada") << '\n';
              }
              return unknown;
          }

          int readInt(const DoorClass& meta, const Door& door, const std::string& name) {
              // O operador .* aplica o ponteiro para membro a este objeto.
              return door.*meta.ints.at(name);
          }

          int main() {
              const DoorClass meta = registerDoor();
              Door door;
              const int unknown = run(meta, door, {"open", "toggle", "jump", "toggle", "open", "close"});
              std::cout << "desconhecidas: " << unknown << '\n';
              std::cout << "timesOpened: " << readInt(meta, door, "timesOpened") << '\n';
          }
        `,
        explanation:
          'O que estava faltando não era lógica da porta, e sim **registro**: `toggle` existia e compilava, mas não constava na tabela — exatamente a situação de uma função C++ sem `UFUNCTION`. A segunda mudança troca uma falha fatal por um erro tratado: quem executa nomes escolhidos fora do programa precisa esperar que um nome não exista, que é o que a engine faz ao carregar um Blueprint que cita uma função renomeada.',
        notes: [
          { line: 37, text: 'O thunk de `toggle` tem a mesma assinatura dos outros. A tabela não sabe, nem precisa saber, o que cada um faz.' },
          { line: 40, text: 'Ponteiro para membro: “o `int` chamado `timesOpened` de um `Door` qualquer”. `readInt` o aplica a um objeto concreto com `.*`.' },
          { line: 49, text: '`find` em vez de `at`: a ausência do nome vira um caso normal do fluxo, não uma exceção.' },
        ],
      },
    },
    {
      id: 'e-thunk-frame',
      title: 'O thunk que perde o retorno',
      kind: 'debug',
      target: 'cpp',
      concepts: ['ufunction-exposure', 'reflection-system'],
      prompt:
        'Este programa modela o caminho “grafo → VM → thunk → C++” para um baú. Os argumentos viajam em um `Frame` e o resultado volta por ele; todo thunk tem a mesma assinatura. Há **dois defeitos**, ambos na camada de cola — as funções de `Chest` estão corretas. Compile, compare a saída com a esperada e encontre-os.',
      requirements: [
        'As funções-membro de `Chest` não são alteradas.',
        'Cada nome da tabela leva ao thunk da função correspondente.',
        'Todo thunk copia o valor de retorno para `frame.result`.',
        'A saída é exatamente a esperada, sem warnings.',
      ],
      starter: code`
        #include <iostream>
        #include <string>
        #include <unordered_map>
        #include <utility>
        #include <vector>

        struct Chest {
            int gold = 100;
            bool locked = true;

            bool unlock(int keyId) {
                if (keyId == 7) locked = false;
                return !locked;
            }
            int takeGold(int amount) {
                if (locked) return 0;
                const int taken = amount < gold ? amount : gold;
                gold -= taken;
                return taken;
            }
        };

        // O "frame" de uma chamada: argumentos na ida, resultado na volta.
        struct Frame {
            std::vector<int> args;
            int result = 0;
        };

        // As funções de Chest estão corretas. Investigue a camada de cola abaixo: para
        // cada nome, confira o caminho completo, da tabela até o valor que volta ao
        // chamador.
        // Toda função exposta é alcançada por um thunk com ESTA assinatura.
        using Thunk = void (*)(Chest&, Frame&);

        void execUnlock(Chest& chest, Frame& frame) {
            frame.result = chest.unlock(frame.args.at(0));
        }

        void execTakeGold(Chest& chest, Frame& frame) {
            chest.takeGold(frame.args.at(0));
        }

        const std::unordered_map<std::string, Thunk>& chestFunctions() {
            static const std::unordered_map<std::string, Thunk> table = {
                {"Unlock", execUnlock},
                {"TakeGold", execUnlock},
            };
            return table;
        }

        // A "VM": monta o frame, chama pelo nome, devolve o resultado.
        int call(Chest& chest, const std::string& name, std::vector<int> args) {
            Frame frame{std::move(args), 0};
            chestFunctions().at(name)(chest, frame);
            return frame.result;
        }

        int main() {
            Chest chest;
            std::cout << "TakeGold(30) trancado: " << call(chest, "TakeGold", {30}) << '\n';
            std::cout << "Unlock(3): " << call(chest, "Unlock", {3}) << '\n';
            std::cout << "Unlock(7): " << call(chest, "Unlock", {7}) << '\n';
            std::cout << "TakeGold(30): " << call(chest, "TakeGold", {30}) << '\n';
            std::cout << "TakeGold(500): " << call(chest, "TakeGold", {500}) << '\n';
            std::cout << "gold restante: " << chest.gold << '\n';
        }
      `,
      expectedStdout: 'TakeGold(30) trancado: 0\nUnlock(3): 0\nUnlock(7): 1\nTakeGold(30): 30\nTakeGold(500): 70\ngold restante: 0\n',
      hints: [
        'A última linha da saída mostra `gold restante: 100`. `takeGold` chegou a ser chamada alguma vez? Como você confirmaria isso sem debugger?',
        'Leia a tabela de nomes entrada por entrada. Cada nome aponta para o thunk certo?',
        'Corrigido o registro, o ouro passa a diminuir, mas `TakeGold(30)` ainda imprime 0. O valor que `takeGold` devolve vai para onde?',
      ],
      solution: {
        code: code`
          #include <iostream>
          #include <string>
          #include <unordered_map>
          #include <utility>
          #include <vector>

          struct Chest {
              int gold = 100;
              bool locked = true;

              bool unlock(int keyId) {
                  if (keyId == 7) locked = false;
                  return !locked;
              }
              int takeGold(int amount) {
                  if (locked) return 0;
                  const int taken = amount < gold ? amount : gold;
                  gold -= taken;
                  return taken;
              }
          };

          // O "frame" de uma chamada: argumentos na ida, resultado na volta.
          // Um formato único é o que permite a todos os thunks terem a mesma assinatura.
          struct Frame {
              std::vector<int> args;
              int result = 0;
          };

          // Toda função exposta é alcançada por um thunk com ESTA assinatura.
          using Thunk = void (*)(Chest&, Frame&);

          void execUnlock(Chest& chest, Frame& frame) {
              // Desempacota o argumento, chama a função e converte o bool para int no frame.
              frame.result = chest.unlock(frame.args.at(0));
          }

          void execTakeGold(Chest& chest, Frame& frame) {
              // Sem gravar o retorno, o chamador veria o zero inicial do frame.
              frame.result = chest.takeGold(frame.args.at(0));
          }

          const std::unordered_map<std::string, Thunk>& chestFunctions() {
              // static: a tabela é construída uma vez e reutilizada nas próximas chamadas.
              static const std::unordered_map<std::string, Thunk> table = {
                  {"Unlock", execUnlock},
                  // O nome precisa apontar para o thunk da própria função. Como todos têm o mesmo
                  // tipo, o compilador não detecta uma troca.
                  {"TakeGold", execTakeGold},
              };
              return table;
          }

          // A "VM": monta o frame, chama pelo nome, devolve o resultado.
          int call(Chest& chest, const std::string& name, std::vector<int> args) {
              // std::move deixa o vector do frame assumir a memória de args em vez de
              // copiar os elementos; por isso args não é mais lido depois desta linha.
              Frame frame{std::move(args), 0};
              // Busca pelo nome e chamada indireta: este é o custo da travessia.
              chestFunctions().at(name)(chest, frame);
              // O resultado é lido do frame depois da execução.
              return frame.result;
          }

          int main() {
              Chest chest;
              std::cout << "TakeGold(30) trancado: " << call(chest, "TakeGold", {30}) << '\n';
              std::cout << "Unlock(3): " << call(chest, "Unlock", {3}) << '\n';
              std::cout << "Unlock(7): " << call(chest, "Unlock", {7}) << '\n';
              std::cout << "TakeGold(30): " << call(chest, "TakeGold", {30}) << '\n';
              std::cout << "TakeGold(500): " << call(chest, "TakeGold", {500}) << '\n';
              std::cout << "gold restante: " << chest.gold << '\n';
          }
        `,
        explanation:
          'Os dois defeitos estavam na cola, e o compilador não tinha como apontá-los: como todos os thunks têm o mesmo tipo, registrar `"TakeGold"` com o thunk de `Unlock` é perfeitamente válido para ele; e descartar o retorno de uma função também é. É por isso que na Unreal essa camada é **gerada**: uma ferramenta que escreve o registro e os thunks a partir da declaração não comete nenhum dos dois erros. O exercício também mostra de onde vem o custo de uma travessia — montar o frame, procurar pelo nome, copiar argumentos e resultado — mesmo quando a função chamada é trivial.',
        notes: [
          { line: 40, text: 'Defeito 2: o thunk chamava a função e jogava o resultado fora. A VM lia `frame.result` ainda com o valor inicial.' },
          { line: 49, text: 'Defeito 1: o nome `"TakeGold"` estava registrado com o thunk de `Unlock`. O tipo uniforme que permite a tabela existir é o mesmo que impede o compilador de notar a troca.' },
        ],
      },
    },
    {
      id: 'e-review-pickup',
      title: 'Code review: um pickup exposto demais',
      kind: 'review',
      target: 'unreal',
      concepts: ['uproperty-exposure', 'bp-cpp-boundary'],
      prompt:
        'Um colega abriu um pull request com este header. Os designers vão criar vários Blueprints derivados (poção pequena, poção grande, kit médico). Reescreva o header como você pediria na revisão. Para cada mudança, tenha uma frase de justificativa: **quem** precisa do membro e **para quê**. O projeto ainda não tem nenhum Blueprint derivado desta classe, então renomear é seguro.',
      requirements: [
        'Nenhum grafo consegue marcar o pickup como consumido sem passar por `Consume`.',
        'O valor de cura é ajustável por tipo de pickup e legível pelo grafo, mas não gravável em runtime.',
        'O tempo de respawn pode ser ajustado por instância no level.',
        'A referência a outro Actor é conhecida pelo garbage collector.',
        'Som e partículas são decididos pelo Blueprint derivado, em resposta a algo que o C++ anuncia.',
        'Não há função cara exposta como nó pure.',
      ],
      starter: code`
        UCLASS()
        class MYGAME_API AHealthPickup : public AActor
        {
            GENERATED_BODY()

        public:
            UPROPERTY(EditAnywhere, BlueprintReadWrite)
            float HealAmount = 25.0f;

            UPROPERTY(EditAnywhere, BlueprintReadWrite)
            bool bConsumed = false;

            UPROPERTY(EditAnywhere, BlueprintReadWrite)
            float RespawnSeconds = 10.0f;

            AActor* LastCollector = nullptr;

            UFUNCTION(BlueprintCallable)
            void Consume(AActor* Collector);

            UFUNCTION(BlueprintCallable)
            void PlayPickupEffects();

            UFUNCTION(BlueprintPure)
            TArray<AActor*> FindActorsInHealRadius();
        };
      `,
      hints: [
        'Percorra membro por membro com as quatro perguntas da seção “Dois leitores”: a engine precisa conhecer? Aparece em qual painel? O grafo lê? O grafo grava?',
        '`PlayPickupEffects` é uma função que o C++ implementa e o Blueprint chama. A necessidade real é o contrário: quem sabe quando tocar, e quem sabe o que tocar?',
        '`FindActorsInHealRadius` não é `const`, devolve um array e faz uma busca. Releia o que a referência diz sobre funções pure. Algum grafo precisa mesmo dela?',
      ],
      solution: {
        code: code`
          UCLASS(Abstract)
          class MYGAME_API AHealthPickup : public AActor
          {
              GENERATED_BODY()

          public:
              // Única entrada que muda o estado de consumo: a regra fica em C++.
              /** Cura o coletor e marca o pickup como consumido. Sem efeito se já consumido. */
              UFUNCTION(BlueprintCallable, Category = "Pickup")
              void Consume(AActor* Collector);

              // Consulta barata e sem efeitos, adequada a um nó pure.
              UFUNCTION(BlueprintPure, Category = "Pickup")
              bool IsConsumed() const;

          protected:
              // O C++ anuncia o acontecimento; o Blueprint escolhe a apresentação.
              /** Anunciado depois do consumo. Para som, partículas e esconder o mesh. */
              UFUNCTION(BlueprintImplementableEvent, Category = "Pickup")
              void OnConsumed(AActor* Collector);

              // Configurado por tipo e somente leitura no grafo; o editor limita o mínimo.
              UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Pickup",
                        meta = (ClampMin = "0.0"))
              float HealAmount = 25.0f;

              // EditAnywhere permite ajustar uma instância colocada no level.
              UPROPERTY(EditAnywhere, Category = "Pickup", meta = (ClampMin = "0.0"))
              float RespawnSeconds = 10.0f;

          private:
              // Privado e apenas visível: serve para depuração, sem permitir adulteração.
              UPROPERTY(VisibleInstanceOnly, Category = "Pickup|Debug")
              bool bConsumed = false;

              // Com UPROPERTY, o garbage collector conhece esta referência.
              UPROPERTY()
              TObjectPtr<AActor> LastCollector;
          };
        `,
        explanation:
          'A superfície caiu de três nós Set, três funções e um ponteiro invisível para uma ação, uma consulta e um evento. `bConsumed` deixou de ser gravável: o grafo pergunta por `IsConsumed`. `HealAmount` é tuning por tipo (`EditDefaultsOnly`) e somente leitura no grafo. `RespawnSeconds` continua `EditAnywhere`, porque o requisito pede ajuste por instância, mas saiu do Blueprint — nenhum grafo precisa dele. `LastCollector` ganhou `UPROPERTY()` vazio, só para a engine conhecer a referência. `PlayPickupEffects` foi invertida: virou `OnConsumed`, um evento que o C++ dispara e o Blueprint implementa. `FindActorsInHealRadius` foi removida da API: era um nó pure caro, não `const`, que devolvia um array — e ninguém pediu por ela. `Abstract` registra que a classe existe para ser derivada.',
        notes: [
          { line: 10, text: 'O nome foi mantido. Se já existissem Blueprints chamando `Consume`, qualquer renomeação exigiria um Core Redirect.' },
          { line: 20, text: 'O evento recebe o coletor: o grafo pode, por exemplo, tocar o som na posição dele sem precisar de acesso a `LastCollector`.' },
          { line: 28, text: 'Decisão discutível, e é bom que seja discutida na revisão: se todo ajuste de respawn for por tipo, `EditDefaultsOnly` evita valores divergentes espalhados pelos levels.' },
        ],
      },
    },
    {
      id: 'e-native-event',
      title: 'Um baú com dois pontos de extensão',
      kind: 'implement',
      target: 'unreal',
      concepts: ['ufunction-exposure', 'bp-cpp-boundary'],
      prompt:
        'Complete `AChest` para que designers criem baús variados sem tocar em C++. Um baú só pode ser saqueado uma vez. A quantidade de ouro tem uma fórmula padrão (o valor de `BaseGold`), que um Blueprint derivado pode substituir. Quando o saque acontece, o Blueprint é avisado para tocar som e efeitos, e recebe quem saqueou e quanto ouro saiu. Resolva os seis `TODO` escolhendo os specifiers — e escreva o `.cpp`.',
      requirements: [
        '`Loot` é chamável de um grafo e é o único caminho para marcar o baú como saqueado.',
        '`RollGold` tem implementação padrão em C++ e pode ser sobrescrita em Blueprint.',
        '`OnLooted` não tem corpo em C++.',
        '`BaseGold` é ajustável nos padrões do Blueprint e legível, mas não gravável, pelo grafo.',
        '`bLooted` não pode ser alterado por nenhum grafo nem pelo painel; pode ser visto na instância para depuração.',
        'O C++ não confia cegamente no valor devolvido por um override: ouro negativo vira zero.',
      ],
      starter: code`
        // ---------- Chest.h ----------
        #pragma once

        #include "CoreMinimal.h"
        #include "GameFramework/Actor.h"
        #include "Chest.generated.h"

        UCLASS(Abstract)
        class MYGAME_API AChest : public AActor
        {
            GENERATED_BODY()

        public:
            // TODO 1: uma alavanca ou o jogador, em Blueprint, precisa disparar o saque.
            // Declare essa intenção para o sistema de reflexão.

            void Loot(AActor* Looter);

        protected:
            // TODO 2: existe um comportamento nativo, mas um filho pode trocá-lo.
            // Escolha o specifier que expressa isso e declare o que ele exige.

            int32 RollGold() const;

            // TODO 3: o C++ apenas anuncia; quem reage é o Blueprint. Escolha o tipo de
            // evento sem corpo nativo.

            void OnLooted(AActor* Looter, int32 Gold);

            // TODO 4: valor configurado nos padrões da classe e consultável pelo grafo,
            // sem permitir gravação em jogo.

            int32 BaseGold = 50;

        private:
            // TODO 5: estado que muda em jogo. Decida o que o painel mostra e quem tem
            // permissão de alterar.

            bool bLooted = false;
        };

        // ---------- Chest.cpp ----------
        #include "Chest.h"

        void AChest::Loot(AActor* Looter)
        {
            // TODO 6: se o saque já aconteceu, não faça nada.

            // Registre o saque antes de entregar o controle a código externo.

            // Obtenha o ouro pela fórmula (que pode ter sido substituída) e proteja-se
            // de um valor inválido.

            // Anuncie o acontecimento com quem saqueou e quanto saiu.

        }
      `,
      hints: [
        'Para cada função, responda: quem chama e quem implementa? A tabela da seção sobre `UFUNCTION` dá o specifier.',
        'Um `BlueprintNativeEvent` chamado `RollGold` pede uma segunda declaração no header e uma definição no `.cpp`. Qual é o nome dela? E qual das duas `Loot` deve chamar?',
        'A ordem dentro de `Loot` importa: se o grafo de `OnLooted` chamar `Loot` de novo, o que impede o segundo saque?',
        '`FMath::Max(0, valor)` devolve o maior dos dois.',
      ],
      solution: {
        code: code`
          // ---------- Chest.h ----------
          #pragma once

          #include "CoreMinimal.h"
          #include "GameFramework/Actor.h"
          #include "Chest.generated.h"

          UCLASS(Abstract)
          class MYGAME_API AChest : public AActor
          {
              GENERATED_BODY()

          public:
              // Callable: tem efeito, então aparece como nó com pino de execução.
              /** Saqueia o baú. Sem efeito se já tiver sido saqueado. */
              UFUNCTION(BlueprintCallable, Category = "Chest")
              void Loot(AActor* Looter);

              // Expõe a consulta sem expor a variável para escrita.
              UFUNCTION(BlueprintPure, Category = "Chest")
              bool IsLooted() const;

          protected:
              // BlueprintNativeEvent: um override em Blueprint substitui a versão nativa.
              /** Quanto ouro este baú entrega. Padrão: BaseGold. */
              UFUNCTION(BlueprintNativeEvent, Category = "Chest")
              int32 RollGold() const;
              // É aqui que mora o comportamento padrão em C++.
              virtual int32 RollGold_Implementation() const;

              // Sem corpo nativo: a engine gera a chamada para o grafo.
              /** Chamado uma única vez, depois do saque. Para som e efeitos. */
              UFUNCTION(BlueprintImplementableEvent, Category = "Chest")
              void OnLooted(AActor* Looter, int32 Gold);

              // EditDefaultsOnly para ajuste por tipo; BlueprintReadOnly impede gravação.
              UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Chest",
                        meta = (ClampMin = "0"))
              int32 BaseGold = 50;

          private:
              // Visível na instância para depurar, sem edição por painel ou grafo.
              UPROPERTY(VisibleInstanceOnly, Category = "Chest|Debug")
              bool bLooted = false;
          };

          // ---------- Chest.cpp ----------
          #include "Chest.h"

          void AChest::Loot(AActor* Looter)
          {
              // Garante que o saque aconteça uma única vez.
              if (bLooted)
              {
                  return;
              }

              // Marcado antes de chamar Blueprint: uma reentrada em Loot já encontra o estado
              // consistente.
              bLooted = true;

              // O valor de um override é tratado como entrada externa; negativo vira zero.
              const int32 Gold = FMath::Max(0, RollGold());
              // Notifica o Blueprint com o mesmo valor que foi validado.
              OnLooted(Looter, Gold);
          }

          bool AChest::IsLooted() const
          {
              // Leitura sem efeitos.
              return bLooted;
          }

          int32 AChest::RollGold_Implementation() const
          {
              // Fórmula padrão quando nenhum filho a substitui.
              return BaseGold;
          }
        `,
        explanation:
          '`Loot` é `BlueprintCallable` porque quem chama é o grafo e quem implementa é o C++. `RollGold` é `BlueprintNativeEvent`: há um padrão nativo em `RollGold_Implementation` e um override opcional. `OnLooted` é `BlueprintImplementableEvent`: só o Blueprint sabe o que tocar. Dentro de `Loot`, três decisões protegem a classe de quem a estende: `bLooted` muda **antes** de qualquer código de Blueprint rodar, de modo que uma reentrada cai no `return`; o C++ chama `RollGold`, nunca a `_Implementation`, para respeitar o override; e o valor devolvido passa por `FMath::Max`, porque um override é código escrito por outra pessoa. Entregar o ouro ao inventário de quem saqueou fica para quando o inventário existir — o contrato já carrega a informação necessária.',
        notes: [
          { line: 20, text: '`IsLooted` não estava nos TODOs, mas é o que permite manter `bLooted` fora do grafo: uma consulta pure no lugar de uma variável exposta.' },
          { line: 29, text: 'Declarada como `virtual` para que uma subclasse C++ também possa mudar a fórmula. Comportamento observado: se você omitir esta declaração, o UHT a inclui no código gerado; declará-la deixa a assinatura visível para quem lê o header.' },
          { line: 60, text: 'O estado fica consistente antes de a execução sair do código nativo.' },
          { line: 63, text: 'O ponto em que o controle vai para o Blueprint e volta. Tudo que vem de lá é tratado como entrada externa.' },
        ],
      },
    },
  ],

  /* ==================================================================== */
  unrealTasks: [
    {
      id: 't-door-native',
      title: 'Implementar ADoor e conferir cada specifier no editor',
      goal: 'Ver, no editor real, que cada specifier do header produz exatamente o efeito previsto pelo modelo — e encontrar os pontos em que a sua previsão errou.',
      steps: [
        'No projeto da slice, crie a classe `Door` (base **Actor**) e escreva `Door.h` e `Door.cpp` como na seção “ADoor completa”. Troque `MYGAME_API` pela macro do seu módulo.',
        '**Antes de compilar**, preencha uma tabela em papel: para cada uma das seis propriedades, o que você espera ver em Class Defaults, no Details de uma instância e no menu do grafo.',
        'Feche o editor, compile pela IDE e abra o projeto. Tente arrastar `Door` do Content Browser para o level: o que o specifier `Abstract` faz?',
        'Crie um Blueprint com `Door` como classe pai, chamado `BP_Door_Vault`. Atribua um Static Mesh qualquer ao component `DoorMesh`.',
        'Abra **Class Defaults** e confira a tabela. Tente digitar `400` em `Open Angle`.',
        'Coloque duas instâncias de `BP_Door_Vault` no level, selecione uma e confira a tabela de novo no painel Details.',
        'No grafo de eventos, clique com o botão direito e procure por `Open`, `Is Open`, `Set Locked`, `Open Angle`, `Is Locked` e `Last Opener`. Anote quais existem e que forma cada nó tem.',
      ],
      evidence: [
        'Minha tabela de previsões, com as divergências marcadas e explicadas.',
        '`Open Angle` aparece em Class Defaults e não no Details da instância; `Starts Locked` é o contrário.',
        '`Is Open` aparece como nó sem pinos de execução; `Open` e `Set Locked` têm pinos de execução.',
        'Não existe nó Get nem Set para `bIsOpen`, `bIsLocked` ou `LastOpener`.',
        'O campo `Open Angle` não aceitou 400.',
      ],
    },
    {
      id: 't-door-events',
      title: 'Implementar o evento e sobrescrever a regra em Blueprint',
      goal: 'Exercitar os dois sentidos da travessia e confirmar qual corpo roda em cada situação.',
      steps: [
        'Em `BP_Door_Vault`, adicione o evento `On Opened` ao grafo e ligue-o a `Set Relative Rotation` em `Door Mesh`, usando `Open Angle` no Yaw de um `Make Rotator` — como na figura da aula. Acrescente um `Print String` com o texto “aberta”.',
        'No evento `BeginPlay` do próprio Blueprint, use um `Delay` de 2 segundos seguido de uma chamada a `Open`, passando `self` como `Opener`. Rode o jogo.',
        'Selecione uma das instâncias no level, marque `Starts Locked` e rode de novo. Qual porta abre?',
        'Em C++, ponha um breakpoint em `ADoor::CanOpen_Implementation` e rode pelo debugger. Observe o call stack quando ele parar.',
        'No painel **My Blueprint**, em Functions, use **Override** para sobrescrever `Can Open` e faça-a devolver sempre `true`. Rode pelo debugger outra vez.',
        'Dentro do override, chame a versão do pai (clique direito no nó de entrada → **Add Call to Parent Function**) e devolva o resultado dela. Rode mais uma vez.',
      ],
      evidence: [
        'Sem override, a porta destrancada abre e a trancada não; o breakpoint em `CanOpen_Implementation` é atingido.',
        'Com o override que devolve `true`, as duas portas abrem e o breakpoint **não** é atingido.',
        'Com a chamada ao pai, o breakpoint volta a ser atingido — e o call stack mostra quadros da engine entre o grafo e a minha função.',
        'Sei dizer por que `OnOpened` é um evento e `CanOpen` aparece como função sobrescrevível (uma tem valor de retorno).',
      ],
    },
    {
      id: 't-generated-code',
      title: 'Ler o código que o UHT escreveu para a porta',
      goal: 'Substituir “comportamento observado” por algo que você mesmo viu: onde estão o registro, o thunk e o corpo dos eventos.',
      steps: [
        'Em `Intermediate/Build/`, localize `Door.generated.h` e `Door.gen.cpp` (a busca de arquivos da IDE é o caminho mais rápido).',
        'Em `Door.generated.h`, procure por `Open`. Que declaração o UHT injeta na sua classe para essa função? Qual é o nome dela?',
        'Em `Door.gen.cpp`, procure por `OpenAngle`. Encontre o trecho que descreve a propriedade: onde aparecem o nome, a posição do membro na classe e os metadados (`ClampMin`, `Category`)?',
        'Ainda em `Door.gen.cpp`, encontre a definição de `ADoor::OnOpened` e a de `ADoor::CanOpen`. Compare as duas: o que a segunda faz que a primeira não faz?',
        'Encontre a função que contém a chamada a `ADoor::Open` com argumentos lidos de um frame. Esse é o thunk.',
        'Remova temporariamente o `UPROPERTY()` de `LastOpener`, compile e procure por `LastOpener` no `.gen.cpp`. Restaure a macro em seguida.',
      ],
      evidence: [
        'Anotei o nome do thunk de `Open` e a linha em que ele chama a minha função.',
        'Localizei o corpo gerado de `OnOpened` e sei apontar a linha em que ele pede à engine que execute a função pelo nome.',
        'Vi que os metadados de `OpenAngle` estão dentro de um bloco condicional de editor.',
        'Sem a macro, `LastOpener` não aparece em nenhum lugar do código gerado.',
      ],
    },
    {
      id: 't-rename-redirect',
      title: 'Quebrar um Blueprint de propósito, e consertar',
      optional: true,
      goal: 'Sentir o custo de renomear um membro exposto e praticar o conserto antes de precisar dele em um projeto de verdade.',
      steps: [
        'Com `BP_Door_Vault` funcionando e com `Open Angle` = 45 nos defaults, faça um commit (ou uma cópia do projeto).',
        'Em C++, renomeie `OpenAngle` para `MaxOpenAngle` e `Open` para `TryOpen`. Compile. O compilador reclamou de alguma coisa?',
        'Abra `BP_Door_Vault` **sem salvar**. Olhe o valor em Class Defaults e os nós do grafo. Leia as mensagens do Output Log.',
        'Feche o editor sem salvar. Adicione a `Config/DefaultEngine.ini` a seção `[CoreRedirects]` com um `PropertyRedirects` e um `FunctionRedirects`, como na aula.',
        'Abra o projeto de novo e confira o Blueprint.',
      ],
      evidence: [
        'Sem redirect: o valor voltou a 90 e o nó da função ficou inválido, embora o C++ compilasse sem erros.',
        'Com os redirects: o valor 45 e o nó foram preservados.',
        'Sei explicar por que os nomes no `.ini` não têm o prefixo `A`.',
      ],
    },
  ],

  /* ==================================================================== */
  challenges: [
    {
      id: 'ch-interaction-api',
      open: true,
      title: 'Projetar a API nativa de um sistema de interação',
      text: 'O time de design quer criar, sem pedir código novo, portas, baús, alavancas e placas legíveis com que o jogador interage ao apertar um botão. Projete a base nativa: uma classe `AInteractable` (ou um Actor Component — a escolha é sua e precisa ser defendida) com os dados, as funções e os eventos que os Blueprints derivados vão usar. Implemente-a, crie três Blueprints derivados bem diferentes entre si e escreva uma página de documentação para designers. Para **cada** membro exposto, registre: quem precisa dele, por que aquele specifier e não o vizinho, e o que você faria se precisasse renomeá-lo daqui a seis meses. Para cada membro **não** exposto, registre por que não. Peça a alguém que construa um quarto interagível usando apenas a sua documentação e anote onde a pessoa travou — é ali que a sua fronteira está errada.',
    },
    {
      id: 'ch-mini-details',
      title: 'Um painel Details em C++ padrão',
      text: 'Estenda a mini-reflexão da aula, em um único arquivo C++ padrão, até ter: propriedades de dois tipos (`int` e `float`), cada uma com um par de limites opcional (o seu `ClampMin`/`ClampMax`); uma função `set(objeto, nome, valor)` que aplica os limites e recusa nomes desconhecidos; e uma função `dump(objeto)` que imprime `nome = valor` para todas as propriedades, em ordem estável — o seu “painel Details” e, ao mesmo tempo, o seu serializador. Em seguida responda por escrito: o que mudaria no seu código para acrescentar uma segunda classe? E uma classe derivada? É nesse ponto que escrever o registro à mão deixa de ser viável.',
    },
    {
      id: 'ch-audit-template',
      title: 'Auditar a fronteira de uma classe que você não escreveu',
      text: 'Abra a classe de personagem de um template C++ da Unreal (Third Person, por exemplo). Liste todos os `UPROPERTY` e `UFUNCTION` do header e classifique cada um: tuning, configuração por instância, estado, component, ação, consulta ou evento. Para três deles, argumente se o specifier escolhido é o que você escolheria — e teste a sua hipótese mudando-o e observando o que acontece no Blueprint derivado do template.',
    },
  ],

  /* ==================================================================== */
  mastery: [
    {
      id: 'm-design-chest-api',
      kind: 'open',
      skill: 'design',
      concepts: ['bp-cpp-boundary', 'ufunction-exposure', 'uproperty-exposure'],
      prompt:
        'Você vai escrever a classe base nativa de um **mercador**: o jogador fala com ele, vê uma lista de itens com preço e compra o que puder pagar. Designers criarão mercadores diferentes (ferreiro, alquimista, contrabandista que cobra mais caro de noite). Sem escrever o código inteiro, liste os membros que a classe expõe — propriedades, funções e eventos —, com o specifier principal de cada um e uma frase de justificativa. Diga também o que você deliberadamente **não** expõe.',
      rubric: [
        'Separa dados de tuning (editáveis nos defaults, somente leitura no grafo) de estado de runtime (não gravável pelo grafo).',
        'A compra passa por uma função nativa que valida (dinheiro suficiente, item disponível) antes de alterar qualquer estado.',
        'Há pelo menos um ponto de extensão com padrão nativo (por exemplo, o cálculo do preço como `BlueprintNativeEvent`) e a justificativa cita quem implementa e quem chama.',
        'Apresentação (falas, sons, abertura da interface) fica em eventos implementados no Blueprint.',
        'Cita ao menos um membro não exposto e o motivo, em termos de invariantes ou de custo de manutenção do contrato.',
        'Não expõe funções caras como nós pure e não oferece nós Set para estado.',
      ],
      modelAnswer:
        'Tuning: `UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) float PriceMultiplier` e a lista de itens à venda (`EditAnywhere`, para variar por instância), ambos somente leitura no grafo. Estado: o estoque atual e o ouro do mercador ficam `private`, com `UPROPERTY()` (precisam ser salvos) e `VisibleInstanceOnly` para depuração; o grafo consulta por `UFUNCTION(BlueprintPure) int32 GetStock(Item) const`. Ação: `UFUNCTION(BlueprintCallable) bool TryBuy(AActor* Buyer, Item)` — única forma de alterar estoque e ouro; valida e devolve se a compra aconteceu. Extensão com padrão: `UFUNCTION(BlueprintNativeEvent) int32 GetPriceFor(const AActor* Buyer, Item) const`, com a fórmula base em `_Implementation`; o contrabandista sobrescreve em Blueprint para cobrar mais à noite, e o C++ valida o resultado (preço nunca negativo). Apresentação: `BlueprintImplementableEvent` `OnPurchaseCompleted(Buyer, Item, Price)` e `OnPurchaseRefused(Buyer, Reason)`. Não exponho: o array interno de estoque (um nó Set permitiria vender o que não existe) nem a função que percorre o inventário do comprador para somar ouro — é uma busca, não deve ser um nó pure, e nenhum designer precisa dela.',
      explanation:
        'A resposta forte não é a que tem mais membros, e sim a que consegue justificar cada um por quem o usa — e que protege as regras (dinheiro, estoque) atrás de funções nativas, deixando variação e apresentação para o Blueprint.',
    },
    {
      id: 'm-review-turret',
      kind: 'lines',
      skill: 'review',
      concepts: ['uproperty-exposure', 'reflection-system'],
      prompt: 'Revise este header de uma torreta. Marque **todas** as linhas com um problema real: uma referência que a engine não conhece, estado gravável de fora, ou uma promessa de pureza que não se sustenta.',
      code: {
        context: 'unreal',
        title: 'Turret.h',
        code: code`
          UCLASS()
          class MYGAME_API ATurret : public AActor
          {
              GENERATED_BODY()

          public:
              UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Turret")
              float FireRate = 2.0f;

              UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Turret")
              TObjectPtr<UStaticMeshComponent> Barrel;

              AActor* CurrentTarget = nullptr;

              UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Turret")
              int32 AmmoRemaining = 30;

              UFUNCTION(BlueprintPure, Category = "Turret")
              AActor* FindBestTarget();

              UFUNCTION(BlueprintCallable, Category = "Turret")
              bool TryFire();
          };
        `,
      },
      correctLines: [13, 15, 18],
      explanation:
        'Linha 13: ponteiro cru para um Actor, sem `UPROPERTY` — a engine não o anula quando o alvo é destruído. Linha 15: munição é estado; com `BlueprintReadWrite` e `EditAnywhere`, qualquer grafo ou painel a altera sem passar por `TryFire`. Linha 18: `FindBestTarget` é uma busca, não é `const`, e como pure será reexecutada a cada conexão; deveria ser `BlueprintCallable`. As linhas 7, 10 e 21 são exposição coerente: tuning somente leitura, component protegido contra troca e uma ação que valida.',
    },
    {
      id: 'm-const-callable',
      kind: 'predict',
      skill: 'trace',
      concepts: ['ufunction-exposure'],
      prompt:
        'Uma classe declara `UFUNCTION(BlueprintCallable, Category = "Stats") float GetHealthPercent() const;`. O nó correspondente no grafo tem pinos de execução? Responda `sim` ou `não`.',
      accept: ['não', 'nao', 'Não', 'Nao', 'NÃO', 'NAO', 'n'],
      placeholder: 'sim ou não',
      explanation:
        'Segundo a referência de function specifiers, funções marcadas `const` são expostas como pure por padrão, mesmo declaradas com `BlueprintCallable`. Para manter os pinos de execução, seria preciso `BlueprintPure = false`.',
    },
    {
      id: 'm-debug-silent-event',
      kind: 'choice',
      skill: 'debug',
      concepts: ['ufunction-exposure'],
      prompt:
        'Uma designer sobrescreveu `CanPickUp` em `BP_Key_Gold` para exigir um nível mínimo, mas o jogador de nível baixo continua pegando a chave. O C++ da base tem `if (CanPickUp_Implementation(Collector)) { ... }`. Qual é o diagnóstico?',
      options: [
        {
          text: 'O C++ chama a implementação nativa diretamente; a consulta ao Blueprint está no corpo gerado de `CanPickUp`, que nunca é executado.',
          correct: true,
          why: 'Trocar a chamada por `CanPickUp(Collector)` faz o despacho passar pelo código que verifica o override.',
        },
        { text: 'Faltou marcar `CanPickUp_Implementation` com `UFUNCTION`.', why: 'A `_Implementation` não leva macro; ela é uma função C++ comum, chamada pelo código gerado.' },
        { text: 'Um `BlueprintNativeEvent` não pode ser sobrescrito em Blueprint; seria preciso um `BlueprintImplementableEvent`.', why: 'Ser sobrescrito em Blueprint é exatamente o propósito do NativeEvent.' },
        { text: 'O Blueprint precisa ser recompilado depois de cada build de C++.', why: 'Mesmo recompilado, o override não seria consultado por uma chamada direta à `_Implementation`.' },
      ],
      explanation:
        'É o erro mais comum com NativeEvents porque compila, roda e funciona enquanto ninguém sobrescreve. A regra: fora de um override em C++ que chama `Super`, o código nunca cita `_Implementation`.',
    },
    {
      id: 'm-order-safe-rename',
      kind: 'order',
      skill: 'investigate',
      concepts: ['reflection-system', 'bp-cpp-boundary'],
      prompt: 'Você precisa renomear `HealAmount` para `HealPerUse` em uma classe usada por trinta Blueprints. Ordene os passos de um procedimento que não perde dados.',
      items: [
        'Levantar quais assets usam a classe e quais alteraram o valor ou leem a propriedade em grafos.',
        'Renomear o membro em C++ e acrescentar o `PropertyRedirects` correspondente em `DefaultEngine.ini`, no mesmo commit.',
        'Compilar e abrir uma amostra dos assets levantados, conferindo valores e nós.',
        'Abrir e salvar novamente os assets afetados, para que passem a guardar o nome novo.',
        'Só então avaliar a remoção do redirect, com o time, depois que todos tiverem os assets atualizados.',
      ],
      explanation:
        'O redirect precisa existir **antes** de qualquer asset ser carregado e salvo com o código novo; do contrário, o valor é descartado na carga e a perda é gravada no salvamento. Levantar o uso primeiro é o que transforma “espero que nada quebre” em um teste.',
    },
    {
      id: 'm-raw-pointer-effects',
      kind: 'multi',
      skill: 'explain',
      concepts: ['reflection-system', 'uproperty-exposure'],
      prompt: 'Uma classe guarda `AActor* Owner2 = nullptr;` sem nenhuma macro. Marque as afirmações corretas.',
      options: [
        { text: 'Se o Actor apontado for destruído, o ponteiro continua com o endereço antigo.', correct: true, why: 'A engine só anula referências que conhece.' },
        { text: 'O valor não é salvo com o objeto.', correct: true, why: 'Só propriedades refletidas são serializadas.' },
        { text: 'A referência não conta para manter o objeto apontado vivo.', correct: true, why: 'Para o garbage collector, esse ponteiro não existe.' },
        { text: 'O código não compila, porque membros de uma `UCLASS` precisam de `UPROPERTY`.', why: 'Membros C++ comuns são permitidos; apenas ficam fora da reflexão.' },
        { text: 'Basta declarar o membro como `public` para o editor mostrá-lo.', why: 'Acesso C++ não tem relação com o registro.' },
      ],
      explanation:
        'Os três efeitos verdadeiros vêm da mesma causa: o membro não está na descrição da classe. `UPROPERTY()` sem specifiers resolve os três sem expor nada.',
    },
    {
      id: 'm-explain-cost',
      kind: 'open',
      skill: 'explain',
      concepts: ['bp-cpp-boundary', 'ufunction-exposure'],
      prompt:
        'Uma designer montou, no `Tick` de um Blueprint de spawner, um laço que percorre todos os inimigos vivos (algumas centenas), calcula a distância de cada um até o jogador com nós de matemática e chama uma função C++ `SetAlertLevel` em cada um. O jogo engasga. Ela pergunta: “é porque Blueprint é lento?”. Responda como você responderia a ela: de onde vem o custo neste grafo, o que você mediria antes de mudar qualquer coisa, e que mudança proporia — incluindo o que continuaria no Blueprint.',
      rubric: [
        'Explica o custo pelo mecanismo: nós interpretados um a um e uma travessia para C++ por inimigo, multiplicados pelo número de inimigos e pela frequência do Tick.',
        'Não cita um fator numérico genérico de “Blueprint × C++”.',
        'Propõe medir antes (Unreal Insights ou equivalente) e diz o que observar: tempo do Tick desse Blueprint, número de iterações.',
        'Propõe reduzir a frequência (timer no lugar de Tick) e/ou mover o laço para uma única função nativa chamada uma vez.',
        'Mantém no Blueprint o que é decisão de design: os limiares de distância, o intervalo, a reação ao alerta.',
      ],
      modelAnswer:
        'Não é “Blueprint ser lento” em geral: é este grafo executar muitos nós muitas vezes. Cada nó do laço é interpretado pela VM, e cada `SetAlertLevel` atravessa do grafo para o C++ por um thunk — com algumas centenas de inimigos, isso acontece centenas de vezes por frame, sessenta vezes por segundo. Antes de mexer, eu abriria o Unreal Insights e confirmaria que o tempo está mesmo no Tick desse Blueprint, e quanto. Depois, duas mudanças, da mais barata para a mais cara. Primeiro, trocar o Tick por um timer: o nível de alerta não precisa mudar a cada frame; algumas vezes por segundo bastam, e isso sozinho pode resolver. Segundo, se ainda pesar, eu escreveria uma função nativa `UpdateAlertLevels(float NearRadius, float FarRadius)` que faz o laço e a matemática em C++; o seu grafo passaria a chamar um nó só. Os raios, o intervalo do timer e o que cada inimigo faz ao mudar de alerta continuam no Blueprint, com você — são decisões de design, não de engenharia.',
      explanation:
        'A resposta precisa ligar o sintoma ao mecanismo (custo por nó e por travessia, vezes iterações, vezes frequência), pôr a medição antes da solução e preservar a autonomia de quem faz design.',
    },
    {
      id: 'm-clamp-runtime',
      kind: 'choice',
      skill: 'debug',
      concepts: ['uproperty-exposure'],
      prompt:
        '`Charges` é declarada com `UPROPERTY(EditAnywhere, BlueprintReadWrite, meta = (ClampMin = "0", ClampMax = "5"))`. Um tester encontra um item com 12 cargas durante o jogo. Qual é a explicação mais provável, e a correção adequada?',
      options: [
        {
          text: 'Um grafo ou o C++ gravou o valor diretamente; os metadados limitam apenas o que se digita no painel. Corrigir tornando a propriedade somente leitura no grafo e concentrando a escrita em uma função que faz o clamp.',
          correct: true,
          why: 'Metadados existem só no editor. A regra de jogo precisa estar em código executado em runtime.',
        },
        { text: 'O UHT ignorou os metadados porque os valores estão entre aspas. Corrigir removendo as aspas.', why: 'Valores de metadados são escritos como strings; as aspas são a forma documentada.' },
        { text: 'O asset está corrompido. Corrigir apagando e recriando o Blueprint.', why: 'Nada indica corrupção; o comportamento decorre do que `ClampMax` faz e do que não faz.' },
        { text: '`ClampMax` só funciona com `float`. Corrigir trocando o tipo.', why: 'A referência descreve `ClampMin`/`ClampMax` para propriedades `float` e inteiras.' },
      ],
      explanation:
        'A documentação descreve `ClampMax` como o valor máximo que pode ser *digitado* e avisa que metadados só existem no editor. O defeito real é de fronteira: um estado com regra (0 a 5) foi exposto para escrita direta.',
    },
    {
      id: 'm-investigate-linker',
      kind: 'open',
      skill: 'investigate',
      concepts: ['ufunction-exposure', 'reflection-system'],
      prompt:
        'Depois de transformar `void OnOpened();` em `UFUNCTION(BlueprintImplementableEvent) void OnOpened();`, o build falha no **linker**, que reclama de `ADoor::OnOpened` estar definida em dois object files — um deles gerado a partir de um arquivo cujo nome termina em `.gen.cpp`. Sem tentar correções ao acaso: explique por que existem duas definições, por que o erro aparece no linker e não no compilador, e qual é a correção. Diga também o que você faria se a porta precisasse de um comportamento padrão em C++ para esse evento.',
      rubric: [
        'Identifica que o UHT gera o corpo da função de evento no `.gen.cpp`, e que o `.cpp` do aluno ainda contém a definição antiga.',
        'Explica o erro como violação da One Definition Rule detectada na etapa de linking: cada translation unit compila isoladamente e está correta sozinha.',
        'Corrige removendo a definição escrita à mão.',
        'Para o comportamento padrão, propõe `BlueprintNativeEvent` com a lógica em `OnOpened_Implementation`.',
      ],
      modelAnswer:
        'Com o specifier, o UHT passou a escrever o corpo de `ADoor::OnOpened` no `Door.gen.cpp`: é esse corpo que procura a implementação feita em Blueprint. O meu `Door.cpp` continuou com a definição antiga, de quando a função era C++ comum. Cada arquivo compila sozinho sem problema — são duas translation units, e nenhuma enxerga a outra —, então o compilador não tem o que reclamar. Só o linker, ao juntar os object files, encontra o mesmo símbolo definido duas vezes: é a One Definition Rule da primeira aula. A correção é apagar a minha definição; um `BlueprintImplementableEvent` não tem corpo escrito por mim. Se eu quiser um comportamento padrão em C++, o specifier certo é `BlueprintNativeEvent`: declaro `virtual void OnOpened_Implementation();`, movo o corpo antigo para lá e continuo chamando `OnOpened()` no restante do código.',
      explanation:
        'A questão junta as duas pontas da formação até aqui: o pipeline de build (quem emite o erro e por quê) e a reflexão (quem escreve qual função). Diagnosticar pela etapa, e não pela mensagem, é o hábito que se quer formar.',
    },
  ],

  /* ==================================================================== */
  summary: [
    'Um programa C++ compilado não guarda nomes nem tipos consultáveis. A Unreal constrói essa informação em runtime — o **sistema de reflexão** — com código que o UHT gera a partir das macros do header.',
    'Todo header refletido tem dois leitores. O compilador vê C++ comum; o UHT vê pedidos de registro. Só o que está marcado com `UPROPERTY` ou `UFUNCTION` existe para o editor, para o Blueprint, para a serialização e para o garbage collector.',
    'Refletir não é expor. `UPROPERTY()` vazio já faz o valor ser salvo e a referência ser conhecida pela engine; os specifiers decidem quem mais vê.',
    'Um `UPROPERTY` responde a perguntas independentes: aparece em qual painel (`Edit`/`Visible` × `Anywhere`/`DefaultsOnly`/`InstanceOnly`) e o que o grafo pode fazer (`BlueprintReadOnly`/`BlueprintReadWrite`). Metadados como `ClampMin` valem só no editor.',
    'Um `UFUNCTION` é escolhido por quem chama e quem implementa: `BlueprintCallable` e `BlueprintPure` levam o grafo ao C++; `BlueprintImplementableEvent` e `BlueprintNativeEvent` levam o C++ ao grafo.',
    'Em eventos, a função com o nome original é gerada: ela procura a implementação pelo nome na classe do objeto. Você escreve apenas `_Implementation`, e chama sempre o nome original.',
    'Um Blueprint é uma classe gerada, derivada da sua, cujos grafos viram bytecode executado por uma VM. O custo vem de interpretar nó a nó e de cada travessia — por isso a granularidade da API importa mais que “C++ contra Blueprint”.',
    'Nomes expostos são gravados em assets. Renomear exige Core Redirects; expor pouco mantém o seu código refatorável.',
    'O padrão profissional: base nativa com dados, contratos, regras e lógica pesada; Blueprint derivado com valores, assets, apresentação e variações. A fronteira é uma decisão de engenharia que se justifica membro a membro.',
  ],

  /* ==================================================================== */
  flashcards: [
    {
      id: 'f-reflection',
      front: 'O que é o sistema de reflexão da Unreal, em uma frase?',
      back: 'Uma descrição das classes — propriedades, funções, tipos e specifiers — que existe como dado em runtime, construída por código que o UHT gera a partir das macros do header.',
      concepts: ['reflection-system'],
    },
    {
      id: 'f-two-readers',
      front: 'O que o compilador vê em `UPROPERTY(EditAnywhere)`? E o UHT?',
      back: 'O compilador: nada, a macro expande para vazio. O UHT: um pedido para registrar o membro seguinte com o specifier `EditAnywhere`.',
      concepts: ['reflection-system'],
    },
    {
      id: 'f-bare-uproperty',
      front: 'Quais são os dois efeitos de um `UPROPERTY()` sem specifiers?',
      back: 'O valor passa a ser serializado com o objeto, e — se for uma referência a `UObject` — passa a ser conhecido pelo garbage collector (mantém o objeto vivo e é anulado quando ele é destruído). Nada aparece no editor.',
      concepts: ['uproperty-exposure', 'reflection-system'],
    },
    {
      id: 'f-edit-matrix',
      front: '`EditDefaultsOnly` × `EditInstanceOnly` × `VisibleAnywhere`: onde cada um aparece?',
      back: '`EditDefaultsOnly`: editável só nos padrões da classe (Class Defaults). `EditInstanceOnly`: editável só em instâncias no level. `VisibleAnywhere`: nos dois, somente leitura.',
      concepts: ['uproperty-exposure'],
    },
    {
      id: 'f-bp-axis',
      front: 'O que `BlueprintReadOnly` e `BlueprintReadWrite` acrescentam ao grafo?',
      back: '`ReadOnly`: o nó Get. `ReadWrite`: Get e Set. É um eixo independente dos specifiers `Edit`/`Visible`.',
      concepts: ['uproperty-exposure'],
    },
    {
      id: 'f-callable-pure',
      front: 'Qual é a diferença visível e a diferença de execução entre um nó callable e um nó pure?',
      back: 'Callable tem pinos de execução e roda quando a execução passa por ele. Pure não tem; é avaliado quando outro nó precisa do valor, uma vez por conexão, sem guardar o resultado.',
      concepts: ['ufunction-exposure'],
    },
    {
      id: 'f-events',
      front: '`BlueprintImplementableEvent` × `BlueprintNativeEvent`: quem escreve o quê?',
      back: 'ImplementableEvent: você só declara; o Blueprint pode implementar; sem implementação, a chamada não faz nada. NativeEvent: você escreve `Nome_Implementation` como padrão; o Blueprint pode sobrescrever. Nos dois, o corpo de `Nome` é gerado.',
      concepts: ['ufunction-exposure'],
    },
    {
      id: 'f-thunk',
      front: 'O que é um thunk, no contexto de `UFUNCTION`?',
      back: 'Uma função gerada, de assinatura uniforme, que lê os argumentos do frame da VM, chama a sua função C++ com os tipos certos e devolve o resultado. É a cola entre “chamar pelo nome” e uma chamada nativa.',
      concepts: ['ufunction-exposure', 'reflection-system'],
    },
    {
      id: 'f-blueprint-class',
      front: 'O que um Blueprint de classe é, do ponto de vista da engine?',
      back: 'Um asset que, compilado, gera uma classe derivada da classe pai (que pode ser nativa), com descrição própria na reflexão e funções cujo corpo é bytecode executado pela VM.',
      concepts: ['bp-cpp-boundary'],
    },
    {
      id: 'f-cost-origin',
      front: 'De onde vem o custo de execução de um grafo de Blueprint?',
      back: 'Interpretação de bytecode nó a nó, cópia de parâmetros para o frame da VM, travessias (thunk na ida, busca por nome na volta) e ausência de otimização entre nós. Cresce com nós executados × frequência.',
      concepts: ['bp-cpp-boundary'],
    },
    {
      id: 'f-redirect',
      front: 'Por que renomear um `UFUNCTION` exposto pode quebrar Blueprints mesmo compilando sem erros? Qual é a ferramenta?',
      back: 'Assets guardam o nome da função, e o compilador não lê assets. Core Redirects (`[CoreRedirects]` em `DefaultEngine.ini`) mapeiam o nome antigo para o novo ao carregar.',
      concepts: ['reflection-system', 'bp-cpp-boundary'],
    },
    {
      id: 'f-boundary',
      front: 'No padrão “base nativa + Blueprint derivado”, o que fica de cada lado?',
      back: 'Nativo: quais dados existem, contratos (funções e eventos), regras e invariantes, lógica pesada. Blueprint: valores, assets, apresentação, sequenciamento leve e variações.',
      concepts: ['bp-cpp-boundary'],
    },
  ],

  /* ==================================================================== */
  glossary: [
    {
      id: 'reflection',
      term: 'reflection',
      pt: 'reflexão',
      definition:
        'Capacidade de um programa consultar, em runtime, a descrição dos próprios tipos: quais classes existem, que propriedades e funções têm, com que nomes e tipos. C++ não oferece isso; a Unreal constrói a sua versão com código gerado pelo [[uht]] a partir das macros do header.',
      usage: 'The editor finds the property through reflection, not by reading your header.',
      aliases: ['reflection system', 'sistema de reflexão', 'property system'],
      see: ['uclass', 'uproperty', 'ufunction', 'uht'],
    },
    {
      id: 'uclass',
      term: 'UCLASS',
      definition:
        'Macro que marca uma classe derivada de `UObject` para o sistema de reflexão. Em runtime, cada classe marcada é descrita por um objeto `UClass`, que lista suas propriedades e funções registradas. Aceita class specifiers como [[blueprintable|Blueprintable]] e `Abstract`.',
      usage: 'Mark the class with UCLASS(Abstract) so designers can only place its Blueprint subclasses.',
      see: ['generated-body', 'reflection', 'blueprintable', 'blueprint-type'],
    },
    {
      id: 'uproperty',
      term: 'UPROPERTY',
      definition:
        'Macro que registra um membro de dados no sistema de reflexão. Só o registro já torna o valor serializável e a referência visível para o garbage collector; os [[specifier|specifiers]] decidem em que painéis ele aparece e o que o Blueprint pode fazer com ele.',
      usage: 'That pointer needs to be a UPROPERTY, otherwise the GC won’t know about it.',
      see: ['specifier', 'metadata-specifier', 'reflection'],
    },
    {
      id: 'ufunction',
      term: 'UFUNCTION',
      definition:
        'Macro que registra uma função-membro no sistema de reflexão, permitindo que seja encontrada e chamada pelo nome. Os specifiers definem o sentido da travessia: do Blueprint para o C++ ([[blueprint-callable|BlueprintCallable]], [[blueprint-pure|BlueprintPure]]) ou do C++ para o Blueprint (eventos).',
      usage: 'Wrap the state change in a UFUNCTION instead of exposing the variable.',
      see: ['thunk', 'blueprint-callable', 'blueprint-pure', 'blueprint-implementable-event', 'blueprint-native-event'],
    },
    {
      id: 'generated-body',
      term: 'GENERATED_BODY()',
      definition:
        'Macro, obrigatória em toda `UCLASS` e `USTRUCT`, que marca o ponto da classe onde entram as declarações escritas pelo [[uht]]. Não recebe argumentos. O texto que ela expande vem do arquivo `.generated.h`, que por isso precisa ser o último include do header.',
      usage: 'The build fails because GENERATED_BODY() is missing from the struct.',
      see: ['uclass', 'uht'],
    },
    {
      id: 'specifier',
      term: 'specifier',
      pt: 'especificador',
      definition:
        'Palavra-chave escrita entre os parênteses de `UCLASS`, `UPROPERTY` ou `UFUNCTION` que instrui o UHT sobre como registrar o item: `EditAnywhere`, `BlueprintReadOnly`, `Category = "Door"`. É um vocabulário fechado, não uma expressão C++; o compilador nunca o vê.',
      usage: 'Which property specifier did you use? It only shows up on instances.',
      aliases: ['property specifier', 'function specifier', 'class specifier'],
      see: ['metadata-specifier', 'uproperty', 'ufunction'],
    },
    {
      id: 'metadata-specifier',
      term: 'metadata specifier',
      pt: 'especificador de metadados',
      definition:
        'Specifier escrito dentro de `meta = (...)`, como `ClampMin`, `ClampMax` ou `DisplayName`. Controla a apresentação e o comportamento no editor. Segundo a documentação, metadados só existem no editor, e lógica de jogo não deve depender deles.',
      usage: 'ClampMin is just metadata — it won’t stop code from writing a negative value.',
      aliases: ['meta', 'metadata'],
      see: ['specifier'],
    },
    {
      id: 'blueprint-callable',
      term: 'BlueprintCallable',
      definition:
        'Function specifier que permite executar a função em um grafo de Blueprint. O nó tem [[exec-pin|pinos de execução]], porque a chamada é um passo na sequência. Se a função for `const`, vira um nó pure por padrão.',
      usage: 'Make it BlueprintCallable so the lever Blueprint can open the door.',
      see: ['blueprint-pure', 'ufunction', 'exec-pin'],
    },
    {
      id: 'blueprint-pure',
      term: 'BlueprintPure',
      definition:
        'Function specifier que declara que a função não altera o objeto dono. O nó não tem pinos de execução e é avaliado quando outro nó precisa do valor — uma vez por conexão, sem guardar o resultado. Adequado para consultas baratas.',
      usage: 'This getter should be pure; a pure node that runs a search is a performance trap.',
      aliases: ['pure node', 'nó pure'],
      see: ['blueprint-callable', 'data-pin'],
    },
    {
      id: 'blueprint-implementable-event',
      term: 'BlueprintImplementableEvent',
      definition:
        'Function specifier para uma função que o C++ declara e chama, mas cuja implementação fica em um grafo de Blueprint. Não tem corpo escrito em C++: o corpo é gerado e procura a implementação pelo nome. Sem implementação, a chamada não faz nada.',
      usage: 'OnOpened is a BlueprintImplementableEvent — designers hook the sound and VFX there.',
      see: ['blueprint-native-event', 'ufunction'],
    },
    {
      id: 'blueprint-native-event',
      term: 'BlueprintNativeEvent',
      definition:
        'Function specifier para uma função com implementação padrão em C++ que um Blueprint pode sobrescrever. A lógica nativa é escrita em uma função de mesmo nome com o sufixo `_Implementation`; o código gerado a chama quando não há override em Blueprint.',
      usage: 'Expose the price calculation as a BlueprintNativeEvent so design can override it per vendor.',
      aliases: ['_Implementation'],
      see: ['blueprint-implementable-event', 'ufunction'],
    },
    {
      id: 'blueprint-vm',
      term: 'Blueprint VM',
      pt: 'máquina virtual do Blueprint',
      definition:
        'O interpretador que executa o bytecode gerado pela compilação de grafos de Blueprint. Lê instrução por instrução em runtime, em contraste com o C++, que é compilado para código de máquina. É a origem do custo por nó executado.',
      usage: 'The loop runs in the Blueprint VM, so every iteration pays the per-node overhead.',
      aliases: ['Blueprint virtual machine', 'bytecode'],
      see: ['blueprint-class', 'thunk'],
    },
    {
      id: 'blueprint-class',
      term: 'Blueprint class',
      pt: 'classe de Blueprint',
      definition:
        'Asset que define uma classe por meio de grafos e valores padrão. Compilado, gera uma classe derivada da classe pai — que pode ser uma classe C++ — com descrição própria no sistema de reflexão. Seus Class Defaults são o CDO dessa classe gerada.',
      usage: 'BP_Door_Vault is a Blueprint class whose parent is the native ADoor.',
      aliases: ['Blueprint subclass', 'Blueprint derivado'],
      see: ['blueprintable', 'blueprint-vm'],
    },
    {
      id: 'exec-pin',
      term: 'exec pin',
      pt: 'pino de execução',
      definition:
        'Pino branco de um nó de Blueprint que carrega o fluxo de execução. Os fios entre pinos de execução determinam a ordem em que os nós rodam. Nós pure não os têm.',
      usage: 'A const function shows up without exec pins.',
      aliases: ['execution pin', 'exec wire'],
      see: ['data-pin', 'blueprint-callable'],
    },
    {
      id: 'data-pin',
      term: 'data pin',
      pt: 'pino de dados',
      definition:
        'Pino colorido de um nó de Blueprint que carrega um valor de um tipo (a cor indica o tipo). Um pino de entrada é resolvido quando o nó executa, avaliando o que estiver ligado a ele — inclusive nós pure.',
      usage: 'Drag off the data pin and promote it to a variable so the pure node only runs once.',
      see: ['exec-pin', 'blueprint-pure'],
    },
    {
      id: 'blueprintable',
      term: 'Blueprintable',
      definition:
        'Class specifier que permite usar a classe como pai de um Blueprint. O padrão é `NotBlueprintable`, mas o specifier é herdado pelas subclasses — por isso classes derivadas de `AActor` já podem ter Blueprints derivados.',
      usage: 'The class isn’t Blueprintable, so it doesn’t show up in the Pick Parent Class dialog.',
      aliases: ['NotBlueprintable'],
      see: ['blueprint-type', 'uclass', 'blueprint-class'],
    },
    {
      id: 'blueprint-type',
      term: 'BlueprintType',
      definition:
        'Class specifier (também usado em `USTRUCT` e `UENUM`) que permite usar o tipo em variáveis e pinos de Blueprint. É independente de [[blueprintable|Blueprintable]]: um responde “posso ter variáveis deste tipo?”, o outro “posso derivar deste tipo?”.',
      usage: 'Add BlueprintType to the struct, otherwise you can’t use it as a pin.',
      see: ['blueprintable', 'uclass'],
    },
    {
      id: 'thunk',
      term: 'thunk',
      definition:
        'Pequena função de adaptação entre duas convenções de chamada. Na Unreal, o UHT gera um thunk para cada `UFUNCTION` chamável pelo Blueprint: ele lê os argumentos do frame da VM, chama a função C++ com os tipos corretos e devolve o resultado. Todos os thunks têm a mesma assinatura, o que permite guardá-los em uma tabela indexada pelo nome da função.',
      usage: 'Every Blueprint-to-native call goes through a generated thunk.',
      aliases: ['wrapper', 'glue code'],
      see: ['ufunction', 'blueprint-vm'],
    },
  ],

  /* ==================================================================== */
  references: [
    { title: 'Unreal Engine Reflection System', url: epicDocs.reflection, source: 'Epic', note: 'Porta de entrada: objetos, propriedades, structs, funções e metadados.' },
    { title: 'Unreal Engine UProperties', url: epicDocs.properties, source: 'Epic', note: 'Referência completa dos property specifiers, com as incompatibilidades entre `Edit…` e `Visible…`.' },
    { title: 'UFunctions', url: epicDocs.functions, source: 'Epic', note: 'Function specifiers; contém as regras sobre `const`, pure e `_Implementation`.' },
    { title: 'Metadata Specifiers', url: epicDoc('metadata-specifiers-in-unreal-engine'), source: 'Epic', note: 'Onde está o aviso de que metadados só existem no editor.' },
    { title: 'Class Specifiers', url: epicDocs.classSpecifiers, source: 'Epic', note: '`Blueprintable`, `BlueprintType`, `Abstract` e os demais.' },
    { title: 'Objects in Unreal Engine', url: epicDocs.objects, source: 'Epic', note: '`UCLASS`, `GENERATED_BODY` e a regra de que só membros marcados são registrados.' },
    { title: 'Unreal Object Handling', url: epicDocs.objectHandling, source: 'Epic', note: 'O que o registro dá de graça: serialização, garbage collection, integração com o editor.' },
    { title: 'Exposing C++ to Blueprints', url: epicDocs.exposingCppToBlueprints, source: 'Epic', note: 'Dicas para uma API amigável a Blueprint e o fluxo de mover lógica de grafos para C++.' },
    { title: 'Coding in Unreal Engine: Blueprint vs. C++', url: epicDocs.blueprintVsCpp, source: 'Epic', note: 'A comparação oficial: forças de cada lado, desempenho e a recomendação de base em C++.' },
    { title: 'Functions (Blueprints Visual Scripting)', url: epicDoc('functions-in-unreal-engine'), source: 'Epic', note: 'Funções pure e impure do ponto de vista do grafo.' },
    { title: 'Core Redirects', url: epicDoc('core-redirects-in-unreal-engine'), source: 'Epic', note: 'Como renomear classes, propriedades e funções sem perder dados de assets.' },
    { title: 'C++ and Blueprints Example', url: epicDocs.cppAndBlueprintsExample, source: 'Epic', note: 'Exemplo oficial de uma classe C++ estendida em Blueprint.' },
    { title: 'Pointer declaration — pointers to members', url: 'https://en.cppreference.com/w/cpp/language/pointer', source: 'cppreference', note: 'A sintaxe `T C::*` e os operadores `.*` e `->*` usados na mini-reflexão.' },
    { title: 'std::unordered_map', url: 'https://en.cppreference.com/w/cpp/container/unordered_map', source: 'cppreference', note: '`find`, `at`, `end` e as garantias de complexidade.' },
  ],
};
