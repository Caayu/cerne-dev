import type { Challenge, CodeExercise, Mistake, UnrealTask } from '../../schema';
import { code } from '../../helpers';

export const mistakes: Mistake[] = [
  {
    title: 'Código de gameplay no construtor',
    symptom:
      'O editor fecha ao abrir o projeto, ou um valor “não pega”: o construtor copia uma propriedade e a instância ignora o que foi editado no painel Details.',
    cause:
      'O construtor roda para o CDO (sem mundo), roda no editor sem Play e roda antes de os valores por instância serem aplicados. `GetWorld()`, spawns, buscas por outros Actors e leituras de propriedades editáveis não têm o que precisam ali.',
    fix: 'No construtor: criar default subobjects, definir defaults, configurar o tick. Todo o resto vai para `BeginPlay` (gameplay) ou `OnConstruction` (aparência dependente de propriedades).',
    code: {
      context: 'unreal',
      title: 'Spawner.cpp',
      code: code`
        ASpawner::ASpawner()
        {
            // Quebra na criação do CDO: GetWorld() devolve nullptr.
            GetWorld()->SpawnActor<AEnemy>(GetActorLocation(), GetActorRotation());
        }

        void ASpawner::BeginPlay()
        {
            Super::BeginPlay();
            // Aqui existe um mundo em jogo e o Actor já está posicionado.
            GetWorld()->SpawnActor<AEnemy>(GetActorLocation(), GetActorRotation());
        }
      `,
      highlight: [4],
    },
  },
  {
    title: 'Ponteiro para componente sem UPROPERTY',
    symptom:
      'O componente não aparece no painel Details nem no Blueprint derivado; em casos piores, o ponteiro passa a apontar para memória inválida depois de uma recompilação com o editor aberto ou de uma coleta de lixo.',
    cause:
      'A engine só conhece os membros descritos por reflexão. Um ponteiro cru sem a macro não é seguido pelo garbage collector, não é atualizado quando o objeto é substituído e não existe para o editor.',
    fix: 'Todo membro que aponta para um UObject é declarado como `UPROPERTY()` com `TObjectPtr<T>`. Para componentes, `UPROPERTY(VisibleAnywhere)`.',
    code: {
      context: 'unreal',
      title: 'Chest.h',
      code: code`
        // Invisível para a engine:
        UStaticMeshComponent* Body;

        // Correto:
        UPROPERTY(VisibleAnywhere)
        TObjectPtr<UStaticMeshComponent> Body;
      `,
    },
  },
  {
    title: 'Esquecer a chamada a Super',
    symptom:
      'O Event BeginPlay do Blueprint derivado não dispara; componentes se comportam como se o jogo não tivesse começado; o Event Tick do Blueprint nunca roda.',
    cause:
      'Um override substitui a função da base. É a implementação de `AActor` que repassa o evento aos componentes e ao Blueprint; sem `Super::…`, esse repasse não acontece.',
    fix: 'Em `BeginPlay`, `Tick`, `EndPlay`, `OnConstruction` e `PostInitializeComponents`, chame a versão da base. `Super::BeginPlay()` na primeira linha; `Super::EndPlay(…)` na última.',
  },
  {
    title: 'Usar a função de criação errada para o momento',
    symptom:
      'Erro fatal ao chamar `CreateDefaultSubobject` fora de um construtor; ou um componente criado com `NewObject` durante o jogo que existe, mas não aparece na tela nem colide.',
    cause:
      '`CreateDefaultSubobject` depende do contexto de construção do objeto e só existe dentro de construtores. Um componente criado em runtime com `NewObject` ainda não foi registrado no mundo.',
    fix: 'Construtor: `CreateDefaultSubobject` + `SetupAttachment`. Runtime: `NewObject<T>(this)` + `RegisterComponent()` + `AttachToComponent(…)`.',
  },
  {
    title: 'Deixar o Tick ligado por inércia',
    symptom: 'O tempo de game thread cresce com o número de Actors no nível, embora quase nenhum deles esteja fazendo algo.',
    cause:
      'O modelo de classe Actor do editor já vem com `PrimaryActorTick.bCanEverTick = true` e um `Tick` vazio. Cada instância entra na lista de tick e é chamada a cada frame.',
    fix: 'Ao criar uma classe, a primeira edição é decidir o tick. Se não há atualização contínua, `bCanEverTick = false` e remova o override de `Tick`.',
  },
  {
    title: 'Testar um Actor guardado apenas contra nullptr',
    symptom: 'Crash intermitente, ou lógica que continua mirando, seguindo ou curando um alvo que já foi destruído.',
    cause:
      '`Destroy()` não zera ponteiros nem libera a memória na hora. O objeto continua existindo, marcado para destruição, até o garbage collector rodar.',
    fix: 'Use `IsValid(Ptr)` antes de acessar um Actor guardado de um frame para outro, e mantenha esse ponteiro como `UPROPERTY`.',
  },
  {
    title: 'Confundir transform relativo com transform de mundo',
    symptom: 'Um componente vai parar longe do Actor, ou “pula” ao ser anexado a outro pai.',
    cause:
      '`SetRelativeLocation` e `SetWorldLocation` recebem números em espaços diferentes. Passar uma posição de mundo para a versão relativa soma o deslocamento do pai uma segunda vez; anexar mantendo o relativo reinterpreta os mesmos números no espaço do novo pai.',
    fix: 'Antes de escrever a chamada, diga em voz alta em qual espaço o número está. Ao reanexar em runtime, escolha a regra de attachment de propósito.',
  },
];

export const exercises: CodeExercise[] = [
  {
    id: 'e-transform-hierarchy',
    title: 'Compor transforms ao longo de uma hierarquia',
    kind: 'implement',
    target: 'cpp',
    concepts: ['transform-hierarchy'],
    prompt:
      'O programa descreve quatro nós encadeados (cada um filho do anterior), com transform **relativo** simplificado: posição inteira, rotação em quartos de volta e escala uniforme inteira. Implemente `worldOf` para que devolva o transform de **mundo** de um nó. A função `rotate` já está pronta. Antes de compilar, calcule à mão a posição de mundo do nó 2 e compare.',
    requirements: [
      'Para a raiz (`parent == -1`), o transform de mundo é o próprio relativo.',
      'Para os demais: a posição relativa é multiplicada pela **escala de mundo** do pai, girada pela **rotação de mundo** do pai e somada à **posição de mundo** do pai.',
      'Rotação e escala de mundo acumulam: soma dos quartos de volta e produto das escalas.',
      'A saída é exatamente a esperada, sem warnings.',
    ],
    starter: code`
      #include <iostream>
      #include <vector>

      struct Vec2 {
          int x = 0;
          int y = 0;
      };

      // Transform simplificado: posição inteira, rotação em quartos de volta
      // (1 = 90 graus, de +X para +Y) e escala uniforme inteira.
      struct Transform {
          Vec2 position;
          int quarterTurns = 0;
          int scale = 1;
      };

      struct Node {
          int parent = -1;      // índice do pai no vetor; -1 para a raiz
          Transform relative;   // transform em relação ao pai
      };

      // Gira v: a cada quarto de volta, (x, y) vira (-y, x).
      Vec2 rotate(Vec2 v, int quarterTurns) {
          for (int i = 0; i < quarterTurns % 4; ++i) {
              v = Vec2{-v.y, v.x};
          }
          return v;
      }

      // Devolve o transform de MUNDO do nó 'index'.
      Transform worldOf(const std::vector<Node>& nodes, int index) {
          // Identifique o caso em que o nó não depende de nenhum outro.

          // Para os demais, obtenha o transform de MUNDO do pai antes de combinar.
          // Pense em quem já sabe calcular esse valor.

          // Calcule o deslocamento deste nó aplicando, na ordem do enunciado, os
          // efeitos do pai sobre a posição relativa.

          // Posicione o deslocamento no mundo.

          // Acumule rotação e escala conforme a regra de cada uma.

          // Entregue o transform composto. O return abaixo só vale para um dos casos.
          return nodes[index].relative;
      }

      int main() {
          const std::vector<Node> nodes = {
              {-1, {{100, 50}, 1, 1}},
              {0, {{40, 0}, 0, 2}},
              {1, {{10, 5}, 1, 1}},
              {2, {{20, 0}, 0, 1}},
          };
          for (int i = 0; i < static_cast<int>(nodes.size()); ++i) {
              const Transform w = worldOf(nodes, i);
              std::cout << i << ": (" << w.position.x << ", " << w.position.y << ") rot "
                        << (w.quarterTurns % 4) * 90 << " scale " << w.scale << '\n';
          }
      }
    `,
    expectedStdout: '0: (100, 50) rot 90 scale 1\n1: (100, 90) rot 90 scale 2\n2: (90, 110) rot 180 scale 2\n3: (50, 110) rot 180 scale 2\n',
    hints: [
      'O transform de mundo de um nó depende do transform de mundo do pai — que depende do avô. A função pode chamar a si mesma para o pai.',
      'A ordem importa: primeiro multiplique a posição relativa pela escala do pai, depois gire, depois some. Trocar a ordem dá outro resultado no nó 2.',
      'A escala e a rotação usadas na conta são as **de mundo** do pai, não as relativas dele. No nó 2, o pai (nó 1) tem escala de mundo 2 e rotação de mundo de um quarto de volta.',
    ],
    solution: {
      code: code`
        #include <iostream>
        #include <vector>

        struct Vec2 {
            int x = 0;
            int y = 0;
        };

        // Transform simplificado: posição inteira, rotação em quartos de volta
        // (1 = 90 graus, de +X para +Y) e escala uniforme inteira.
        struct Transform {
            Vec2 position;
            int quarterTurns = 0;
            int scale = 1;
        };

        struct Node {
            int parent = -1;      // índice do pai no vetor; -1 para a raiz
            Transform relative;   // transform em relação ao pai
        };

        // Gira v: a cada quarto de volta, (x, y) vira (-y, x).
        Vec2 rotate(Vec2 v, int quarterTurns) {
            for (int i = 0; i < quarterTurns % 4; ++i) {
                v = Vec2{-v.y, v.x};
            }
            return v;
        }

        Transform worldOf(const std::vector<Node>& nodes, int index) {
            // Referência const: acessa o nó sem copiá-lo.
            const Node& node = nodes[index];
            // Caso base da recursão: na raiz, relativo e mundo são iguais.
            if (node.parent < 0) {
                return node.relative;
            }

            // A chamada recursiva resolve todos os ancestrais. Cada nível usa um frame de
            // stack, e consultar muitos nós recalcula cadeias; uma engine guarda o resultado.
            const Transform parent = worldOf(nodes, node.parent);
            // Primeiro a escala de mundo do pai sobre a posição relativa.
            const Vec2 scaled{node.relative.position.x * parent.scale, node.relative.position.y * parent.scale};
            // Depois a rotação de mundo do pai. Inverter a ordem muda o significado da
            // composição quando a escala não é uniforme.
            const Vec2 offset = rotate(scaled, parent.quarterTurns);

            Transform world;
            // Por último a translação: soma a posição de mundo do pai.
            world.position = Vec2{parent.position.x + offset.x, parent.position.y + offset.y};
            // Rotações em quartos de volta se acumulam por soma.
            world.quarterTurns = parent.quarterTurns + node.relative.quarterTurns;
            // Escalas uniformes se acumulam por multiplicação.
            world.scale = parent.scale * node.relative.scale;
            // Devolve um valor próprio; nenhum nó foi modificado.
            return world;
        }

        int main() {
            const std::vector<Node> nodes = {
                {-1, {{100, 50}, 1, 1}},
                {0, {{40, 0}, 0, 2}},
                {1, {{10, 5}, 1, 1}},
                {2, {{20, 0}, 0, 1}},
            };
            for (int i = 0; i < static_cast<int>(nodes.size()); ++i) {
                const Transform w = worldOf(nodes, i);
                std::cout << i << ": (" << w.position.x << ", " << w.position.y << ") rot "
                          << (w.quarterTurns % 4) * 90 << " scale " << w.scale << '\n';
            }
        }
      `,
      explanation:
        'A recursão espelha a definição: mundo(filho) = mundo(pai) ∘ relativo(filho). No nó 2, o pai tem posição de mundo `(100, 90)`, um quarto de volta e escala 2; o relativo `(10, 5)` vira `(20, 10)` pela escala, `(-10, 20)` pela rotação e `(90, 110)` pela soma. Repare que esta versão recalcula a cadeia inteira a cada chamada. Uma engine não pode se dar a esse luxo: ela guarda o transform de mundo de cada componente e o recalcula só quando algum ancestral muda — é a propagação de transform cujo custo a aula discute.',
      notes: [
        { line: 34, text: 'Caso base: a raiz não tem pai, então relativo e mundo coincidem.' },
        { line: 40, text: 'O transform de mundo do pai já carrega o efeito de todos os ancestrais.' },
        { line: 42, text: 'Escala primeiro: usa a escala **de mundo** do pai.' },
        { line: 45, text: 'Depois a rotação de mundo do pai; a translação vem na linha 49.' },
      ],
    },
  },
  {
    id: 'e-entity-components',
    title: 'Uma entidade dona dos seus componentes',
    kind: 'implement',
    target: 'cpp',
    concepts: ['component-composition', 'actor-lifecycle'],
    prompt:
      'Este é o mini-modelo da aula com três lacunas. Hoje a entidade chama `tick` em todos os componentes, inclusive nos que não pediram; nunca destrói o que criou; e pode ser copiada, o que duplicaria a posse dos ponteiros. Corrija as três coisas na classe `Entity`, sem alterar os componentes nem `main`.',
    requirements: [
      '`Entity::tick` só chama `tick` nos componentes com `canEverTick == true`.',
      'O destrutor de `Entity` destrói os componentes na ordem **inversa** da criação.',
      'Copiar uma `Entity` é erro de compilação (construtor de cópia e atribuição de cópia removidos).',
      '`Entity torch;` continua compilando.',
      'A saída é exatamente a esperada, sem warnings.',
    ],
    starter: code`
      #include <iostream>
      #include <vector>

      struct Component {
          bool canEverTick = false;
          virtual ~Component() = default;
          virtual void beginPlay() {}
          virtual void tick(float /*dt*/) {}
      };

      struct Health : Component {
          float current = 0.0f;
          ~Health() override { std::cout << "destroy Health\n"; }
          void beginPlay() override {
              current = 100.0f;
              std::cout << "Health ready\n";
          }
          void tick(float /*dt*/) override { std::cout << "Health tick (wasted)\n"; }
      };

      struct Flicker : Component {
          int frames = 0;
          Flicker() { canEverTick = true; }
          ~Flicker() override { std::cout << "destroy Flicker\n"; }
          void tick(float /*dt*/) override {
              ++frames;
              std::cout << "Flicker tick " << frames << '\n';
          }
      };

      class Entity {
      public:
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
              // Nem todo componente quer atualização por frame. Consulte a escolha de cada um
              // antes de chamá-lo.
              for (Component* c : components_) c->tick(dt);
          }

          // A entidade criou cada componente, então precisa encerrá-los quando ela
          // acabar, começando pelo criado por último.

          // Duas entidades não podem possuir os mesmos ponteiros. Proíba cada forma
          // de copiar, e verifique se criar uma Entity vazia continua possível.

      private:
          std::vector<Component*> components_;
      };

      int main() {
          Entity torch;
          torch.add<Health>();
          torch.add<Flicker>();

          torch.beginPlay();
          torch.tick(0.016f);
          torch.tick(0.016f);
      }
    `,
    expectedStdout: 'Health ready\nFlicker tick 1\nFlicker tick 2\ndestroy Flicker\ndestroy Health\n',
    hints: [
      'Para percorrer um `std::vector` de trás para a frente com índice, comece em `size()` e use `i - 1` como posição, parando quando `i` chegar a zero. Um índice sem sinal nunca fica negativo.',
      'Remover a cópia: `Entity(const Entity&) = delete;` e `Entity& operator=(const Entity&) = delete;`.',
      'Depois de declarar qualquer construtor — inclusive um removido com `= delete` —, o compilador deixa de gerar o construtor padrão. Peça-o de volta com `Entity() = default;`.',
    ],
    solution: {
      code: code`
        #include <cstddef>
        #include <iostream>
        #include <vector>

        struct Component {
            bool canEverTick = false;
            virtual ~Component() = default;
            virtual void beginPlay() {}
            virtual void tick(float /*dt*/) {}
        };

        struct Health : Component {
            float current = 0.0f;
            ~Health() override { std::cout << "destroy Health\n"; }
            void beginPlay() override {
                current = 100.0f;
                std::cout << "Health ready\n";
            }
            void tick(float /*dt*/) override { std::cout << "Health tick (wasted)\n"; }
        };

        struct Flicker : Component {
            int frames = 0;
            Flicker() { canEverTick = true; }
            ~Flicker() override { std::cout << "destroy Flicker\n"; }
            void tick(float /*dt*/) override {
                ++frames;
                std::cout << "Flicker tick " << frames << '\n';
            }
        };

        class Entity {
        public:
            // Mantém a construção sem argumentos, que deixaria de ser gerada porque um
            // construtor de cópia foi declarado.
            Entity() = default;
            // A entidade é a dona: o destrutor é o lugar da liberação.
            ~Entity() {
                // Percorre de trás para frente, imitando a ordem inversa de construção. O índice
                // é sem sinal, por isso a condição é i > 0.
                for (std::size_t i = components_.size(); i > 0; --i) {
                    // Pelo destrutor virtual de Component, o tipo derivado é destruído por inteiro.
                    delete components_[i - 1];
                }
            }
            // Uma cópia membro a membro duplicaria os ponteiros e causaria double free.
            Entity(const Entity&) = delete;
            // A atribuição teria o mesmo problema.
            Entity& operator=(const Entity&) = delete;

            template <typename T>
            T* add() {
                // Cada componente é uma alocação separada no heap.
                T* component = new T();
                // O vector guarda o ponteiro; ele não destrói o objeto apontado.
                components_.push_back(component);
                return component;
            }

            void beginPlay() {
                for (Component* c : components_) c->beginPlay();
            }

            void tick(float dt) {
                for (Component* c : components_) {
                    // Filtra antes da chamada virtual, evitando trabalho por frame desnecessário.
                    if (c->canEverTick) c->tick(dt);
                }
            }

        private:
            std::vector<Component*> components_;
        };

        int main() {
            Entity torch;
            torch.add<Health>();
            torch.add<Flicker>();

            torch.beginPlay();
            torch.tick(0.016f);
            torch.tick(0.016f);
        }
      `,
      explanation:
        'As três correções são as três responsabilidades de um dono. Filtrar o tick é a versão em miniatura de `bCanEverTick`: quem não pediu não paga. Destruir na ordem inversa repete a regra dos destrutores de C++ — o que foi criado por último pode depender do que veio antes. E remover a cópia impede que duas entidades acreditem ser donas dos mesmos componentes, o que terminaria em dois `delete` no mesmo endereço. Na Unreal você não escreve nenhuma dessas três coisas: a posse é declarada com `UPROPERTY`, e a destruição é feita pela engine. O que não muda é a pergunta “quem é o dono disto?”.',
      notes: [
        { line: 36, text: 'Necessário porque a linha 47 declara um construtor: sem isto, `Entity torch;` não compilaria.' },
        { line: 41, text: 'Índice sem sinal: a condição `i > 0` com acesso em `i - 1` evita o estouro que `i >= 0` causaria.' },
        { line: 67, text: 'Com o filtro, `Health::tick` deixa de ser chamado e a linha “wasted” some da saída.' },
      ],
    },
  },
  {
    id: 'e-ctor-side-effects',
    title: 'O inimigo que ninguém spawnou',
    kind: 'debug',
    target: 'cpp',
    concepts: ['actor-lifecycle', 'uobject-basics'],
    prompt:
      'Este programa imita, em C++ padrão, o que a Unreal faz com cada classe: existe um objeto-modelo (`g_classDefault`) criado antes de o jogo começar. O contador de inimigos vivos está errado. Rode, observe a saída, explique a diferença para si mesmo e corrija o programa **sem remover o objeto-modelo**.',
    requirements: [
      'O objeto-modelo continua existindo e não conta como inimigo vivo.',
      'O contador sobe quando um inimigo entra no jogo e desce quando ele sai.',
      'O construtor não tem efeitos fora do próprio objeto.',
      'A saída é exatamente a esperada, sem warnings.',
    ],
    starter: code`
      #include <iostream>

      int g_aliveEnemies = 0;

      class Enemy {
      public:
          // Este construtor roda para todo objeto, inclusive o modelo. Quais linhas
          // preparam o objeto e quais afetam algo fora dele?
          Enemy() : health_(200) {
              ++g_aliveEnemies;   // "um inimigo entrou no jogo"
          }
          void beginPlay() {
              // Este é o momento em que o inimigo passa a participar do jogo. O que deve
              // acontecer aqui?

          }
          void endPlay() {
              // Este é o evento oposto. Mantenha a contagem coerente com a entrada.

          }
          int health() const { return health_; }

      private:
          int health_;
      };

      // Como na engine: um objeto-modelo por classe, criado antes de o jogo começar.
      const Enemy g_classDefault;

      int main() {
          std::cout << "default health: " << g_classDefault.health() << '\n';

          Enemy a;
          Enemy b;
          a.beginPlay();
          b.beginPlay();
          std::cout << "alive: " << g_aliveEnemies << '\n';

          b.endPlay();
          std::cout << "alive after one death: " << g_aliveEnemies << '\n';
      }
    `,
    expectedStdout: 'default health: 200\nalive: 2\nalive after one death: 1\n',
    hints: [
      'Quantos objetos `Enemy` são construídos neste programa? Conte também os que não estão dentro de `main`.',
      'O comentário do construtor diz “entrou no jogo”. Construir um objeto e entrar no jogo são o mesmo evento?',
      'O programa já tem um par de funções que marca a entrada e a saída do jogo. O contador pertence a elas.',
    ],
    solution: {
      code: code`
        #include <iostream>

        int g_aliveEnemies = 0;

        class Enemy {
        public:
            // O construtor só inicializa o próprio objeto. Pode rodar para o modelo sem
            // alterar o estado do jogo.
            Enemy() : health_(200) {}
            // Entrar no jogo é um evento explícito; só aqui o inimigo é contado.
            void beginPlay() { ++g_aliveEnemies; }
            // Desfaz exatamente o efeito da entrada, mantendo o par simétrico.
            void endPlay() { --g_aliveEnemies; }
            // Leitura sem modificação.
            int health() const { return health_; }

        private:
            int health_;
        };

        // Como na engine: um objeto-modelo por classe, criado antes de o jogo começar.
        // Existe antes de main, como o CDO existe antes do jogo; não chama beginPlay.
        const Enemy g_classDefault;

        int main() {
            std::cout << "default health: " << g_classDefault.health() << '\n';

            Enemy a;
            Enemy b;
            // Somente objetos que entram em jogo afetam o contador.
            a.beginPlay();
            b.beginPlay();
            std::cout << "alive: " << g_aliveEnemies << '\n';

            b.endPlay();
            std::cout << "alive after one death: " << g_aliveEnemies << '\n';
        }
      `,
      explanation:
        'O original imprimia `alive: 3`: o construtor rodou três vezes, e uma delas foi para o objeto-modelo, que nunca entrou em jogo algum. O defeito não é a existência do modelo, e sim o construtor ter um efeito fora do próprio objeto. Na Unreal é a mesma situação, com consequências maiores: o CDO passa pelo seu construtor quando o módulo carrega, e qualquer registro, contagem ou spawn feito ali acontece para um objeto que não está em mundo nenhum. Entrar no jogo é `BeginPlay`; sair é `EndPlay`.',
      notes: [
        { line: 9, text: 'O construtor agora só inicializa o próprio objeto. Pode rodar quantas vezes a engine quiser.' },
        { line: 11, text: 'O efeito global mora no evento que realmente significa “entrou no jogo”.' },
        { line: 13, text: 'E é desfeito no evento simétrico. O par é o que mantém a contagem correta.' },
      ],
    },
  },
  {
    id: 'e-review-chest',
    title: 'Code review: o baú que veio no pull request',
    kind: 'review',
    target: 'unreal',
    concepts: ['uobject-basics', 'component-composition', 'actor-lifecycle', 'actor-model'],
    prompt:
      'Você é o revisor deste pull request. O código compila. Escreva os comentários de revisão: para cada problema, diga **o que acontece** se ele ficar como está e **qual é a correção**. Depois reescreva os dois arquivos. Só então compare com a solução. Há pelo menos seis problemas.',
    requirements: [
      'Encontrar o membro que a engine não enxerga, e dizer a consequência.',
      'Encontrar as duas linhas do construtor que não pertencem a um construtor, e dizer para onde vão.',
      'Avaliar a escolha do RootComponent e a hierarquia de attachment, considerando que a tampa gira para abrir.',
      'Encontrar os problemas nos dois eventos do ciclo de vida.',
      'Justificar a decisão sobre o Tick.',
    ],
    starter: code`
      // ---------- Chest.h ----------
      UCLASS()
      class MYGAME_API AChest : public AActor
      {
          GENERATED_BODY()

      public:
          AChest();
          virtual void Tick(float DeltaTime) override;

      protected:
          virtual void BeginPlay() override;

      private:
          UStaticMeshComponent* Body;

          UPROPERTY(VisibleAnywhere)
          TObjectPtr<UStaticMeshComponent> Lid;

          UPROPERTY(EditAnywhere)
          int32 Gold = 50;

          int32 GoldLeft = 0;
      };

      // ---------- Chest.cpp ----------
      AChest::AChest()
      {
          PrimaryActorTick.bCanEverTick = true;

          Body = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Body"));
          Lid = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Lid"));
          SetRootComponent(Lid);

          GoldLeft = Gold;
          GetWorld()->SpawnActor<AGlowEffect>(GetActorLocation(), GetActorRotation());
      }

      void AChest::BeginPlay()
      {
          UE_LOG(LogTemp, Log, TEXT("%s pronto"), *GetName());
      }

      void AChest::Tick(float DeltaTime)
      {
      }
    `,
    hints: [
      'Percorra os membros perguntando, para cada ponteiro: a engine sabe que isto existe?',
      'Percorra o construtor perguntando, para cada linha: isto funcionaria para um objeto que não está em nenhum mundo e ainda não recebeu os valores do editor?',
      'Desenhe a árvore de componentes que este construtor produz. Quem é filho de quem? O que acontece com a posição do Actor quando a tampa gira?',
      'Nos overrides, procure a linha que deveria estar lá e não está.',
    ],
    solution: {
      code: code`
        // ---------- Chest.h ----------
        UCLASS()
        class MYGAME_API AChest : public AActor
        {
            GENERATED_BODY()

        public:
            AChest();

        protected:
            // O override de Tick foi removido junto com o trabalho por frame inexistente.
            virtual void BeginPlay() override;

        private:
            // UPROPERTY torna a referência visível à reflexão e ao garbage collector.
            UPROPERTY(VisibleAnywhere)
            TObjectPtr<UStaticMeshComponent> Body;

            UPROPERTY(VisibleAnywhere)
            TObjectPtr<UStaticMeshComponent> Lid;

            UPROPERTY(EditAnywhere)
            int32 Gold = 50;

            // Estado de runtime, derivado do valor configurado em Gold.
            int32 GoldLeft = 0;
        };

        // ---------- Chest.cpp ----------
        AChest::AChest()
        {
            // Desliga a atualização por frame, economizando CPU em cada baú.
            PrimaryActorTick.bCanEverTick = false;

            // Subobjetos padrão são criados no construtor.
            Body = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Body"));
            // O corpo é a referência espacial do Actor.
            SetRootComponent(Body);

            Lid = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Lid"));
            // A tampa é filha do corpo: pode girar sem mover o baú inteiro.
            Lid->SetupAttachment(Body);
        }

        void AChest::BeginPlay()
        {
            // Executa a inicialização da base primeiro.
            Super::BeginPlay();

            // No construtor, o valor editado na instância ainda não estava aplicado.
            GoldLeft = Gold;
            // Criar outro Actor exige um mundo em jogo.
            GetWorld()->SpawnActor<AGlowEffect>(GetActorLocation(), GetActorRotation());
            UE_LOG(LogTemp, Log, TEXT("%s pronto"), *GetName());
        }
      `,
      explanation:
        'Os sete problemas: (1) `Body` é um ponteiro sem `UPROPERTY` — invisível para o garbage collector e para o editor, então ninguém consegue atribuir a mesh do corpo. (2) A raiz é `Lid`, a peça que gira: abrir o baú giraria o próprio Actor e tudo o que dependesse da posição dele. A raiz deve ser o corpo, fixo. (3) `Body` não é anexado a nada: fica solto, fora da hierarquia, e não acompanha o Actor. Depois da correção, `Lid` é filho de `Body`. (4) `GoldLeft = Gold` no construtor copia sempre o default da classe, ignorando o valor editado por instância. (5) `SpawnActor` no construtor quebra na criação do CDO, que não tem mundo. Os dois vão para `BeginPlay`. (6) `BeginPlay` não chama `Super::BeginPlay()`: componentes e Blueprint derivado não recebem o evento. (7) O Tick está habilitado para um corpo vazio, que ainda por cima não chama `Super::Tick`: custo por frame em cada baú do jogo, sem função. A correção remove o override e desliga o tick. Uma versão melhor ainda colocaria um pivô (`USceneComponent`) na dobradiça, como pai da tampa — foi o desenho da porta nesta aula.',
      notes: [
        { line: 16, text: 'Agora a engine conhece o membro, e o designer consegue selecionar o componente.' },
        { line: 33, text: 'Um baú parado não tem o que atualizar a cada frame.' },
        { line: 38, text: 'A raiz é a peça que não se move.' },
        { line: 48, text: 'Primeira linha de qualquer override de `BeginPlay`.' },
        { line: 51, text: 'Lido depois que o valor da instância foi aplicado.' },
      ],
    },
  },
];

export const unrealTasks: UnrealTask[] = [
  {
    id: 't-build-torch',
    title: 'Construir a tocha e conferir a árvore de componentes',
    goal: 'Escrever `UHealthComponent` e `ATorch`, derivar um Blueprint para os assets e verificar no editor que a estrutura criada no construtor é a que você desenhou.',
    steps: [
      'No editor, use **Tools → New C++ Class**. Crie primeiro uma classe com base **Actor Component** chamada `HealthComponent`, depois uma com base **Actor** chamada `Torch`.',
      'Escreva os quatro arquivos como na seção “Uma tocha completa em Unreal C++”. Troque `MYGAME_API` pela macro do seu módulo (o nome do projeto em maiúsculas seguido de `_API`; ela já aparece nos arquivos gerados).',
      'Feche o editor, compile pelo Visual Studio e abra o projeto de novo. Mudanças em headers e em construtores são exatamente o caso em que o ciclo completo é o mais confiável.',
      'No Content Browser, localize a classe `Torch` em **C++ Classes**, clique com o botão direito e crie um Blueprint derivado chamado `BP_Torch`.',
      'Abra `BP_Torch`. No painel **Components**, selecione `Holder` e atribua uma mesh qualquer em **Static Mesh** (as formas básicas da engine servem). Selecione `Flame` e ajuste cor e intensidade.',
      'Arraste duas instâncias de `BP_Torch` para o nível, em posições e rotações diferentes, e inicie o Play.',
      'Com o jogo rodando, selecione uma instância no Outliner e inspecione seus componentes no painel Details.',
    ],
    evidence: [
      'No painel Components de `BP_Torch`, a árvore é `Root` → `Holder` → `Flame`, e `Health` aparece fora da hierarquia.',
      'As duas tochas oscilam a intensidade da luz durante o Play.',
      'Girar ou mover uma tocha no nível leva a luz junto, sem nenhum código para isso.',
      'O Output Log mostra uma linha de `BeginPlay` por tocha ao iniciar e uma de `EndPlay` por tocha ao parar.',
    ],
  },
  {
    id: 't-lifecycle-log',
    title: 'Registrar o ciclo de vida no Output Log',
    goal: 'Ver, com os próprios olhos, o construtor rodando para o CDO e a ordem real das chamadas em um Actor colocado no nível e em um Actor destruído durante o jogo.',
    steps: [
      'Acrescente a `ATorch` os overrides de `OnConstruction` e `PostInitializeComponents`, e um `UE_LOG` em cada ponto do ciclo de vida, como no código abaixo.',
      'Em `BeginPlay`, depois do log, chame `SetLifeSpan(5.0f)` — a engine destruirá o Actor cinco segundos depois.',
      'Feche o editor, compile e abra o projeto. Antes de qualquer Play, abra **Window → Output Log** e filtre por `[ctor]`.',
      'Mova uma das tochas no nível e observe o log.',
      'Inicie o Play, espere mais de cinco segundos e pare. Leia a sequência completa.',
      'Abra `EngineTypes.h` pelo Visual Studio (pesquise por `EEndPlayReason`) e traduza os números que apareceram no log de `EndPlay`.',
    ],
    code: [
      {
        context: 'unreal',
        title: 'Torch.h — acrescente à seção protected',
        code: code`
          virtual void OnConstruction(const FTransform& Transform) override;
          virtual void PostInitializeComponents() override;
        `,
      },
      {
        context: 'unreal',
        title: 'Torch.cpp — logs de ciclo de vida',
        code: code`
          ATorch::ATorch()
          {
              // ... criação dos componentes, como antes ...

              UE_LOG(LogTemp, Log, TEXT("[ctor] %s"), *GetName());
          }

          void ATorch::OnConstruction(const FTransform& Transform)
          {
              Super::OnConstruction(Transform);
              UE_LOG(LogTemp, Log, TEXT("[OnConstruction] %s"), *GetName());
          }

          void ATorch::PostInitializeComponents()
          {
              Super::PostInitializeComponents();
              UE_LOG(LogTemp, Log, TEXT("[PostInitializeComponents] %s"), *GetName());
          }

          void ATorch::BeginPlay()
          {
              Super::BeginPlay();

              BaseIntensity = Flame->Intensity;
              UE_LOG(LogTemp, Log, TEXT("[BeginPlay] %s"), *GetName());
              SetLifeSpan(5.0f);
          }

          void ATorch::EndPlay(const EEndPlayReason::Type EndPlayReason)
          {
              UE_LOG(LogTemp, Log, TEXT("[EndPlay] %s, motivo %d"), *GetName(), static_cast<int32>(EndPlayReason));

              Super::EndPlay(EndPlayReason);
          }
        `,
        notes: [
          { line: 26, text: '`SetLifeSpan(segundos)` agenda a destruição do Actor. É um dos caminhos que a documentação lista para o `EndPlay`.' },
          { line: 31, text: 'O motivo é uma enumeração; aqui ele é impresso como número, para você mesmo fazer a tradução lendo a declaração na engine.' },
        ],
      },
    ],
    evidence: [
      'Antes de qualquer Play, o log contém uma linha `[ctor]` cujo nome começa com `Default__`: é o CDO.',
      'Mover uma tocha no editor produz novas linhas de `[OnConstruction]`, sem Play.',
      'Durante o Play, cada tocha registra `[PostInitializeComponents]` antes de `[BeginPlay]`.',
      'O `[EndPlay]` das tochas que viveram cinco segundos traz um motivo; anotei qual valor de `EEndPlayReason` ele representa e em que ele diferiria se eu parasse o Play antes dos cinco segundos.',
    ],
  },
  {
    id: 't-tick-cost',
    title: 'Medir o custo de um Tick vazio em milhares de Actors',
    goal: 'Obter, na sua máquina, a diferença de tempo de game thread entre milhares de Actors com tick habilitado e os mesmos Actors sem tick — e aprender a perguntar à engine quem está ticando.',
    steps: [
      'Crie uma classe Actor `TickProbe` com um `USceneComponent` como raiz, `PrimaryActorTick.bCanEverTick = true` e um `Tick` que só chama `Super::Tick(DeltaTime)`.',
      'Crie uma classe Actor `ProbeSpawner` que, em `BeginPlay`, spawna `Count` instâncias de `ATickProbe` em grade, como no código abaixo. Coloque um `ProbeSpawner` em um nível vazio.',
      'Inicie o Play, abra o console e rode `stat unit`. Anote o valor de **Game**. Rode `stat game` e localize as linhas de tempo de tick.',
      'Ainda no Play, rode `dumpticks` e procure no Output Log quantas funções de tick estão registradas.',
      'Pare o jogo. Mude o construtor de `ATickProbe` para `bCanEverTick = false`, recompile e repita as três medições.',
      'Repita com `Count` dez vezes maior e dez vezes menor. Registre tudo em uma tabela.',
    ],
    code: [
      {
        context: 'unreal',
        title: 'ProbeSpawner.cpp',
        code: code`
          void AProbeSpawner::BeginPlay()
          {
              Super::BeginPlay();

              for (int32 Index = 0; Index < Count; ++Index)
              {
                  const FVector Offset((Index % 100) * 100.0, (Index / 100) * 100.0, 0.0);
                  GetWorld()->SpawnActor<ATickProbe>(GetActorLocation() + Offset, FRotator::ZeroRotator);
              }
          }
        `,
        notes: [
          { line: 5, text: '`Count` é um membro `UPROPERTY(EditAnywhere) int32 Count = 10000;` declarado no header, para você alterá-lo no editor sem recompilar.' },
          { line: 7, text: 'Divisão inteira e resto distribuem os Actors em linhas de cem. A posição não influencia a medição; serve para você enxergá-los.' },
        ],
      },
    ],
    evidence: [
      'Tenho uma tabela com o tempo de Game de `stat unit` para as combinações de quantidade e tick ligado/desligado.',
      'Com o tick ligado, `dumpticks` lista uma função de tick por instância de `ATickProbe`; com ele desligado, elas não aparecem.',
      'Sei dizer, com os meus números, a partir de quantos Actors o Tick vazio passa a pesar no orçamento de um frame de 60 FPS (16,6 ms).',
      'Anotei o que mais mudou entre as medições e que pode ter contaminado o resultado (janela do editor, outros Actors do nível, build de desenvolvimento).',
    ],
  },
];

export const challenges: Challenge[] = [
  {
    id: 'ch-endplay-reasons',
    title: 'Provocar cada motivo de EndPlay',
    text: 'Com os logs da prática de ciclo de vida, faça uma tocha receber `EndPlay` por cada um dos motivos de `EEndPlayReason` que você conseguir provocar: destruição explícita, fim do Play in Editor, troca de mapa (o console aceita `open NomeDoMapa`) e encerramento da aplicação. Para quais deles você precisou rodar o jogo fora do editor? Em qual deles `Destroy()` nunca foi chamado? Escreva, em uma frase por motivo, um exemplo de limpeza que só faria sentido naquele caso.',
  },
  {
    id: 'ch-runtime-component',
    title: 'Um componente que nasce durante o jogo',
    text: 'Faça `ATorch` ganhar uma segunda luz cinco segundos depois do `BeginPlay`, criada com `NewObject`, registrada e anexada a `Holder`. Verifique no painel Details, com o jogo rodando, onde ela aparece na árvore. Depois responda experimentando: o que acontece se você não chamar `RegisterComponent()`? E se anexar com `KeepWorldTransform` em vez de `KeepRelativeTransform`? Por fim, remova a luz com `DestroyComponent()` e confirme que ela some da árvore.',
  },
  {
    id: 'ch-read-source',
    title: 'Ler o BeginPlay da engine',
    text: 'Abra `Actor.cpp` no código-fonte da engine (o Visual Studio chega lá com **Go To Definition** em `Super::BeginPlay`). Localize `AActor::BeginPlay` e a função que o chama, `AActor::DispatchBeginPlay`. Responda por escrito, citando os nomes das funções que encontrou: onde o `BeginPlay` dos componentes é disparado? Onde o evento do Blueprint é chamado? Existe alguma verificação que detecta um override que esqueceu de chamar `Super`? Não confie em resumos de terceiros: o exercício é ler o código.',
  },
  {
    id: 'ch-vertical-slice-props',
    title: 'Projetar três objetos do vertical slice',
    open: true,
    text: 'Projete, implemente e defenda a composição de três objetos do RPG: um **baú interativo** (abre, guarda itens, pode estar trancado), uma **porta** (abre por interação ou por alavanca, pode ser destruída) e um **inimigo sentinela** (vigia uma área, gira a cabeça, tem vida). Para cada um, entregue: a lista de componentes com a classe base de cada um e a justificativa da base; o RootComponent e por que ele; o desenho da hierarquia de attachment; quais partes ticam, quando e por quê; e o que acontece em `BeginPlay` e em `EndPlay`. Identifique os componentes que os três compartilham e escreva-os uma vez. Implemente pelo menos um dos três na Unreal, meça o custo com vinte, duzentas e duas mil instâncias, e escreva uma página defendendo suas decisões — incluindo uma alternativa que você considerou e descartou, com o motivo. Faça isso sem assistência de IA: o objetivo é que as decisões sejam suas e que você consiga sustentá-las em uma revisão.',
  },
];
