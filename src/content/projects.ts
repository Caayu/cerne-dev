import { areas } from './curriculum';
import { baseline } from './baseline';
import { dedent } from './helpers';
import type { Inline } from './schema';

/**
 * Projeto longitudinal da formação: uma vertical slice de RPG 3D construída
 * ao longo das 14 áreas. Há um marco por área; um marco só tem etapas
 * executáveis quando as aulas que o sustentam já foram produzidas — os demais
 * aparecem como planejados, com a entrega e o problema de defesa da área.
 *
 * Nada aqui é verificado pela plataforma: as etapas são executadas no
 * toolchain local e na Unreal instalada, e o aluno marca os critérios que
 * comprovou.
 */

export interface SliceSystem {
  name: string;
  areaId: string;
  description: string;
}

export interface MilestoneStep {
  /** Único dentro do marco. A chave persistida é `${milestoneId}/${stepId}`. */
  id: string;
  title: string;
  /** Onde a etapa é executada. */
  env: 'toolchain' | 'unreal';
  goal: Inline;
  /** O que precisa existir ao final. */
  build: Inline[];
  /** Passos orientadores: dizem como conduzir o trabalho, não entregam o código. */
  guidance: Inline[];
  /** Critérios de aceitação objetivos — viram o checklist persistido. */
  criteria: Inline[];
  /** Aulas que sustentam a etapa (ids do currículo). */
  lessons: string[];
  /** O que registrar como prova. */
  evidence: Inline[];
  pitfalls: Inline[];
}

export interface Milestone {
  id: string;
  areaId: string;
  title: string;
  /** available: há etapas executáveis hoje. planned: depende de aulas ainda não produzidas. */
  status: 'available' | 'planned';
  /** O que do marco ainda depende de aulas planejadas (apenas marcos available). */
  pending?: Inline;
  steps: MilestoneStep[];
}

/* ------------------------------------------------------------------ */
/* Visão                                                               */
/* ------------------------------------------------------------------ */

export const slice = {
  title: 'Vertical slice de RPG 3D',
  pitch:
    'Uma fatia pequena e completa de um RPG de ação em 3D: poucos minutos de jogo em que todos os sistemas principais existem, conversam entre si e têm qualidade de produção. É o fio que liga as 14 áreas — cada área entrega um marco, e cada sistema vira uma peça de portfólio documentada.',
  is: [
    'Uma cena 3D explorável com um personagem jogável em primeira e terceira pessoa, com movimento e câmera responsivos.',
    'Combate corpo a corpo e à distância, armas, habilidades e magia implementados sobre o Gameplay Ability System.',
    'Inimigos com comportamentos distintos e NPCs interativos com rotinas.',
    'Inventário, equipamentos, diálogo com escolhas, quests com múltiplos estados, progressão e persistência.',
    'Ferramentas de conteúdo para designers, testes automatizados, profiling com orçamento de frame e builds executáveis.',
    'Um conjunto de documentos de engenharia: decisões, demonstração, limitações e métricas verificadas de cada sistema.',
  ] satisfies Inline[],
  isNot: [
    'Não é um jogo completo: escopo pequeno e profundidade alta. Um encontro bem construído vale mais que um mapa grande.',
    'Não é um projeto de arte: assets gratuitos ou placeholders bastam. O que é avaliado é a engenharia.',
    'Não é uma cópia de um jogo existente. *Avowed*, *The Outer Worlds* e *Skyrim* servem como referência de **problemas de engenharia** (lock-on, estado de quests, inventário em escala), nunca como fonte de assets nem de detalhes de implementação que os estúdios não documentaram.',
    'Não é uma coleção de tutoriais colados: cada sistema precisa ser explicado e defendido por você.',
  ] satisfies Inline[],
  constraints: [
    `Unreal Engine ${baseline.unreal.version} (hotfix ${baseline.unreal.hotfix}) e ${baseline.cpp.standard}, a baseline da formação.`,
    'O código do projeto é escrito por você. Assistentes de IA não geram o código da slice: o objetivo é que você consiga implementar, depurar e defender cada linha em uma entrevista.',
    'Assets gratuitos, de licença compatível, ou placeholders (formas básicas). Nenhum asset extraído de jogos comerciais.',
    'Toda métrica publicada precisa ter sido medida por você, com método e hardware registrados. Sem medição, não há número.',
    'Controle de versão desde o primeiro marco executado na Unreal, com as pastas geradas fora do repositório.',
  ] satisfies Inline[],
};

export const sliceSystems: SliceSystem[] = [
  { name: 'Biblioteca de núcleo', areaId: 'cpp-foundations', description: 'Atributos, inventário mínimo e simulação de dano em C++ padrão, sem engine.' },
  { name: 'Núcleo de dados', areaId: 'modern-cpp', description: 'Layout de dados, allocators dedicados e benchmark reprodutível.' },
  { name: 'Projeto e Actors interativos', areaId: 'ue-foundations', description: 'Projeto C++ da slice, módulos e os primeiros Actors compostos em C++ e configurados em Blueprint.' },
  { name: 'Utilidades matemáticas', areaId: 'math-3d', description: 'Vetores, rotações e testes geométricos usados por câmera, targeting e percepção.' },
  { name: 'Personagem, câmera e controles', areaId: 'character-movement', description: 'Os 3Cs em primeira e terceira pessoa, travessia e interação, com latência de input medida.' },
  { name: 'Combate', areaId: 'combat-animation', description: 'Melee e ranged com combos, bloqueio, reações de acerto e lock-on.' },
  { name: 'Armas, habilidades e magia', areaId: 'gas', description: 'Atributos, efeitos e abilities sobre o GAS, balanceáveis por dados.' },
  { name: 'Inimigos e NPCs', areaId: 'game-ai', description: 'Três arquétipos de inimigo com comportamentos distintos e NPCs com rotinas, inspecionáveis em runtime.' },
  { name: 'Sistemas de RPG', areaId: 'rpg-systems', description: 'Inventário, equipamentos, diálogo com escolhas, quests ramificadas, progressão, persistência e ferramentas para designers.' },
  { name: 'Arquitetura', areaId: 'gameplay-architecture', description: 'Módulos, direção das dependências, estratégia de carregamento e um TDD por sistema principal.' },
  { name: 'Investigação da engine', areaId: 'ue-internals', description: 'Um sistema da slice seguido até o código-fonte da engine, com diagramas e medições.' },
  { name: 'Orçamento de frame', areaId: 'graphics-performance', description: 'Budget definido e verificado, capturas e relatório de otimização antes/depois.' },
  { name: 'Qualidade e entrega', areaId: 'production', description: 'Controle de versão, suíte de testes, pipeline de build reprodutível e builds executáveis.' },
  { name: 'Portfólio', areaId: 'portfolio', description: 'A slice jogável, documentada sistema a sistema e apresentada em inglês.' },
];

/* ------------------------------------------------------------------ */
/* Etapas executáveis hoje                                             */
/* ------------------------------------------------------------------ */

const cppFoundationsSteps: MilestoneStep[] = [
  {
    id: 'nucleo-build',
    title: 'Esqueleto da biblioteca de núcleo, compilado à mão',
    env: 'toolchain',
    lessons: ['cpp-build-pipeline'],
    goal: 'Criar o repositório `rpg-core` em C++ padrão, com vários arquivos, compilado e linkado por linha de comando — sem uma IDE escondendo as etapas.',
    build: [
      'Uma pasta `rpg-core/` com `include/` e `src/` e pelo menos três translation units (`damage.cpp`, `attributes.cpp`, `main.cpp`), cada módulo com seu header.',
      'Um script de build (`build.bat` ou `build.sh`) que compila cada `.cpp` em um object file e depois linka, em comandos separados.',
      'Um `main` mínimo que chama uma função de cada módulo e imprime o resultado.',
    ],
    guidance: [
      'Decida primeiro o que cada header **declara** e o que cada `.cpp` **define**. Escreva essa divisão em um comentário antes de escrever código.',
      'Compile um arquivo por vez (`-c` no GCC/Clang, `/c` no MSVC) e observe os object files gerados antes de linkar.',
      'Provoque de propósito um erro de cada etapa — um `#include` ausente, uma definição faltando, uma definição duplicada — e leia a mensagem até saber qual ferramenta a emitiu.',
      'Ative os avisos (`-Wall -Wextra` ou `/W4`) desde o primeiro arquivo e trate cada aviso como defeito.',
      'Altere um único `.cpp` e refaça o build manualmente: descubra quais comandos precisam rodar de novo e quais não.',
    ],
    criteria: [
      'O projeto compila com `-std=c++20` (ou `/std:c++20`) e avisos ativados, sem nenhum aviso.',
      'Cada `.cpp` é compilado separadamente em um object file, e o link é um comando à parte no script.',
      'Todo header tem include guard ou `#pragma once` e pode ser incluído duas vezes na mesma translation unit sem erro.',
      'Nenhum header contém definição de função não-`inline` nem de variável global.',
      'Você reproduziu e documentou três erros: um de compilação, um de símbolo não resolvido (`undefined reference` / `LNK2019`) e um de definição múltipla (`multiple definition` / `LNK2005`), com a causa de cada um.',
      'Alterar apenas `damage.cpp` exige recompilar só esse arquivo e relinkar — verificado executando os comandos.',
    ],
    evidence: [
      'A saída completa do script de build em uma execução limpa.',
      'As três mensagens de erro copiadas, cada uma com a etapa que a produziu e a correção.',
      'A árvore de pastas do repositório.',
    ],
    pitfalls: [
      'Definir uma função em um header sem `inline`: funciona enquanto um único `.cpp` o inclui e quebra no linking quando o segundo incluir.',
      'Compilar e linkar tudo em um único comando: funciona, mas esconde exatamente as etapas que esta etapa quer que você enxergue.',
      'Corrigir um erro de linking mexendo em `#include`: o linker não lê headers.',
    ],
  },
  {
    id: 'nucleo-atributos',
    title: 'Atributos do personagem com layout justificado',
    env: 'toolchain',
    lessons: ['cpp-types-memory'],
    goal: 'Modelar os atributos básicos de um personagem (vida, vigor, nível, estados) escolhendo o tipo de cada campo pelo intervalo de valores e **prevendo o layout em memória antes de medir**.',
    build: [
      'Um `struct` de atributos com campos de tamanhos diferentes: inteiros de largura fixa, ao menos um `float` e um campo booleano ou de flags.',
      'Um programa `layout_report` que imprime `sizeof`, `alignof` e o offset (`offsetof`) de cada campo.',
      'Uma segunda versão do struct, com os campos reordenados para reduzir padding, e a comparação entre as duas.',
    ],
    guidance: [
      'Antes de compilar, desenhe o layout à mão: offset de cada campo, bytes de padding e tamanho total. Só então confira com o programa.',
      'Use os tipos de largura fixa de `<cstdint>` e escreva, ao lado de cada campo, o intervalo de valores que ele precisa cobrir.',
      'Escolha uma conta que pode estourar (dano acumulado, experiência) e decida o que acontece no limite: saturar, recusar ou usar um tipo maior.',
      'Trate toda conversão que perde informação de forma explícita, no ponto em que ela acontece.',
      'Calcule o mesmo valor `float` por dois caminhos diferentes e registre por que `==` não serve para compará-los.',
    ],
    criteria: [
      'Sua previsão manual de `sizeof` e dos offsets, registrada antes da medição, bate com a saída do programa — ou a divergência está explicada.',
      'A versão reordenada é menor que a original, e a economia em bytes para 10 000 instâncias está calculada.',
      'Nenhum campo usa `int` ou `long` por hábito: cada tipo tem o intervalo necessário anotado.',
      'Não há conversão com narrowing implícita: o código compila sem avisos com `-Wconversion` (GCC/Clang) ou `/W4` (MSVC).',
      'Existe um caso no `main` que exercita o limite de um campo inteiro e demonstra o comportamento escolhido, sem overflow de inteiro com sinal.',
      'Comparações de `float` usam uma tolerância declarada, com um caso que falharia usando `==`.',
    ],
    evidence: [
      'O desenho do layout previsto (texto ou foto), datado antes da medição.',
      'A saída de `layout_report` para as duas versões do struct.',
      'A conta de memória para 10 000 instâncias.',
    ],
    pitfalls: [
      'Assumir que `sizeof` de um struct é a soma dos campos: alinhamento insere padding entre campos e no final.',
      'Deixar um inteiro com sinal estourar: é undefined behavior, não um wrap-around garantido.',
      'Guardar contadores ou identificadores em `float`: a precisão acaba muito antes do intervalo.',
    ],
  },
  {
    id: 'nucleo-inventario',
    title: 'Inventário mínimo com lifetime explícito',
    env: 'toolchain',
    lessons: ['cpp-stack-heap-lifetime', 'cpp-pointers-references'],
    goal: 'Implementar um inventário cuja capacidade é decidida em runtime, com alocação dinâmica manual, e **provar** que ele não vaza memória nem deixa ponteiros pendurados.',
    build: [
      'Um inventário que aloca seus slots no heap, com a capacidade recebida em runtime, e os libera exatamente uma vez.',
      'Operações de adicionar, remover e consultar itens, cada uma com parâmetros passados de forma justificada (valor, `const&` ou ponteiro).',
      'Uma consulta que pode não encontrar o item e expressa isso no tipo de retorno — um ponteiro que pode ser `nullptr`.',
      'Um conjunto de cenários no `main` que exercita os caminhos normais e os de erro.',
    ],
    guidance: [
      'Para cada objeto do programa, anote a storage duration e o ponto exato em que o lifetime termina.',
      'Decida quem é o dono dos slots e escreva a regra em uma frase. Qualquer outro ponteiro para um slot é apenas um observador.',
      'Escreva primeiro um cenário que usa um ponteiro para um item depois de removê-lo, veja a ferramenta acusar e só então mude o design para tornar esse uso difícil.',
      'Rode todos os cenários com AddressSanitizer (`-fsanitize=address` no GCC/Clang; `/fsanitize=address` no MSVC).',
      'A detecção de vazamentos pelo sanitizer depende da plataforma e do compilador — confira na documentação do seu. Se a sua configuração não reportar leaks, conte alocações e liberações com um contador próprio.',
    ],
    criteria: [
      'Todo `new` / `new[]` tem exatamente um `delete` / `delete[]` correspondente, e a forma (com ou sem `[]`) coincide.',
      'Todos os cenários rodam sob AddressSanitizer sem nenhum relatório, e o número de alocações é igual ao de liberações ao final.',
      'Você reproduziu de propósito um use-after-free e um vazamento, guardou a evidência de cada um e corrigiu ambos.',
      'Nenhuma função retorna ponteiro ou referência para variável local.',
      'Toda função que recebe ponteiro documenta se aceita `nullptr`; as que não aceitam recebem referência.',
      'Parâmetros somente de leitura maiores que um ponteiro são `const&`; nenhum objeto grande é copiado sem necessidade.',
      'Acessar um slot fora da capacidade é recusado por uma verificação explícita, com um cenário que o demonstra.',
    ],
    evidence: [
      'O relatório do AddressSanitizer para o use-after-free provocado, e a execução limpa depois da correção.',
      'A tabela de objetos com storage duration e fim do lifetime.',
      'A frase que define a regra de ownership dos slots.',
    ],
    pitfalls: [
      'Liberar com `delete` o que foi alocado com `new[]` (ou o contrário): compila e é undefined behavior.',
      'Guardar um ponteiro para um slot e depois realocar ou remover o slot: o ponteiro continua com o endereço antigo.',
      'Considerar que "rodou sem crashar" prova ausência de erro de memória: use-after-free frequentemente parece funcionar.',
    ],
  },
  {
    id: 'nucleo-dano',
    title: 'Simulação de dano com classes e dispatch virtual',
    env: 'toolchain',
    lessons: ['cpp-classes-objects', 'cpp-pointers-references'],
    goal: 'Construir uma simulação de combate em texto: combatentes com invariantes garantidos pela classe e tipos de efeito de dano resolvidos por virtual dispatch — a primeira versão do modelo que mais tarde será reescrito sobre o GAS.',
    build: [
      'Uma classe de combatente com estado privado, invariantes (vida sempre entre zero e o máximo) e construtores que não permitem um objeto inválido.',
      'Uma hierarquia pequena de efeitos de dano (por exemplo: direto, que ignora armadura, ao longo do tempo) com uma função virtual e destrutor virtual na base.',
      'Um laço de simulação que aplica os efeitos por ponteiro ou referência para a base e imprime um log determinístico.',
      'Verificações no próprio programa (com `assert` ou comparação com a saída esperada) cobrindo os casos-limite.',
    ],
    guidance: [
      'Escreva os invariantes em um comentário antes da classe; cada função membro pública precisa preservá-los.',
      'Inicialize membros na member initializer list, na mesma ordem em que foram declarados.',
      'Marque toda sobrescrita com `override` e toda função que não altera o objeto com `const`.',
      'Instrumente construtores e destrutores com um log temporário e **preveja a ordem** de construção e destruição antes de executar.',
      'Implemente também uma versão sem `virtual` (um `switch` sobre um enum) e registre o trade-off: facilidade de extensão, tamanho do objeto, indireção na chamada.',
    ],
    criteria: [
      'Nenhum caminho público deixa a vida fora do intervalo [0, máximo]; há verificação para dano maior que a vida e para cura acima do máximo.',
      'A base da hierarquia tem destrutor virtual, e um cenário destrói um objeto derivado por ponteiro para a base sob AddressSanitizer sem relatório.',
      'Toda função sobrescrita usa `override`, e nenhum objeto derivado é passado por valor como base (sem object slicing).',
      'A ordem de construção e destruição observada no log bate com a previsão escrita antes de executar.',
      'A saída da simulação para uma entrada fixa é determinística e conferida automaticamente pelo próprio programa.',
      '`sizeof` de um efeito com e sem funções virtuais foi medido, e a diferença está explicada.',
      'Há um parágrafo comparando a hierarquia virtual com a versão `switch`, com um critério para escolher cada uma.',
    ],
    evidence: [
      'O log da simulação para a entrada fixa.',
      'A previsão escrita da ordem de construção/destruição ao lado da ordem observada.',
      'Os dois valores de `sizeof` e a explicação da diferença.',
    ],
    pitfalls: [
      'Esquecer o destrutor virtual na base: destruir um derivado por ponteiro para a base passa a ser undefined behavior.',
      'Expor o estado com setters livres: o invariante deixa de ser garantido pela classe e passa a depender de todo código que a usa.',
      'Guardar objetos polimórficos por valor em um array da base: cada elemento é fatiado para a base.',
    ],
  },
];

const ueFoundationsSteps: MilestoneStep[] = [
  {
    id: 'slice-projeto',
    title: 'Projeto C++ da slice criado, compilado e explicado',
    env: 'unreal',
    lessons: ['ue-project-anatomy', 'cpp-build-pipeline'],
    goal: `Criar o projeto C++ na Unreal Engine ${baseline.unreal.version} que vai hospedar a slice e ser capaz de explicar cada arquivo e cada etapa do build — é o que se espera de quem entra em um projeto de estúdio.`,
    build: [
      `Um projeto C++ novo na Unreal Engine ${baseline.unreal.version} (registre qual template usou e por quê), sob controle de versão local.`,
      'Um `ARCHITECTURE.md` na raiz descrevendo as pastas, o módulo de jogo, os targets e o que é gerado pelas ferramentas.',
      'Uma primeira classe C++ adicionada ao módulo, compilada pela IDE e também por Live Coding.',
    ],
    guidance: [
      'Antes de abrir o editor, percorra a pasta do projeto e classifique cada item: fonte, configuração, conteúdo, ou gerado e descartável.',
      'Abra o `.uproject`, o `.Build.cs` do módulo e os `.Target.cs` e anote, com suas palavras, o que cada um declara.',
      'Com o editor fechado, apague as pastas que você classificou como geradas e reconstrua o projeto, para confirmar a classificação.',
      'Remova do `.Build.cs` um módulo de dependência que o seu código usa, leia o erro resultante e restaure em seguida.',
      'Faça uma alteração apenas no corpo de uma função e compile com Live Coding (Ctrl+Alt+F11); depois faça uma alteração em um header com macros de reflexão e registre o que cada fluxo exigiu.',
    ],
    criteria: [
      `O projeto abre no editor da ${baseline.unreal.version} e compila na configuração Development Editor sem erros.`,
      'O `ARCHITECTURE.md` explica o papel de `.uproject`, `Source/`, `.Build.cs`, `.Target.cs`, `Config/`, `Content/`, `Binaries/`, `Intermediate/` e `Saved/`.',
      'As pastas geradas estão fora do controle de versão, e o projeto foi reconstruído do zero a partir apenas do que está versionado.',
      'Você localizou um arquivo `.generated.h` do seu módulo e sabe dizer qual ferramenta o gerou e em que momento do build.',
      'Você reproduziu um erro de build por dependência de módulo ausente no `.Build.cs` e documentou a mensagem, a causa e a correção.',
      'Uma alteração feita por Live Coding apareceu no editor sem reiniciá-lo, e está registrado qual fluxo você adotará para mudanças em headers refletidos.',
    ],
    evidence: [
      'Screenshot do editor aberto com o projeto e da compilação concluída na IDE.',
      'O `ARCHITECTURE.md` e o arquivo de ignore do controle de versão.',
      'A mensagem do erro de dependência de módulo e a linha do `.Build.cs` que a corrige.',
    ],
    pitfalls: [
      'Versionar `Binaries/`, `Intermediate/` e `Saved/`: o repositório cresce sem controle e builds passam a depender de arquivos gerados em outra máquina.',
      'Tratar um erro de linking da Unreal como problema de `#include`: na maioria das vezes falta o módulo no `.Build.cs`.',
      'Confiar em Live Coding para qualquer mudança sem conhecer seus limites: quando o resultado no editor parecer incoerente, recompile com o editor fechado antes de investigar o código.',
    ],
  },
  {
    id: 'slice-actor',
    title: 'Primeiro Actor interativo composto em C++',
    env: 'unreal',
    lessons: ['ue-actors-components', 'cpp-classes-objects'],
    goal: 'Construir um Actor de cenário da slice — um baú, uma alavanca ou uma tocha — composto por Components em C++, e observar seu ciclo de vida até conseguir prever o que roda em cada momento.',
    build: [
      'Uma classe derivada de `AActor` com um `USceneComponent` como raiz e ao menos dois Components filhos (por exemplo, um `UStaticMeshComponent` e um Component de colisão ou de luz), criados no construtor.',
      'Um `UActorComponent` seu, sem transform, que guarda um estado simples (aberto/fechado, aceso/apagado) e é adicionado ao Actor.',
      'Registros no Output Log (`UE_LOG`) no construtor, em `BeginPlay` e em `EndPlay`, para observar a ordem.',
      'Instâncias colocadas no nível pelo editor e ao menos uma criada em runtime.',
    ],
    guidance: [
      'Desenhe a hierarquia de Components e os transforms relativos antes de escrever a classe.',
      'Crie os subobjetos apenas no construtor, com `CreateDefaultSubobject`, e guarde-os em membros `TObjectPtr` marcados com `UPROPERTY`.',
      'Preveja por escrito o que roda quando o editor carrega a classe, quando você arrasta o Actor para o nível, quando aperta Play e quando para.',
      'Decida se o Actor precisa de `Tick`. Se não precisar, desative-o e registre o motivo.',
      'Mova o Component raiz e depois um filho, e explique o resultado em termos de transform relativo e transform de mundo.',
    ],
    criteria: [
      'O Actor aparece no editor com a hierarquia de Components planejada, visível no painel Details.',
      'Todo Component é criado no construtor com `CreateDefaultSubobject` e referenciado por um membro `TObjectPtr` com `UPROPERTY`.',
      'O log mostra a ordem construtor → `BeginPlay` → `EndPlay` em uma sessão de Play, e ela bate com a previsão escrita antes.',
      'Você observou e explicou por que o construtor roda sem que o jogo esteja em execução.',
      'O `Tick` está desativado se não é usado, ou o trabalho que ele faz por frame está justificado em uma frase.',
      'Uma instância criada em runtime com `SpawnActor` passa pelo mesmo ciclo, verificado no log.',
      'Nenhuma lógica de gameplay que dependa do mundo em execução está no construtor.',
    ],
    evidence: [
      'Screenshot do painel Details mostrando a hierarquia de Components.',
      'O trecho do Output Log com a ordem dos eventos, ao lado da sua previsão.',
      'O desenho da hierarquia com os transforms relativos.',
    ],
    pitfalls: [
      'Chamar `CreateDefaultSubobject` fora do construtor: a função existe para compor o objeto padrão da classe, não para criar objetos em runtime.',
      'Guardar um Component em um ponteiro sem `UPROPERTY`: a engine deixa de conhecer aquela referência.',
      'Colocar no construtor código que consulta o mundo ou outros Actors: o construtor também roda para o objeto padrão da classe, sem nível carregado.',
    ],
  },
  {
    id: 'slice-ponte',
    title: 'Superfície para designers: a fronteira C++/Blueprint',
    env: 'unreal',
    lessons: ['ue-blueprint-cpp-bridge', 'ue-actors-components'],
    goal: 'Tornar o Actor da etapa anterior configurável e extensível por um designer sem tocar em C++ — e decidir conscientemente o que fica de cada lado da fronteira. Colaborar com designers é requisito explícito das vagas de Gameplay Engineer.',
    build: [
      'Propriedades de ajuste expostas com `UPROPERTY`, com specifiers de edição e de acesso a Blueprint escolhidos campo a campo e agrupadas com `Category`.',
      'Uma função `BlueprintCallable` que executa a interação e uma `BlueprintPure` que consulta o estado.',
      'Um evento que o C++ dispara e o Blueprint implementa (`BlueprintImplementableEvent`) e outro com implementação padrão em C++ que o Blueprint pode sobrescrever (`BlueprintNativeEvent`).',
      'Uma Blueprint class filha da classe C++ que ajusta dados e implementa a resposta visual ou sonora do evento.',
      'Um `INTERACTION_API.md` curto documentando a API exposta.',
    ],
    guidance: [
      'Liste tudo o que um designer deveria poder mudar sem recompilar. Só isso vira propriedade editável.',
      'Para cada membro, escolha o specifier mais restritivo que ainda atende ao uso e anote o motivo.',
      'Mantenha regra e estado em C++; deixe a apresentação — efeito, som, animação — para o Blueprint.',
      'Confira o resultado no editor: o que aparece no Details, o que aparece como nó no grafo e o que não aparece.',
      'Remova temporariamente um specifier e observe o que desaparece do editor, para ligar cada palavra ao seu efeito.',
    ],
    criteria: [
      'Toda propriedade exposta tem `Category` e um specifier de edição escolhido deliberadamente; nenhuma está exposta "por garantia".',
      'A Blueprint class filha altera ao menos dois valores padrão, e o comportamento em jogo muda sem recompilar C++.',
      'A função `BlueprintCallable` aparece como nó com pino de execução e a `BlueprintPure` como nó sem pino de execução, verificados no grafo.',
      'O `BlueprintImplementableEvent` é disparado pelo C++ e respondido no Blueprint; o `BlueprintNativeEvent` funciona com e sem override no Blueprint.',
      'O estado que define a regra de gameplay não pode ser corrompido pelo Blueprint: é somente leitura ou só muda por uma função que valida.',
      'O `INTERACTION_API.md` lista cada membro exposto, para quem ele existe e por que está daquele lado da fronteira.',
      'Há um parágrafo explicando o custo de mover esta interação inteira para Blueprint e inteira para C++.',
    ],
    evidence: [
      'Screenshot do painel Details da Blueprint class com as categorias e do grafo com os nós expostos.',
      'Um vídeo curto ou sequência de screenshots da interação funcionando com dois conjuntos de valores.',
      'O `INTERACTION_API.md`.',
    ],
    pitfalls: [
      'Expor tudo como editável e gravável em Blueprint: a API vira um contrato que você não consegue mais mudar sem quebrar conteúdo.',
      'Implementar a regra de gameplay no grafo "só por enquanto": o estado passa a existir em dois lugares.',
      'Esquecer que renomear ou remover um membro exposto afeta os assets que o usam — a fronteira é uma API pública.',
    ],
  },
];

const detail: Record<string, { title: string; pending: Inline; steps: MilestoneStep[] }> = {
  'cpp-foundations': {
    title: 'Biblioteca de núcleo em C++ padrão',
    pending:
      'As quatro etapas abaixo cobrem o que as aulas já produzidas ensinam. O marco completo ainda pede RAII e ownership, testes organizados e debugging nativo — aulas desta área que continuam planejadas.',
    steps: cppFoundationsSteps,
  },
  'ue-foundations': {
    title: 'Projeto da slice e primeiros Actors interativos',
    pending:
      'As três etapas abaixo usam apenas o que as aulas produzidas ensinam. Gameplay Framework, Enhanced Input, colisão e traces e Data Assets entram no marco quando as aulas correspondentes forem produzidas.',
    steps: ueFoundationsSteps,
  },
};

const plannedTitle: Record<string, string> = {
  'modern-cpp': 'Núcleo de dados com allocators e benchmark',
  'math-3d': 'Biblioteca de utilidades matemáticas',
  'character-movement': 'Personagem jogável: character, camera, controls',
  'combat-animation': 'Combate corpo a corpo e à distância',
  gas: 'Armas, habilidades e magia sobre o GAS',
  'game-ai': 'Inimigos e NPCs com comportamento inspecionável',
  'rpg-systems': 'Inventário, diálogo, quests, progressão e persistência',
  'gameplay-architecture': 'Arquitetura documentada da slice',
  'ue-internals': 'Relatório de investigação do código-fonte da engine',
  'graphics-performance': 'Orçamento de frame verificado',
  production: 'Testes, pipeline de build e builds executáveis',
  portfolio: 'Slice jogável, documentada e apresentada',
};

/** Um marco por área, na ordem do currículo. */
export const milestones: Milestone[] = areas.map((area) => {
  const d = detail[area.id];
  return d
    ? { id: `marco-${area.id}`, areaId: area.id, title: d.title, status: 'available' as const, pending: d.pending, steps: d.steps }
    : { id: `marco-${area.id}`, areaId: area.id, title: plannedTitle[area.id] ?? area.title, status: 'planned' as const, steps: [] };
});

export function milestoneKey(milestoneId: string, stepId: string): string {
  return `${milestoneId}/${stepId}`;
}

/* ------------------------------------------------------------------ */
/* Portfólio e defesa                                                  */
/* ------------------------------------------------------------------ */

/** Seções obrigatórias do documento de portfólio, em inglês — é assim que ele será lido. */
export const PORTFOLIO_SECTIONS = [
  'Problem',
  'Constraints',
  'Design decisions & trade-offs',
  'Implementation notes',
  'Demo',
  'Limitations',
  'Verified metrics',
  'What I would do next',
] as const;

export const portfolioTemplate: string = dedent(`
  # <System name> — <one-line summary>

  <!-- Escreva o documento em inglês: é o idioma em que recrutadores e
       engenheiros de estúdios AAA vão lê-lo. Os comentários abaixo são
       instruções em português; apague-os ao preencher. -->

  ## Problem
  <!-- Que problema de gameplay este sistema resolve, do ponto de vista do
       jogador e do designer. Duas ou três frases, sem falar de código. -->

  ## Constraints
  <!-- O que limitou a solução: plataforma alvo, orçamento de frame e de
       memória, quem precisa editar o conteúdo, engine version
       (Unreal Engine ${baseline.unreal.version}), o que estava fora do escopo. -->

  ## Design decisions & trade-offs
  <!-- Para cada decisão relevante: o que você escolheu, qual alternativa
       rejeitou e por quê. Uma decisão sem alternativa rejeitada não é
       uma decisão — é só o que você fez.
       Formato sugerido:
       - Decision: ...
         Alternative considered: ...
         Why: ... (custo, risco, quem é afetado) -->

  ## Implementation notes
  <!-- A estrutura do sistema: classes/módulos principais, direção das
       dependências, fronteira C++/Blueprint, fluxo de dados. Um diagrama
       vale mais que três parágrafos. Aponte os arquivos-chave. -->

  ## Demo
  <!-- Vídeo curto (30–90 s) ou sequência de screenshots mostrando o
       sistema funcionando, incluindo um caso-limite. Diga o que observar. -->

  ## Limitations
  <!-- O que o sistema não faz, onde ele quebra e o que você sabe que está
       errado. Limitações declaradas contam a favor; limitações escondidas
       aparecem na entrevista. -->

  ## Verified metrics
  <!-- Somente números que você mediu. Para cada um:
       - Metric: (ex.: frame time do sistema, alocações por frame, memória)
       - Value:
       - Method: (ferramenta, cenário, número de amostras)
       - Hardware / build configuration:
       Se não mediu, escreva "Not measured" — nunca estime nem copie
       números de outra fonte. -->

  ## What I would do next
  <!-- O próximo passo de engenharia com o maior retorno, e o que você
       precisaria medir ou aprender antes de fazê-lo. -->
`);

export const defenseProtocol: { title: string; text: Inline }[] = [
  {
    title: 'Explique o problema antes da solução',
    text: 'Em dois minutos e sem abrir o código: que problema o sistema resolve, para quem, e sob quais restrições. Se você não consegue dizer isso sem ler, ainda não entendeu o que construiu.',
  },
  {
    title: 'Justifique cada decisão com a alternativa rejeitada',
    text: 'Para cada decisão de design, diga o que você **não** fez e por quê. "Usei herança" não é uma resposta; "usei herança em vez de um `switch` porque novos tipos entram sem tocar no laço, ao custo de uma indireção por chamada" é.',
  },
  {
    title: 'Declare os custos',
    text: 'Memória, CPU, tempo de build, complexidade para quem vem depois. Diga quais custos você mediu e quais apenas estima — e nunca apresente uma estimativa como medição.',
  },
  {
    title: 'Mostre como testou',
    text: 'Quais casos-limite você exercitou, com que ferramenta (asserts, sanitizer, log, debugger) e o que cada teste provaria se falhasse. Um critério marcado sem evidência registrada não conta.',
  },
  {
    title: 'Diga o que quebraria',
    text: 'Escolha a mudança de requisito mais provável (dez vezes mais entidades, um designer editando os dados, outro programador estendendo o sistema) e descreva o que no seu design cede primeiro.',
  },
  {
    title: 'Faça a defesa sem IA e em voz alta',
    text: 'Feche o assistente, grave-se explicando o sistema e reescreva de memória o trecho central. O objetivo da formação é que você programe e explique — a defesa é o ensaio da entrevista técnica, e ela será em inglês no marco final.',
  },
];
