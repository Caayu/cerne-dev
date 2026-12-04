import type { Inline, Question } from './schema';
import { code } from './helpers';
import { installedPackages } from './packages/installed';

/**
 * Conteúdo da seção Carreira.
 *
 * Regras deste arquivo:
 *  - As vagas são PARÁFRASES do que foi lido nas páginas oficiais em `readOn`.
 *    Vagas mudam e saem do ar: a redação exata deve ser conferida no link.
 *  - O banco de entrevista cobre apenas o que as aulas produzidas ensinam.
 *  - O que ainda não existe fica em `plannedTracks`, nunca disfarçado de pronto.
 */

/* ------------------------------------------------------------------ */
/* Vagas                                                               */
/* ------------------------------------------------------------------ */

export interface Posting {
  id: string;
  studio: string;
  title: string;
  /** Rótulo curto para colunas de tabela. */
  short: string;
  url: string;
  /** Data em que a página oficial foi lida (AAAA-MM-DD). */
  readOn: string;
  /** Paráfrase do que a pesquisa registrou. */
  summary: string;
}

const READ_ON = '2026-12-03';

export const postings: Posting[] = [
  {
    id: 'obsidian-senior',
    studio: 'Obsidian Entertainment',
    title: 'Senior Gameplay Engineer (Contract to FTE)',
    short: 'Obsidian Sr.',
    url: 'https://www.obsidian.net/careers/open-positions/unspecified/xOGDWFZmyi-senior-gameplay-engineer-contract-to-fte',
    readOn: READ_ON,
    summary:
      'Responsabilidades: movimento de personagem, câmera e controles para gameplay responsivo em terceira pessoa; combate, habilidades, itens, interações e traversal; iterar game feel com designers e animadores; sistemas flexíveis e data-driven para armas, inimigos e encounters; C++ sustentável e otimizado para PC e consoles. Requisitos: mais de 6 anos de experiência, Unreal, C++, sistemas de gameplay, colaboração com designers, resolução de problemas, análise de performance e debugging. Diferenciais: GAS; combate, câmera e movimento customizado em terceira pessoa; sistemas de animação e de input da Unreal; cross-platform; sistemas de RPG, IA de inimigos e boss encounters.',
  },
  {
    id: 'obsidian-intern',
    studio: 'Obsidian Entertainment',
    title: 'Gameplay Engineer — 2027 Summer Internship',
    short: 'Obsidian Intern',
    url: 'https://obsidian.applytojob.com/apply/zxhj1ePGcR/Gameplay-Engineer-2027-Summer-Internship',
    readOn: READ_ON,
    summary: 'Conhecimento prático de C++, experiência com Unreal e comunicação; debugging aparece como diferencial.',
  },
  {
    id: 'cloud-chamber',
    studio: 'Cloud Chamber',
    title: 'Gameplay Engineer',
    short: 'Cloud Chamber',
    url: 'https://job-boards.greenhouse.io/cloudchamberen/jobs/7655936003',
    readOn: READ_ON,
    summary: 'Matemática 3D, orientação a objetos, qualidade de código e testes, estruturas de dados e algoritmos, 3Cs e experiência com consoles.',
  },
  {
    id: 'cdpr-ai',
    studio: 'CD PROJEKT RED',
    title: 'Senior Gameplay Programmer — AI',
    short: 'CDPR AI',
    url: 'https://jobs.smartrecruiters.com/CDPROJEKTRED/744000160657389-senior-gameplay-programmer-ai',
    readOn: READ_ON,
    summary: 'Pathfinding, navegação e avoidance; multithreading; profiling; Mass/ECS.',
  },
  {
    id: 'cdpr-gameplay',
    studio: 'CD PROJEKT RED',
    title: 'Senior Gameplay Programmer',
    short: 'CDPR Gameplay',
    url: 'https://jobs.smartrecruiters.com/CDPROJEKTRED/744000161840809-senior-gameplay-programmer',
    readOn: READ_ON,
    summary: 'A pesquisa registrou esta vaga na matriz (C++ e Unreal), sem detalhar os demais requisitos. Leia a descrição completa no link.',
  },
  {
    id: 'epic-lead',
    studio: 'Epic Games',
    title: 'Lead Gameplay Programmer',
    short: 'Epic Lead',
    url: 'https://boards-api.greenhouse.io/v1/boards/epicgames/jobs/6006101004',
    readOn: READ_ON,
    summary: 'Física de gameplay; replicação, prediction e lag compensation. A vaga também menciona o uso de assistentes de código por IA.',
  },
  {
    id: 'hangar13-anim',
    studio: 'Hangar 13',
    title: 'Senior Animation Engineer',
    short: 'Hangar 13',
    url: 'https://job-boards.greenhouse.io/hangar13/jobs/7760450003',
    readOn: READ_ON,
    summary: 'Vaga de engenharia de animação. A pesquisa a registrou na matriz (C++, Unreal, animação) sem detalhar os demais requisitos. Leia no link.',
  },
  {
    id: 'crystal-intern',
    studio: 'Crystal Dynamics',
    title: 'Gameplay Engineer Intern',
    short: 'Crystal Dyn.',
    url: 'https://job-boards.greenhouse.io/crystaldynamics/jobs/4746848005',
    readOn: READ_ON,
    summary: 'Vaga de estágio. A pesquisa a registrou na matriz (C++ e Unreal) sem detalhar os demais requisitos. Leia no link.',
  },
];

/* ------------------------------------------------------------------ */
/* Matriz de competências                                              */
/* ------------------------------------------------------------------ */

/**
 * duty      aparece nas responsabilidades do cargo
 * required  aparece entre os requisitos
 * plus      aparece como diferencial ("a plus")
 * mentioned a pesquisa registrou a competência para a vaga, sem a seção
 */
export type MentionLevel = 'duty' | 'required' | 'plus' | 'mentioned';

export const mentionLabel: Record<MentionLevel, { short: string; long: string }> = {
  duty: { short: 'função', long: 'Aparece nas responsabilidades do cargo' },
  required: { short: 'exige', long: 'Aparece entre os requisitos' },
  plus: { short: 'plus', long: 'Aparece como diferencial ("a plus")' },
  mentioned: { short: 'cita', long: 'Registrada para a vaga; a pesquisa não anotou em qual seção' },
};

export interface Competency {
  id: string;
  name: string;
  mentions: { postingId: string; level: MentionLevel }[];
  /** Áreas do currículo que desenvolvem a competência. */
  areaIds: string[];
  note: string;
}

const everyPosting = (overrides: Record<string, MentionLevel> = {}): Competency['mentions'] =>
  postings.map((p) => ({ postingId: p.id, level: overrides[p.id] ?? 'mentioned' }));

export const competencies: Competency[] = [
  {
    id: 'cpp',
    name: 'C++',
    mentions: everyPosting({ 'obsidian-senior': 'required' }),
    areaIds: ['cpp-foundations', 'modern-cpp'],
    note: 'Presente em todas as vagas lidas. É o filtro: sem C++ sólido, as demais linhas não chegam a ser avaliadas.',
  },
  {
    id: 'unreal',
    name: 'Unreal Engine',
    mentions: everyPosting({ 'obsidian-senior': 'required' }),
    areaIds: ['ue-foundations', 'ue-internals'],
    note: 'Presente em todas as vagas lidas. As vagas seniores pedem experiência de produção, não apenas familiaridade com o editor.',
  },
  {
    id: 'debugging',
    name: 'Debugging',
    mentions: [
      { postingId: 'obsidian-senior', level: 'required' },
      { postingId: 'obsidian-intern', level: 'plus' },
    ],
    areaIds: ['cpp-foundations', 'ue-foundations', 'production'],
    note: 'A Obsidian nomeia debugging nos dois níveis de senioridade lidos. Por isso toda aula tem seção de investigação e exercícios de depuração.',
  },
  {
    id: 'performance',
    name: 'Profiling e otimização',
    mentions: [
      { postingId: 'obsidian-senior', level: 'required' },
      { postingId: 'cdpr-ai', level: 'mentioned' },
    ],
    areaIds: ['graphics-performance', 'modern-cpp'],
    note: 'Na vaga da Obsidian aparece como "performance analysis" nos requisitos e como código otimizado para PC e consoles nas responsabilidades.',
  },
  {
    id: 'math-3d',
    name: 'Matemática 3D',
    mentions: [{ postingId: 'cloud-chamber', level: 'mentioned' }],
    areaIds: ['math-3d'],
    note: 'Nomeada explicitamente apenas pela Cloud Chamber, mas é pré-requisito prático de câmera, movimento e targeting, que a Obsidian lista como responsabilidade.',
  },
  {
    id: 'three-cs',
    name: '3Cs: character, camera, controls',
    mentions: [
      { postingId: 'obsidian-senior', level: 'duty' },
      { postingId: 'cloud-chamber', level: 'mentioned' },
    ],
    areaIds: ['character-movement'],
    note: 'É a primeira responsabilidade da vaga sênior da Obsidian: movimento, câmera e controles para gameplay responsivo em terceira pessoa.',
  },
  {
    id: 'combat',
    name: 'Combate, habilidades, itens e interações',
    mentions: [{ postingId: 'obsidian-senior', level: 'duty' }],
    areaIds: ['combat-animation', 'gas', 'rpg-systems'],
    note: 'Responsabilidade direta do cargo na Obsidian, junto com traversal.',
  },
  {
    id: 'gas',
    name: 'Gameplay Ability System',
    mentions: [{ postingId: 'obsidian-senior', level: 'plus' }],
    areaIds: ['gas'],
    note: 'Entre as vagas lidas, só a da Obsidian nomeia o GAS, e como diferencial. Vale o investimento por ser o alvo principal desta formação, não por ser exigência geral do mercado.',
  },
  {
    id: 'data-driven',
    name: 'Sistemas data-driven',
    mentions: [{ postingId: 'obsidian-senior', level: 'duty' }],
    areaIds: ['rpg-systems', 'gameplay-architecture'],
    note: 'A vaga pede sistemas flexíveis e orientados a dados para armas, inimigos e encounters: o designer muda conteúdo sem pedir código novo.',
  },
  {
    id: 'ai-navigation',
    name: 'IA: navegação, pathfinding e avoidance',
    mentions: [
      { postingId: 'cdpr-ai', level: 'mentioned' },
      { postingId: 'obsidian-senior', level: 'plus' },
    ],
    areaIds: ['game-ai'],
    note: 'Núcleo da vaga de IA da CDPR. Na Obsidian, IA de inimigos e boss encounters aparecem como diferencial.',
  },
  {
    id: 'mass-ecs',
    name: 'Mass / ECS',
    mentions: [{ postingId: 'cdpr-ai', level: 'mentioned' }],
    areaIds: ['game-ai', 'ue-internals'],
    note: 'Nomeado apenas na vaga de IA da CDPR. É conteúdo de nível especialista na trilha.',
  },
  {
    id: 'concurrency',
    name: 'Multithreading',
    mentions: [{ postingId: 'cdpr-ai', level: 'mentioned' }],
    areaIds: ['modern-cpp'],
    note: 'Nomeado na vaga de IA da CDPR.',
  },
  {
    id: 'animation',
    name: 'Sistemas de animação',
    mentions: [
      { postingId: 'hangar13-anim', level: 'mentioned' },
      { postingId: 'obsidian-senior', level: 'plus' },
    ],
    areaIds: ['combat-animation'],
    note: 'É o próprio cargo na Hangar 13. Na Obsidian, familiaridade com os sistemas de animação e de input da Unreal é diferencial.',
  },
  {
    id: 'dsa',
    name: 'Estruturas de dados e algoritmos',
    mentions: [{ postingId: 'cloud-chamber', level: 'mentioned' }],
    areaIds: ['cpp-foundations', 'modern-cpp', 'game-ai'],
    note: 'Nomeada pela Cloud Chamber. Mesmo quando a vaga não cita, costuma ser cobrada na etapa técnica do processo seletivo.',
  },
  {
    id: 'multiplayer',
    name: 'Replicação, prediction e lag compensation',
    mentions: [{ postingId: 'epic-lead', level: 'mentioned' }],
    areaIds: ['gameplay-architecture', 'ue-internals'],
    note: 'Aparece na vaga da Epic. Não aparece na vaga sênior da Obsidian lida — veja as observações.',
  },
  {
    id: 'code-quality',
    name: 'Qualidade de código e testes',
    mentions: [
      { postingId: 'cloud-chamber', level: 'mentioned' },
      { postingId: 'obsidian-senior', level: 'duty' },
    ],
    areaIds: ['production', 'gameplay-architecture'],
    note: 'A Cloud Chamber nomeia qualidade de código e testes; a Obsidian pede C++ sustentável ("maintainable").',
  },
  {
    id: 'collaboration',
    name: 'Colaboração com designers e animadores',
    mentions: [
      { postingId: 'obsidian-senior', level: 'required' },
      { postingId: 'obsidian-intern', level: 'mentioned' },
    ],
    areaIds: ['production', 'portfolio'],
    note: 'Requisito explícito na vaga sênior e, como comunicação, na de estágio. É por isso que a plataforma ensina o vocabulário em inglês junto com a técnica.',
  },
  {
    id: 'cross-platform',
    name: 'Consoles e cross-platform',
    mentions: [
      { postingId: 'obsidian-senior', level: 'duty' },
      { postingId: 'cloud-chamber', level: 'mentioned' },
    ],
    areaIds: ['graphics-performance', 'production'],
    note: 'Na Obsidian: código otimizado para PC e consoles nas responsabilidades e cross-platform como diferencial. Sem devkit, o que se pode treinar é orçamento de frame e de memória por plataforma.',
  },
  {
    id: 'tools',
    name: 'Ferramentas para designers',
    mentions: [],
    areaIds: ['rpg-systems', 'production'],
    note: 'A pesquisa incluiu ferramentas na matriz, mas não registrou em qual vaga a competência é nomeada. Trate como não atribuída e confira nos links.',
  },
  {
    id: 'portfolio',
    name: 'Portfólio e shipped title',
    mentions: [],
    areaIds: ['portfolio'],
    note: 'A pesquisa incluiu portfólio na matriz sem atribuí-lo a uma vaga. A vaga sênior da Obsidian pede mais de 6 anos de experiência; um portfólio não substitui isso, mas é o que um candidato sem jogo publicado tem para mostrar.',
  },
];

export interface Observation {
  id: string;
  text: Inline;
}

export const observations: Observation[] = [
  {
    id: 'perforce',
    text: '**Perforce não é nomeado em nenhuma das vagas lidas.** Isso não permite concluir que os estúdios não o usam: apenas que não é critério escrito. Ele continua na área Production Engineering da trilha.',
  },
  {
    id: 'behavior-trees',
    text: '**Behavior Trees não são nomeadas em nenhuma das vagas lidas**, nem na vaga de IA. As vagas falam em navegação, pathfinding, avoidance e Mass.',
  },
  {
    id: 'multiplayer-obsidian',
    text: '**Multiplayer não aparece na vaga sênior da Obsidian lida.** Replicação, prediction e lag compensation aparecem na vaga da Epic.',
  },
  {
    id: 'gas-only-obsidian',
    text: '**GAS aparece apenas na vaga da Obsidian, como diferencial.** É uma amostra de oito vagas; não generalize para o mercado.',
  },
  {
    id: 'ai-assistants',
    text: 'A vaga da Epic menciona assistentes de código por IA. Saber usá-los não dispensa o que as entrevistas medem: explicar, depurar e decidir sem ajuda.',
  },
];

/* ------------------------------------------------------------------ */
/* Banco de entrevista                                                 */
/* ------------------------------------------------------------------ */

export type InterviewCategory = 'build' | 'memory' | 'lifetime' | 'oop' | 'ue-project' | 'ue-framework' | 'performance' | 'math';

export const interviewCategoryLabel: Record<InterviewCategory, string> = {
  performance: 'Performance e profiling',
  build: 'Compilação e linking',
  memory: 'Tipos e memória',
  lifetime: 'Lifetime, ponteiros e referências',
  oop: 'Classes e polimorfismo',
  'ue-project': 'Projeto e build na Unreal',
  'ue-framework': 'Actors, Components e reflection',
  math: 'Matemática 3D',
};

export interface InterviewQuestion {
  id: string;
  category: InterviewCategory;
  /** Em inglês, como seria feita na entrevista. */
  question: string;
  concepts: string[];
  lessonId: string;
  /** Pontos que uma boa resposta cobre. */
  outline: Inline[];
  modelAnswer: Inline;
  /** Uma frase em inglês que o candidato poderia dizer. */
  sayIt: string;
  followUps: string[];
}

const authoredInterview: InterviewQuestion[] = [
  {"id":"modern-interview-cpp-templates","category":"build","question":"Why do template definitions commonly live in headers?","concepts":["cpp-templates-c1","cpp-templates-c2","cpp-templates-c3"],"lessonId":"cpp-templates","outline":["Deduzir T a partir de argumentos sem confundir dedução com conversão.","Relacionar especializações concretas à compilação e ao linking.","Projetar tipos genéricos e parâmetros de valor sem duplicação manual."],"modelAnswer":"Em TypeScript, o tipo genérico geralmente desaparece no JavaScript emitido. Em C++, um template parametriza uma declaração da linguagem. O compilador pode instanciar especializações para argumentos concretos. Isso permite escolher operações conforme o tipo em tempo de compilação. Não é um macro de texto: o compilador verifica semântica e tipos. `template<class T>` introduz um parâmetro de tipo T; `class` e `typename` são equivalentes nesta posição. Em `T limit(T value, T max)`, T aparece no retorno e nos parâmetros. `limit(7, 10)` deduz int; `limit(7.0, 10.0)` deduz double. `limit(7, 10.0)` tenta deduzir o mesmo T de dois argumentos conflitantes e não funciona dessa forma. Uma chamada explícita `limit<double>(7, 10.0)` escolhe double e permite conversão do 7. Não significa que todos os templates exigem tipos iguais: podemos declarar dois parâmetros.","sayIt":"A template is instantiated when its definition is needed; visibility matters.","followUps":["What would change for a library that supports only int and float?"]},
  {"id":"modern-interview-cpp-lambdas-callables","category":"build","question":"What is the difference between capturing by value and by reference?","concepts":["cpp-lambdas-callables-c1","cpp-lambdas-callables-c2","cpp-lambdas-callables-c3"],"lessonId":"cpp-lambdas-callables","outline":["Explicar lambda como objeto chamável com estado.","Escolher valor ou referência e garantir lifetime.","Comparar template, ponteiro de função e std::function."],"modelAnswer":"Uma expressão lambda tem forma `[capturas](parâmetros){ corpo }`. Ela cria um objeto de tipo único não nomeado pela sintaxe comum. `auto` deduz seu tipo. O compilador disponibiliza um operador de chamada; escrever `filter(health)` invoca esse operador. Em JavaScript, funções também carregam contexto, mas lifetime e captura explícita em C++ exigem atenção. `[limit]` captura uma cópia do valor de limit ao criar a lambda. Mudanças posteriores na variável original não mudam essa cópia. `[&limit]` acessa a variável externa; uma alteração posterior é vista na chamada. O acesso só é válido enquanto o alvo existe. Capturar `this` não torna o objeto possuído pela lambda. Para callbacks que sobrevivem ao escopo, prefira capturas de valor ou um protocolo explícito de ownership.","sayIt":"A value capture stores a snapshot; a reference capture requires a valid target.","followUps":["What happens when a deferred callback outlives a local variable?"]},
  {"id":"modern-interview-cpp-value-categories","category":"build","question":"Why is a named rvalue reference an lvalue expression?","concepts":["cpp-value-categories-c1","cpp-value-categories-c2","cpp-value-categories-c3"],"lessonId":"cpp-value-categories","outline":["Distinguir lvalue, prvalue e xvalue pela expressão, não apenas pelo tipo.","Deduzir T e aplicar colapso em parâmetros de forwarding.","Preservar categoria usando std::forward e evitar transferências acidentais."],"modelAnswer":"Uma expressão tem tipo e categoria de valor. `int hp=10;` contém um objeto; a expressão `hp` é lvalue. `10` é prvalue. `std::move(hp)` é xvalue, uma expressão que ainda identifica hp e permite selecionar operações de movimento. A expressão `hp` continua lvalue depois. std::move não altera o objeto por si só. Considere `void f(int&)` e `void f(int&&)`. Um int nomeado escolhe a primeira; um literal ou std::move escolhe a segunda. Dentro de `void g(int&& x)`, a expressão `x` tem nome, portanto é lvalue, apesar de seu tipo declarado ser int&&. Não confunda tipo de referência com categoria da expressão.","sayIt":"A named parameter is an lvalue expression even when its declared type is an rvalue reference.","followUps":["How does std::forward use the deduced T?"]},
  {"id":"modern-interview-cpp-error-handling","category":"build","question":"How do you represent expected failures without violating gameplay invariants?","concepts":["cpp-error-handling-c1","cpp-error-handling-c2","cpp-error-handling-c3"],"lessonId":"cpp-error-handling","outline":["Distinguir falha esperada, violação de contrato e impossibilidade de continuar.","Usar resultado explícito e std::optional sem esconder motivos importantes.","Explicar RAII no desenrolar da pilha e preservar invariantes em falhas."],"modelAnswer":"Falha esperada faz parte do domínio: item inexistente, custo insuficiente, alvo fora de alcance. Um `enum class` declara conjunto de valores nomeados com escopo; use `CastResult::NoStamina`. O chamador pode exibir feedback adequado sem interpretar texto. `std::optional<T>` representa ausência ou presença de T; `if (value)` verifica presença e `*value` acessa quando presente. Se precisa distinguir causas, optional sozinho não basta. `std::expected` é C++23, não baseline C++20; aqui use struct com status e valor ou variant quando apropriado. Exceções: `throw std::runtime_error(\"...\")` sinaliza falha, `try { ... } catch(const std::exception& e)` captura pela referência. Durante propagação até handler, objetos automáticos já construídos nos escopos abandonados são destruídos. Nem toda configuração usa exceções, e `noexcept` violado pode causar terminate. Destrutores não devem lançar ao liberar recursos. Não use exceção para controle normal de cada NPC por frame sem avaliar design e custo.","sayIt":"Return an explicit status and commit mutations only after validation.","followUps":["How would you handle a failure after partial mutation?"]},
  {"id":"modern-interview-cpp-generic-design","category":"build","question":"How do concepts differ from SFINAE and runtime validation?","concepts":["cpp-generic-design-c1","cpp-generic-design-c2","cpp-generic-design-c3"],"lessonId":"cpp-generic-design","outline":["Usar concepts para expressar requisitos sintáticos e semânticos.","Entender quando uma restrição elimina candidato e como restrições mais específicas participam da seleção.","Ler substituição inválida no contexto imediato em código legado."],"modelAnswer":"Um concept é uma restrição nomeada. `template<class T> concept HasHealth = requires(const T& t) { t.health(); };` verifica se a expressão é válida para uma referência const de T. O parâmetro t da requires-expression serve à verificação, não cria objeto em runtime. Use `template<HasHealth T>` ou `template<class T> requires HasHealth<T>` para restringir uma função. O requisito simples `t.health();` apenas verifica se a chamada é bem formada. Para exigir tipo de retorno, use `{ t.health() } -> std::same_as<int>;` com <concepts>. As chaves aqui delimitam um requisito composto, não um bloco executado. `std::same_as` exige igualdade do tipo relevante; `std::convertible_to<int>` expressa outro contrato, conversão. Não escolha um mais restritivo só para parecer sofisticado.","sayIt":"Constraints restrict template candidates; tests still verify semantic requirements.","followUps":["Why might a valid return type still violate a gameplay invariant?"]},
  {"id":"modern-interview-cpp-metaprogramming","category":"build","question":"When would you prefer constexpr over runtime computation?","concepts":["cpp-metaprogramming-c1","cpp-metaprogramming-c2","cpp-metaprogramming-c3"],"lessonId":"cpp-metaprogramming","outline":["Consultar propriedades de tipos durante compilação.","Selecionar ramo em template e distinguir de if comum.","Usar constexpr, consteval e static_assert para gerar e verificar dados."],"modelAnswer":"`std::is_integral_v<T>` consulta uma propriedade de tipo; `std::is_integral<T>::value` é a forma tradicional equivalente. Inclua <type_traits>. `std::remove_cvref_t<T>` remove referências e qualificadores const/volatile de nível superior. O resultado é um tipo, não valor. O sufixo `_v` normalmente oferece valor, `_t` alias de tipo. `if constexpr (condição)` exige condição constante. Num template, depois de substituição, o ramo descartado não é instanciado nas condições previstas. Um if comum com condição conhecida pode ser otimizado, mas seus ramos precisam passar as regras usuais de formação. Não use if constexpr como forma de esconder qualquer erro sintático; mesmo ramo descartado precisa ser analisado e regras para nomes não dependentes continuam importantes.","sayIt":"Use constant evaluation when inputs and operations allow it, then verify the actual cost trade-off.","followUps":["How does if constexpr differ from an optimized ordinary if?"]},
  {"id":"modern-interview-cpp-memory-layout","category":"memory","question":"How can changing data layout improve performance without changing the algorithm?","concepts":["cpp-memory-layout-c1","cpp-memory-layout-c2","cpp-memory-layout-c3"],"lessonId":"cpp-memory-layout","outline":["Calcular alinhamento e padding num modelo e medir sizeof/alignof reais.","Relacionar padrão de acesso a linhas de cache e tráfego estimado.","Explicar interferência entre threads e distinguir modelo de medição."],"modelAnswer":"Bytes são endereçados; alinhamento é a condição sobre o endereço inicial de um objeto. No modelo de campos com tamanho e alinhamento 1,4,8, cada membro começa no menor endereço disponível que satisfaz seu alinhamento. O tamanho total é arredondado para respeitar alinhamento da estrutura em arrays. `sizeof` mede o tamanho em bytes C++; `alignof` a exigência de alinhamento. A fórmula pedagógica roundUp(x,a) = ((x+a-1)/a)*a usa divisão inteira para valores não negativos e alinhamento positivo; cuidado com overflow em código real. Exemplo hipotético: char (1), double (8), char (1). Offsets 0,8,16, tamanho 24 em ABI com double alinhado a 8. Reordenando double,char,char: offsets 0,8,9, tamanho 16. O layout real deve ser medido no compilador e configuração usados. `offsetof` é indicado para tipos standard-layout; não presuma layout de classe polimórfica. `alignas` pode aumentar exigência de alinhamento, não ignorar alinhamento natural.","sayIt":"A smaller working set and better locality may reduce memory traffic.","followUps":["How would you distinguish coverage from actual cache misses?"]},
  {"id":"modern-interview-cpp-allocators","category":"memory","question":"When would a monotonic arena be preferable to a general-purpose allocator?","concepts":["cpp-allocators-c1","cpp-allocators-c2","cpp-allocators-c3"],"lessonId":"cpp-allocators","outline":["Calcular alocação monotônica alinhada, tratar esgotamento e reset em fronteira segura.","Distinguir reutilização por slots fixos de liberação em ordem inversa.","Separar storage e lifetime, medir custos e definir limites de alocador."],"modelAnswer":"Um allocator fornece armazenamento; construção inicia lifetime do objeto conforme regras de C++. `new T` combina aquisição e construção, enquanto reservar bytes não cria um T arbitrário. A arena de offsets desta aula usa números, não ponteiros reais. Guarde cursor, capacidade e alinhamento. Em cada pedido, arredonde cursor para múltiplo de align; verifique espaço restante antes de avançar. Se não couber, devolva erro sem modificar cursor. Arena monotônica libera em bloco; não recupera buracos individuais. Um stack allocator pode guardar marcador e voltar ao anterior quando libera tudo que veio depois. Um pool de slots fixos mantém lista de livres: alocar remove um slot; liberar devolve o slot; nunca libere duas vezes. Slots exigem tamanho e alinhamento adequados. Pool pode desperdiçar bytes dentro de slots maiores que objetos; allocator geral pode enfrentar fragmentação externa.","sayIt":"A monotonic arena is useful when allocations share a bounded lifetime.","followUps":["How do you handle out-of-capacity and nontrivial destruction?"]},
  {"id":"modern-interview-cpp-data-oriented","category":"memory","question":"How do you decide between array-of-structures and structure-of-arrays?","concepts":["cpp-data-oriented-c1","cpp-data-oriented-c2","cpp-data-oriented-c3"],"lessonId":"cpp-data-oriented","outline":["Transformar armazenamento de entidades mantendo identidade e resultados.","Estimar bytes úteis e linhas tocadas por um pass.","Comparar layouts com testes equivalentes e medições controladas."],"modelAnswer":"Array of Structures (AoS) organiza dados como `Entity entities[N]`, cada entidade contém x, velocity e outros campos. Structure of Arrays (SoA) organiza `x[N]`, `velocity[N]` e demais campos separadamente. A transformação não muda por si só a regra física: x[i] += v[i]. A indexação deve continuar associando campos à mesma entidade. No modelo simplificado: N entidades, stride AoS 32, dois campos quentes de 4 bytes. Em linhas de 64 bytes, percorrer todas as entidades toca cerca de N/2 linhas por AoS; dois arrays contíguos cobrem cerca de 2*ceil(4N/64) linhas se bases alinhadas. O ganho não é 4x em FPS: cobertura não é tempo. Se pass usa todos os campos de uma entidade, AoS pode ser apropriado.","sayIt":"Choose layout based on access patterns, preserve identity, then measure.","followUps":["How do you keep parallel arrays consistent when removing entities?"]},
  {"id":"modern-interview-cpp-concurrency","category":"build","question":"Why can two atomic load/store sequences still lose an update?","concepts":["cpp-concurrency-c1","cpp-concurrency-c2","cpp-concurrency-c3"],"lessonId":"cpp-concurrency","outline":["Identificar acessos conflitantes e relação happens-before.","Proteger invariantes com mutex e escolher atomics para operações adequadas.","Explicar release/acquire e distinguir ordem de execução de segurança de memória."],"modelAnswer":"Concorrência significa trabalhos que podem progredir independentemente; paralelismo significa execução simultânea. Data race em C++ envolve avaliações conflitantes potencialmente concorrentes sobre uma localização de memória (incluindo início/fim de lifetime), com ao menos uma não atômica e sem ordenação happens-before necessária. O programa tem comportamento indefinido. O exemplo didático read/add/write não é previsão de um programa C++ inválido: é um modelo para visualizar atualização perdida. `std::mutex` protege uma seção crítica se todos os acessos relevantes seguem o mesmo protocolo. `std::lock_guard<std::mutex> guard(m);` adquire no construtor e libera no destrutor. Se duas variáveis representam uma invariante (por exemplo itens disponíveis e reservados), proteja a operação composta inteira, não cada campo isoladamente. `std::thread` cria fluxo de execução; join espera conclusão e sincroniza com ela. `std::jthread` em C++20 oferece gerenciamento de join e suporte a stop cooperativo; não torna todas as operações canceláveis.","sayIt":"Atomic individual operations do not make an entire read-modify-write sequence atomic.","followUps":["When is relaxed ordering appropriate, and when is release/acquire needed?"]},
  {
    "id": "cerne-interview-cerne-intro-first-program",
    "category": "build",
    "question": "What happens when a simple C++ program starts?",
    "concepts": [
      "intro-program-structure",
      "intro-integer-variable",
      "intro-output-flow"
    ],
    "lessonId": "cerne-intro-first-program",
    "outline": [
      "Identificar main como ponto de entrada.",
      "Acompanhar instruções em sequência.",
      "Distinguir saída de retorno."
    ],
    "modelAnswer": "Em um programa C++ convencional, a execução do código do usuário começa em main após a inicialização necessária do ambiente. As instruções de um bloco simples são executadas em sequência. Escrever com std::cout produz saída; retornar zero de main indica sucesso ao ambiente. Não confunda o texto exibido com o código de saída.",
    "sayIt": "The main function is the entry point of a hosted C++ program.",
    "followUps": [
      "What does returning zero from main indicate?"
    ]
  },
  {
    "id": "cerne-interview-cerne-intro-types",
    "category": "memory",
    "question": "Why does integer division behave differently from floating-point division?",
    "concepts": [
      "cerne-intro-types-c1",
      "cerne-intro-types-c2",
      "cerne-intro-types-c3"
    ],
    "lessonId": "cerne-intro-types",
    "outline": [
      "Identificar os tipos dos operandos.",
      "Explicar truncamento em direção a zero.",
      "Converter antes da operação."
    ],
    "modelAnswer": "Quando ambos os operandos são inteiros, a divisão inteira descarta a parte fracionária em direção a zero. Converter o resultado depois não recupera a fração perdida. Se a intenção for calcular uma proporção, use um operando de ponto flutuante antes da divisão e verifique que o divisor não é zero.",
    "sayIt": "Convert an operand before dividing if you need a fractional result.",
    "followUps": [
      "What is the difference between 5 / 2 and 5.0 / 2?"
    ]
  },
  {
    "id": "cerne-interview-cerne-intro-conditions",
    "category": "build",
    "question": "How would you express that an ability can only be used while alive and with enough stamina?",
    "concepts": [
      "cerne-intro-conditions-c1",
      "cerne-intro-conditions-c2",
      "cerne-intro-conditions-c3"
    ],
    "lessonId": "cerne-intro-conditions",
    "outline": [
      "Formular duas condições booleanas.",
      "Combiná-las com &&.",
      "Testar casos de fronteira."
    ],
    "modelAnswer": "Primeiro defino o que significa estar vivo e ter stamina suficiente: vida maior que zero e stamina maior ou igual ao custo. Combino os dois testes com &&, que exige ambos verdadeiros e avalia o segundo apenas quando necessário. Testo vida zero, stamina igual ao custo e stamina abaixo do custo.",
    "sayIt": "Both conditions must be true before the ability can be used.",
    "followUps": [
      "Why should stamina equal to the cost be a valid boundary case?"
    ]
  },
  {
    "id": "cerne-interview-cerne-intro-loops",
    "category": "build",
    "question": "How do you avoid an off-by-one error in a loop?",
    "concepts": [
      "cerne-intro-loops-c1",
      "cerne-intro-loops-c2",
      "cerne-intro-loops-c3"
    ],
    "lessonId": "cerne-intro-loops",
    "outline": [
      "Definir início e fim.",
      "Usar limite exclusivo quando apropriado.",
      "Testar zero e um elemento."
    ],
    "modelAnswer": "Antes de escrever o laço, estabeleço a faixa de índices válidos e a condição de término. Para N elementos indexados a partir de zero, normalmente percorro de zero até N exclusivo. Testo N igual a zero e um, além do último índice válido. Usar menor ou igual a N nesse caso produziria uma iteração extra.",
    "sayIt": "For zero-based indexing, the last valid index is N minus one.",
    "followUps": [
      "What happens when the loop condition is i <= N?"
    ]
  },
  {
    "id": "cerne-interview-cerne-intro-functions",
    "category": "build",
    "question": "What is the difference between a parameter and an argument?",
    "concepts": [
      "cerne-intro-functions-c1",
      "cerne-intro-functions-c2",
      "cerne-intro-functions-c3"
    ],
    "lessonId": "cerne-intro-functions",
    "outline": [
      "Parâmetro na declaração.",
      "Argumento na chamada.",
      "Resultado retornado."
    ],
    "modelAnswer": "O parâmetro é o nome e tipo usado pela função para receber dados; o argumento é a expressão fornecida em uma chamada específica. Uma função pode calcular um resultado e devolvê-lo com return. No exemplo de parâmetros simples por valor, mudar o parâmetro local não muda a variável inteira do chamador.",
    "sayIt": "A parameter is declared by the function; an argument is supplied by the caller.",
    "followUps": [
      "Does changing an int parameter by value change the caller’s variable?"
    ]
  },
  {
    "id": "cerne-interview-cerne-intro-scope",
    "category": "build",
    "question": "How do scope and namespaces help prevent name collisions?",
    "concepts": [
      "cerne-intro-scope-c1",
      "cerne-intro-scope-c2",
      "cerne-intro-scope-c3"
    ],
    "lessonId": "cerne-intro-scope",
    "outline": [
      "Escopo delimita visibilidade.",
      "Namespace organiza nomes.",
      "Qualificar nomes com ::."
    ],
    "modelAnswer": "Um nome local pode ser usado no escopo em que foi declarado, sujeito às regras de busca de nomes. Namespaces permitem organizar nomes relacionados e distinguir identificadores iguais em grupos diferentes. A expressão std::cout seleciona cout no namespace std. Escopo de nome não é sinônimo de duração de armazenamento.",
    "sayIt": "Namespaces organize names, while scope controls where a name is visible.",
    "followUps": [
      "What does std:: mean in std::cout?"
    ]
  },
  {
    "id": "cerne-interview-cerne-intro-objects",
    "category": "oop",
    "question": "What is the difference between a class and an object?",
    "concepts": [
      "cerne-intro-objects-c1",
      "cerne-intro-objects-c2",
      "cerne-intro-objects-c3"
    ],
    "lessonId": "cerne-intro-objects",
    "outline": [
      "Classe define tipo.",
      "Objeto é uma instância.",
      "Membros representam estado e comportamento."
    ],
    "modelAnswer": "Uma classe define um tipo, incluindo membros de dados e funções-membro. Um objeto desse tipo é uma instância concreta, com seu próprio estado para membros não estáticos. Por exemplo, dois personagens podem compartilhar o tipo Player e possuir valores de vida independentes. Uma função-membro pode operar sobre o estado da instância.",
    "sayIt": "A class defines a type, and an object is an instance of that type.",
    "followUps": [
      "Can two instances have different health values?"
    ]
  },
  {
    "id": "cerne-interview-cerne-intro-addresses",
    "category": "lifetime",
    "question": "How do pointers and references differ in a basic C++ example?",
    "concepts": [
      "cerne-intro-addresses-c1",
      "cerne-intro-addresses-c2",
      "cerne-intro-addresses-c3"
    ],
    "lessonId": "cerne-intro-addresses",
    "outline": [
      "Ponteiro armazena endereço.",
      "Referência funciona como alias.",
      "Não acessar alvo inválido."
    ],
    "modelAnswer": "Um ponteiro pode representar o endereço de um objeto e pode ser nulo ou reatribuído. Uma referência inicializada funciona como outro nome para o objeto referenciado e não pode ser redirecionada por atribuição. Ambos exigem que o alvo esteja válido durante o acesso; nenhum deles prolonga automaticamente a vida do objeto.",
    "sayIt": "A pointer can be reassigned, but a reference cannot be reseated.",
    "followUps": [
      "Why is dereferencing a null pointer invalid?"
    ]
  },
  {
    "id": "cerne-interview-cerne-intro-files",
    "category": "build",
    "question": "Why separate a function declaration from its definition?",
    "concepts": [
      "cerne-intro-files-c1",
      "cerne-intro-files-c2",
      "cerne-intro-files-c3"
    ],
    "lessonId": "cerne-intro-files",
    "outline": [
      "Declaração informa assinatura.",
      "Definição contém implementação.",
      "Header permite uso em outros arquivos."
    ],
    "modelAnswer": "A declaração apresenta o nome e os tipos necessários para verificar chamadas. A definição fornece o corpo da função. Em um projeto simples, colocamos a declaração de uma função livre no header e a definição em um arquivo .cpp, que também inclui esse header. O build deve incluir a implementação para que o linker possa resolver a chamada.",
    "sayIt": "The header declares the function and the source file provides its definition.",
    "followUps": [
      "What happens if the implementation is missing from the build?"
    ]
  },
  {
    "id": "cerne-interview-cpp-functions-overloading",
    "category": "build",
    "question": "Does the inline keyword guarantee that a call is expanded?",
    "concepts": [
      "cpp-functions-overloading-c1",
      "cpp-functions-overloading-c2",
      "cpp-functions-overloading-c3"
    ],
    "lessonId": "cpp-functions-overloading",
    "outline": [
      "Separar semântica de otimização.",
      "Múltiplas definições sob ODR.",
      "constexpr não força avaliação em todos os usos."
    ],
    "modelAnswer": "Não. inline tem regras semânticas relacionadas à possibilidade de múltiplas definições sob condições da ODR; a expansão de chamadas é uma decisão do compilador. constexpr permite avaliação em contextos constantes quando os requisitos são satisfeitos, mas não obriga todas as chamadas a ocorrerem em tempo de compilação.",
    "sayIt": "The inline specifier does not guarantee call-site inlining.",
    "followUps": [
      "Can a constexpr function also execute at runtime?"
    ]
  },
  {
    "id": "cerne-interview-cpp-const-correctness",
    "category": "oop",
    "question": "Why should an accessor that does not modify an object be const?",
    "concepts": [
      "cpp-const-correctness-c1",
      "cpp-const-correctness-c2",
      "cpp-const-correctness-c3"
    ],
    "lessonId": "cpp-const-correctness",
    "outline": [
      "Explicitar contrato.",
      "Permitir chamadas em objetos const.",
      "Não prometer imutabilidade absoluta."
    ],
    "modelAnswer": "Declarar um método como const permite chamá-lo por meio de um objeto const e impede modificações diretas de membros comuns por meio de this. Isso expressa a intenção de observar em vez de alterar. Não significa ausência de efeitos externos: membros mutable, objetos apontados e outras dependências podem mudar.",
    "sayIt": "A const member function expresses a non-mutating interface to the object.",
    "followUps": [
      "Does const guarantee thread safety?"
    ]
  },
  {
    "id": "cerne-interview-cpp-raii-ownership",
    "category": "lifetime",
    "question": "How does RAII help manage a resource when a function returns early?",
    "concepts": [
      "cpp-raii-ownership-c1",
      "cpp-raii-ownership-c2",
      "cpp-raii-ownership-c3"
    ],
    "lessonId": "cpp-raii-ownership",
    "outline": [
      "Posse vinculada ao lifetime.",
      "Destrutor libera recurso.",
      "Saída antecipada de escopo."
    ],
    "modelAnswer": "RAII associa a posse de um recurso à vida de um objeto. A construção estabelece o recurso ou um estado válido; a destruição libera o que é possuído. Em uma saída normal de escopo, inclusive por return antecipado, os objetos automáticos construídos são destruídos, reduzindo a necessidade de repetir limpeza em todos os caminhos.",
    "sayIt": "RAII ties resource ownership to the lifetime of an object.",
    "followUps": [
      "What happens to a local RAII owner on an early return?"
    ]
  },
  {
    "id": "cerne-interview-cpp-copy-move",
    "category": "lifetime",
    "question": "What is the difference between copying and moving an object?",
    "concepts": [
      "cpp-copy-move-c1",
      "cpp-copy-move-c2",
      "cpp-copy-move-c3"
    ],
    "lessonId": "cpp-copy-move",
    "outline": [
      "Cópia preserva origem segundo contrato.",
      "Move pode transferir recursos.",
      "Origem movida permanece válida conforme contrato."
    ],
    "modelAnswer": "Uma cópia cria ou atribui outro valor segundo a semântica do tipo. Um movimento permite que a implementação reaproveite recursos da origem, mas não garante ausência de cópia ou custo zero. Para tipos padrão, um objeto movido geralmente fica válido em estado não especificado, salvo contrato mais forte; não suponha que esteja vazio.",
    "sayIt": "Moving can transfer resources, but the moved-from object must still be handled correctly.",
    "followUps": [
      "Does std::move itself transfer memory?"
    ]
  },
  {
    "id": "cerne-interview-cpp-smart-pointers",
    "category": "lifetime",
    "question": "When would you use unique_ptr, shared_ptr, or weak_ptr?",
    "concepts": [
      "cpp-smart-pointers-c1",
      "cpp-smart-pointers-c2",
      "cpp-smart-pointers-c3"
    ],
    "lessonId": "cpp-smart-pointers",
    "outline": [
      "Posse exclusiva por unique_ptr.",
      "Posse compartilhada por shared_ptr.",
      "Observação sem posse por weak_ptr."
    ],
    "modelAnswer": "Uso unique_ptr quando há um único dono e a posse pode ser transferida. shared_ptr é apropriado quando a vida depende de vários donos; sua contagem de referências tem custo e ciclos de posse podem impedir destruição. weak_ptr observa um objeto gerenciado por shared_ptr sem prolongar a vida e permite tentar obter posse temporária com lock.",
    "sayIt": "Choose the smart pointer that matches the ownership model.",
    "followUps": [
      "How can a weak pointer help avoid a shared ownership cycle?"
    ]
  },
  {
    "id": "cerne-interview-perf-frame-anatomy",
    "category": "performance",
    "question": "Why can a game miss its frame-rate target even if the Game Thread is fast?",
    "concepts": [
      "perf-frame-anatomy-c1",
      "perf-frame-anatomy-c2",
      "perf-frame-anatomy-c3"
    ],
    "lessonId": "perf-frame-anatomy",
    "outline": [
      "Orçamento 1000/FPS.",
      "Identificar gargalo da GPU ou render thread.",
      "Distinguir sobreposição e latência."
    ],
    "modelAnswer": "A 60 FPS o intervalo alvo é aproximadamente 16,67 ms. Se a GPU precisa de 22 ms por frame e é o gargalo sustentado, acelerar uma Game Thread de 5 ms não resolve o limite. CPU e GPU podem trabalhar em frames diferentes; a soma de todos os estágios não representa automaticamente o intervalo entre apresentações. Uso profiling para identificar dependências e esperas.",
    "sayIt": "The slowest sustained stage can limit throughput even when gameplay code is fast.",
    "followUps": [
      "How would you distinguish a CPU bottleneck from a GPU bottleneck?"
    ]
  },
  {
    "id": "cerne-interview-cpp-polymorphism-deep",
    "category": "oop",
    "question": "What is object slicing in C++?",
    "concepts": [
      "cpp-polymorphism-deep-c1",
      "cpp-polymorphism-deep-c2",
      "cpp-polymorphism-deep-c3"
    ],
    "lessonId": "cpp-polymorphism-deep",
    "outline": [
      "Cópia de derivado para base por valor.",
      "Parte derivada não é preservada.",
      "Usar referência ou ponteiro quando adequado."
    ],
    "modelAnswer": "Object slicing ocorre quando um objeto derivado é copiado para um objeto base por valor: apenas a parte correspondente à base é representada no novo objeto. Chamadas virtuais nesse novo objeto não recuperam o tipo derivado original. Uma referência ou ponteiro à base pode preservar a identidade dinâmica do objeto original, se sua vida estiver garantida.",
    "sayIt": "Passing a derived object as a base value can slice away its derived state.",
    "followUps": [
      "How can a base reference preserve dynamic dispatch?"
    ]
  },
  {
    "id": "cerne-interview-cpp-stl-containers",
    "category": "memory",
    "question": "Why might a vector be preferable to a linked structure for sequential iteration?",
    "concepts": [
      "cpp-stl-containers-c1",
      "cpp-stl-containers-c2",
      "cpp-stl-containers-c3"
    ],
    "lessonId": "cpp-stl-containers",
    "outline": [
      "Armazenamento contíguo.",
      "Localidade de cache.",
      "Considerar realocação e invalidação."
    ],
    "modelAnswer": "Um vector de elementos comuns armazena seus objetos de maneira contígua, favorecendo leituras sequenciais e localidade de cache. Isso pode ser mais eficiente que seguir ponteiros espalhados, mesmo quando ambos os percursos têm complexidade linear. Porém crescimento pode realocar elementos e invalidar referências; a escolha depende da operação dominante e deve ser medida.",
    "sayIt": "Contiguous storage often improves cache locality during sequential traversal.",
    "followUps": [
      "When can vector growth invalidate references?"
    ]
  },
  {
    "id": "cerne-interview-cpp-undefined-behavior",
    "category": "lifetime",
    "question": "Why is undefined behavior not the same as an ordinary runtime error?",
    "concepts": [
      "cpp-undefined-behavior-c1",
      "cpp-undefined-behavior-c2",
      "cpp-undefined-behavior-c3"
    ],
    "lessonId": "cpp-undefined-behavior",
    "outline": [
      "Não há comportamento imposto pelo padrão.",
      "Pode parecer funcionar.",
      "Investigar com testes e sanitizers."
    ],
    "modelAnswer": "Com comportamento indefinido, o padrão C++ não impõe requisitos sobre o comportamento daquela execução. Um acesso fora dos limites pode parecer funcionar, travar ou gerar resultados inesperados, inclusive após otimizações. Não trato ausência de falha visível como prova de segurança; procuro a violação de contrato e utilizo ferramentas como sanitizers, sabendo que cobertura não é completa.",
    "sayIt": "Undefined behavior is not guaranteed to produce a runtime error.",
    "followUps": [
      "Why can the same undefined behavior look different in Debug and Release?"
    ]
  },
  {
    "id": "cerne-interview-cpp-debugging-native",
    "category": "build",
    "question": "How do you investigate a reproducible native C++ bug with a debugger?",
    "concepts": [
      "cpp-debugging-native-c1",
      "cpp-debugging-native-c2",
      "cpp-debugging-native-c3"
    ],
    "lessonId": "cpp-debugging-native",
    "outline": [
      "Reproduzir com entrada conhecida.",
      "Usar breakpoint e call stack.",
      "Inspecionar estado e validar hipótese."
    ],
    "modelAnswer": "Primeiro reproduzo o defeito com passos e dados conhecidos e formulo uma hipótese verificável. Posiciono breakpoints perto da primeira divergência observável, inspeciono variáveis e a pilha de chamadas e avanço por instruções ou funções conforme necessário. Depois da correção, repito o cenário e adiciono um teste que previna a regressão, em vez de apenas confirmar que o erro desapareceu uma vez.",
    "sayIt": "Use the debugger to test a hypothesis, not to step through code blindly.",
    "followUps": [
      "What is the difference between step into and step over?"
    ]
  },
  {
    "id": "cerne-interview-perf-methodology",
    "category": "performance",
    "question": "How would you prove that an optimization improved frame time?",
    "concepts": [
      "perf-methodology-c1",
      "perf-methodology-c2",
      "perf-methodology-c3"
    ],
    "lessonId": "perf-methodology",
    "outline": [
      "Fixar cenário e configuração.",
      "Medir repetidamente antes e depois.",
      "Comparar distribuição e qualidade."
    ],
    "modelAnswer": "Defino uma hipótese e uma métrica de frame time, registro hardware e build e mantenho câmera, conteúdo e configurações comparáveis. Após aquecimento, coleto várias amostras antes e depois da mudança. Comparo mediana e percentis altos, além de verificar se a qualidade e a funcionalidade foram preservadas. Reporto a variabilidade e não atribuo causalidade a uma única captura.",
    "sayIt": "Measure comparable workloads and report the frame-time distribution.",
    "followUps": [
      "Why is average FPS alone not enough to evaluate stuttering?"
    ]
  },
  {
    id: 'build-walkthrough',
    category: 'build',
    question: 'Walk me through what happens between hitting Build and getting an executable.',
    concepts: ['translation-unit', 'preprocessor', 'object-files', 'linking'],
    lessonId: 'cpp-build-pipeline',
    outline: [
      'Cada `.cpp` é compilado separadamente: pré-processamento, compilação, object file.',
      'O pré-processador expande `#include` e macros como texto, gerando a translation unit.',
      'O object file contém código de máquina e uma tabela de símbolos definidos e pendentes.',
      'O linker resolve os símbolos pendentes entre object files e bibliotecas e produz o executável.',
    ],
    modelAnswer:
      'O build trata cada `.cpp` de forma independente. Primeiro o pré-processador resolve `#include`, `#define` e condicionais copiando texto; o resultado é a translation unit. O compilador transforma essa unidade em um object file, que tem o código de máquina das funções definidas ali e uma tabela de símbolos: os que ela define e os que ela usa mas não define. Só no fim o linker junta todos os object files e bibliotecas, casa cada uso com exatamente uma definição e gera o executável. Erros de sintaxe e de tipo aparecem na compilação, por arquivo; símbolo ausente ou duplicado aparece no linking.',
    sayIt: 'Each source file is compiled into an object file on its own; the linker then resolves the symbols across all of them.',
    followUps: ['Which errors can only be detected at link time?', 'Why does changing a widely included header trigger such a large rebuild?'],
  },
  {
    id: 'declaration-vs-definition',
    category: 'build',
    question: 'What is the difference between a declaration and a definition? What does the One Definition Rule say?',
    concepts: ['declaration-definition', 'linking'],
    lessonId: 'cpp-build-pipeline',
    outline: [
      'Declaração apresenta nome e tipo; definição cria a entidade (corpo da função, armazenamento da variável).',
      'Pode haver muitas declarações, mas uma única definição no programa.',
      'Exceções controladas: funções e variáveis `inline`, templates e definições de classe podem se repetir entre translation units se forem idênticas.',
      'Violação típica: definir função não-inline ou variável global em header.',
    ],
    modelAnswer:
      'Uma declaração diz ao compilador que algo existe e qual é o tipo, o suficiente para compilar quem usa. A definição é o que de fato cria a coisa: o corpo da função, o espaço da variável. A One Definition Rule exige que cada função ou variável não-inline usada tenha exatamente uma definição no programa inteiro. Classes, templates e entidades `inline` podem ser definidos em mais de uma translation unit, desde que as definições sejam idênticas — é por isso que podem morar em headers. Quebrar a regra dá erro de definição múltipla no linker ou, nos casos que o linker não detecta, comportamento indefinido.',
    sayIt: 'A declaration introduces a name; a definition provides the one implementation the linker will bind every use to.',
    followUps: ['Why is it fine to define a class in a header but not a regular function?', 'What does `inline` actually mean to the linker?'],
  },
  {
    id: 'lnk2019-investigation',
    category: 'build',
    question: 'You get an "unresolved external symbol" error. How do you investigate it?',
    concepts: ['linking', 'declaration-definition', 'ue-modules'],
    lessonId: 'cpp-build-pipeline',
    outline: [
      'É erro de linking: a declaração foi encontrada, a definição não.',
      'Ler o símbolo na mensagem: qual função, com qual assinatura, pedida por qual object file.',
      'Hipóteses em ordem: função declarada e nunca definida; assinatura da definição diferente da declaração; `.cpp` fora do build; biblioteca ou módulo não linkado.',
      'Na Unreal, a causa frequente é usar uma classe de outro módulo sem declarar a dependência no `.Build.cs`.',
    ],
    modelAnswer:
      'Esse erro diz que a compilação passou — o compilador viu uma declaração — mas o linker não achou nenhuma definição para o símbolo. Eu começo lendo o nome do símbolo e quem o referencia. Depois testo as causas na ordem do custo: a função foi mesmo definida? A definição tem exatamente a mesma assinatura, incluindo `const` e namespace ou classe? O `.cpp` que a define está no build? Se o símbolo é de uma biblioteca ou de outro módulo, ela está sendo linkada? Em um projeto Unreal, o caso clássico é incluir o header de outro módulo e esquecer de listar esse módulo como dependência no `.Build.cs`: o include compila, o link falha.',
    sayIt: 'It compiled, so the declaration is visible; the linker is telling me no object file or library provides the definition.',
    followUps: ['How is that different from a "multiple definition" error?', 'Why can a missing module dependency compile fine and still fail to link?'],
  },
  {
    id: 'forward-declarations',
    category: 'build',
    question: 'Why do we use forward declarations in headers, and when is a forward declaration not enough?',
    concepts: ['declaration-definition', 'translation-unit', 'preprocessor'],
    lessonId: 'cpp-build-pipeline',
    outline: [
      'Cada `#include` cola o header inteiro em todas as translation units que o incluem.',
      'Forward declaration basta para ponteiros, referências e assinaturas de função.',
      'Não basta quando o compilador precisa do tamanho ou dos membros: membro por valor, herança, chamada de método, `sizeof`.',
      'Ganho: menos dependências entre headers, rebuilds menores.',
    ],
    modelAnswer:
      'Como `#include` é cópia de texto, cada include em um header é pago por todo arquivo que inclui esse header, e qualquer mudança nele recompila todos. Uma forward declaration (`class AWeapon;`) informa só que o tipo existe. Isso é suficiente enquanto o compilador não precisa conhecer o layout: declarar ponteiros e referências, parâmetros e tipos de retorno. Deixa de ser suficiente quando ele precisa do tamanho ou dos membros: guardar o objeto por valor, herdar dele, chamar um método ou acessar um campo. A prática é usar forward declaration no header e incluir o header completo apenas no `.cpp`.',
    sayIt: 'If the header only needs a pointer or reference to the type, I forward declare it and include the full header in the .cpp.',
    followUps: ['Why does the compiler need the full definition to store a member by value?', 'How do include guards differ from forward declarations in what they solve?'],
  },
  {
    id: 'struct-padding',
    category: 'memory',
    question: 'What is struct padding, and why would you reorder the members of a struct?',
    concepts: ['alignment-padding', 'object-representation'],
    lessonId: 'cpp-types-memory',
    outline: [
      'Cada tipo tem um requisito de alinhamento; o compilador insere bytes de padding para respeitá-lo.',
      'O tamanho do struct é múltiplo do maior alinhamento entre os membros (padding no final).',
      'Membros são dispostos na ordem de declaração; o compilador não reordena.',
      'Ordenar do maior alinhamento para o menor reduz padding; importa em arrays grandes, pelo uso de cache.',
    ],
    modelAnswer:
      'Tipos têm alinhamento: um `double` normalmente precisa começar em endereço múltiplo de 8. O compilador mantém os membros na ordem em que foram declarados e insere bytes vazios entre eles, e no fim, para que cada membro fique alinhado e para que o struct funcione em arrays. Um `char`, um `double` e outro `char` ocupam 24 bytes em x86-64; `double`, `char`, `char` ocupam 16. Reordenar do mais alinhado para o menos alinhado elimina a maior parte do desperdício. Em um objeto isolado isso é irrelevante; em dezenas de milhares de instâncias percorridas por frame, menos bytes significam mais elementos por linha de cache. Os números exatos dependem da plataforma e do compilador.',
    sayIt: 'The compiler keeps declaration order and pads for alignment, so I order members from largest alignment to smallest when the type is stored in bulk.',
    followUps: ['Why is there padding at the end of a struct?', 'When would you deliberately not reorder members?'],
  },
  {
    id: 'integer-overflow',
    category: 'memory',
    question: 'What happens when a signed integer overflows? What about an unsigned one?',
    concepts: ['integer-representation', 'type-conversions'],
    lessonId: 'cpp-types-memory',
    outline: [
      'Unsigned: aritmética módulo 2^N, comportamento definido.',
      'Signed: overflow é comportamento indefinido, mesmo que o hardware "dê a volta".',
      'O otimizador pode assumir que overflow signed nunca acontece.',
      'Converter um valor fora da faixa para um tipo menor é outra coisa: conversão, não overflow.',
    ],
    modelAnswer:
      'Em tipos unsigned a aritmética é definida como módulo 2 elevado ao número de bits: `255 + 1` em `uint8_t` resulta em 0. Em tipos signed, estourar a faixa é comportamento indefinido. Na prática o hardware em complemento de dois daria a volta, mas o padrão não garante isso e o otimizador se aproveita: ele pode assumir que `x + 1 > x` é sempre verdadeiro e remover a verificação. Por isso não se detecta overflow signed depois do fato; verifica-se antes da operação. Um caso vizinho que confunde: atribuir a um tipo menor um valor que não cabe é uma conversão com resultado definido, não um overflow aritmético.',
    sayIt: 'Unsigned arithmetic wraps by definition; signed overflow is undefined behavior, so the optimizer is allowed to assume it never happens.',
    followUps: ['How would you check for overflow before adding two ints?', 'Why is mixing signed and unsigned in a comparison dangerous?'],
  },
  {
    id: 'float-comparison',
    category: 'memory',
    question: 'Why should you not compare floating-point values with ==, and what do you do instead?',
    concepts: ['floating-point'],
    lessonId: 'cpp-types-memory',
    outline: [
      'Float é binário com precisão finita: a maioria das frações decimais não é representável exatamente.',
      'Cada operação arredonda; o erro se acumula e depende da ordem das operações.',
      'Comparar com tolerância adequada à magnitude dos valores.',
      'Em gameplay: a precisão absoluta cai conforme o valor cresce (posições longe da origem, tempo acumulado).',
    ],
    modelAnswer:
      'Um `float` guarda sinal, expoente e mantissa em binário com um número fixo de bits, então valores como 0.1 são aproximados e cada operação arredonda de novo. Dois caminhos matematicamente equivalentes produzem resultados diferentes nos últimos bits, e `==` compara bits. Em vez disso comparo a diferença absoluta com uma tolerância, escolhida de acordo com a magnitude dos números envolvidos — uma tolerância fixa pequena deixa de funcionar com valores grandes, porque o espaçamento entre floats vizinhos cresce com a magnitude. Esse mesmo efeito explica por que acumular tempo ou posições muito distantes da origem em `float` perde precisão.',
    sayIt: 'Floats are rounded at every step, so I compare against a tolerance that makes sense for the magnitude of the values.',
    followUps: ['Why does precision get worse far from the world origin?', 'When is comparing a float with == actually correct?'],
  },
  {
    id: 'stack-vs-heap',
    category: 'lifetime',
    question: 'Compare stack and heap allocation. What does each one cost?',
    concepts: ['storage-duration', 'stack-frames', 'heap-allocation'],
    lessonId: 'cpp-stack-heap-lifetime',
    outline: [
      'Stack: lifetime automático preso ao escopo; alocar é ajustar o stack pointer.',
      'Heap: lifetime controlado pelo programa; o alocador precisa procurar e registrar um bloco.',
      'Stack tem tamanho limitado e fixo por thread; heap serve para tamanhos dinâmicos e objetos que sobrevivem à função.',
      'Custos indiretos do heap: fragmentação, pior localidade de cache, contenção entre threads.',
    ],
    modelAnswer:
      'Variáveis locais têm storage automático: vivem no stack frame da função e morrem quando o escopo termina. Alocar ali custa praticamente nada, é só mover o stack pointer, e a memória tende a estar quente no cache. Em troca, o tamanho precisa ser conhecido em tempo de compilação e o stack é limitado por thread. O heap atende o que o stack não pode: tamanho decidido em runtime e objetos que precisam sobreviver à função que os criou. O preço é uma chamada ao alocador, que mantém estruturas internas, pode fragmentar, espalha objetos pela memória e pode disputar lock entre threads. Em código de gameplay que roda todo frame, alocação no heap é a primeira coisa que procuro evitar.',
    sayIt: 'Stack allocation is basically a pointer bump tied to scope; the heap gives me dynamic lifetime at the cost of an allocator call and worse locality.',
    followUps: ['What causes a stack overflow?', 'Where does a static variable live, and when is it initialized?'],
  },
  {
    id: 'dangling-pointer',
    category: 'lifetime',
    question: 'What is a dangling pointer? Give two ways one can be created.',
    concepts: ['memory-bugs', 'object-lifetime', 'pointer-validity'],
    lessonId: 'cpp-stack-heap-lifetime',
    outline: [
      'Ponteiro ou referência cujo objeto-alvo já teve o lifetime encerrado.',
      'Exemplos: retornar endereço de variável local; usar após `delete`; guardar ponteiro para elemento de `std::vector` que realocou.',
      'Usá-lo é comportamento indefinido: pode parecer funcionar.',
      'Defesa: deixar claro quem é dono, não guardar ponteiros para objetos de lifetime mais curto.',
    ],
    modelAnswer:
      'É um ponteiro, ou uma referência, que continua guardando o endereço de um objeto cujo lifetime já acabou. Formas comuns de criar um: retornar o endereço ou uma referência de uma variável local; continuar usando um ponteiro depois de `delete`; guardar ponteiro para um elemento de um `std::vector` e depois inserir, o que pode realocar o buffer. Desreferenciar é comportamento indefinido, e o pior cenário é o que funciona por acaso porque a memória ainda não foi reutilizada — o defeito aparece longe da causa. A correção de verdade é de design: decidir quem é dono do objeto e garantir que ninguém guarde um ponteiro por mais tempo do que o dono vive.',
    sayIt: 'A dangling pointer outlives the object it points to; using it is undefined behavior even if it happens to work today.',
    followUps: ['Why does a use-after-free often not crash immediately?', 'How does Unreal reduce this risk for UObject pointers?'],
  },
  {
    id: 'leak-vs-use-after-free',
    category: 'lifetime',
    question: 'What is the difference between a memory leak and a use-after-free? Which one is harder to debug?',
    concepts: ['memory-bugs', 'heap-allocation', 'object-lifetime'],
    lessonId: 'cpp-stack-heap-lifetime',
    outline: [
      'Leak: memória alocada que ninguém mais consegue liberar; o lifetime é longo demais.',
      'Use-after-free: acesso a memória já liberada; o lifetime foi curto demais.',
      'Leak degrada com o tempo e é mensurável; use-after-free corrompe estado e é não determinístico.',
      'Ferramentas: sanitizers e rastreamento de alocações para um; para o outro também ajuda o debugger com data breakpoints.',
    ],
    modelAnswer:
      'São erros opostos de lifetime. No leak, a memória fica alocada depois que o último ponteiro para ela se perdeu: o programa continua correto, mas o consumo cresce até virar problema. No use-after-free, a memória foi liberada cedo demais e alguém ainda a usa: comportamento indefinido, que pode ler lixo, corromper outro objeto que ocupou o mesmo endereço ou travar muito depois. O leak é mais fácil de investigar porque é determinístico e mensurável — comparo o uso de memória entre dois pontos. O use-after-free é mais difícil porque o sintoma aparece longe da causa e muda a cada execução; aí dependo de sanitizers ou de breakpoints de dados para achar quem liberou.',
    sayIt: 'A leak is a lifetime that is too long; a use-after-free is one that is too short, and it is the nastier one because the symptom shows up far from the cause.',
    followUps: ['How would you confirm a suspected leak?', 'What does a double free have in common with a use-after-free?'],
  },
  {
    id: 'pointer-vs-reference',
    category: 'lifetime',
    question: 'Pointer versus reference: what are the differences, and when do you use each?',
    concepts: ['pointers', 'references', 'pointer-validity'],
    lessonId: 'cpp-pointers-references',
    outline: [
      'Referência precisa ser inicializada, não pode ser reapontada e não tem estado nulo válido.',
      'Ponteiro é um valor: pode ser nulo, reatribuído e participar de aritmética.',
      'Referência comunica "sempre existe"; ponteiro comunica "pode não existir" ou "pode mudar de alvo".',
      'Nenhum dos dois controla lifetime: ambos podem ficar dangling.',
    ],
    modelAnswer:
      'Os dois são indireção para um objeto que está em outro lugar. A referência é um apelido: tem de ser ligada na inicialização, nunca muda de alvo e não existe referência nula em código válido. O ponteiro é um valor comum que guarda um endereço: pode ser `nullptr`, pode ser reatribuído, pode ser copiado e comparado. Uso referência quando o objeto é obrigatório e o vínculo não muda — é o caso da maioria dos parâmetros. Uso ponteiro quando a ausência é um estado legítimo ou quando o alvo muda com o tempo, como o alvo atual de um inimigo. O que nenhum dos dois faz é manter o objeto vivo: uma referência para um objeto destruído é tão inválida quanto um ponteiro.',
    sayIt: 'I use a reference when the object must exist and never changes, and a pointer when "no object" is a valid state or the target can change.',
    followUps: ['Can a reference dangle? Show me how.', 'Why can a class with a reference member not be copy-assigned by default?'],
  },
  {
    id: 'parameter-passing',
    category: 'lifetime',
    question: 'How do you decide between passing by value, by const reference, and by pointer?',
    concepts: ['parameter-passing', 'const-basics', 'references'],
    lessonId: 'cpp-pointers-references',
    outline: [
      'Por valor: tipos pequenos e baratos de copiar, ou quando a função precisa de uma cópia própria.',
      '`const T&`: leitura de objetos caros de copiar, sem cópia e sem permissão de modificar.',
      '`T&`: a função modifica o objeto do chamador e ele é obrigatório.',
      'Ponteiro: o argumento é opcional, ou a convenção do código pede que a mutação fique visível no ponto de chamada.',
    ],
    modelAnswer:
      'A pergunta que decide é: a função precisa ler, modificar ou possuir uma cópia? Para ler um tipo pequeno, como `int`, `float` ou um ponteiro, passo por valor: copiar custa o mesmo que passar um endereço e evita indireção. Para ler algo caro de copiar, como uma string ou um container, passo por `const&`: sem cópia e o compilador impede modificação. Se a função altera o objeto do chamador e ele é obrigatório, referência não-const. Ponteiro entra quando o argumento pode não existir — `nullptr` vira um valor com significado. Se a função vai guardar uma cópia de qualquer forma, receber por valor e mover para dentro é uma opção válida.',
    sayIt: 'Small types by value, large read-only objects by const reference, and a pointer only when null is a meaningful argument.',
    followUps: ['Why is passing an int by const reference not an optimization?', 'What is an out-parameter, and what are the alternatives?'],
  },
  {
    id: 'const-and-pointers',
    category: 'lifetime',
    question: 'Explain the difference between `const int* p`, `int* const p`, and `const int* const p`.',
    concepts: ['const-basics', 'pointers'],
    lessonId: 'cpp-pointers-references',
    outline: [
      '`const int* p`: ponteiro para int constante; não se altera o valor por `p`, mas `p` pode apontar para outro lugar.',
      '`int* const p`: ponteiro constante; `p` não muda de alvo, mas o valor apontado pode ser alterado.',
      '`const int* const p`: nem o alvo nem o valor por meio de `p`.',
      'Regra de leitura: da direita para a esquerda a partir do nome.',
    ],
    modelAnswer:
      'O `const` se aplica ao que está à sua esquerda, ou ao que está à direita quando é o primeiro da declaração. Lendo a partir do nome para a esquerda: `const int* p` é um ponteiro para `int` constante — posso reapontar `p`, mas não escrever em `*p`. `int* const p` é um ponteiro constante para `int` — posso escrever em `*p`, mas `p` fica preso ao mesmo endereço, como uma referência. `const int* const p` proíbe as duas coisas. Um detalhe importante: ponteiro para const não torna o objeto imutável, só impede a alteração por aquele caminho; outro ponteiro não-const para o mesmo objeto ainda pode mudá-lo.',
    sayIt: 'I read it right to left from the name: p is a const pointer to int, or p is a pointer to const int.',
    followUps: ['Does a pointer to const guarantee the object never changes?', 'What does const mean on a member function?'],
  },
  {
    id: 'virtual-call',
    category: 'oop',
    question: 'How does a virtual function call work under the hood, and what does it cost?',
    concepts: ['virtual-dispatch'],
    lessonId: 'cpp-classes-objects',
    outline: [
      'O padrão não exige um mecanismo, mas os compiladores usuais usam vtable por classe e vptr por objeto.',
      'Chamada: carregar o vptr do objeto, indexar a tabela, chamada indireta.',
      'Custo direto pequeno; custos reais: impede inlining, possível cache miss, branch indireto.',
      'Cada objeto de classe polimórfica carrega um ponteiro a mais.',
    ],
    modelAnswer:
      'O padrão de C++ só especifica o comportamento, mas todos os compiladores de uso comum implementam do mesmo jeito: cada classe com funções virtuais tem uma tabela de ponteiros de função, a vtable, e cada objeto guarda um ponteiro oculto para a tabela da sua classe dinâmica, o vptr. Uma chamada virtual lê o vptr do objeto, pega a entrada correspondente à função e faz uma chamada indireta. O custo dessas duas leituras é pequeno; o custo que importa é que o compilador normalmente não consegue fazer inline, o alvo do salto precisa ser previsto e os objetos tendem a estar espalhados na memória. Para lógica de gameplay chamada algumas vezes por frame, é irrelevante. Para um laço sobre milhares de elementos, vale medir.',
    sayIt: 'Each polymorphic object carries a pointer to its class vtable; the real cost is less the indirection and more the lost inlining.',
    followUps: ['When can the compiler devirtualize a call?', 'What happens if you call a virtual function from a constructor?'],
  },
  {
    id: 'virtual-destructor',
    category: 'oop',
    question: 'Why does a polymorphic base class need a virtual destructor?',
    concepts: ['constructors-destructors', 'virtual-dispatch'],
    lessonId: 'cpp-classes-objects',
    outline: [
      'Destruir um objeto derivado por ponteiro para a base sem destrutor virtual é comportamento indefinido.',
      'Na prática, o destrutor da derivada e dos membros dela não roda: recursos vazam.',
      'Com destrutor virtual, a destruição é despachada para o tipo dinâmico e depois sobe a hierarquia.',
      'Regra: destrutor da base público e virtual, ou protegido e não-virtual.',
    ],
    modelAnswer:
      'Se eu faço `delete` em um `Base*` que aponta para um `Derived`, o compilador escolhe o destrutor pelo tipo estático, a menos que ele seja virtual. Sem `virtual`, o padrão diz que é comportamento indefinido; o que se observa normalmente é só `~Base` rodando, e tudo o que `Derived` possui — memória, handles, membros com destrutor — fica sem liberar. Declarando o destrutor da base como virtual, a chamada é resolvida pelo tipo dinâmico: roda `~Derived`, depois os destrutores dos membros, depois `~Base`. A regra prática é: se uma classe pode ser destruída por um ponteiro para a base, o destrutor da base é público e virtual; se não pode, torná-lo protegido impede o erro em tempo de compilação.',
    sayIt: 'Deleting a derived object through a base pointer without a virtual destructor is undefined behavior; in practice the derived part is never destroyed.',
    followUps: ['Does making the destructor virtual change the size of the object?', 'When is a non-virtual protected destructor the right choice?'],
  },
  {
    id: 'construction-order',
    category: 'oop',
    question: 'In what order are things constructed and destroyed for a derived class that has data members?',
    concepts: ['constructors-destructors', 'object-lifetime'],
    lessonId: 'cpp-classes-objects',
    outline: [
      'Construção: classe base, depois membros na ordem de DECLARAÇÃO, depois o corpo do construtor.',
      'A ordem escrita na member initializer list não muda nada.',
      'Destruição: exatamente o inverso.',
      'Armadilha: inicializar um membro a partir de outro declarado depois.',
    ],
    modelAnswer:
      'Primeiro é construído o subobjeto da classe base, depois cada membro na ordem em que aparece na declaração da classe, e só então o corpo do construtor executa. A ordem em que os membros são escritos na initializer list é ignorada — o que vale é a ordem de declaração. A destruição faz o caminho inverso: corpo do destrutor, membros de trás para frente, base. A armadilha clássica é inicializar um membro usando outro que foi declarado depois: ele ainda não foi inicializado, e ler esse valor é comportamento indefinido. GCC e Clang avisam com `-Wreorder`. Por isso mantenho a initializer list na mesma ordem da declaração.',
    sayIt: 'Bases first, then members in declaration order, then the constructor body; destruction is the exact reverse.',
    followUps: ['Why does the order in the initializer list not matter?', 'Why prefer the member initializer list over assigning in the constructor body?'],
  },
  {
    id: 'object-slicing',
    category: 'oop',
    question: 'What is object slicing, and how do you avoid it?',
    concepts: ['composition-inheritance', 'virtual-dispatch', 'parameter-passing'],
    lessonId: 'cpp-classes-objects',
    outline: [
      'Copiar um objeto derivado para uma variável do tipo base copia só a parte base.',
      'O objeto resultante É um Base: os dados da derivada somem e as chamadas virtuais resolvem para Base.',
      'Acontece em passagem por valor, em atribuição e em containers de Base por valor.',
      'Evita-se usando referências ou ponteiros para polimorfismo.',
    ],
    modelAnswer:
      'Slicing acontece quando um objeto de classe derivada é copiado para um objeto do tipo base. A cópia usa o construtor de cópia da base, que só conhece os membros da base: o que a derivada acrescentou é descartado e o objeto novo tem tipo dinâmico `Base`, então as funções virtuais chamadas nele são as da base. Os casos típicos são um parâmetro `Base` recebido por valor e um `std::vector<Base>`. Polimorfismo em C++ funciona por indireção: passo por referência ou ponteiro e guardo ponteiros no container. Em hierarquias feitas para polimorfismo, também é comum apagar as operações de cópia da base para que o erro nem compile.',
    sayIt: 'Copying a derived object into a base object keeps only the base part, so I pass polymorphic types by reference or pointer.',
    followUps: ['Why do virtual calls on a sliced object go to the base version?', 'How would you copy a polymorphic object correctly?'],
  },
  {
    id: 'composition-vs-inheritance',
    category: 'oop',
    question: 'Composition versus inheritance: how do you choose? How does Unreal reflect that choice?',
    concepts: ['composition-inheritance', 'classes-encapsulation', 'component-composition'],
    lessonId: 'cpp-classes-objects',
    outline: [
      'Herança modela "é um" e acopla a derivada à implementação da base.',
      'Composição modela "tem um": comportamento montado a partir de partes trocáveis.',
      'Herança profunda de gameplay explode em combinações (inimigo voador que atira, que nada...).',
      'Na Unreal: Actor é um contêiner de Components; o comportamento reutilizável mora nos Components.',
    ],
    modelAnswer:
      'Herança serve quando a relação é realmente "é um" e eu quero tratar os tipos de forma uniforme por uma interface comum. O custo é acoplamento forte: a derivada depende dos detalhes da base e a hierarquia fica rígida. Composição monta o objeto a partir de partes independentes e escala melhor quando os comportamentos se combinam livremente — vida, inventário, interação —, porque cada combinação nova não exige uma classe nova. A Unreal usa os dois: há uma hierarquia de classes para o que um objeto é no framework, e o comportamento reutilizável fica em Components anexados ao Actor. Na prática, eu começo pela composição e uso herança quando preciso de substituição polimórfica.',
    sayIt: 'I default to composition for behavior that gets mixed and matched, and keep inheritance for genuine is-a relationships.',
    followUps: ['What problem does a deep gameplay class hierarchy run into?', 'When would you put logic in an Actor subclass instead of a Component?'],
  },
  {
    id: 'ubt-uht',
    category: 'ue-project',
    question: 'What do Unreal Build Tool and Unreal Header Tool do when you compile a project?',
    concepts: ['ue-build-chain', 'reflection-system', 'ue-modules'],
    lessonId: 'ue-project-anatomy',
    outline: [
      'UBT orquestra o build: lê os arquivos `.Target.cs` e `.Build.cs` e decide o que compilar e linkar, e como.',
      'UHT analisa os headers com macros de reflection e gera código C++.',
      'O código gerado inclui os arquivos `.generated.h` que cada header refletido inclui.',
      'Só depois disso entram o compilador e o linker de C++ comuns.',
    ],
    modelAnswer:
      'A Unreal não compila com um projeto de IDE comum; quem comanda é o Unreal Build Tool. Ele lê a descrição do que está sendo construído — os targets e, para cada módulo, o arquivo `.Build.cs` com as dependências — e monta as chamadas ao compilador e ao linker. Antes de compilar, o Unreal Header Tool passa pelos headers procurando as macros de reflection, como `UCLASS` e `UPROPERTY`, e gera código C++ com os metadados dessas classes; é daí que vêm os `.generated.h`. Depois disso é o pipeline normal de C++: cada translation unit vira object file e o linker produz os binários dos módulos. Saber essa ordem ajuda a ler o erro: erro do UHT, erro de compilação e erro de link têm causas e correções diferentes.',
    sayIt: 'UBT drives the build from the Target and Build.cs files, and UHT generates the reflection code before the C++ compiler ever runs.',
    followUps: ['How can you tell a UHT error from a compiler error?', 'Why are generated files kept out of source control?'],
  },
  {
    id: 'ue-modules',
    category: 'ue-project',
    question: 'What is a module in Unreal, and why would you split a game into several modules?',
    concepts: ['ue-modules', 'ue-project-layout', 'linking'],
    lessonId: 'ue-project-anatomy',
    outline: [
      'Módulo: unidade de código com seu próprio `.Build.cs`, que declara de quais módulos depende.',
      'Separa o que é API pública do que é implementação privada.',
      'Dependência não declarada: o código pode até compilar, mas falha no link.',
      'Motivos para dividir: limites de arquitetura, tempo de build, código só de editor fora do jogo empacotado.',
    ],
    modelAnswer:
      'Um módulo é a unidade em que a Unreal organiza e constrói código: uma pasta com fontes e um arquivo `.Build.cs` que declara de quais outros módulos ele depende. A engine inteira é feita de módulos, e o projeto de jogo tem pelo menos um. A divisão entre pastas públicas e privadas define o que outros módulos podem incluir. Eu separo um jogo em módulos por três razões: impor limites de arquitetura que o build verifica, reduzir o que precisa ser recompilado e relinkado a cada mudança, e isolar código que só existe no editor para que não entre no jogo empacotado. O erro típico de quem começa é usar uma classe de um módulo sem declará-lo como dependência e receber um erro de link.',
    sayIt: 'A module is a build unit with explicit dependencies, so the build system enforces the architectural boundaries for me.',
    followUps: ['What goes wrong if two modules depend on each other?', 'Why should editor-only code live in its own module?'],
  },
  {
    id: 'live-coding',
    category: 'ue-project',
    question: 'How do you iterate on C++ code in Unreal? When is Live Coding not enough?',
    concepts: ['ue-iteration-loop', 'ue-build-chain'],
    lessonId: 'ue-project-anatomy',
    outline: [
      'Live Coding recompila e aplica o patch com o editor aberto; vem habilitado por padrão (atalho Ctrl+Alt+F11).',
      'Caso seguro: mudar o corpo de funções.',
      'Mudanças que alteram o que o sistema de reflection conhece pedem mais cuidado; o caminho conservador é fechar o editor e recompilar.',
      'Em caso de comportamento estranho após um patch: rebuild completo antes de depurar.',
    ],
    modelAnswer:
      'Para mudanças no corpo de funções eu uso Live Coding, que na 5.8 vem habilitado por padrão: ele recompila os módulos afetados e aplica o patch no processo do editor em execução, com Ctrl+Alt+F11. Isso mantém o ciclo de iteração curto. Quando a mudança altera a forma das classes refletidas — acrescentar ou remover propriedades, mudar headers que definem o layout — o estado do editor em memória pode não corresponder mais ao código; aí o caminho conservador é fechar o editor, compilar pela IDE e reabrir. O que exatamente o Live Coding consegue reinstanciar depende da versão, então sigo a página oficial da versão do projeto. E se algo se comporta de forma inexplicável depois de vários patches, faço um build limpo antes de gastar tempo depurando.',
    sayIt: 'I use Live Coding for function-body changes and restart the editor with a full build whenever the reflected class layout changes.',
    followUps: ['Why is a change to a header riskier than a change to a .cpp?', 'What is the difference between Live Coding and Hot Reload?'],
  },
  {
    id: 'uobject-actor-component',
    category: 'ue-framework',
    question: 'What is the difference between a UObject, an Actor and a Component?',
    concepts: ['uobject-basics', 'actor-model', 'component-composition'],
    lessonId: 'ue-actors-components',
    outline: [
      '`UObject`: base dos objetos gerenciados pela engine — reflection, garbage collection, serialização.',
      '`AActor`: um UObject que pode ser colocado ou criado em um level e participa do ciclo de vida do mundo.',
      'Component: um UObject que pertence a um Actor e lhe dá uma capacidade.',
      'O transform do Actor vem do seu root component.',
    ],
    modelAnswer:
      '`UObject` é a classe base de tudo o que a engine gerencia: é o que dá reflection, garbage collection e serialização. `AActor` é um `UObject` que existe em um level: pode ser posicionado no editor ou criado em runtime e recebe os eventos do ciclo de vida, como `BeginPlay` e `Tick`. Um Component é um `UObject` que vive dentro de um Actor e fornece uma capacidade específica — uma malha, colisão, movimento, lógica de vida. O Actor em si é principalmente um contêiner: inclusive a posição dele no mundo é a do seu root component, que é um Scene Component. Dados e regras que não precisam existir no mundo, como a definição de um item, podem ser `UObject` simples.',
    sayIt: 'An Actor is a UObject that lives in a level, and it gets its behavior and even its transform from the Components it owns.',
    followUps: ['When would you use a plain UObject instead of an Actor?', 'What is the difference between an Actor Component and a Scene Component?'],
  },
  {
    id: 'constructor-vs-beginplay',
    category: 'ue-framework',
    question: 'What belongs in an Actor constructor, and what belongs in BeginPlay?',
    concepts: ['actor-lifecycle', 'component-composition', 'uobject-basics'],
    lessonId: 'ue-actors-components',
    outline: [
      'Construtor: valores padrão e criação dos componentes padrão com `CreateDefaultSubobject`.',
      'O construtor também roda para o Class Default Object, sem mundo de jogo: nada de lógica de gameplay nele.',
      '`BeginPlay`: o Actor já está no mundo e o jogo começou para ele — é onde a lógica que depende de outros objetos começa.',
      'Objetos criados em runtime usam `NewObject` (ou o spawn de Actors), não `new`.',
    ],
    modelAnswer:
      'O construtor de um Actor define o que a classe é por padrão: valores iniciais das propriedades e os componentes padrão, criados com `CreateDefaultSubobject` — a documentação da Epic é explícita em que esse é o caminho dentro de construtores, e `NewObject` é o caminho em runtime. Ele não é lugar para lógica de jogo porque também é executado para construir o Class Default Object, o objeto-modelo da classe, em um momento em que não há mundo nem outros Actors para consultar. `BeginPlay` é chamado quando o Actor já está no mundo e a partida começou para ele: ali posso buscar referências, registrar-me em sistemas e iniciar comportamento. Colocar gameplay no construtor costuma gerar crashes no carregamento do editor.',
    sayIt: 'The constructor sets defaults and creates default subobjects; anything that needs the world waits for BeginPlay.',
    followUps: ['What is the Class Default Object?', 'Why can you not use plain new for a UObject?'],
  },
  {
    id: 'uproperty-and-gc',
    category: 'ue-framework',
    question: 'Why does a UObject pointer member need to be a UPROPERTY?',
    concepts: ['uobject-basics', 'reflection-system', 'uproperty-exposure'],
    lessonId: 'ue-blueprint-cpp-bridge',
    outline: [
      'O garbage collector da Unreal descobre referências entre UObjects pelo sistema de reflection.',
      'Um ponteiro membro sem `UPROPERTY` é invisível para ele: não mantém o objeto vivo e pode ficar dangling.',
      'Na 5.8, o tipo recomendado para membros `UPROPERTY` é `TObjectPtr<T>`; ponteiros crus continuam adequados em locais e parâmetros.',
      '`UPROPERTY` também é o que permite expor o campo ao editor e a Blueprints.',
    ],
    modelAnswer:
      'UObjects não são liberados com `delete`; quem decide se um objeto ainda está em uso é o garbage collector, e ele só enxerga as referências que o sistema de reflection descreve. Um ponteiro membro marcado com `UPROPERTY` entra nesse grafo: a referência é conhecida pela engine. O mesmo ponteiro sem a macro é só um número para a engine — o objeto apontado pode ser coletado e o membro passa a apontar para memória inválida, um dangling pointer clássico. Por isso todo membro que referencia um UObject deve ser `UPROPERTY`, e o padrão de código da Epic recomenda declará-lo como `TObjectPtr<T>`. Para variáveis locais e parâmetros, ponteiro cru continua sendo o normal. A macro ainda tem um segundo papel: é ela que permite expor o campo no editor e em Blueprints.',
    sayIt: 'Without UPROPERTY the garbage collector cannot see the reference, so the object can be collected while I still hold the pointer.',
    followUps: ['Does that apply to local variables too?', 'What would you use when you want to reference an object without keeping it alive?'],
  },
  {
    id: 'generated-body',
    category: 'ue-framework',
    question: 'What does GENERATED_BODY() do, and what is the .generated.h file?',
    concepts: ['reflection-system', 'ue-build-chain'],
    lessonId: 'ue-blueprint-cpp-bridge',
    outline: [
      'C++ não tem reflection em runtime; a Unreal a constrói com geração de código.',
      'O UHT lê as macros (`UCLASS`, `UPROPERTY`, `UFUNCTION`) e gera o `.generated.h` e o código de registro.',
      '`GENERATED_BODY()` é o ponto em que o código gerado é inserido dentro da classe.',
      'É obrigatória em toda `UCLASS` e `USTRUCT`.',
    ],
    modelAnswer:
      'C++ padrão não permite perguntar a uma classe, em runtime, quais campos e funções ela tem. A Unreal resolve isso fora da linguagem: antes da compilação, o Unreal Header Tool lê os headers, encontra as macros de reflection e gera código C++ que descreve e registra cada classe. Esse código fica nos arquivos `.generated.h` e em arquivos-fonte gerados. `GENERATED_BODY()` é a macro, dentro do corpo da classe, que se expande para as declarações que o UHT gerou para ela — sem isso a classe não tem a infraestrutura que a engine espera. Por isso ela é obrigatória em toda `UCLASS` e `USTRUCT`, e o include do `.generated.h` precisa estar presente no header. Para o compilador de C++, as macros `UCLASS` e `UPROPERTY` em si não produzem nada: quem lhes dá significado é o UHT.',
    sayIt: 'GENERATED_BODY is where the code produced by Unreal Header Tool gets injected into the class, which is how C++ gets reflection here.',
    followUps: ['What breaks if you forget to include the .generated.h file?', 'What does the engine use reflection data for at runtime?'],
  },
  {
    id: 'cpp-vs-blueprint',
    category: 'ue-framework',
    question: 'How do you expose C++ to Blueprint, and how do you decide what lives in C++ versus Blueprint?',
    concepts: ['ufunction-exposure', 'uproperty-exposure', 'bp-cpp-boundary'],
    lessonId: 'ue-blueprint-cpp-bridge',
    outline: [
      'Funções: `UFUNCTION` com especificadores como `BlueprintCallable` ou `BlueprintPure`.',
      'Dados: `UPROPERTY` com especificadores de edição e de acesso por Blueprint.',
      'Eventos que o Blueprint implementa: `BlueprintImplementableEvent` e `BlueprintNativeEvent`.',
      'Divisão usual: C++ para sistemas, regras e código quente; Blueprint para conteúdo, ajuste e montagem pelos designers.',
    ],
    modelAnswer:
      'A exposição passa toda pelo sistema de reflection. Uma função marcada com `UFUNCTION(BlueprintCallable)` vira um nó chamável; `BlueprintPure` gera um nó sem pino de execução, para consultas sem efeito colateral. Propriedades com `UPROPERTY` e os especificadores adequados aparecem no painel de detalhes e podem ser lidas ou escritas em grafos. Para o caminho inverso, C++ chamando lógica definida em Blueprint, uso `BlueprintImplementableEvent` ou `BlueprintNativeEvent`. Quanto à divisão: sistemas, regras centrais, estruturas de dados e tudo o que roda em volume ficam em C++, onde há tipos, testes, diff e performance. Blueprint fica com o que designers precisam mexer sem programador: configuração, composição de conteúdo e sequências específicas. O trabalho do engenheiro é desenhar essa fronteira — uma API pequena e estável que o Blueprint consome.',
    sayIt: 'I keep systems and rules in C++ and expose a small, stable API so designers can build content in Blueprint without touching the core.',
    followUps: ['What is the difference between BlueprintImplementableEvent and BlueprintNativeEvent?', 'What is the cost of a Blueprint call compared to a native one, and when does it matter?'],
  },
];

/** Perguntas escritas aqui, seguidas das que os pacotes editoriais instalados trazem para as suas aulas. */
export const interviewQuestions: InterviewQuestion[] = [...authoredInterview, ...installedPackages.flatMap((p) => p.interview)];

/* ------------------------------------------------------------------ */
/* Code review e debugging                                             */
/* ------------------------------------------------------------------ */

export interface ReviewExercise {
  /** Aula cujos conceitos o exercício exercita (usada no registro da tentativa). */
  lessonId: string;
  kind: 'code-review' | 'debugging';
  question: Question;
}

export const reviewExercises: ReviewExercise[] = [
  {
    lessonId: 'cpp-pointers-references',
    kind: 'code-review',
    question: {
      id: 'review-dangling-reference',
      kind: 'lines',
      skill: 'review',
      concepts: ['references', 'pointer-validity', 'object-lifetime'],
      prompt:
        'Você recebeu este trecho em um code review. Marque a linha em que uma referência inválida é entregue a quem chamou a função.',
      code: {
        title: 'inventory.cpp',
        context: 'cpp-standard',
        code: code`
          #include <string>
          #include <vector>

          struct Item {
              std::string name;
              int weight = 0;
          };

          const Item& heaviest(const std::vector<Item>& items) {
              Item best;
              for (const Item& it : items) {
                  if (it.weight > best.weight) best = it;
              }
              return best;
          }
        `,
      },
      correctLines: [14],
      explanation:
        '`best` é uma variável local: seu lifetime termina quando `heaviest` retorna. A função devolve uma referência para ela, então quem chama recebe uma referência dangling e qualquer uso é comportamento indefinido. O GCC avisa com `-Wreturn-local-addr`. Correções possíveis: retornar `Item` por valor, ou percorrer guardando um ponteiro para o elemento do próprio vetor e decidir o que fazer quando ele está vazio.',
    },
  },
  {
    lessonId: 'cpp-classes-objects',
    kind: 'code-review',
    question: {
      id: 'review-virtual-destructor',
      kind: 'choice',
      skill: 'review',
      concepts: ['constructors-destructors', 'virtual-dispatch'],
      prompt: 'O que o padrão de C++ diz sobre o `delete w` da última linha de `main`?',
      code: {
        title: 'weapon.cpp',
        context: 'cpp-standard',
        code: code`
          #include <cstdio>
          #include <vector>

          struct Weapon {
              virtual void attack() {}
              ~Weapon() { std::puts("~Weapon"); }
          };

          struct Bow : Weapon {
              std::vector<int> arrows = std::vector<int>(64);
              ~Bow() { std::puts("~Bow"); }
          };

          int main() {
              Weapon* w = new Bow;
              delete w;
          }
        `,
      },
      options: [
        {
          text: 'É comportamento indefinido: o objeto é um `Bow` destruído por um `Weapon*` cujo destrutor não é virtual.',
          correct: true,
          why: 'O que normalmente se observa é apenas `~Weapon` executando, e o `std::vector` de `Bow` nunca é liberado. O GCC avisa com `-Wdelete-non-virtual-dtor`.',
        },
        {
          text: 'Roda `~Bow` e depois `~Weapon`, porque `Weapon` tem uma função virtual.',
          why: 'Ter uma função virtual não torna o destrutor virtual. Cada função precisa ser declarada `virtual` na base (ou sobrescrever uma virtual).',
        },
        {
          text: 'Não compila: `delete` exige destrutor virtual em classes polimórficas.',
          why: 'Compila. O compilador pode avisar, mas a linguagem não proíbe.',
        },
        {
          text: 'Está correto: o destrutor implícito cuida dos membros de `Bow`.',
          why: 'O destrutor de `Bow` só cuidaria dos membros se fosse chamado, e ele não é selecionado por um `Weapon*` sem despacho virtual.',
        },
      ],
      explanation:
        'Se uma classe pode ser destruída por um ponteiro para a base, o destrutor da base precisa ser virtual: `virtual ~Weapon() = default;`. Sem isso, o `delete` é comportamento indefinido. A alternativa, quando a destruição polimórfica não deve existir, é um destrutor protegido e não-virtual na base.',
    },
  },
  {
    lessonId: 'cpp-build-pipeline',
    kind: 'code-review',
    question: {
      id: 'review-odr-header',
      kind: 'lines',
      skill: 'review',
      concepts: ['declaration-definition', 'linking', 'translation-unit'],
      prompt:
        'Este header é incluído por `combat.cpp` e por `ui.cpp`. Marque as linhas que provocam erro de definição múltipla no linking.',
      code: {
        title: 'damage.h',
        context: 'cpp-standard',
        code: code`
          #pragma once

          int g_hitCount = 0;

          int applyArmor(int damage, int armor);

          int clampDamage(int value) {
              return value < 0 ? 0 : value;
          }

          inline int critical(int damage) {
              return damage * 2;
          }
        `,
      },
      correctLines: [3, 7],
      explanation:
        'A linha 3 define uma variável global e a linha 7 define uma função não-inline. Como o header é copiado para as duas translation units, cada object file passa a ter sua própria definição dos dois símbolos, e o linker recusa. `#pragma once` não ajuda: ele evita inclusão repetida dentro de UMA translation unit. A linha 5 é só uma declaração. A função `critical` é `inline`, então pode ser definida em várias translation units. Correção: `inline int g_hitCount = 0;` (ou `extern` no header e a definição em um `.cpp`) e mover `clampDamage` para um `.cpp` ou marcá-la `inline`.',
    },
  },
  {
    lessonId: 'cpp-types-memory',
    kind: 'debugging',
    question: {
      id: 'debug-uint8-wrap',
      kind: 'predict',
      skill: 'trace',
      concepts: ['integer-representation', 'type-conversions'],
      prompt:
        'Um bug report diz que curar um personagem quase cheio de vida o deixa quase morto. O que este programa imprime?',
      code: {
        title: 'heal.cpp',
        context: 'cpp-standard',
        code: code`
          #include <cstdint>
          #include <iostream>

          int main() {
              std::uint8_t health = 250;
              health += 10;
              std::cout << static_cast<int>(health) << '\n';
          }
        `,
      },
      accept: ['4'],
      placeholder: 'Saída do programa',
      explanation:
        'Os operandos são promovidos a `int`, a soma dá 260 e o resultado é convertido de volta para `std::uint8_t`, que só representa 0 a 255: fica 260 módulo 256, que é 4. Tudo isso é comportamento definido, e compila sem aviso com `-Wall -Wextra`. A correção é saturar antes de armazenar (calcular em um tipo maior e limitar ao máximo) e escolher o tipo pelo intervalo de valores que as contas produzem, não só pelo valor final.',
    },
  },
  {
    lessonId: 'cpp-types-memory',
    kind: 'debugging',
    question: {
      id: 'debug-padding-sizes',
      kind: 'predict',
      skill: 'trace',
      concepts: ['alignment-padding', 'object-representation'],
      prompt:
        'Em x86-64 (GCC, Clang ou MSVC), o que este programa imprime? Responda com os dois números separados por um espaço.',
      code: {
        title: 'layout.cpp',
        context: 'cpp-standard',
        code: code`
          #include <iostream>

          struct A {
              char tag;
              double value;
              char flag;
          };

          struct B {
              double value;
              char tag;
              char flag;
          };

          int main() {
              std::cout << sizeof(A) << ' ' << sizeof(B) << '\n';
          }
        `,
      },
      accept: ['24 16'],
      placeholder: 'ex.: 12 12',
      explanation:
        'Em `A`: `tag` ocupa 1 byte, seguem 7 de padding para alinhar o `double` em 8, depois 8 do `double`, 1 de `flag` e 7 de padding final para o tamanho ser múltiplo de 8 — total 24. Em `B`: 8 do `double`, 1 + 1 dos `char` e 6 de padding final — total 16. Mesmos membros, 8 bytes de diferença por instância só pela ordem. O resultado depende do alinhamento de `double` na plataforma; em x86-64 é 8.',
    },
  },
  {
    lessonId: 'cpp-pointers-references',
    kind: 'debugging',
    question: {
      id: 'debug-null-dereference',
      kind: 'lines',
      skill: 'debug',
      concepts: ['pointers', 'pointer-validity'],
      prompt:
        'O jogo trava de forma intermitente dentro de `damage`. Marque a primeira linha em que ocorre comportamento indefinido quando `id` não é 1.',
      code: {
        title: 'targeting.cpp',
        context: 'cpp-standard',
        code: code`
          struct Target {
              int health = 100;
          };

          Target* findTarget(int id) {
              static Target boss;
              return id == 1 ? &boss : nullptr;
          }

          int damage(int id, int amount) {
              Target* target = findTarget(id);
              target->health -= amount;
              return target->health;
          }
        `,
      },
      correctLines: [12],
      explanation:
        '`findTarget` devolve `nullptr` como resposta legítima para "não achei" (linha 7 está correta). Guardar o ponteiro na linha 11 também é válido. O defeito é a linha 12, que desreferencia sem verificar: comportamento indefinido, que em geral se manifesta como access violation. A linha 13 repete o problema, mas a execução já saiu do território definido antes dela. Correção: verificar `if (!target)` e decidir o que `damage` devolve nesse caso — a decisão de design que o código original pulou.',
    },
  },
  {
    lessonId: 'cpp-classes-objects',
    kind: 'debugging',
    question: {
      id: 'debug-init-order',
      kind: 'choice',
      skill: 'debug',
      concepts: ['constructors-destructors', 'object-lifetime'],
      prompt: 'Depois de `Stats s(100);`, qual é o valor de `s.current`?',
      code: {
        title: 'stats.h',
        context: 'cpp-standard',
        code: code`
          struct Stats {
              int current;
              int max;

              explicit Stats(int m) : max(m), current(max) {}
          };
        `,
      },
      options: [
        {
          text: 'Indeterminado: `current` é inicializado antes de `max`, lendo um valor que ainda não existe.',
          correct: true,
          why: 'Os membros são inicializados na ordem de declaração (`current`, depois `max`), não na ordem da lista. Ler `max` nesse momento é comportamento indefinido.',
        },
        {
          text: '100: a lista inicializa `max` primeiro e depois copia para `current`.',
          why: 'A ordem escrita na member initializer list é ignorada. O GCC avisa com `-Wreorder` e `-Wuninitialized`.',
        },
        {
          text: '0: membros `int` são zerados antes do construtor.',
          why: 'Membros de tipo fundamental sem inicializador não são zerados em um objeto automático.',
        },
        {
          text: 'Não compila: a lista está fora de ordem.',
          why: 'Compila, apenas com avisos quando eles estão habilitados.',
        },
      ],
      explanation:
        'A ordem de inicialização é a de declaração dos membros na classe. Aqui `current` vem primeiro e é inicializado a partir de `max`, que ainda não recebeu valor. Correções: inicializar os dois a partir do parâmetro (`current(m), max(m)`) ou declarar `max` antes de `current` — e manter a lista sempre na ordem da declaração.',
    },
  },
  {
    lessonId: 'ue-blueprint-cpp-bridge',
    kind: 'code-review',
    question: {
      id: 'review-missing-uproperty',
      kind: 'open',
      skill: 'review',
      concepts: ['uobject-basics', 'uproperty-exposure', 'reflection-system'],
      prompt:
        'Escreva o comentário de code review que você deixaria neste header de um projeto Unreal: qual é o defeito, qual é a consequência em runtime e qual é a correção. Este trecho depende da Unreal Engine e não é compilado aqui.',
      code: {
        title: 'Enemy.h',
        context: 'unreal',
        code: code`
          UCLASS()
          class AEnemy : public AActor
          {
              GENERATED_BODY()

          public:
              void SetTarget(AActor* NewTarget) { Target = NewTarget; }

          private:
              AActor* Target = nullptr;

              UPROPERTY(EditAnywhere)
              float AggroRadius = 800.f;
          };
        `,
        highlight: [10],
      },
      rubric: [
        'Aponta que `Target` é um membro que referencia um UObject e não está marcado com `UPROPERTY`.',
        'Explica a consequência: a referência é invisível para o sistema de reflection e para o garbage collector, então o membro pode passar a apontar para um objeto já destruído.',
        'Propõe a correção: `UPROPERTY()` no membro, declarado como `TObjectPtr<AActor>`.',
        'Distingue membro de parâmetro: o `AActor*` em `SetTarget` está correto, ponteiros crus são o normal em parâmetros e locais.',
      ],
      modelAnswer:
        '`Target` guarda um ponteiro para um `AActor`, mas não é `UPROPERTY`. Para a engine esse membro não existe: o garbage collector não conhece a referência, então nada impede que o alvo seja destruído e coletado enquanto o inimigo ainda guarda o endereço — a partir daí, qualquer uso de `Target` é um dangling pointer, com crash intermitente e difícil de reproduzir. Correção: `UPROPERTY() TObjectPtr<AActor> Target;`, que é a forma recomendada pelo padrão de código da Epic para membros. O parâmetro `AActor* NewTarget` de `SetTarget` está certo como ponteiro cru. Mesmo com a correção, o código que usa `Target` ainda precisa tratar o caso em que não há alvo.',
      explanation:
        'Todo membro que referencia um UObject deve ser `UPROPERTY`, e na 5.8 a recomendação é declará-lo como `TObjectPtr<T>`. É um dos primeiros itens que um revisor procura em headers de gameplay, porque o sintoma — crash esporádico longe da causa — custa caro para investigar.',
    },
  },
];

/* ------------------------------------------------------------------ */
/* Vocabulário                                                         */
/* ------------------------------------------------------------------ */

export type VocabularyContext = 'vagas' | 'code review' | 'produção';

export interface VocabularyEntry {
  id: string;
  term: string;
  context: VocabularyContext;
  meaning: string;
  /** Frase em inglês com o termo em uso. */
  example: string;
}

export const vocabulary: VocabularyEntry[] = [
  { id: 'game-feel', term: 'game feel', context: 'vagas', meaning: 'A sensação tátil de controlar o jogo: resposta ao input, peso, impacto. É o que se ajusta em iterações curtas com designers e animadores.', example: 'We spent the sprint tuning the game feel of the dodge.' },
  { id: 'iterate-on', term: 'iterate on', context: 'vagas', meaning: 'Refinar algo em ciclos sucessivos de mudança e teste.', example: 'I iterated on the camera with the design team until the lock-on felt right.' },
  { id: 'responsive', term: 'responsive', context: 'vagas', meaning: 'Controles que reagem ao input sem atraso perceptível. Em vagas de gameplay, não tem relação com layout de tela.', example: 'The character has to feel responsive even during attack animations.' },
  { id: 'three-cs', term: '3Cs', context: 'vagas', meaning: 'Character, camera, controls: o trio que define como o jogador se move e enxerga o jogo.', example: 'She owns the 3Cs for the third-person mode.' },
  { id: 'player-verbs', term: 'player verbs', context: 'vagas', meaning: 'As ações que o jogador pode executar: pular, esquivar, bloquear, interagir.', example: 'Which player verbs are available while mounted?' },
  { id: 'traversal', term: 'traversal', context: 'vagas', meaning: 'Como o personagem atravessa o mundo: correr, escalar, saltar obstáculos, nadar.', example: 'The traversal system needs to handle ledges of any height.' },
  { id: 'encounters', term: 'encounters', context: 'vagas', meaning: 'Situações de combate ou desafio montadas pelos designers em um trecho do jogo.', example: 'Designers should be able to script encounters without code changes.' },
  { id: 'data-driven', term: 'data-driven', context: 'vagas', meaning: 'Comportamento definido por dados editáveis (assets, tabelas), não por código. Mudar conteúdo não exige recompilar.', example: 'Weapons are fully data-driven, so adding one is a content task.' },
  { id: 'maintainable', term: 'maintainable', context: 'vagas', meaning: 'Código que outra pessoa consegue entender, modificar e depurar meses depois.', example: 'I would rather ship the maintainable version than the clever one.' },
  { id: 'performance-analysis', term: 'performance analysis', context: 'vagas', meaning: 'Medir onde o tempo e a memória são gastos antes de otimizar.', example: 'Performance analysis showed the cost was in overlap queries, not in the AI.' },
  { id: 'cross-platform', term: 'cross-platform', context: 'vagas', meaning: 'Que roda em várias plataformas (PC e consoles), cada uma com limites próprios.', example: 'The system has to stay within budget on every cross-platform target.' },
  { id: 'current-gen', term: 'current-gen', context: 'vagas', meaning: 'A geração atual de consoles.', example: 'We target 60 fps on current-gen consoles.' },
  { id: 'shipped-title', term: 'shipped title', context: 'vagas', meaning: 'Um jogo em que a pessoa trabalhou e que foi lançado comercialmente.', example: 'The role asks for at least one shipped title.' },
  { id: 'cross-functional', term: 'cross-functional', context: 'vagas', meaning: 'Que envolve várias disciplinas: engenharia, design, animação, arte, QA.', example: 'I worked in a cross-functional strike team on the boss fight.' },
  { id: 'stakeholders', term: 'stakeholders', context: 'vagas', meaning: 'Quem depende do resultado do seu trabalho ou decide sobre ele.', example: 'I checked the plan with the stakeholders in design before starting.' },
  { id: 'ownership', term: 'ownership', context: 'vagas', meaning: 'Assumir a responsabilidade por um sistema de ponta a ponta. Em C++, a palavra também nomeia quem é responsável por destruir um objeto.', example: 'She took ownership of the inventory system.' },
  { id: 'scope', term: 'scope', context: 'vagas', meaning: 'O tamanho combinado de uma entrega. Em C++, a mesma palavra nomeia a região em que um nome é válido.', example: 'We cut the scope of the feature to hit the milestone.' },
  { id: 'constructive-feedback', term: 'constructive feedback', context: 'vagas', meaning: 'Crítica específica e acionável, sobre o trabalho e não sobre a pessoa.', example: 'He gives constructive feedback in code reviews.' },
  { id: 'a-plus', term: 'a plus / nice to have', context: 'vagas', meaning: 'Diferencial, não requisito. Não ter não elimina; ter ajuda a desempatar.', example: 'Experience with GAS is a plus.' },
  { id: 'nit', term: 'nit', context: 'code review', meaning: 'Comentário sobre um detalhe menor (nome, formatação) que não bloqueia a aprovação.', example: 'Nit: this could be const.' },
  { id: 'lgtm', term: 'LGTM', context: 'code review', meaning: '"Looks good to me": aprovação do revisor.', example: 'LGTM once the null check is in.' },
  { id: 'repro-steps', term: 'repro steps', context: 'produção', meaning: 'Os passos exatos para reproduzir um bug.', example: 'I cannot fix it without reliable repro steps.' },
  { id: 'regression', term: 'regression', context: 'produção', meaning: 'Algo que funcionava e deixou de funcionar depois de uma mudança.', example: 'This is a regression from last week\'s refactor.' },
  { id: 'root-cause', term: 'root cause', context: 'produção', meaning: 'A causa original de um defeito, em oposição ao sintoma observado.', example: 'The crash is a symptom; the root cause is a dangling pointer.' },
  { id: 'hitch', term: 'hitch', context: 'produção', meaning: 'Um travamento curto e perceptível: um frame que demorou muito mais que os vizinhos.', example: 'There is a hitch every time the enemy spawns.' },
  { id: 'frame-budget', term: 'frame budget', context: 'produção', meaning: 'O tempo disponível por frame (cerca de 16,7 ms a 60 fps) e a fatia que cabe a cada sistema.', example: 'AI gets two milliseconds of the frame budget.' },
];

/* ------------------------------------------------------------------ */
/* O que ainda não existe                                              */
/* ------------------------------------------------------------------ */

export interface PlannedTrack {
  id: string;
  title: string;
  description: string;
  /** Áreas do currículo que precisam ter aulas produzidas antes. */
  areaIds: string[];
}

export const plannedTracks: PlannedTrack[] = [
  {
    id: 'system-design',
    title: 'Design de sistemas de gameplay',
    description:
      'Entrevistas de arquitetura: projetar no quadro um inventário, um sistema de quests ou um sistema de habilidades, com requisitos, trade-offs, custos e plano de testes, e defender as decisões.',
    areaIds: ['gameplay-architecture', 'rpg-systems', 'gas'],
  },
  {
    id: 'dsa-games',
    title: 'Estruturas de dados e algoritmos aplicados a jogos',
    description:
      'Problemas no formato de entrevista usando o contexto de jogos: estruturas espaciais, pathfinding, filas de prioridade para IA, pooling e escolha de containers pelo comportamento de cache.',
    areaIds: ['modern-cpp', 'math-3d', 'game-ai'],
  },
  {
    id: 'performance-investigation',
    title: 'Investigação de performance',
    description:
      'Casos em que você recebe a descrição de um hitch ou de uma queda de frame rate e precisa montar a investigação: o que medir, com que ferramenta, quais hipóteses e como confirmar a correção. Depende das aulas de Unreal Insights.',
    areaIds: ['graphics-performance', 'ue-internals'],
  },
  {
    id: 'hiring-tasks',
    title: 'Simulações de hiring task',
    description:
      'Testes técnicos com prazo e enunciado no estilo dos que estúdios enviam: implementar um recurso de gameplay em um projeto Unreal, entregar código, documentação de decisões e limitações conhecidas.',
    areaIds: ['character-movement', 'combat-animation', 'production', 'portfolio'],
  },
  {
    id: 'portfolio-review',
    title: 'Avaliação de portfólio',
    description:
      'Rubrica para avaliar cada peça da vertical slice como um recrutador técnico avaliaria: clareza do problema, decisões justificadas, demonstração, métricas verificadas e código legível.',
    areaIds: ['portfolio'],
  },
];
