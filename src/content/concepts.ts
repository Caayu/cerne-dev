import type { Concept } from './schema';
import { installedPackages } from './packages/installed';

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
const authored: Concept[] = [
  { id: 'intro-program-structure', name: 'Estrutura mínima de C++', summary: 'Reconhecer main, include, namespace e instruções.', lessonId: 'cerne-intro-first-program', requires: [] },
  { id: 'intro-integer-variable', name: 'Variável inteira e atribuição', summary: 'Distinguir inicialização e atualização de um inteiro.', lessonId: 'cerne-intro-first-program', requires: ['intro-program-structure'] },
  { id: 'intro-output-flow', name: 'Saída e fluxo sequencial', summary: 'Prever saída textual e distinguir o status de retorno.', lessonId: 'cerne-intro-first-program', requires: ['intro-integer-variable'] },
  {"id":"cerne-intro-types-c1","name":"Tipos básicos","summary":"Reconhecer int, double e bool e escolher um tipo pelo significado.","lessonId":"cerne-intro-types","requires":["intro-output-flow"]},
  {"id":"cerne-intro-types-c2","name":"Expressões aritméticas","summary":"Avaliar divisão inteira, resto e parênteses.","lessonId":"cerne-intro-types","requires":["cerne-intro-types-c1"]},
  {"id":"cerne-intro-types-c3","name":"Conversão e inicialização","summary":"Distinguir inicializar, atribuir e converter um valor.","lessonId":"cerne-intro-types","requires":["cerne-intro-types-c2"]},
  {"id":"cerne-intro-conditions-c1","name":"Comparações","summary":"Ler igualdade, ordem e resultados booleanos.","lessonId":"cerne-intro-conditions","requires":["cerne-intro-types-c3"]},
  {"id":"cerne-intro-conditions-c2","name":"Controle condicional","summary":"Rastrear if e else sem executar os dois caminhos.","lessonId":"cerne-intro-conditions","requires":["cerne-intro-conditions-c1"]},
  {"id":"cerne-intro-conditions-c3","name":"Condições compostas","summary":"Combinar condições com &&, || e ! e prever curto-circuito.","lessonId":"cerne-intro-conditions","requires":["cerne-intro-conditions-c2"]},
  {"id":"cerne-intro-loops-c1","name":"Repetição","summary":"Reconhecer inicialização, condição e atualização do for.","lessonId":"cerne-intro-loops","requires":["cerne-intro-conditions-c3"]},
  {"id":"cerne-intro-loops-c2","name":"Acumulação","summary":"Manter um total atualizado a cada iteração.","lessonId":"cerne-intro-loops","requires":["cerne-intro-loops-c1"]},
  {"id":"cerne-intro-loops-c3","name":"Limites e término","summary":"Testar limites, zero iterações e progresso do contador.","lessonId":"cerne-intro-loops","requires":["cerne-intro-loops-c2"]},
  {"id":"cerne-intro-functions-c1","name":"Assinaturas iniciais","summary":"Identificar nome, tipo de retorno e lista de parâmetros.","lessonId":"cerne-intro-functions","requires":["cerne-intro-loops-c3"]},
  {"id":"cerne-intro-functions-c2","name":"Chamadas e valores","summary":"Distinguir argumentos de parâmetros e passagem por valor.","lessonId":"cerne-intro-functions","requires":["cerne-intro-functions-c1"]},
  {"id":"cerne-intro-functions-c3","name":"Retorno e efeitos","summary":"Distinguir devolver um valor de imprimir ou modificar estado.","lessonId":"cerne-intro-functions","requires":["cerne-intro-functions-c2"]},
  {"id":"cerne-intro-scope-c1","name":"Escopo de bloco","summary":"Identificar região onde um nome declarado pode ser utilizado.","lessonId":"cerne-intro-scope","requires":["cerne-intro-functions-c3"]},
  {"id":"cerne-intro-scope-c2","name":"Namespaces","summary":"Interpretar nome qualificado com :: e evitar conflitos.","lessonId":"cerne-intro-scope","requires":["cerne-intro-scope-c1"]},
  {"id":"cerne-intro-scope-c3","name":"Biblioteca padrão","summary":"Identificar por que headers disponibilizam nomes de std.","lessonId":"cerne-intro-scope","requires":["cerne-intro-scope-c2"]},
  {"id":"cerne-intro-objects-c1","name":"Tipo e instância","summary":"Distinguir a descrição de um tipo de cada objeto concreto.","lessonId":"cerne-intro-objects","requires":["cerne-intro-scope-c3"]},
  {"id":"cerne-intro-objects-c2","name":"Membros e acesso","summary":"Ler campos, ponto, public e private sem herança.","lessonId":"cerne-intro-objects","requires":["cerne-intro-objects-c1"]},
  {"id":"cerne-intro-objects-c3","name":"Métodos","summary":"Ler chamadas de funções-membro e alterações em cada objeto.","lessonId":"cerne-intro-objects","requires":["cerne-intro-objects-c2"]},
  {"id":"cerne-intro-addresses-c1","name":"Endereços e ponteiros","summary":"Ler &objeto e T* como endereço e tipo de ponteiro.","lessonId":"cerne-intro-addresses","requires":["cerne-intro-objects-c3"]},
  {"id":"cerne-intro-addresses-c2","name":"Indireção","summary":"Ler *p e p->member quando o alvo está válido.","lessonId":"cerne-intro-addresses","requires":["cerne-intro-addresses-c1"]},
  {"id":"cerne-intro-addresses-c3","name":"Referências iniciais","summary":"Distinguir parâmetro por valor, por referência e ponteiro possivelmente nulo.","lessonId":"cerne-intro-addresses","requires":["cerne-intro-addresses-c2"]},
  {"id":"cerne-intro-files-c1","name":"Declaração e definição inicial","summary":"Distinguir anunciar uma função de escrever seu corpo.","lessonId":"cerne-intro-files","requires":["cerne-intro-addresses-c3"]},
  {"id":"cerne-intro-files-c2","name":"Headers iniciais","summary":"Ler #include, .h e .cpp e entender a interface compartilhada.","lessonId":"cerne-intro-files","requires":["cerne-intro-files-c1"]},
  {"id":"cerne-intro-files-c3","name":"Build introdutório","summary":"Distinguir arquivos-fonte e programa executável, usando comandos simples.","lessonId":"cerne-intro-files","requires":["cerne-intro-files-c2"]},

  /* ---------- cpp-build-pipeline ---------- */
  {
    id: 'translation-unit',
    name: 'Translation unit',
    summary: 'Um .cpp depois do pré-processamento: a unidade que o compilador enxerga isoladamente.',
    lessonId: 'cpp-build-pipeline',
    requires: ['cerne-intro-files-c3'],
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
  {"id":"cpp-functions-overloading-c1","name":"Overload resolution","summary":"Distinguir candidatos, viabilidade e conversões usuais.","lessonId":"cpp-functions-overloading","requires":["parameter-passing"]},
  {"id":"cpp-functions-overloading-c2","name":"Inline semântico","summary":"Distinguir permissão de múltiplas definições de expansão da chamada.","lessonId":"cpp-functions-overloading","requires":["cpp-functions-overloading-c1"]},
  {"id":"cpp-functions-overloading-c3","name":"Avaliação constante","summary":"Distinguir constexpr de execução obrigatória em tempo de compilação.","lessonId":"cpp-functions-overloading","requires":["cpp-functions-overloading-c2"]},
  {"id":"cpp-const-correctness-c1","name":"Objetos const","summary":"Distinguir objeto const de acesso const por referência.","lessonId":"cpp-const-correctness","requires":["classes-encapsulation"]},
  {"id":"cpp-const-correctness-c2","name":"Métodos const","summary":"Ler qualificador const de função-membro e suas limitações.","lessonId":"cpp-const-correctness","requires":["cpp-const-correctness-c1"]},
  {"id":"cpp-const-correctness-c3","name":"Contratos de mutação","summary":"Escolher parâmetros e resultados que comuniquem intenção.","lessonId":"cpp-const-correctness","requires":["cpp-const-correctness-c2"]},
  {"id":"cpp-raii-ownership-c1","name":"Ownership","summary":"Distinguir quem possui um recurso de quem apenas o acessa.","lessonId":"cpp-raii-ownership","requires":["classes-encapsulation"]},
  {"id":"cpp-raii-ownership-c2","name":"RAII","summary":"Associar aquisição e liberação ao ciclo de vida do objeto.","lessonId":"cpp-raii-ownership","requires":["cpp-raii-ownership-c1"]},
  {"id":"cpp-raii-ownership-c3","name":"Ordem de destruição","summary":"Prever liberação em saída de escopo e retornos antecipados.","lessonId":"cpp-raii-ownership","requires":["cpp-raii-ownership-c2"]},
  {"id":"cpp-copy-move-c1","name":"Cópia de valor","summary":"Prever independência de cópia de objetos com membros de valor.","lessonId":"cpp-copy-move","requires":["cpp-raii-ownership-c3"]},
  {"id":"cpp-copy-move-c2","name":"Movimento","summary":"Entender std::move como conversão que permite selecionar operações de movimento.","lessonId":"cpp-copy-move","requires":["cpp-copy-move-c1"]},
  {"id":"cpp-copy-move-c3","name":"Regra de zero","summary":"Escolher composição que mantenha ownership e operações especiais corretas.","lessonId":"cpp-copy-move","requires":["cpp-copy-move-c2"]},
  {"id":"cpp-smart-pointers-c1","name":"Ownership exclusivo","summary":"Usar unique_ptr para recurso de um único owner.","lessonId":"cpp-smart-pointers","requires":["cpp-copy-move-c3"]},
  {"id":"cpp-smart-pointers-c2","name":"Ownership compartilhado","summary":"Entender shared_ptr e destruição quando último proprietário forte desaparece.","lessonId":"cpp-smart-pointers","requires":["cpp-smart-pointers-c1"]},
  {"id":"cpp-smart-pointers-c3","name":"Observação fraca","summary":"Usar weak_ptr e lock para obter acesso temporário seguro quando disponível.","lessonId":"cpp-smart-pointers","requires":["cpp-smart-pointers-c2"]},
  {"id":"perf-frame-anatomy-c1","name":"Frame budget","summary":"Converter meta FPS para milissegundos e interpretar percentis de frame time.","lessonId":"perf-frame-anatomy","requires":["actor-lifecycle"]},
  {"id":"perf-frame-anatomy-c2","name":"Pipeline CPU/GPU","summary":"Distinguir simulação, preparação, execução gráfica e apresentação com dependências.","lessonId":"perf-frame-anatomy","requires":["perf-frame-anatomy-c1"]},
  {"id":"perf-frame-anatomy-c3","name":"Gargalos e caminho crítico","summary":"Localizar estágio limitante e formular experimento controlado.","lessonId":"perf-frame-anatomy","requires":["perf-frame-anatomy-c2"]},
  {"id":"cpp-polymorphism-deep-c1","name":"Despacho virtual","summary":"Prever função selecionada por referência ou ponteiro de base.","lessonId":"cpp-polymorphism-deep","requires":["classes-encapsulation"]},
  {"id":"cpp-polymorphism-deep-c2","name":"Slicing","summary":"Reconhecer perda da parte derivada ao copiar objeto para tipo base.","lessonId":"cpp-polymorphism-deep","requires":["cpp-polymorphism-deep-c1"]},
  {"id":"cpp-polymorphism-deep-c3","name":"Hierarquia e custos","summary":"Ler override e destrutor virtual e avaliar custos sem presumir layout de ABI.","lessonId":"cpp-polymorphism-deep","requires":["cpp-polymorphism-deep-c2"]},
  {"id":"cpp-stl-containers-c1","name":"Sequências contíguas","summary":"Ler vector, tamanho, capacidade e efeitos de realocação.","lessonId":"cpp-stl-containers","requires":["cpp-copy-move-c3"]},
  {"id":"cpp-stl-containers-c2","name":"Busca associativa","summary":"Distinguir map ordenado de unordered_map baseado em hashing.","lessonId":"cpp-stl-containers","requires":["cpp-stl-containers-c1"]},
  {"id":"cpp-stl-containers-c3","name":"Iteradores e algoritmos","summary":"Usar intervalo [begin,end) e evitar iteradores invalidados.","lessonId":"cpp-stl-containers","requires":["cpp-stl-containers-c2"]},
  {"id":"cpp-undefined-behavior-c1","name":"Contrato e UB","summary":"Distinguir comportamento definido, indefinido e dependente de implementação.","lessonId":"cpp-undefined-behavior","requires":["object-lifetime"]},
  {"id":"cpp-undefined-behavior-c2","name":"Validade de acesso","summary":"Reconhecer limites, lifetime e ponteiros nulos sem executar UB.","lessonId":"cpp-undefined-behavior","requires":["cpp-undefined-behavior-c1"]},
  {"id":"cpp-undefined-behavior-c3","name":"Diagnóstico","summary":"Usar warnings e sanitizers como evidência parcial, não prova de ausência de erros.","lessonId":"cpp-undefined-behavior","requires":["cpp-undefined-behavior-c2"]},
  {"id":"cpp-debugging-native-c1","name":"Hipótese e reprodução","summary":"Definir entrada mínima e resultado esperado antes de depurar.","lessonId":"cpp-debugging-native","requires":["classes-encapsulation"]},
  {"id":"cpp-debugging-native-c2","name":"Controle de execução","summary":"Usar breakpoint e step into/over/out para investigar fluxo.","lessonId":"cpp-debugging-native","requires":["cpp-debugging-native-c1"]},
  {"id":"cpp-debugging-native-c3","name":"Inspeção de estado","summary":"Ler call stack, locals, watch e limitações de símbolos e otimização.","lessonId":"cpp-debugging-native","requires":["cpp-debugging-native-c2"]},
  {"id":"perf-methodology-c1","name":"Hipótese e controle","summary":"Definir baseline, workload, métrica e uma variável independente.","lessonId":"perf-methodology","requires":["perf-frame-anatomy-c3"]},
  {"id":"perf-methodology-c2","name":"Distribuição","summary":"Calcular mediana e percentis simples em amostras e interpretar cauda.","lessonId":"perf-methodology","requires":["perf-methodology-c1"]},
  {"id":"perf-methodology-c3","name":"Validação e relato","summary":"Comparar resultados com repetições, contexto e limitações sem inventar causalidade.","lessonId":"perf-methodology","requires":["perf-methodology-c2"]},
  {"id":"cpp-templates-c1","name":"Dedução de tipo","summary":"Deduzir T a partir de argumentos sem confundir dedução com conversão.","lessonId":"cpp-templates","requires":["cpp-stl-containers-c3"]},
  {"id":"cpp-templates-c2","name":"Instanciação","summary":"Relacionar especializações concretas à compilação e ao linking.","lessonId":"cpp-templates","requires":["cpp-templates-c1"]},
  {"id":"cpp-templates-c3","name":"Template de classe","summary":"Projetar tipos genéricos e parâmetros de valor sem duplicação manual.","lessonId":"cpp-templates","requires":["cpp-templates-c2"]},
  {"id":"cpp-lambdas-callables-c1","name":"Closures","summary":"Explicar lambda como objeto chamável com estado.","lessonId":"cpp-lambdas-callables","requires":["cpp-templates-c3"]},
  {"id":"cpp-lambdas-callables-c2","name":"Capturas","summary":"Escolher valor ou referência e garantir lifetime.","lessonId":"cpp-lambdas-callables","requires":["cpp-lambdas-callables-c1"]},
  {"id":"cpp-lambdas-callables-c3","name":"Type erasure","summary":"Comparar template, ponteiro de função e std::function.","lessonId":"cpp-lambdas-callables","requires":["cpp-lambdas-callables-c2"]},
  {"id":"cpp-value-categories-c1","name":"Categorias","summary":"Distinguir lvalue, prvalue e xvalue pela expressão, não apenas pelo tipo.","lessonId":"cpp-value-categories","requires":["cpp-copy-move-c3","cpp-templates-c3"]},
  {"id":"cpp-value-categories-c2","name":"Colapso de referências","summary":"Deduzir T e aplicar colapso em parâmetros de forwarding.","lessonId":"cpp-value-categories","requires":["cpp-value-categories-c1"]},
  {"id":"cpp-value-categories-c3","name":"Forwarding","summary":"Preservar categoria usando std::forward e evitar transferências acidentais.","lessonId":"cpp-value-categories","requires":["cpp-value-categories-c2"]},
  {"id":"cpp-error-handling-c1","name":"Contratos de erro","summary":"Distinguir falha esperada, violação de contrato e impossibilidade de continuar.","lessonId":"cpp-error-handling","requires":["cpp-raii-ownership-c3"]},
  {"id":"cpp-error-handling-c2","name":"Representação","summary":"Usar resultado explícito e std::optional sem esconder motivos importantes.","lessonId":"cpp-error-handling","requires":["cpp-error-handling-c1"]},
  {"id":"cpp-error-handling-c3","name":"Garantias","summary":"Explicar RAII no desenrolar da pilha e preservar invariantes em falhas.","lessonId":"cpp-error-handling","requires":["cpp-error-handling-c2"]},
  {"id":"cpp-generic-design-c1","name":"Restrições","summary":"Usar concepts para expressar requisitos sintáticos e semânticos.","lessonId":"cpp-generic-design","requires":["cpp-templates-c3"]},
  {"id":"cpp-generic-design-c2","name":"Seleção de overload","summary":"Entender quando uma restrição elimina candidato e como restrições mais específicas participam da seleção.","lessonId":"cpp-generic-design","requires":["cpp-generic-design-c1"]},
  {"id":"cpp-generic-design-c3","name":"SFINAE","summary":"Ler substituição inválida no contexto imediato em código legado.","lessonId":"cpp-generic-design","requires":["cpp-generic-design-c2"]},
  {"id":"cpp-metaprogramming-c1","name":"Type traits","summary":"Consultar propriedades de tipos durante compilação.","lessonId":"cpp-metaprogramming","requires":["cpp-generic-design-c3"]},
  {"id":"cpp-metaprogramming-c2","name":"if constexpr","summary":"Selecionar ramo em template e distinguir de if comum.","lessonId":"cpp-metaprogramming","requires":["cpp-metaprogramming-c1"]},
  {"id":"cpp-metaprogramming-c3","name":"Cálculo constante","summary":"Usar constexpr, consteval e static_assert para gerar e verificar dados.","lessonId":"cpp-metaprogramming","requires":["cpp-metaprogramming-c2"]},
  {"id":"cpp-memory-layout-c1","name":"Layout","summary":"Calcular alinhamento e padding num modelo e medir sizeof/alignof reais.","lessonId":"cpp-memory-layout","requires":["alignment-padding"]},
  {"id":"cpp-memory-layout-c2","name":"Localidade","summary":"Relacionar padrão de acesso a linhas de cache e tráfego estimado.","lessonId":"cpp-memory-layout","requires":["cpp-memory-layout-c1"]},
  {"id":"cpp-memory-layout-c3","name":"False sharing","summary":"Explicar interferência entre threads e distinguir modelo de medição.","lessonId":"cpp-memory-layout","requires":["cpp-memory-layout-c2"]},
  {"id":"cpp-allocators-c1","name":"Arena","summary":"Calcular alocação monotônica alinhada, tratar esgotamento e reset em fronteira segura.","lessonId":"cpp-allocators","requires":["cpp-memory-layout-c3"]},
  {"id":"cpp-allocators-c2","name":"Pool e LIFO","summary":"Distinguir reutilização por slots fixos de liberação em ordem inversa.","lessonId":"cpp-allocators","requires":["cpp-allocators-c1"]},
  {"id":"cpp-allocators-c3","name":"Contratos","summary":"Separar storage e lifetime, medir custos e definir limites de alocador.","lessonId":"cpp-allocators","requires":["cpp-allocators-c2"]},
  {"id":"cpp-data-oriented-c1","name":"AoS e SoA","summary":"Transformar armazenamento de entidades mantendo identidade e resultados.","lessonId":"cpp-data-oriented","requires":["cpp-memory-layout-c3"]},
  {"id":"cpp-data-oriented-c2","name":"Padrão de acesso","summary":"Estimar bytes úteis e linhas tocadas por um pass.","lessonId":"cpp-data-oriented","requires":["cpp-data-oriented-c1"]},
  {"id":"cpp-data-oriented-c3","name":"Validação","summary":"Comparar layouts com testes equivalentes e medições controladas.","lessonId":"cpp-data-oriented","requires":["cpp-data-oriented-c2"]},
  {"id":"cpp-concurrency-c1","name":"Data races","summary":"Identificar acessos conflitantes e relação happens-before.","lessonId":"cpp-concurrency","requires":["cpp-smart-pointers-c3","cpp-lambdas-callables-c3"]},
  {"id":"cpp-concurrency-c2","name":"Sincronização","summary":"Proteger invariantes com mutex e escolher atomics para operações adequadas.","lessonId":"cpp-concurrency","requires":["cpp-concurrency-c1"]},
  {"id":"cpp-concurrency-c3","name":"Publicação","summary":"Explicar release/acquire e distinguir ordem de execução de segurança de memória.","lessonId":"cpp-concurrency","requires":["cpp-concurrency-c2"]},
];

/** Conceitos escritos aqui, seguidos dos que os pacotes editoriais instalados criaram (validados no import). */
export const concepts: Concept[] = [...authored, ...installedPackages.flatMap((p) => p.concepts)];

export const conceptById = new Map(concepts.map((c) => [c.id, c]));

export function conceptName(id: string): string {
  return conceptById.get(id)?.name ?? id;
}
