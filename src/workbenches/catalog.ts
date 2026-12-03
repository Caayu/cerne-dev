import type { LoadedExperiment, WorkbenchId } from './types';

/** Catálogo: o mínimo para navegar e buscar. A definição completa e a interface vêm sob demanda. */
export interface CatalogEntry {
  id: string;
  title: string;
  summary: string;
  load: () => Promise<{ default: LoadedExperiment }>;
}
export interface WorkbenchInfo {
  id: WorkbenchId;
  title: string;
  summary: string;
  experiments: CatalogEntry[];
}

export const workbenches: WorkbenchInfo[] = [
  {
    id: 'memoria',
    title: 'Memory Workbench',
    summary: 'Onde os objetos vivem, por quanto tempo, quem os libera e quantos bytes custam.',
    experiments: [
      { id: 'pilha', title: 'Stack e chamadas de função', summary: 'Frames, locais, argumentos, recursão, escopo e lifetime.', load: () => import('./memory/call-stack') },
      { id: 'ponteiros', title: 'Ponteiros, referências e cópias', summary: 'Indireção, aliasing, ponteiro nulo e dangling, em um programa que você monta.', load: () => import('./memory/pointers') },
      { id: 'heap', title: 'Heap: alocação e fragmentação', summary: 'Um alocador simplificado com políticas, fusão de blocos e cargas reproduzíveis.', load: () => import('./memory/heap') },
      { id: 'ownership', title: 'Ownership: quem libera o quê', summary: 'RAII, `unique_ptr`, `shared_ptr`, `weak_ptr`, transferência e ciclos.', load: () => import('./memory/ownership') },
      { id: 'layout', title: 'Layout: alinhamento, padding e ABI', summary: '`sizeof`, `alignof` e offsets por ABI, conferidos com compilação real.', load: () => import('./memory/layout') },
      { id: 'aos-soa', title: 'AoS × SoA: que bytes o laço toca', summary: 'Organização de componentes de entidades conforme o padrão de acesso.', load: () => import('./memory/aos-soa') },
    ],
  },
  {
    id: 'cpu',
    title: 'CPU Workbench',
    summary: 'O que o processador precisa buscar, em que ordem executa e o que faz de uma vez só.',
    experiments: [
      { id: 'cache', title: 'Cache: linhas, conjuntos e substituição', summary: 'Hits e misses acesso a acesso, associatividade e políticas.', load: () => import('./cpu/cache') },
      { id: 'localidade', title: 'Localidade: a ordem do laço', summary: 'Linhas, colunas, transposta e blocagem em matrizes que crescem.', load: () => import('./cpu/locality') },
      { id: 'instrucoes', title: 'Instruções: registradores, load e store', summary: 'Uma máquina didática programável, instrução por instrução.', load: () => import('./cpu/isa') },
      { id: 'pipeline', title: 'Pipeline: dependências e desvios', summary: 'Cinco estágios, stalls, forwarding e reordenação.', load: () => import('./cpu/pipeline') },
      { id: 'simd', title: 'SIMD: lanes, resto e organização', summary: 'NEON, SSE e AVX no mesmo laço, com resto e dados desfavoráveis.', load: () => import('./cpu/simd') },
    ],
  },
  {
    id: 'concorrencia',
    title: 'Concurrency Workbench',
    summary: 'Que ordens são possíveis, quais estão certas e o que a linguagem de fato garante.',
    experiments: [
      { id: 'escalonamento', title: 'Concorrência e paralelismo: o escalonador', summary: 'Tarefas, núcleos, quantum, espera e custo de troca.', load: () => import('./concurrency/scheduling') },
      { id: 'interleaving', title: 'Interleaving: escolha a ordem', summary: 'Lost update, check-then-act, atômicos, CAS e mutex em ordens que você monta.', load: () => import('./concurrency/interleaving') },
      { id: 'deadlock', title: 'Deadlock: ciclo de espera', summary: 'Locks em ordens opostas, mesa circular e estratégias que impedem o ciclo.', load: () => import('./concurrency/deadlock') },
      { id: 'memory-order', title: 'Ordem de memória: o que C++ permite', summary: 'Litmus tests com `relaxed`, release/acquire e `seq_cst`.', load: () => import('./concurrency/memory-order') },
      { id: 'jobs', title: 'Job system: dependências e caminho crítico', summary: 'Grafos de jobs, filas, workers e a anomalia de Graham.', load: () => import('./concurrency/jobs') },
    ],
  },
];

export const experimentPath = (workbench: string, experiment: string): string => `/workbenches/${workbench}/${experiment}`;
export const allEntries = (): { bench: WorkbenchInfo; entry: CatalogEntry }[] => workbenches.flatMap((bench) => bench.experiments.map((entry) => ({ bench, entry })));
export const findEntry = (id: string): { bench: WorkbenchInfo; entry: CatalogEntry } | undefined => allEntries().find((e) => e.entry.id === id);
