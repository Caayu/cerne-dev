import type { Section } from '../../schema';
import { code } from '../../helpers';
import {
  ComponentFamilyFigure,
  InheritanceVsCompositionFigure,
  LifecycleStripFigure,
  TorchBlueprintFigure,
  TransformChainFigure,
  WorldHierarchyFigure,
} from './figures';

export const sections: Section[] = [
  /* ------------------------------------------------------------------ */
  {
    id: 'problema',
    title: 'Duas formas de se perder no primeiro Actor',
    kind: 'problem',
    blocks: [
      {
        type: 'p',
        text: 'Sua primeira tarefa em uma masmorra de RPG: uma **tocha de parede** (uma mesh e uma luz), um **baú** que pode ser aberto e destruído, e um **barril** que pode ser destruído e emite luz ao queimar. Três objetos, três capacidades que se repetem: emitir luz, ter vida, reagir à interação.',
      },
      {
        type: 'p',
        text: 'Quem vem de orientação a objetos resolve isso com uma árvore de classes. Ela parece natural no primeiro dia:',
      },
      {
        type: 'code',
        context: 'pseudo',
        lang: 'cpp',
        title: 'A hierarquia que parece natural',
        code: code`
          class AProp : public AActor { /* mesh */ };

          class ALitProp          : public AProp { /* + luz */ };
          class ADestructibleProp : public AProp { /* + vida */ };
          class AInteractiveProp  : public AProp { /* + interação */ };

          // O baú é destrutível E interativo. De quem ele herda?
          class AChest : public ADestructibleProp /* , public AInteractiveProp ? */ { };
        `,
        notes: [
          {
            line: 8,
            text: 'Herança múltipla de duas classes de objetos da engine não é permitida: uma classe da Unreal tem uma única classe base desse tipo. Resta duplicar o código de interação dentro do ramo dos destrutíveis.',
          },
        ],
      },
      {
        type: 'figure',
        render: InheritanceVsCompositionFigure,
        wide: true,
        caption:
          'Com herança, cada combinação de capacidades pede uma classe nova, e a mesma lógica acaba copiada em ramos diferentes. Com composição, cada capacidade existe uma vez e os objetos escolhem quais usar.',
      },
      {
        type: 'p',
        text: 'Esse é o primeiro problema, e ele é de **estrutura**. O segundo é de **tempo**, e aparece assim que você tenta dar vida à tocha. Parece razoável criar o efeito de chama no momento em que a tocha é criada:',
      },
      {
        type: 'code',
        context: 'unreal',
        title: 'Torch.cpp — parece razoável',
        code: code`
          ATorch::ATorch()
          {
              // Ao criar a tocha, criar também a chama.
              GetWorld()->SpawnActor<AFlameEffect>(GetActorLocation(), GetActorRotation());
          }
        `,
        highlight: [4],
      },
      {
        type: 'p',
        text: 'O código compila. Na próxima vez que você abre o projeto, o editor fecha durante o carregamento, com uma violação de acesso de leitura em um endereço nulo (no relatório de crash do Windows, o código costuma aparecer como `EXCEPTION_ACCESS_VIOLATION`). Você não apertou Play. Não existe nenhuma tocha no nível. E o call stack mostra `ATorch::ATorch` sendo chamado de dentro da inicialização das classes do módulo — nenhuma função de gameplay à vista.',
      },
      {
        type: 'p',
        text: 'Quem vem de TypeScript lê isso como “a engine chamou meu construtor na hora errada”. Não chamou. A engine constrói um objeto de cada classe **antes de existir qualquer mundo**, e esse objeto também passa pelo seu construtor. O erro está em supor que “o objeto foi construído” e “o objeto está no jogo” são o mesmo instante.',
      },
      {
        type: 'callout',
        tone: 'insight',
        title: 'As duas perguntas desta aula',
        text: 'De que um objeto de jogo é **feito**? E **quando** cada parte dele passa a existir? A primeira resposta é o modelo Actor–Component. A segunda é o ciclo de vida do Actor. Quase todo código de gameplay que você vai escrever na Unreal depende de ter as duas claras.',
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    id: 'intuicao',
    title: 'Um Actor é um contêiner; as capacidades vêm de peças',
    kind: 'intuition',
    blocks: [
      {
        type: 'p',
        text: 'Na Unreal, um [[actor]] é qualquer objeto que pode ser colocado ou criado em um nível. Sozinho, ele é quase vazio: tem identidade, um ciclo de vida e a capacidade de **possuir componentes**. O que ele mostra, onde ele está, como colide e o que sabe fazer vêm dos [[actor-component|componentes]] que ele carrega.',
      },
      {
        type: 'table',
        head: ['Objeto', 'Mesh', 'Luz', 'Vida', 'Interação'],
        rows: [
          ['Tocha', 'sim', 'sim', '—', '—'],
          ['Baú', 'sim', '—', 'sim', 'sim'],
          ['Barril', 'sim', 'sim', 'sim', '—'],
        ],
        caption: 'Os três objetos do problema, descritos como combinações de quatro peças. Nenhuma coluna pertence a um “ramo” de classes.',
      },
      {
        type: 'p',
        text: 'Cada coluna vira uma classe de componente, escrita e testada uma vez. Cada linha vira um Actor que declara quais peças tem. Um quarto objeto — digamos, um altar que emite luz e reage à interação — não cria ramo nenhum: é outra linha da tabela.',
      },
      {
        type: 'callout',
        tone: 'bridge',
        title: 'Ponte com React e o DOM — e onde ela quebra',
        text: 'Você já pratica composição: em React, um componente é montado a partir de outros, e ninguém cria `LitDestructibleButton` por herança. As peças desta aula têm paralelos úteis:',
        items: [
          'A árvore de componentes de cena de um Actor lembra uma subárvore do DOM com `transform` em CSS: a posição de um filho é relativa ao pai, e mover o pai move todos os filhos.',
          '`BeginPlay` lembra o momento de montagem (o efeito com dependências vazias); `EndPlay`, a limpeza desse efeito; `Tick`, um callback de `requestAnimationFrame`.',
          '**Onde quebra — não há renderização declarativa.** Nada é recalculado a partir de estado. Os objetos persistem de um frame para o outro e você os **muta**: `Flame->SetIntensity(…)` altera a luz que já existe.',
          '**Onde quebra — a composição é fixada na classe.** Os componentes são criados no construtor e passam a fazer parte da definição da classe; não são decididos a cada render.',
          '**Onde quebra — o tempo é seu problema.** Quem decide se um objeto roda código todo frame é você, objeto por objeto, e esse custo aparece no profiler. Não existe um reconciliador que evita trabalho desnecessário.',
          '**Onde quebra — a destruição não é imediata.** Um Actor destruído sai do jogo na hora, mas sua memória só é liberada depois, pelo garbage collector da engine. Ponteiros para ele continuam existindo.',
        ],
      },
      {
        type: 'check',
        question: {
          id: 'check-actor-or-component',
          kind: 'choice',
          skill: 'design',
          concepts: ['component-composition'],
          prompt:
            'Seu RPG precisa de “poder ser envenenado”: inimigos, o jogador e alguns animais sofrem dano por segundo durante um tempo. Qual é a forma mais adequada para essa capacidade?',
          options: [
            {
              text: 'Uma classe base `APoisonableActor`, da qual inimigos, jogador e animais herdam',
              why: 'Essas classes já têm bases diferentes (personagens, criaturas). Uma base comum só para veneno obriga a reorganizar a hierarquia inteira — e a próxima capacidade exigirá outra reorganização.',
            },
            {
              text: 'Um componente de lógica que qualquer Actor pode ter',
              correct: true,
              why: 'A capacidade é transversal a classes sem relação entre si e não precisa de posição no mundo: é o caso típico de um componente sem transform.',
            },
            {
              text: 'Um Actor `APoison` colocado no nível para cada alvo envenenado',
              why: 'Um Actor é algo que existe no mundo por conta própria. Veneno é um estado de outro objeto, não uma coisa com existência independente.',
            },
          ],
          explanation:
            'Pergunte: isso existe sozinho no mundo, ou é uma capacidade de algo que existe? Capacidades compartilhadas por classes sem parentesco são componentes.',
        },
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    id: 'modelo',
    title: 'O modelo de objetos: UObject, Actor, Component',
    kind: 'model',
    blocks: [
      { type: 'h', text: 'UObject: a base de tudo que a engine gerencia' },
      {
        type: 'p',
        text: 'Actors e componentes derivam de uma mesma classe base, `UObject`. Derivar dela é o que coloca um objeto sob os serviços da engine: ele passa a ser descrito por reflexão, pode ser salvo e carregado, aparece no editor e tem a memória gerenciada pelo garbage collector. Em troca, a engine controla **como ele nasce e como morre**.',
      },
      { type: 'define', termId: 'uobject' },
      {
        type: 'p',
        text: 'A consequência prática, e a primeira regra a decorar: um [[uobject]] **nunca** é criado com `new`, nem como variável local, nem como membro por valor. Ele nasce por uma de três funções da engine, e cada uma tem o seu lugar:',
      },
      {
        type: 'table',
        head: ['Função', 'Onde se usa', 'O que cria'],
        rows: [
          ['`CreateDefaultSubobject<T>(…)`', 'Só dentro de um construtor', 'Um subobjeto que faz parte da definição da classe (tipicamente um componente)'],
          ['`NewObject<T>(Outer)`', 'Em runtime, fora de construtores', 'Um UObject qualquer que não seja um Actor'],
          ['`GetWorld()->SpawnActor<T>(…)`', 'Em runtime, com um mundo em jogo', 'Um Actor, já inserido em um nível'],
        ],
        caption: 'As três portas de entrada. A documentação de UObjects e a de object handling tratam cada uma em detalhe.',
      },
      {
        type: 'p',
        text: 'A letra na frente dos nomes não é enfeite: é uma convenção do padrão de código da Epic que diz, sem abrir o arquivo, a que família o tipo pertence — e, portanto, quem gerencia sua memória.',
      },
      {
        type: 'table',
        head: ['Prefixo', 'Significa', 'Exemplos', 'Memória'],
        rows: [
          ['`U`', 'Deriva de `UObject` (e não de `AActor`)', '`UStaticMeshComponent`, `UWorld`', 'Garbage collector'],
          ['`A`', 'Deriva de `AActor`', '`ACharacter`, `ATorch`', 'Garbage collector'],
          ['`F`', 'Structs e classes comuns de C++', '`FVector`, `FTransform`, `FString`', 'Regras normais de C++: valor, stack, membro'],
          ['`T`', 'Template', '`TArray<T>`, `TObjectPtr<T>`', 'Depende do que contém'],
          ['`E`', 'Enumeração', '`EEndPlayReason`', '—'],
          ['`I`', 'Interface', '`IInterface`', '—'],
        ],
        caption: 'Variáveis booleanas levam o prefixo `b` (`bCanEverTick`). Para classes com reflexão, o prefixo é verificado pelo [[uht]]: errar a letra é erro de build.',
      },

      { type: 'h', text: 'World, Level, Actor' },
      {
        type: 'p',
        text: 'Um Actor não flutua no vazio. Ele pertence a um [[level]], que é uma coleção de Actors (o que você salva em um arquivo `.umap`). Um ou mais levels compõem um [[world]], o universo em execução: é o World que tem tempo, física e a lista de tudo o que está vivo. Dentro de um Actor, `GetWorld()` devolve um ponteiro para esse universo — quando ele existe.',
      },
      {
        type: 'figure',
        render: WorldHierarchyFigure,
        wide: true,
        caption:
          'Contenção de objetos: o World contém Levels, cada Level contém Actors, cada Actor possui seus componentes. Os componentes de cena formam uma árvore; os de lógica pertencem ao Actor sem entrar nela.',
        simplified:
          'O World contém outros objetos além de levels (game mode, subsystems, cena de física), e levels grandes usam sistemas de particionamento. Voltamos a eles em Unreal Engine Internals.',
      },
      {
        type: 'p',
        text: 'Essa relação de “quem contém quem” tem nome na engine: todo UObject tem um [[outer]]. O Outer de um componente é o Actor; o de um Actor é o Level. É subindo por essa cadeia que `GetWorld()` encontra o mundo — e é por isso que um objeto sem lugar na cadeia não tem mundo para devolver.',
      },

      { type: 'h', text: 'O Actor não tem posição: quem tem é o RootComponent' },
      {
        type: 'p',
        text: 'Este é o detalhe que mais surpreende: a classe `AActor` **não guarda** localização, rotação nem escala. Segundo a própria documentação de Actors, esses dados vêm do [[root-component]], se houver um. `GetActorLocation()` apenas repassa a pergunta ao componente raiz; `SetActorLocation(…)` move o componente raiz, e tudo o que está anexado a ele vai junto.',
      },
      { type: 'define', termId: 'root-component' },
      {
        type: 'p',
        text: 'Um Actor sem RootComponent é legítimo — um gerenciador de regras, por exemplo, não precisa estar em lugar nenhum — mas não tem posição: `GetActorLocation()` devolve o vetor zero.',
      },

      { type: 'h', text: 'Três famílias de componentes' },
      {
        type: 'p',
        text: 'Nem todo componente ocupa lugar no mundo. A hierarquia de classes dos componentes tem três degraus, e cada um acrescenta uma capacidade — e um custo — ao anterior:',
      },
      {
        type: 'figure',
        render: ComponentFamilyFigure,
        wide: true,
        caption:
          'Cada degrau acrescenta algo ao anterior: `UActorComponent` dá ciclo de vida; `USceneComponent` acrescenta transform e attachment; `UPrimitiveComponent` acrescenta geometria.',
      },
      {
        type: 'table',
        head: ['Família', 'Tem transform?', 'Renderiza ou colide?', 'Use para'],
        rows: [
          ['`UActorComponent`', 'não', 'não', 'Lógica e dados: vida, inventário, movimento, estado de quest'],
          ['`USceneComponent`', 'sim', 'não', 'Pontos no espaço: pivôs, braço de câmera, luzes, emissores de som'],
          ['`UPrimitiveComponent`', 'sim', 'sim', 'Tudo que tem geometria: meshes, cápsulas, esferas e caixas de colisão'],
        ],
      },
      {
        type: 'callout',
        tone: 'insight',
        title: 'A pergunta para escolher a base',
        text: 'Ao criar um componente, escolha o degrau **mais baixo** que resolve o problema. Se a capacidade não precisa de posição, ela é um `UActorComponent`. Derivar de `USceneComponent` “por garantia” coloca um transform a mais na hierarquia de cada Actor, que precisa ser atualizado sempre que o pai se move.',
      },
      {
        type: 'check',
        question: {
          id: 'check-root-location',
          kind: 'choice',
          skill: 'explain',
          concepts: ['actor-model'],
          prompt: 'Um Actor tem um `UStaticMeshComponent` como raiz e um `UHealthComponent` (derivado de `UActorComponent`). O que `GetActorLocation()` devolve?',
          options: [
            { text: 'O valor de um membro `Location` guardado em `AActor`', why: '`AActor` não tem esse membro. A posição não é armazenada no Actor.' },
            { text: 'A posição de mundo do `UStaticMeshComponent`', correct: true, why: 'Ele é o RootComponent: a posição do Actor é, por definição, a posição dele.' },
            { text: 'A média das posições de todos os componentes', why: 'Componentes de lógica nem têm posição, e a engine não calcula médias: a raiz define o Actor.' },
          ],
          explanation: 'O transform do Actor é o transform do RootComponent. Todas as funções `GetActor…`/`SetActor…` de posição são atalhos para ele.',
        },
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    id: 'transforms',
    title: 'A hierarquia de transforms',
    kind: 'deep',
    blocks: [
      {
        type: 'p',
        text: 'Um [[transform]] reúne três coisas: **translação** (onde), **rotação** (para onde aponta) e **escala** (que tamanho). Na engine, o tipo é `FTransform`, composto por um `FVector` de localização, um quaternion (`FQuat`) de rotação e um `FVector` de escala. No código de gameplay você quase sempre lida com a rotação como `FRotator`, três ângulos em graus.',
      },
      {
        type: 'table',
        head: ['Convenção', 'Na Unreal'],
        rows: [
          ['Eixos', 'Sistema canhoto (*left-handed*): **X** para a frente, **Y** para a direita, **Z** para cima'],
          ['Unidade', '1 unidade = 1 centímetro, pela configuração padrão da engine'],
          ['`FRotator(Pitch, Yaw, Roll)`', '**Yaw** gira em torno de Z (virar para os lados), **Pitch** em torno de Y (olhar para cima e para baixo), **Roll** em torno de X (inclinar)'],
          ['Ordem dos parâmetros', 'O construtor de `FRotator` recebe Pitch, Yaw, Roll — nessa ordem, que não é a dos eixos'],
        ],
        caption: 'Quem vem de three.js ou de CSS precisa reaprender os eixos: lá, Y costuma ser “para cima”. Aqui é Z.',
      },
      { type: 'h', text: 'Relativo e de mundo' },
      {
        type: 'p',
        text: 'Cada componente de cena guarda um [[relative-transform]]: seus valores **em relação ao pai**. O transform de mundo não é armazenado como dado de entrada; ele é **calculado** percorrendo a cadeia de [[attachment]] da raiz até o componente. Para a raiz, que não tem pai, o relativo é o próprio transform de mundo do Actor.',
      },
      {
        type: 'p',
        text: 'A regra de composição tem ordem fixa. Para obter o transform de mundo de um filho, aplica-se ao seu deslocamento relativo, nesta sequência, a **escala** do pai, a **rotação** do pai e a **translação** do pai:',
      },
      {
        type: 'figure',
        render: TransformChainFigure,
        wide: true,
        caption:
          'O deslocamento relativo `(40, 0)` é medido nos eixos do pai. Como o pai está girado 90°, “40 para a frente” do pai é “40 para a direita” do mundo.',
        simplified:
          'O desenho usa só duas dimensões e rotação em yaw. Em 3D a regra é a mesma, com quaternions no lugar do ângulo e uma escala por eixo. A matemática completa — e os casos em que escala não uniforme se comporta mal — fica para 3D Mathematics for Games.',
      },
      {
        type: 'code',
        context: 'unreal',
        title: 'Ler e escrever nos dois espaços',
        code: code`
          // Relativo ao pai: é o que você define ao montar o Actor.
          Flame->SetRelativeLocation(FVector(0.0, 0.0, 60.0));
          const FVector Local = Flame->GetRelativeLocation();

          // De mundo: calculado a partir da cadeia de pais.
          const FVector World = Flame->GetComponentLocation();

          // Escrever em mundo: a engine calcula o relativo equivalente.
          Flame->SetWorldLocation(FVector(1200.0, -300.0, 180.0));

          // No Actor: atalhos para o RootComponent.
          const FVector ActorLocation = GetActorLocation();
        `,
        notes: [
          { line: 2, text: '`FVector(X, Y, Z)`. Sessenta unidades acima do pai, qualquer que seja a posição ou a rotação do Actor no nível.' },
          { line: 6, text: 'Este valor muda quando qualquer ancestral se move, sem que ninguém tenha tocado em `Flame`.' },
          { line: 9, text: 'Depois desta linha, `GetRelativeLocation()` devolve outro valor. O dado guardado continua sendo o relativo.' },
        ],
      },
      { type: 'h', text: 'Anexar é escolher o que preservar' },
      {
        type: 'p',
        text: 'Quando um componente troca de pai em runtime — uma espada que sai da bainha e vai para a mão —, existe uma decisão a tomar: os números relativos continuam os mesmos e o objeto **pula** para o novo espaço, ou o objeto fica onde está e os números relativos são **recalculados**? A engine chama isso de regra de attachment, e as duas opções básicas são `KeepRelativeTransform` e `KeepWorldTransform`.',
      },
      {
        type: 'check',
        question: {
          id: 'check-transform-compose',
          kind: 'predict',
          skill: 'trace',
          concepts: ['transform-hierarchy'],
          prompt:
            'A raiz de um Actor está em `(200, 0, 0)`, com yaw de 90° e escala 1. Um componente filho tem localização relativa `(50, 0, 0)`. Qual é a localização de **mundo** do filho? Responda como `X, Y, Z`.',
          accept: ['200, 50, 0', '200,50,0', '(200, 50, 0)', '(200,50,0)', '200 50 0', 'x=200, y=50, z=0'],
          placeholder: 'X, Y, Z',
          explanation:
            'O deslocamento `(50, 0, 0)` é medido nos eixos do pai. Com yaw de 90°, o +X do pai aponta para o +Y do mundo: o deslocamento vira `(0, 50, 0)`. Somando a posição do pai: `(200, 50, 0)`.',
        },
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    id: 'lab-composer',
    title: 'Laboratório: monte um Actor',
    kind: 'lab',
    blocks: [
      {
        type: 'p',
        text: 'O laboratório mostra o mesmo Actor de três jeitos ao mesmo tempo: a árvore de componentes, a vista de cima com os transforms de mundo e o código C++ que cria essa estrutura. Antes de mexer, faça a previsão pedida em cada experimento — é a diferença entre observar e apenas assistir.',
      },
      { type: 'lab', labId: 'actor-composer' },
      {
        type: 'callout',
        tone: 'note',
        title: 'O que levar daqui',
        text: 'Você edita **relativos**; a engine calcula **mundos**. Um componente de lógica não tem nem um nem outro. E a ordem das linhas do construtor não é estética: um pai precisa existir antes que algo seja anexado a ele.',
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    id: 'cpp-puro',
    title: 'O mesmo modelo em C++ padrão',
    kind: 'cpp',
    blocks: [
      {
        type: 'p',
        text: 'Antes de ver as macros da Unreal, vale construir a ideia sem elas. O programa abaixo é um modelo mínimo de entidade com componentes, em C++ padrão: uma classe base com funções virtuais para os eventos do ciclo de vida, e uma entidade que possui uma lista de componentes e repassa os eventos a eles.',
      },
      {
        type: 'code',
        context: 'cpp-standard',
        title: 'entity.cpp',
        code: code`
          #include <iostream>
          #include <string>
          #include <vector>

          struct Component {
              bool canEverTick = false;
              virtual ~Component() = default;
              virtual void beginPlay() {}
              virtual void tick(float /*dt*/) {}
          };

          struct Health : Component {
              float max = 100.0f;
              float current = 0.0f;
              void beginPlay() override { current = max; }
          };

          struct Flicker : Component {
              float time = 0.0f;
              Flicker() { canEverTick = true; }
              void tick(float dt) override { time += dt; }
          };

          class Entity {
          public:
              explicit Entity(const std::string& name) : name_(name) {}
              ~Entity() {
                  for (Component* c : components_) delete c;
              }
              Entity(const Entity&) = delete;
              Entity& operator=(const Entity&) = delete;

              template <typename T>
              T* add() {
                  T* component = new T();
                  components_.push_back(component);
                  return component;
              }

              void beginPlay() {
                  for (Component* c : components_) c->beginPlay();
              }
              void tick(float dt) {
                  for (Component* c : components_) {
                      if (c->canEverTick) c->tick(dt);
                  }
              }
              const std::string& name() const { return name_; }

          private:
              std::string name_;
              std::vector<Component*> components_;
          };

          int main() {
              Entity torch("Torch");
              Health* health = torch.add<Health>();
              Flicker* flicker = torch.add<Flicker>();

              torch.beginPlay();
              for (int frame = 0; frame < 3; ++frame) torch.tick(0.5f);

              std::cout << torch.name() << ": health " << health->current
                        << ", flicker time " << flicker->time << '\n';
          }
        `,
        notes: [
          { line: 7, text: 'Destrutor virtual: sem ele, `delete` por um `Component*` não chamaria o destrutor da classe derivada. Toda classe base polimórfica precisa de um.' },
          { line: 9, text: 'Parâmetro sem nome: a implementação base não o usa, e omitir o nome evita o warning de parâmetro não utilizado.' },
          { line: 20, text: 'O componente declara, no próprio construtor, se quer receber `tick`. É a mesma decisão que `bCanEverTick` expressa na Unreal.' },
          { line: 28, text: 'A entidade é **dona** dos componentes: quando ela morre, eles morrem. Em C++ moderno isso seria um `std::unique_ptr`; na Unreal, nenhum dos dois — o garbage collector assume esse papel.' },
          { line: 30, text: '`= delete` proíbe copiar a entidade. Uma cópia duplicaria os ponteiros, e os dois destrutores dariam `delete` nos mesmos objetos.' },
          { line: 33, text: '`template <typename T>` declara uma função genérica: o compilador gera uma versão para cada `T` usado. Lembra um generic de TypeScript, mas é resolvido em compilação e gera código distinto por tipo. É a mesma forma de `CreateDefaultSubobject<T>`.' },
          { line: 45, text: 'Componentes que não pedem `tick` não são chamados. Na Unreal a economia é maior ainda: eles nem entram na lista do que a engine percorre a cada frame.' },
        ],
      },
      {
        type: 'code',
        context: 'output',
        title: 'Saída',
        code: code`
          Torch: health 100, flicker time 1.5
        `,
      },
      {
        type: 'table',
        head: ['Mini-modelo', 'Unreal', 'O que a Unreal acrescenta'],
        rows: [
          ['`Entity`', '`AActor`', 'Lugar em um World, replicação em rede, presença no editor'],
          ['`Component`', '`UActorComponent`', 'Registro no mundo, tick com grupos e dependências'],
          ['`add<T>()`', '`CreateDefaultSubobject<T>(…)`', 'O componente passa a fazer parte dos defaults da classe e aparece no editor'],
          ['`beginPlay()` / `tick(dt)`', '`BeginPlay()` / `Tick(DeltaTime)`', 'Várias etapas antes do `BeginPlay`, que veremos adiante'],
          ['`canEverTick`', '`PrimaryComponentTick.bCanEverTick`', 'Intervalo de tick, habilitar e desabilitar em runtime'],
          ['`delete` no destrutor', 'Garbage collector', 'Ninguém chama `delete`; referências precisam ser visíveis para a engine'],
        ],
        caption: 'O mini-modelo não tem reflexão, serialização, editor, objeto-modelo por classe nem hierarquia de transforms. A estrutura de posse e de repasse de eventos, porém, é a mesma.',
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    id: 'unreal-torch',
    title: 'Uma tocha completa em Unreal C++',
    kind: 'unreal',
    blocks: [
      {
        type: 'p',
        text: 'Agora a versão real: um componente de lógica próprio, `UHealthComponent`, e o Actor `ATorch`, que o combina com três componentes da engine. São quatro arquivos. Leia primeiro o código, depois as notas — cada macro e cada tipo novo está explicado ali.',
      },
      { type: 'h', text: 'O componente de lógica' },
      {
        type: 'code',
        context: 'unreal',
        title: 'HealthComponent.h',
        code: code`
          #pragma once

          #include "CoreMinimal.h"
          #include "Components/ActorComponent.h"
          #include "HealthComponent.generated.h"

          UCLASS(ClassGroup = (Custom), meta = (BlueprintSpawnableComponent))
          class MYGAME_API UHealthComponent : public UActorComponent
          {
              GENERATED_BODY()

          public:
              UHealthComponent();

              void ApplyDamage(float Amount);
              float GetHealth() const { return Health; }
              bool IsDead() const { return Health <= 0.0f; }

          protected:
              virtual void BeginPlay() override;

          private:
              UPROPERTY(EditAnywhere)
              float MaxHealth = 100.0f;

              UPROPERTY(VisibleAnywhere)
              float Health = 0.0f;
          };
        `,
        notes: [
          { line: 5, text: 'O header gerado pelo [[uht]] precisa ser o **último** `#include`. Ele contém o código que as macros abaixo expandem.' },
          { line: 7, text: '`UCLASS(…)` registra a classe no sistema de reflexão. `BlueprintSpawnableComponent` faz o componente aparecer no botão **Add** do editor de Blueprints. É a linha que o modelo de classe **Actor Component** do editor gera.' },
          { line: 8, text: 'Deriva de `UActorComponent`, o degrau mais baixo: vida não tem posição. `MYGAME_API` exporta a classe da DLL do módulo, como visto na anatomia de um projeto.' },
          { line: 10, text: '`GENERATED_BODY()` é onde o código gerado entra na classe. Sem esta linha, a classe não compila.' },
          { line: 23, text: '`UPROPERTY(EditAnywhere)`: a engine passa a conhecer o campo, e ele pode ser editado no painel Details. Os specifiers são o assunto da próxima aula.' },
          { line: 26, text: '`VisibleAnywhere`: aparece no editor, mas somente para leitura. Útil para acompanhar a vida atual durante o jogo.' },
        ],
      },
      {
        type: 'code',
        context: 'unreal',
        title: 'HealthComponent.cpp',
        code: code`
          #include "HealthComponent.h"

          UHealthComponent::UHealthComponent()
          {
              PrimaryComponentTick.bCanEverTick = false;
          }

          void UHealthComponent::BeginPlay()
          {
              Super::BeginPlay();

              Health = MaxHealth;
          }

          void UHealthComponent::ApplyDamage(float Amount)
          {
              Health = FMath::Clamp(Health - Amount, 0.0f, MaxHealth);
          }
        `,
        notes: [
          { line: 5, text: 'Este componente só reage a chamadas. Declarar que ele nunca recebe Tick tira-o da lista do que a engine percorre a cada frame.' },
          { line: 10, text: '`Super` é um nome que `GENERATED_BODY()` define para a classe base (aqui, `UActorComponent`). C++ não tem a palavra-chave `super`; a Unreal a simula. Chamar a versão da base é obrigatório nos eventos do ciclo de vida.' },
          { line: 12, text: 'Por que aqui, e não no construtor? Porque `MaxHealth` pode ter sido editado por instância no editor, e esse valor só é aplicado **depois** do construtor.' },
          { line: 17, text: '`FMath::Clamp(valor, mínimo, máximo)`: função utilitária da engine. A vida nunca fica negativa nem acima do máximo.' },
        ],
      },
      { type: 'h', text: 'O Actor' },
      {
        type: 'code',
        context: 'unreal',
        title: 'Torch.h',
        code: code`
          #pragma once

          #include "CoreMinimal.h"
          #include "GameFramework/Actor.h"
          #include "Torch.generated.h"

          class UHealthComponent;
          class UPointLightComponent;
          class USceneComponent;
          class UStaticMeshComponent;

          UCLASS()
          class MYGAME_API ATorch : public AActor
          {
              GENERATED_BODY()

          public:
              ATorch();

              virtual void Tick(float DeltaTime) override;

          protected:
              virtual void BeginPlay() override;
              virtual void EndPlay(const EEndPlayReason::Type EndPlayReason) override;

          private:
              UPROPERTY(VisibleAnywhere)
              TObjectPtr<USceneComponent> Root;

              UPROPERTY(VisibleAnywhere)
              TObjectPtr<UStaticMeshComponent> Holder;

              UPROPERTY(VisibleAnywhere)
              TObjectPtr<UPointLightComponent> Flame;

              UPROPERTY(VisibleAnywhere)
              TObjectPtr<UHealthComponent> Health;

              UPROPERTY(EditAnywhere)
              float FlickerSpeed = 12.0f;

              float BaseIntensity = 0.0f;
              float FlickerTime = 0.0f;
          };
        `,
        highlight: [[27, 37]],
        notes: [
          { line: 7, text: '[[forward-declaration|Forward declarations]] em vez de `#include`: o header só guarda ponteiros para esses tipos, então basta o compilador saber que eles existem. Os includes ficam no `.cpp`, e quem inclui `Torch.h` não paga por eles.' },
          { line: 24, text: 'O parâmetro de `EndPlay` diz por que o Actor está saindo do jogo. `EEndPlayReason::Type` é uma enumeração da engine.' },
          { line: 27, text: 'Por que `UPROPERTY` em um ponteiro? Porque o garbage collector só enxerga as referências que a reflexão conhece. Um ponteiro sem a macro é invisível para a engine: ela não sabe que você depende daquele objeto, nem consegue corrigir o ponteiro quando o objeto é substituído.' },
          { line: 28, text: '[[tobjectptr|`TObjectPtr<T>`]] é o tipo que a Epic recomenda para membros `UPROPERTY` que apontam para UObjects. Usa-se como um ponteiro comum (`Root->…`). Para variáveis locais e parâmetros, continue usando `T*`.' },
          { line: 30, text: '`VisibleAnywhere` em um componente tem um efeito específico: o ponteiro não pode ser trocado no editor, mas as propriedades **do componente** ficam editáveis no painel Details. É assim que um designer atribui a mesh.' },
          { line: 42, text: 'Estado interno de runtime, que não precisa aparecer no editor nem ser salvo: fica como membro comum de C++.' },
        ],
      },
      {
        type: 'code',
        context: 'unreal',
        title: 'Torch.cpp',
        code: code`
          #include "Torch.h"

          #include "Components/PointLightComponent.h"
          #include "Components/SceneComponent.h"
          #include "Components/StaticMeshComponent.h"
          #include "HealthComponent.h"

          ATorch::ATorch()
          {
              PrimaryActorTick.bCanEverTick = true;

              Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
              SetRootComponent(Root);

              Holder = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Holder"));
              Holder->SetupAttachment(Root);

              Flame = CreateDefaultSubobject<UPointLightComponent>(TEXT("Flame"));
              Flame->SetupAttachment(Holder);
              Flame->SetRelativeLocation(FVector(0.0, 0.0, 60.0));

              Health = CreateDefaultSubobject<UHealthComponent>(TEXT("Health"));
          }

          void ATorch::BeginPlay()
          {
              Super::BeginPlay();

              BaseIntensity = Flame->Intensity;
              UE_LOG(LogTemp, Log, TEXT("%s: BeginPlay, intensidade base %.0f"), *GetName(), BaseIntensity);
          }

          void ATorch::Tick(float DeltaTime)
          {
              Super::Tick(DeltaTime);

              FlickerTime += DeltaTime;
              const float Wave = FMath::Sin(FlickerTime * FlickerSpeed);
              Flame->SetIntensity(BaseIntensity * (1.0f + 0.15f * Wave));
          }

          void ATorch::EndPlay(const EEndPlayReason::Type EndPlayReason)
          {
              UE_LOG(LogTemp, Log, TEXT("%s: EndPlay"), *GetName());

              Super::EndPlay(EndPlayReason);
          }
        `,
        notes: [
          { line: 10, text: 'Sem esta linha, `Tick` nunca é chamado. O modelo de classe **Actor** do editor já a escreve como `true` — o que faz de “ticar” o padrão acidental de muito projeto.' },
          { line: 12, text: '[[create-default-subobject|`CreateDefaultSubobject<T>`]] cria um componente que passa a fazer parte da **definição da classe**. Só pode ser chamado em um construtor. O nome em `TEXT("…")` identifica o subobjeto e precisa ser único dentro do Actor; a macro `TEXT` produz o literal no tipo de caractere que a engine usa.' },
          { line: 13, text: 'A partir daqui, o transform de `Root` é o transform do Actor.' },
          { line: 16, text: '`SetupAttachment` declara quem será o pai. É a forma usada em construtores: o attachment de fato acontece quando o componente é registrado no mundo. Em runtime usa-se `AttachToComponent`.' },
          { line: 20, text: 'Só o que difere do padrão precisa ser escrito. `Holder` fica na origem da raiz, então não há chamada para ele.' },
          { line: 22, text: 'Sem `SetupAttachment`: `UHealthComponent` não tem transform e não entra na hierarquia.' },
          { line: 27, text: '`Super::BeginPlay()` vem primeiro. É ele que repassa o evento aos componentes e dispara o evento equivalente no Blueprint. Isso é o que o código de `AActor::BeginPlay` faz, não algo que a documentação descreva: o desafio de leitura do código-fonte desta aula manda conferir em `Actor.cpp`.' },
          { line: 29, text: 'Lido aqui, e não no construtor: a intensidade pode ter sido ajustada no editor para esta instância ou em um Blueprint derivado.' },
          { line: 30, text: '`UE_LOG(Categoria, Severidade, Formato, …)` escreve no Output Log. `%s` espera uma string de caracteres da engine; o `*` na frente de `GetName()` converte o `FString` devolvido para esse formato.' },
          { line: 37, text: 'O tempo avança por `DeltaTime` (segundos desde o frame anterior), nunca por contagem de frames. Sem isso, a tocha piscaria mais rápido em máquinas mais rápidas.' },
          { line: 46, text: 'Em `EndPlay` a ordem se inverte: primeiro a sua limpeza, depois a da base. É o espelho de `BeginPlay`, pelo mesmo motivo que destrutores rodam na ordem inversa dos construtores.' },
        ],
      },
      {
        type: 'callout',
        tone: 'unreal',
        title: 'Por que a mesh não é atribuída no C++',
        text: 'O código cria `Holder`, mas não diz qual mesh ele mostra. É de propósito. Referenciar um asset por caminho dentro do C++ acopla o código ao conteúdo e obriga uma recompilação para trocar um modelo. O arranjo usual em estúdios é: **estrutura e comportamento em C++; assets e valores em um Blueprint derivado**. Você verá esse arranjo na seção de Blueprint.',
      },
      { type: 'h', text: 'Componentes criados em runtime' },
      {
        type: 'p',
        text: 'Os quatro componentes acima são **default subobjects**: existem em toda instância porque fazem parte da classe. Também é possível criar um componente durante o jogo — por exemplo, uma luz extra quando a tocha é atingida por fogo mágico. O caminho é outro, porque você não está mais em um construtor:',
      },
      {
        type: 'code',
        context: 'unreal',
        title: 'Criar, registrar e anexar em runtime',
        code: code`
          UPointLightComponent* Spark = NewObject<UPointLightComponent>(this);
          Spark->RegisterComponent();
          Spark->AttachToComponent(Holder, FAttachmentTransformRules::KeepRelativeTransform);
        `,
        notes: [
          { line: 1, text: '`NewObject<T>(Outer)`: `this` torna o Actor o Outer do novo componente. A variável local é um ponteiro comum — `TObjectPtr` é para membros.' },
          { line: 2, text: 'Um componente criado em runtime precisa ser **registrado** para que o mundo o conheça: é o registro que cria sua representação na renderização e na física.' },
          { line: 3, text: 'A regra de attachment aparece explicitamente: aqui o relativo (zero) é mantido, e a luz vai para a origem de `Holder`.' },
        ],
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    id: 'ciclo-de-vida',
    title: 'Quando cada coisa existe: o ciclo de vida',
    kind: 'deep',
    blocks: [
      {
        type: 'p',
        text: 'Volte ao crash do início. O construtor de `ATorch` chamou `GetWorld()` e recebeu `nullptr`. Para entender por quê, falta uma peça do modelo de objetos da engine.',
      },
      { type: 'define', termId: 'class-default-object' },
      {
        type: 'p',
        text: 'Para cada classe com reflexão, a engine constrói **um objeto-modelo** quando o módulo é carregado: o [[class-default-object|CDO]]. Ele guarda os valores padrão da classe, e é a partir dele que novas instâncias são inicializadas. O CDO de `ATorch` é criado pelo **mesmo construtor** que você escreveu — a documentação de objetos diz que ele é gerado pelo construtor da classe, na inicialização da engine, e que por isso um construtor deve trabalhar só com dados locais. Ele não está em nenhum Level, portanto não pertence a nenhum World. Dois detalhes vêm do código da engine, não da documentação: o nome do CDO começa com `Default__` (aqui, `Default__Torch`) — a prática de campo desta aula manda vê-lo no log — e `GetWorld()` devolve nulo para ele, o que você confirma imprimindo o resultado no mesmo `UE_LOG`.',
      },
      {
        type: 'callout',
        tone: 'pitfall',
        title: 'O construtor de um UObject não é o início do jogo',
        text: 'Ele roda para o CDO, sem mundo; roda no editor, ao abrir um nível, sem Play; e roda antes de os valores editados por instância serem aplicados. O construtor serve para uma coisa: **definir a forma e os valores padrão da classe**. Criar componentes, sim. Spawnar, procurar outros Actors, ler configuração de instância, iniciar timers: não.',
      },
      {
        type: 'figure',
        render: LifecycleStripFigure,
        wide: true,
        caption:
          'Os pontos do ciclo de vida que importam para gameplay. A fronteira decisiva é o `BeginPlay`: antes dele você monta o objeto; a partir dele o objeto está no jogo.',
      },
      {
        type: 'table',
        head: ['Ponto', 'Quando roda', 'O que você pode assumir', 'Para que serve'],
        rows: [
          ['Construtor', 'Para o CDO e para cada instância', 'Só os defaults da classe. Nenhum mundo garantido.', 'Criar default subobjects, definir valores padrão, configurar o tick'],
          ['`OnConstruction`', 'Quando uma instância é colocada no editor ou spawnada (é o que a referência da API diz). No editor, costuma rodar de novo a cada alteração do Actor colocado — a prática de campo manda observar', 'Transform e propriedades da instância', 'Montar aparência que depende de propriedades. É onde o Construction Script do Blueprint roda'],
          ['`PostInitializeComponents`', 'Depois que todos os componentes do Actor foram inicializados', 'O Actor está completo; os vizinhos, talvez não', 'Ligar componentes entre si'],
          ['`BeginPlay`', 'Uma vez, quando o jogo começa para o Actor', 'Mundo em jogo; valores finais', 'Iniciar o comportamento de gameplay'],
          ['`Tick`', 'A cada frame, se habilitado', 'O mesmo que em `BeginPlay`', 'Atualização contínua'],
          ['`EndPlay`', 'Uma vez, em qualquer forma de saída do jogo', 'O Actor ainda está inteiro', 'Toda a limpeza de gameplay'],
        ],
        caption: 'Resumo dos ganchos que você vai sobrescrever. A sequência completa, com os caminhos de carregar do disco, Play in Editor e spawn, está na página Actor Lifecycle da documentação.',
      },
      { type: 'lab', labId: 'actor-lifecycle' },
      { type: 'h', text: 'Destruir não é liberar' },
      {
        type: 'p',
        text: 'O fim do ciclo tem a mesma separação entre “objeto” e “jogo” que o começo, só que invertida. `Destroy()` tira o Actor do jogo imediatamente: ele recebe `EndPlay` e é marcado para destruição. A memória, porém, só é liberada mais tarde, quando o garbage collector roda. Nesse intervalo, um ponteiro guardado em outro objeto continua apontando para algo que existe na memória e não deveria mais ser usado.',
      },
      {
        type: 'code',
        context: 'unreal',
        title: 'Usar um Actor que pode ter sido destruído',
        code: code`
          void ATurret::Tick(float DeltaTime)
          {
              Super::Tick(DeltaTime);

              if (IsValid(Target))
              {
                  AimAt(Target->GetActorLocation());
              }
          }
        `,
        highlight: [5],
        notes: [
          {
            line: 5,
            text: '`IsValid(Ptr)` responde `false` para ponteiro nulo **e** para objeto marcado para destruição. `if (Target)` só cobre o primeiro caso. Para a engine conseguir acompanhar essa referência, `Target` precisa ser um membro `UPROPERTY`.',
          },
        ],
      },
      {
        type: 'callout',
        tone: 'note',
        title: 'EndPlay é o único funil',
        text: 'Um Actor pode sair do jogo porque alguém chamou `Destroy()`, porque o Play in Editor terminou, porque o mapa foi trocado, porque um nível de streaming foi descarregado ou porque a aplicação está fechando. Em todos esses casos ele recebe `EndPlay`, com um motivo diferente. Uma função `Die()` sua cobre um desses caminhos; `EndPlay` cobre todos.',
      },
      {
        type: 'check',
        question: {
          id: 'check-ctor-property',
          kind: 'choice',
          skill: 'trace',
          concepts: ['actor-lifecycle'],
          prompt:
            '`MaxHealth` tem default `100.0f` no header. Uma instância colocada no nível teve o valor alterado para `250` no painel Details. O construtor da classe faz `Health = MaxHealth;`. Quanto vale `Health` dessa instância no `BeginPlay`?',
          options: [
            { text: '250', why: 'O valor da instância é aplicado depois do construtor. No momento da atribuição, `MaxHealth` ainda valia 100.' },
            { text: '100', correct: true, why: 'O construtor enxerga apenas os defaults da classe. A cópia foi feita antes de o valor por instância ser aplicado.' },
            { text: '0', why: '`MaxHealth` já tinha o default da classe quando o construtor rodou; a atribuição copiou 100.' },
          ],
          explanation:
            'É por isso que `UHealthComponent` inicializa `Health` em `BeginPlay`. Qualquer valor derivado de uma propriedade editável precisa ser calculado depois que os dados da instância chegaram.',
        },
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    id: 'blueprint',
    title: 'O mesmo Actor visto do Blueprint',
    kind: 'blueprint',
    blocks: [
      {
        type: 'p',
        text: 'Crie um Blueprint com `ATorch` como classe pai — digamos, `BP_Torch`. Ao abri-lo, cada conceito desta aula tem um lugar na interface:',
      },
      {
        type: 'table',
        head: ['No editor de Blueprint', 'Em C++', 'Observação'],
        rows: [
          [
            'Painel **Components**: `Root`, `Holder`, `Flame`, `Health` aparecem como herdados',
            '`CreateDefaultSubobject` no construtor + `UPROPERTY(VisibleAnywhere)`',
            'Sem o `UPROPERTY`, o componente não é selecionável nem editável',
          ],
          [
            'Botão **Add** no painel Components',
            'Não há linha equivalente na sua classe',
            'O componente é criado na etapa de construção de cada instância, não no construtor C++',
          ],
          ['**Construction Script**', '`OnConstruction(const FTransform&)`', 'Roda quando uma instância é criada; no editor, costuma rodar de novo a cada alteração do Actor'],
          ['**Event BeginPlay**', '`BeginPlay()`', 'Disparado de dentro de `Super::BeginPlay()`'],
          ['**Event Tick**', '`Tick(float DeltaTime)`', 'O pino **Delta Seconds** é o parâmetro `DeltaTime`'],
          ['**Event End Play**', '`EndPlay(…)`', 'O pino **End Play Reason** é o parâmetro'],
        ],
      },
      {
        type: 'figure',
        render: TorchBlueprintFigure,
        wide: true,
        caption:
          'O grafo de `BP_Torch` e o código equivalente. A variável `Flame` do grafo é o membro `Flame` declarado em C++: o Blueprint derivado enxerga os componentes que a classe pai criou.',
        simplified:
          'Para a variável `Flame` aparecer no grafo, o membro precisa de um specifier de leitura para Blueprint, que é assunto da próxima aula. O desenho segue as convenções do editor, mas não reproduz sua interface.',
      },
      {
        type: 'p',
        text: 'Selecione `Holder` no painel Components de `BP_Torch` e, no painel Details, atribua uma mesh em **Static Mesh**. Selecione `Flame` e ajuste cor e intensidade. Nada disso exigiu recompilar, e o C++ não conhece nenhum caminho de asset. Esse é o arranjo: a classe C++ define **quais peças existem e como se comportam**; o Blueprint derivado define **com o que elas se parecem e quanto valem**.',
      },
      {
        type: 'callout',
        tone: 'pitfall',
        title: 'O default mudou no C++, mas o Blueprint não acompanhou',
        text: 'Se `BP_Torch` já salvou um valor próprio para uma propriedade (por exemplo, a intensidade de `Flame`), alterar o default no construtor C++ não muda o Blueprint: o valor salvo nele prevalece sobre o da classe pai. Antes de concluir que “o construtor não está rodando”, verifique no Blueprint se a propriedade mostra a seta de **restaurar o padrão**.',
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    id: 'custo',
    title: 'Custos: Tick, componentes e propagação de transform',
    kind: 'cost',
    blocks: [
      {
        type: 'p',
        text: 'Composição não é gratuita, e a conta aparece quando o nível deixa de ter dez Actors e passa a ter dez mil. Três custos nascem diretamente das decisões desta aula.',
      },
      { type: 'h', text: 'Tick: pago por objeto, por frame' },
      {
        type: 'p',
        text: 'Cada Actor e cada componente com tick habilitado registra uma função de tick no mundo. A cada frame, a engine percorre todas e chama cada uma — uma chamada virtual por objeto, com os dados de cada objeto espalhados pela memória. Isso acontece **mesmo que o corpo do seu `Tick` não faça nada**. Um `Tick` vazio em um Actor é irrelevante; em milhares de props de cenário, é tempo de frame gasto sem produzir coisa alguma.',
      },
      {
        type: 'table',
        head: ['Situação', 'Ferramenta'],
        rows: [
          ['O objeto nunca precisa de atualização por frame', '`PrimaryActorTick.bCanEverTick = false` (ou `PrimaryComponentTick`, no componente)'],
          ['Precisa só durante uma ação (uma porta abrindo)', 'Começar desligado e usar `SetActorTickEnabled(true/false)`'],
          ['Precisa de atualização, mas não a cada frame', '`PrimaryActorTick.TickInterval`, em segundos'],
          ['Precisa reagir a algo que acontece', 'Eventos e delegates: colisão, dano recebido, fim de animação'],
          ['Precisa fazer algo daqui a N segundos', 'Timers da engine, em vez de contar tempo no Tick'],
        ],
        caption: 'A pergunta de code review é sempre a mesma: “este objeto precisa mesmo ticar?”. Delegates e timers aparecem nas próximas aulas.',
      },
      {
        type: 'code',
        context: 'unreal',
        title: 'Door.cpp — pagar Tick só enquanto há movimento',
        code: code`
          ADoor::ADoor()
          {
              PrimaryActorTick.bCanEverTick = true;
              PrimaryActorTick.bStartWithTickEnabled = false;
          }

          void ADoor::Open()
          {
              SetActorTickEnabled(true);
          }

          void ADoor::Tick(float DeltaTime)
          {
              Super::Tick(DeltaTime);

              CurrentYaw = FMath::FInterpConstantTo(CurrentYaw, OpenYaw, DeltaTime, DegreesPerSecond);
              Hinge->SetRelativeRotation(FRotator(0.0, CurrentYaw, 0.0));

              if (FMath::IsNearlyEqual(CurrentYaw, OpenYaw))
              {
                  SetActorTickEnabled(false);
              }
          }
        `,
        notes: [
          { line: 4, text: 'Pode ticar, mas começa desligado. Uma porta fechada em um nível com trezentas portas custa zero por frame.' },
          { line: 16, text: '`FInterpConstantTo(atual, alvo, DeltaTime, velocidade)` aproxima o valor do alvo a uma velocidade constante, sem ultrapassá-lo.' },
          { line: 17, text: 'Girar `Hinge` gira tudo o que está anexado a ele — a folha da porta, a maçaneta — sem código extra.' },
          { line: 21, text: 'Terminou o movimento: o Actor se retira da lista de tick até a próxima chamada de `Open()`.' },
        ],
      },
      { type: 'h', text: 'Componentes de cena e propagação de transform' },
      {
        type: 'p',
        text: 'Quando um componente de cena se move, o transform de mundo de **todos os seus descendentes** precisa ser recalculado. Para os que são `UPrimitiveComponent`, isso ainda arrasta atualizações de limites, de estado de renderização e de física. Um Actor com vinte componentes de cena em uma árvore profunda, movendo-se todo frame, faz esse trabalho vinte vezes por frame — multiplicado pelo número de instâncias.',
      },
      {
        type: 'list',
        items: [
          'Capacidade sem posição é `UActorComponent`. Cada `USceneComponent` desnecessário é um transform a mais para propagar.',
          'Hierarquias rasas custam menos que profundas. Um pivô intermediário só se justifica quando algo realmente gira ou se move em torno dele.',
          'Mover a raiz de um Actor parado é barato; o caro é mover muita coisa todo frame. Objetos de cenário que nunca se movem devem ser configurados como estáticos, o que permite à engine tratá-los de forma mais barata.',
        ],
      },
      { type: 'h', text: 'Medir antes de concluir' },
      {
        type: 'p',
        text: 'Nenhuma dessas afirmações dispensa medição no seu projeto e no seu hardware. Três comandos do console (aberto, por padrão, com a tecla de acento grave durante o Play) já respondem muita coisa:',
      },
      {
        type: 'table',
        head: ['Comando', 'Mostra'],
        rows: [
          ['`stat unit`', 'Tempo total do frame e a divisão entre game thread, renderização e GPU. Diz **onde** está o gargalo'],
          ['`stat game`', 'Tempos da game thread por categoria, incluindo o tempo gasto em tick'],
          ['`dumpticks`', 'Escreve no log a lista de funções de tick registradas. Responde “quem está ticando neste nível?”. A documentação o lista na página de comandos `stat` (“Dumps info about tick functions”): se o console não reconhecer `dumpticks`, tente `stat dumpticks`'],
        ],
        caption: 'Ferramentas de primeira aproximação. A análise detalhada, com Unreal Insights, pertence a Graphics & Performance Engineering.',
      },
      {
        type: 'callout',
        tone: 'cost',
        title: 'Blueprint também tica',
        text: 'Um **Event Tick** conectado em um Blueprint habilita o tick daquele Actor e executa o grafo na máquina virtual de Blueprints a cada frame, o que custa mais por chamada do que o C++ equivalente. Em protótipos é irrelevante; em Actors que existem aos milhares, é uma das primeiras coisas a mover para C++ ou a substituir por eventos.',
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    id: 'diagnostico',
    title: 'Diagnóstico: do sintoma à causa',
    kind: 'debug',
    blocks: [
      {
        type: 'p',
        text: 'Os erros deste assunto têm assinaturas reconhecíveis. Antes de mudar código, localize o sintoma nesta tabela e faça a verificação indicada.',
      },
      {
        type: 'table',
        head: ['Sintoma', 'Causa provável', 'Primeira verificação'],
        rows: [
          [
            'O editor fecha ao abrir o projeto; o call stack contém o construtor de uma classe sua',
            'Código de gameplay no construtor, executado para o CDO',
            'O construtor chama `GetWorld()`, spawna algo ou usa outro Actor?',
          ],
          [
            'Erro fatal ao chamar `CreateDefaultSubobject` durante o jogo',
            'A função só pode ser usada em construtores',
            'Fora do construtor, o caminho é `NewObject` + `RegisterComponent`',
          ],
          [
            'O componente não aparece no painel Details, ou o ponteiro para ele fica inválido “do nada”',
            'Membro sem `UPROPERTY`',
            'Todo ponteiro para UObject guardado como membro tem a macro?',
          ],
          [
            'O Event BeginPlay do Blueprint derivado nunca dispara; componentes parecem não ter iniciado',
            'Faltou `Super::BeginPlay()` na classe C++',
            'O override chama a versão da base na primeira linha?',
          ],
          [
            '`Tick` nunca é chamado',
            '`bCanEverTick` é `false`, o tick foi desabilitado, ou o Actor ainda não começou a jogar',
            'Valor de `PrimaryActorTick.bCanEverTick` no construtor; chamadas a `SetActorTickEnabled`',
          ],
          [
            'Um componente fica na origem do mundo em vez de acompanhar o Actor',
            'Não foi anexado: sem pai, não há transform de quem herdar, e o relativo dele vale como transform de mundo (comportamento observado, não descrito na documentação: confirme movendo o Actor)',
            'Existe `SetupAttachment` para ele? O Actor tem RootComponent?',
          ],
          [
            'O valor definido no construtor não vale para instâncias existentes',
            'Um Blueprint derivado ou a instância no nível salvou outro valor',
            'A propriedade mostra a seta de restaurar o padrão no editor?',
          ],
          [
            'Crash ou comportamento estranho ao usar um Actor que “já morreu”',
            'Ponteiro para Actor destruído, testado só contra `nullptr`',
            'Trocar o teste por `IsValid(Ptr)`; conferir se o membro é `UPROPERTY`',
          ],
        ],
      },
      {
        type: 'callout',
        tone: 'english',
        title: 'Vocabulário de trabalho',
        text: 'Em reuniões, code reviews e na documentação, estes termos aparecem em inglês e viram verbos do dia a dia:',
        items: [
          '**to spawn** — criar um Actor em runtime. *“Don’t spawn actors in the constructor — the CDO has no world.”*',
          '**to attach / attachment** — tornar um componente filho de outro. *“Is the muzzle flash attached to the weapon mesh or to the root?”*',
          '**to tick** — receber atualização por frame. *“Does this actor really need to tick?”*',
          '**root component**, **default subobject**, **owner**, **outer** — usados como substantivos, sem tradução. *“The health component’s owner is the chest actor.”*',
          '**lifecycle**, **begin play**, **end play**, **pending kill** — *“Do that cleanup in EndPlay, not in the destructor.”*',
          '**composition over inheritance** — o nome do princípio. *“Make it a component instead of adding another base class.”*',
        ],
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    id: 'industria',
    title: 'Na prática de um estúdio',
    kind: 'industry',
    blocks: [
      {
        type: 'p',
        text: 'Em um RPG 3D grande, quase todo sistema de gameplay acaba tendo um componente como ponto de contato com os objetos do mundo: vida e dano, interação, inventário, facção, percepção para a IA, estado de quest. O motivo é o do início da aula, em escala: baús, portas, NPCs, criaturas e o jogador são classes sem parentesco próximo que precisam compartilhar capacidades.',
      },
      {
        type: 'list',
        items: [
          '**Herança continua existindo** onde a relação “é um” é estável e profunda: a base de personagens, a base de armas. O erro é usá-la para capacidades opcionais.',
          '**C++ define a peça; Blueprint a configura.** Engenharia entrega classes base e componentes; design e arte derivam Blueprints, atribuem assets e ajustam valores. A fronteira entre os dois lados é o tema da próxima aula.',
          '**O Actor fica fino.** Um Actor bem composto tem pouco código próprio: cria componentes, liga uns aos outros e delega. Quando uma classe de Actor cresce demais, a pergunta de revisão é qual parte dela é uma capacidade reutilizável.',
          '**Componente não é desculpa para acoplamento escondido.** Um componente que faz `GetOwner()` e converte o dono para uma classe específica só funciona naquele Actor. Bons componentes conhecem o mínimo sobre quem os carrega.',
          '**Tick é orçamento.** Em revisão de código, habilitar tick em uma classe nova pede justificativa, do mesmo jeito que uma alocação dentro de um loop.',
        ],
      },
      {
        type: 'callout',
        tone: 'industry',
        title: 'No projeto longitudinal',
        text: 'O RPG vertical slice desta formação começa aqui. O `UHealthComponent` desta aula é a primeira versão do componente que, mais adiante, vai ganhar eventos de dano, resistências e integração com o Gameplay Ability System. As decisões de hoje — base mais baixa possível, inicialização em `BeginPlay`, limpeza em `EndPlay`, nada de tick sem motivo — são as que evitam reescrevê-lo depois.',
      },
    ],
  },
];
