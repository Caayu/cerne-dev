/**
 * Atividades fora das aulas — experimentos dos Workbenches, demonstrações do Debugger e experimentos do
 * Performance Lab — ligadas aos conceitos que exercitam.
 *
 * Só dados: a interface de cada atividade continua no seu próprio módulo. A lista é curada à mão; uma atividade
 * cujo assunto ainda não tem aula produzida fica sem conceitos (`concepts: []`) e com `pending` dizendo por quê,
 * em vez de ser ligada a um conceito parecido.
 *
 * Que evidência cada tipo produz (decisão da Fase 4):
 *  - workbench   a previsão conferida pelo modelo (prever) e a questão de verificação em situação nova
 *                (investigar e transferir). A explicação escrita não é avaliada automaticamente e não conta.
 *  - debugger    nenhuma: abrir e executar uma demonstração é exposição, não prova.
 *  - performance nenhuma: medir não é dominar. A explicação do aluno fica nos rascunhos.
 */

export type ActivityKind = 'workbench' | 'debugger' | 'performance';

export interface Activity {
  kind: ActivityKind;
  /** Único por tipo. Workbench: `<bancada>/<experimento>`. Performance: `<lab>/<experimento>`. */
  id: string;
  title: string;
  concepts: string[];
  /** Por que não há conceito ligado (assunto de aula ainda planejada). */
  pending?: string;
}

const wb = (id: string, title: string, concepts: string[], pending?: string): Activity => ({ kind: 'workbench', id, title, concepts, pending });
const dbg = (id: string, title: string, concepts: string[], pending?: string): Activity => ({ kind: 'debugger', id, title, concepts, pending });
const perf = (id: string, title: string, concepts: string[], pending?: string): Activity => ({ kind: 'performance', id, title, concepts, pending });

const ISA = 'Registradores, instruções e Assembly ainda não têm aula produzida.';
const SIMD = 'A aula de SIMD está planejada (Modern C++).';
const PIPE = 'Pipeline do processador e previsão de desvio ainda não têm aula produzida.';
const SCHED = 'Escalonamento e job systems estão planejados (Modern C++).';
const GFX = 'As aulas de Graphics & Performance Engineering estão planejadas.';
const OPT = 'A aula de otimizações do compilador está planejada (Modern C++).';

export const activities: Activity[] = [
  // Memory Workbench
  wb('memoria/pilha', 'Stack e chamadas de função', ['stack-frames', 'storage-duration', 'object-lifetime', 'cerne-intro-functions-c2']),
  wb('memoria/ponteiros', 'Ponteiros, referências e cópias', ['pointers', 'references', 'pointer-validity', 'cerne-intro-addresses-c2']),
  wb('memoria/heap', 'Heap: alocação e fragmentação', ['heap-allocation', 'cpp-allocators-c2']),
  wb('memoria/ownership', 'Ownership: quem libera o quê', ['cpp-raii-ownership-c1', 'cpp-raii-ownership-c2', 'cpp-smart-pointers-c1', 'cpp-smart-pointers-c2', 'cpp-smart-pointers-c3']),
  wb('memoria/layout', 'Layout: alinhamento, padding e ABI', ['alignment-padding', 'cpp-memory-layout-c1']),
  wb('memoria/aos-soa', 'AoS × SoA: que bytes o laço toca', ['cpp-data-oriented-c1', 'cpp-data-oriented-c2']),
  // CPU Workbench
  wb('cpu/cache', 'Cache: linhas, conjuntos e substituição', ['cpp-memory-layout-c2']),
  wb('cpu/localidade', 'Localidade: a ordem do laço', ['cpp-memory-layout-c2', 'cpp-data-oriented-c2']),
  wb('cpu/instrucoes', 'Instruções: registradores, load e store', [], ISA),
  wb('cpu/pipeline', 'Pipeline: dependências e desvios', [], PIPE),
  wb('cpu/simd', 'SIMD: lanes, resto e organização', [], SIMD),
  // Concurrency Workbench
  wb('concorrencia/escalonamento', 'Concorrência e paralelismo: o escalonador', [], SCHED),
  wb('concorrencia/interleaving', 'Interleaving: escolha a ordem', ['cpp-concurrency-c1', 'cpp-concurrency-c2']),
  wb('concorrencia/deadlock', 'Deadlock: ciclo de espera', ['cpp-concurrency-c2']),
  wb('concorrencia/memory-order', 'Ordem de memória: o que C++ permite', ['cpp-concurrency-c3']),
  wb('concorrencia/jobs', 'Job system: dependências e caminho crítico', ['perf-frame-anatomy-c3']),
  // Rendering Workbench
  wb('rendering/transformacoes', 'Transformações: de local a pixel', [], GFX),
  wb('rendering/rasterizacao', 'Rasterização: de triângulo a pixels', [], GFX),
  wb('rendering/profundidade', 'Depth buffer: quem está na frente', [], GFX),
  wb('rendering/texturas', 'Texturas: filtros, mipmaps e memória', [], GFX),
  wb('rendering/iluminacao', 'Iluminação: normais, difusa e especular', [], GFX),
  wb('rendering/frame-budget', 'Frame budget: onde vão os milissegundos', ['perf-frame-anatomy-c1', 'perf-frame-anatomy-c3']),

  // Debugger Workbench
  dbg('variaveis', 'Variáveis e operações aritméticas', ['intro-integer-variable', 'cerne-intro-types-c2']),
  dbg('condicoes-loops', 'Condições e loops', ['cerne-intro-conditions-c2', 'cerne-intro-loops-c1', 'cerne-intro-loops-c2']),
  dbg('funcoes', 'Chamadas de função em vários arquivos', ['cerne-intro-functions-c2', 'cerne-intro-functions-c3', 'cerne-intro-files-c1']),
  dbg('recursao', 'Recursão e stack frames', ['stack-frames']),
  dbg('ponteiros-referencias', 'Ponteiros e referências', ['pointers', 'references', 'cerne-intro-addresses-c2']),
  dbg('arrays-memoria', 'Arrays e layout de memória', ['object-representation']),
  dbg('construcao-destruicao', 'Construção e destruição de objetos', ['constructors-destructors', 'cpp-raii-ownership-c3']),
  dbg('raii-smart-pointers', 'RAII e smart pointers', ['cpp-raii-ownership-c2', 'cpp-smart-pointers-c1']),
  dbg('alocacao-dinamica', 'Alocação dinâmica', ['heap-allocation', 'memory-bugs']),
  dbg('cpp-assembly', 'Correspondência entre C++ e Assembly', [], ISA),

  // Performance Engineering Lab
  perf('benchmark/livre', 'Bancada livre: duas variantes do mesmo cálculo', ['perf-methodology-c1']),
  perf('benchmark/controle-aa', 'Controle A/A: medir a mesma coisa duas vezes', ['perf-methodology-c1', 'perf-methodology-c2']),
  perf('benchmark/colisoes', 'Colisões: todos contra todos × grade espacial', ['perf-methodology-c1', 'perf-methodology-c3']),
  perf('benchmark/npcs', 'Atualização de NPCs: virtual, ordenado e por tipo', ['cpp-polymorphism-deep-c3', 'cpp-data-oriented-c1']),
  perf('benchmark/busca-entidade', 'Achar a entidade: linear, binária e hash', ['cpp-stl-containers-c2']),
  perf('benchmark/desvios', 'Filtrar vivos: com desvio e sem desvio', ['perf-methodology-c1'], PIPE),
  perf('memoria/percurso', 'Percurso: em ordem, embaralhado e encadeado', ['cpp-memory-layout-c2']),
  perf('memoria/stride', 'Stride: o passo do percurso', ['cpp-memory-layout-c2']),
  perf('memoria/linhas-colunas', 'Linhas × colunas: transpor uma matriz', ['cpp-memory-layout-c2']),
  perf('memoria/aos-soa', 'AoS × SoA: integrar posições', ['cpp-data-oriented-c1', 'cpp-data-oriented-c2']),
  perf('memoria/selecao-atributos', 'Seleção de atributos: quantos você usa?', ['cpp-data-oriented-c2']),
  perf('memoria/padding', 'Padding: a ordem dos membros', ['alignment-padding', 'cpp-memory-layout-c1']),
  perf('memoria/alocacao', 'Alocação: uma a uma, em bloco e em arena', ['heap-allocation', 'cpp-allocators-c1']),
  perf('memoria/vector-crescimento', 'vector: crescer, reservar, reaproveitar', ['cpp-stl-containers-c1']),
  perf('memoria/banda', 'Banda: ler, escrever e copiar', ['cpp-memory-layout-c2']),
  perf('paralelo/escala', 'Escala: serial × paralelo', [], SCHED),
  perf('paralelo/balanceamento', 'Balanceamento: trabalho desigual', [], SCHED),
  perf('paralelo/contencao', 'Contenção: mutex, atômico e acumulador local', ['cpp-concurrency-c2']),
  perf('paralelo/false-sharing', 'False sharing: contadores vizinhos', ['cpp-memory-layout-c3']),
  perf('paralelo/granularidade', 'Granularidade: o tamanho da tarefa', [], SCHED),
  perf('paralelo/despacho', 'Despacho: quanto custa pedir ajuda', [], SCHED),
  perf('paralelo/particionamento', 'Particionamento: blocos × intercalado', [], SCHED),
  perf('compilador/niveis', 'Níveis de otimização: O0 a O3', [], OPT),
  perf('compilador/inlining', 'Inlining: a chamada que some', ['cpp-functions-overloading-c2']),
  perf('compilador/constantes', 'Constantes: dividir pelo que se sabe', ['cpp-functions-overloading-c3', 'cpp-metaprogramming-c3']),
  perf('compilador/eliminacao', 'Código morto: o benchmark que mede nada', [], OPT),
  perf('compilador/desenrolar', 'Desenrolar: dependência entre iterações', [], OPT),
  perf('compilador/autovetorizacao', 'Vetorização automática: o que impede', [], SIMD),
  perf('compilador/simd', 'SIMD explícito: NEON, SSE e AVX2', [], SIMD),
  perf('compilador/abstracoes', 'Abstrações que somem (ou não)', ['cpp-templates-c2', 'cpp-lambdas-callables-c1']),
  perf('compilador/funcoes-pequenas', 'Organização: função no header ou em outro .cpp', ['cpp-functions-overloading-c2']),
];

/** Rota da atividade na plataforma. */
export function activityRoute(a: Activity): string {
  if (a.kind === 'workbench') return `/workbenches/${a.id}`;
  if (a.kind === 'debugger') return `/debugger/${a.id}`;
  return `/performance/${a.id}`;
}

export const activityKindLabel: Record<ActivityKind, string> = {
  workbench: 'Workbench',
  debugger: 'Debugger',
  performance: 'Performance Lab',
};

const byKey = new Map(activities.map((a) => [`${a.kind}:${a.id}`, a]));

/** Atividade pelo tipo e id. */
export const findActivity = (kind: ActivityKind, id: string): Activity | undefined => byKey.get(`${kind}:${id}`);

/** Experimento de Workbench pelo id `<bancada>/<experimento>`. */
export const workbenchActivity = (id: string): Activity | undefined => byKey.get(`workbench:${id}`);
