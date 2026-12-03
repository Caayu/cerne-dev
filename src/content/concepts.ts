import type { Concept } from './schema';

/**
 * Grafo de conceitos das aulas produzidas.
 *
 * Um conceito é a menor unidade avaliada: toda questão e todo exercício
 * declara quais conceitos evidencia, e é isso que alimenta o mapa de
 * conhecimentos, a identificação de dificuldades e as revisões cumulativas.
 *
 * Regras:
 *  - `requires` só pode apontar para conceitos já definidos (grafo acíclico).
 *  - Ao produzir uma aula nova, acrescente seus conceitos aqui primeiro.
 */
export const concepts: Concept[] = [
  /* ---------- cpp-build-pipeline ---------- */
  {
    id: 'translation-unit',
    name: 'Translation unit',
    summary: 'Um .cpp depois do pré-processamento: a unidade que o compilador enxerga isoladamente.',
    lessonId: 'cpp-build-pipeline',
    requires: [],
  },
  {
    id: 'preprocessor',
    name: 'Pré-processador e #include',
    summary: 'Substituição textual antes da compilação: #include, #define, include guards.',
    lessonId: 'cpp-build-pipeline',
    requires: [],
  },
  {
    id: 'declaration-definition',
    name: 'Declaração × definição',
    summary: 'Declarar anuncia que algo existe; definir cria. A One Definition Rule governa as definições.',
    lessonId: 'cpp-build-pipeline',
    requires: ['translation-unit'],
  },
  {
    id: 'object-files',
    name: 'Compilação e object files',
    summary: 'Cada translation unit vira um object file com código de máquina e uma tabela de símbolos.',
    lessonId: 'cpp-build-pipeline',
    requires: ['translation-unit', 'preprocessor'],
  },
  {
    id: 'linking',
    name: 'Linking e resolução de símbolos',
    summary: 'O linker conecta referências a definições entre object files e bibliotecas.',
    lessonId: 'cpp-build-pipeline',
    requires: ['object-files', 'declaration-definition'],
  },

  /* ---------- cpp-types-memory ---------- */
  {
    id: 'object-representation',
    name: 'Representação de objetos',
    summary: 'Todo valor ocupa bytes: sizeof, ordem dos bytes e o tipo como interpretação desses bytes.',
    lessonId: 'cpp-types-memory',
    requires: [],
  },
  {
    id: 'integer-representation',
    name: 'Inteiros: sinal, largura e overflow',
    summary: 'Complemento de dois, tipos de largura fixa, wrap de unsigned e overflow de signed como UB.',
    lessonId: 'cpp-types-memory',
    requires: ['object-representation'],
  },
  {
    id: 'floating-point',
    name: 'Ponto flutuante',
    summary: 'IEEE 754: sinal, expoente e mantissa; precisão finita e por que comparar com tolerância.',
    lessonId: 'cpp-types-memory',
    requires: ['object-representation'],
  },
  {
    id: 'type-conversions',
    name: 'Inicialização e conversões',
    summary: 'Formas de inicialização, conversões implícitas, narrowing e por que preferir chaves.',
    lessonId: 'cpp-types-memory',
    requires: ['integer-representation', 'floating-point'],
  },
  {
    id: 'alignment-padding',
    name: 'Alinhamento e padding',
    summary: 'Cada tipo tem um alinhamento; o compilador insere padding e a ordem dos membros muda o sizeof.',
    lessonId: 'cpp-types-memory',
    requires: ['object-representation'],
  },

  /* ---------- cpp-stack-heap-lifetime ---------- */
  {
    id: 'storage-duration',
    name: 'Storage duration',
    summary: 'Automática, estática, dinâmica e de thread: quem decide quando a memória existe.',
    lessonId: 'cpp-stack-heap-lifetime',
    requires: ['object-representation'],
  },
  {
    id: 'stack-frames',
    name: 'Call stack e stack frames',
    summary: 'Cada chamada empilha um frame com parâmetros, locais e endereço de retorno.',
    lessonId: 'cpp-stack-heap-lifetime',
    requires: ['storage-duration'],
  },
  {
    id: 'heap-allocation',
    name: 'Alocação dinâmica',
    summary: 'new/delete pedem memória ao allocator; custo, fragmentação e por que jogos evitam alocar por frame.',
    lessonId: 'cpp-stack-heap-lifetime',
    requires: ['storage-duration'],
  },
  {
    id: 'object-lifetime',
    name: 'Lifetime de objetos',
    summary: 'Lifetime é diferente de storage: começa após a construção e termina na destruição.',
    lessonId: 'cpp-stack-heap-lifetime',
    requires: ['stack-frames', 'heap-allocation'],
  },
  {
    id: 'memory-bugs',
    name: 'Erros de memória',
    summary: 'Leak, dangling, use-after-free e double free: causas, sintomas e como investigar.',
    lessonId: 'cpp-stack-heap-lifetime',
    requires: ['object-lifetime'],
  },

  /* ---------- cpp-pointers-references ---------- */
  {
    id: 'pointers',
    name: 'Endereços e ponteiros',
    summary: 'Um ponteiro é um valor que guarda um endereço; &, * e -> e o que cada um faz.',
    lessonId: 'cpp-pointers-references',
    requires: ['object-representation', 'stack-frames'],
  },
  {
    id: 'references',
    name: 'Referências',
    summary: 'Um segundo nome para um objeto existente: não é reatribuível e não pode ser nula.',
    lessonId: 'cpp-pointers-references',
    requires: ['pointers'],
  },
  {
    id: 'parameter-passing',
    name: 'Passagem de parâmetros',
    summary: 'Por valor, por referência, por const referência e por ponteiro: semântica e custo.',
    lessonId: 'cpp-pointers-references',
    requires: ['references'],
  },
  {
    id: 'const-basics',
    name: 'const em ponteiros e referências',
    summary: 'const à esquerda e à direita do *: o que não pode mudar — o ponteiro ou o apontado.',
    lessonId: 'cpp-pointers-references',
    requires: ['pointers', 'references'],
  },
  {
    id: 'pointer-validity',
    name: 'Validade de ponteiros',
    summary: 'nullptr, dangling e ponteiros não inicializados; um ponteiro não sabe se o alvo ainda vive.',
    lessonId: 'cpp-pointers-references',
    requires: ['pointers', 'object-lifetime'],
  },

  /* ---------- cpp-classes-objects ---------- */
  {
    id: 'classes-encapsulation',
    name: 'Classes e encapsulamento',
    summary: 'struct × class, membros, acesso e invariantes: o que a classe garante sobre o próprio estado.',
    lessonId: 'cpp-classes-objects',
    requires: ['object-representation', 'references'],
  },
  {
    id: 'constructors-destructors',
    name: 'Construtores e destrutores',
    summary: 'Inicialização determinística, lista de inicialização, ordem de construção e destruição.',
    lessonId: 'cpp-classes-objects',
    requires: ['classes-encapsulation', 'object-lifetime'],
  },
  {
    id: 'composition-inheritance',
    name: 'Composição e herança',
    summary: 'Ter-um × ser-um, layout de objetos derivados e quando cada relação é adequada.',
    lessonId: 'cpp-classes-objects',
    requires: ['constructors-destructors'],
  },
  {
    id: 'virtual-dispatch',
    name: 'Virtual dispatch',
    summary: 'Funções virtuais, vtable, override e destrutor virtual: polimorfismo em tempo de execução.',
    lessonId: 'cpp-classes-objects',
    requires: ['composition-inheritance', 'pointers'],
  },

  /* ---------- ue-project-anatomy ---------- */
  {
    id: 'ue-project-layout',
    name: 'Estrutura de um projeto Unreal',
    summary: '.uproject, Source, Content, Config e as pastas geradas: o que é fonte e o que é derivado.',
    lessonId: 'ue-project-anatomy',
    requires: [],
  },
  {
    id: 'ue-modules',
    name: 'Módulos e .Build.cs',
    summary: 'A unidade de compilação e linking da Unreal: dependências, API macros e visibilidade.',
    lessonId: 'ue-project-anatomy',
    requires: ['ue-project-layout', 'linking'],
  },
  {
    id: 'ue-build-chain',
    name: 'UBT, UHT e targets',
    summary: 'Como a Unreal orquestra a compilação: geração de código, targets e configurações de build.',
    lessonId: 'ue-project-anatomy',
    requires: ['ue-modules', 'object-files'],
  },
  {
    id: 'ue-iteration-loop',
    name: 'Ciclo de iteração',
    summary: 'Live Coding, rebuild e reinício do editor: o que cada mudança exige e por quê.',
    lessonId: 'ue-project-anatomy',
    requires: ['ue-build-chain'],
  },

  /* ---------- ue-actors-components ---------- */
  {
    id: 'uobject-basics',
    name: 'UObject e as convenções de tipos',
    summary: 'A raiz dos objetos da engine, os prefixos U/A/F/T/E/I e o que cada um promete.',
    lessonId: 'ue-actors-components',
    requires: ['classes-encapsulation', 'virtual-dispatch'],
  },
  {
    id: 'actor-model',
    name: 'Actors no World',
    summary: 'Actor como unidade de gameplay colocada ou spawnada em um Level dentro de um World.',
    lessonId: 'ue-actors-components',
    requires: ['uobject-basics'],
  },
  {
    id: 'component-composition',
    name: 'Composição por Components',
    summary: 'ActorComponent × SceneComponent, RootComponent, attachment e subobjetos padrão.',
    lessonId: 'ue-actors-components',
    requires: ['actor-model', 'composition-inheritance'],
  },
  {
    id: 'transform-hierarchy',
    name: 'Hierarquia de transforms',
    summary: 'Transform relativo × de mundo e como o attachment propaga posição, rotação e escala.',
    lessonId: 'ue-actors-components',
    requires: ['component-composition'],
  },
  {
    id: 'actor-lifecycle',
    name: 'Ciclo de vida do Actor',
    summary: 'Construtor e CDO, registro de componentes, BeginPlay, Tick e EndPlay — o que é seguro em cada fase.',
    lessonId: 'ue-actors-components',
    requires: ['actor-model', 'constructors-destructors'],
  },

  /* ---------- ue-blueprint-cpp-bridge ---------- */
  {
    id: 'reflection-system',
    name: 'Sistema de reflexão',
    summary: 'UHT lê as macros e gera metadados em tempo de build; é isso que o editor e o Blueprint enxergam.',
    lessonId: 'ue-blueprint-cpp-bridge',
    requires: ['ue-build-chain', 'uobject-basics', 'preprocessor'],
  },
  {
    id: 'uproperty-exposure',
    name: 'UPROPERTY e exposição de dados',
    summary: 'Specifiers de edição e de acesso por Blueprint, e a visibilidade para o garbage collector.',
    lessonId: 'ue-blueprint-cpp-bridge',
    requires: ['reflection-system'],
  },
  {
    id: 'ufunction-exposure',
    name: 'UFUNCTION e exposição de comportamento',
    summary: 'BlueprintCallable, BlueprintPure, BlueprintImplementableEvent e BlueprintNativeEvent.',
    lessonId: 'ue-blueprint-cpp-bridge',
    requires: ['reflection-system', 'virtual-dispatch'],
  },
  {
    id: 'bp-cpp-boundary',
    name: 'Fronteira entre C++ e Blueprint',
    summary: 'Base nativa, classe Blueprint derivada: o que pertence a cada lado e quanto custa cruzar.',
    lessonId: 'ue-blueprint-cpp-bridge',
    requires: ['uproperty-exposure', 'ufunction-exposure', 'component-composition'],
  },
];

export const conceptById = new Map(concepts.map((c) => [c.id, c]));

export function conceptName(id: string): string {
  return conceptById.get(id)?.name ?? id;
}
