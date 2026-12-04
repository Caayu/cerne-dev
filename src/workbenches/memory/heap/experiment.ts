import type { Experiment } from '../../types';
import { empty, need, runOps, runWorkload, stats, step, workload, type Config, type Heap, type HeapOp, type Policy } from './model';

export interface State {
  size: number;
  policy: Policy;
  coalesce: boolean;
  /** Operações manuais, ou a carga gerada por `seed` quando `auto`. */
  ops: HeapOp[];
  /** Bytes do próximo pedido manual. */
  request: number;
  auto: boolean;
  seed: number;
  count: number;
  step: number;
}
export const configOf = (s: State): Config => ({ size: s.size, policy: s.policy, coalesce: s.coalesce });

/** Operações em vigor, já sem as liberações de pedidos recusados. */
export const opsOf = (s: State, c: Config = configOf(s)): HeapOp[] => (s.auto ? runWorkload(workload(s.seed, s.count), c).applied : s.ops);
export const shownOps = (s: State): HeapOp[] => opsOf(s).slice(0, s.auto ? Math.min(s.step, s.count) : undefined);
export const heapOf = (s: State): Heap => shownOps(s).reduce((h, op) => step(h, op, configOf(s)), empty(configOf(s)));
const refusals = (s: State, policy: Policy): number => runWorkload(workload(s.seed, s.count), { ...configOf(s), policy }).heap.failed;

export const experiment: Experiment<State> = {
  id: 'heap',
  workbench: 'memoria',
  kind: 'model',
  title: 'Heap: alocação e fragmentação',
  objective: 'Ver por que um pedido pode ser recusado com bytes de sobra, e descobrir o que a política do alocador muda — e o que não muda.',
  prerequisites: [
    { lessonId: 'cpp-stack-heap-lifetime', why: 'alocação dinâmica' },
    { lessonId: 'cpp-allocators', why: 'alinhamento e blocos' },
  ],
  terms: [
    { term: 'alocador', meaning: 'O código que escolhe quais bytes do heap entregar a cada `new` e o que fazer com eles no `delete`.' },
    { term: 'cabeçalho', meaning: 'Bytes que o alocador guarda junto de cada bloco (tamanho, estado). O programa não os usa.' },
    { term: 'fragmentação interna', meaning: 'Bytes reservados dentro de um bloco ocupado que o programa não pediu.' },
    { term: 'fragmentação externa', meaning: 'Bytes livres espalhados em pedaços pequenos demais para um pedido.' },
    { term: 'coalescing', meaning: 'Fundir um bloco livre com os vizinhos livres.' },
  ],
  model:
    'Alocador de lista contígua: cabeçalho de 16 bytes por bloco, tamanhos múltiplos de 16, divisão do bloco escolhido e fusão opcional ao liberar. Fragmentação externa = 1 − (maior bloco livre ÷ total livre). A carga automática sorteia projéteis (24 B), efeitos (56 B) e inventários (120 B) com a seed escolhida.',
  parameters: [
    { name: 'Tamanho do heap', effect: 'Bytes disponíveis.' },
    { name: 'Política', effect: 'Qual bloco livre atende: o primeiro que serve, o menor ou o maior.' },
    { name: 'Fusão', effect: 'Se vizinhos livres viram um bloco só.' },
    { name: 'Seed e tamanho da carga', effect: 'Reproduzem a mesma sequência de alocações e liberações.' },
  ],
  actions: ['Alocar um tamanho e liberar um bloco específico.', 'Reproduzir uma carga passo a passo.', 'Repetir a mesma carga com outra política e comparar (A/B).', 'Liberar duas vezes o mesmo bloco.'],
  initial: { size: 512, policy: 'first', coalesce: true, ops: [], request: 24, auto: false, seed: 7, count: 40, step: 0 },
  observe: (s) => {
    const h = heapOf(s);
    const st = stats(h);
    return {
      live: st.live,
      requested: st.requested,
      reserved: st.reserved,
      internal: st.internal,
      free: st.free,
      freeBlocks: st.freeBlocks,
      largestFree: st.largestFree,
      external: Math.round(st.external * 1000) / 10,
      failed: h.failed,
      vsFirst: s.auto && s.policy !== 'first' ? refusals(s, s.policy) - refusals(s, 'first') : null,
      fault: h.fault ? 'double free' : 'nenhum',
    };
  },
  observables: [
    { key: 'live', label: 'Blocos ocupados' },
    { key: 'requested', label: 'Bytes pedidos', unit: 'B' },
    { key: 'reserved', label: 'Bytes reservados', unit: 'B' },
    { key: 'internal', label: 'Custo interno', unit: 'B', help: 'cabeçalho + arredondamento + sobras' },
    { key: 'free', label: 'Livre no total', unit: 'B' },
    { key: 'freeBlocks', label: 'Pedaços livres' },
    { key: 'largestFree', label: 'Maior pedaço livre', unit: 'B' },
    { key: 'external', label: 'Fragmentação externa', unit: '%' },
    { key: 'failed', label: 'Pedidos recusados' },
    { key: 'vsFirst', label: 'Recusas a mais que first-fit', help: 'mesma carga inteira; só na carga automática' },
    { key: 'fault', label: 'Erro de uso' },
  ],
  limitations: [
    'Não é o alocador de nenhum sistema. `malloc` da glibc, jemalloc, mimalloc e os alocadores da Unreal usam classes de tamanho, caches por thread e várias regiões.',
    'O heap tem tamanho fixo. Um processo real pede mais páginas ao sistema operacional.',
    'Só a busca linear é modelada; tempo e localidade não são medidos.',
    'Ocupação por memória virtual, páginas e proteção não aparecem.',
  ],
  investigations: [
    {
      id: 'custo-interno',
      title: 'O preço de alocações pequenas',
      hypothesis: 'Oito projéteis de 24 bytes são alocados um a um. Quantos bytes o alocador do modelo reserva?',
      question: { kind: 'number', unit: 'bytes' },
      setup: { auto: false, ops: [], size: 512, policy: 'first', coalesce: true },
      task: 'Aloque oito vezes 24 bytes em um heap vazio.',
      reached: (o, s) => !s.auto && o.live === 8 && o.requested === 8 * 24,
      measure: (o) => Number(o.reserved),
      explain: 'Explique os dois motivos pelos quais o reservado passa do pedido.',
      reference: 'Cada bloco leva 16 bytes de cabeçalho, e os 24 pedidos sobem para 32 pelo múltiplo de 16: 48 por projétil, o dobro do pedido. É por isso que muitos objetos pequenos e iguais costumam ganhar um *pool*, com um único bloco grande.',
      verify: {
        ask: 'E cinco inventários de 120 bytes: quantos bytes reservados?',
        question: { kind: 'number', unit: 'bytes' },
        answer: () => 5 * need(120),
        why: '120 sobe para 128, mais 16 de cabeçalho: 144 × 5 = 720. O custo fixo pesa menos quando o objeto é maior: 20% aqui, contra 100% nos projéteis.',
      },
    },
    {
      id: 'recusa-com-sobra',
      title: 'Recusado com espaço de sobra',
      hypothesis: 'Quatro blocos de 112 B enchem um heap de 512 B. Libere o 1º e o 3º: há 256 B livres. Um pedido de 200 B é atendido?',
      question: {
        kind: 'choice',
        options: [
          { id: 'sim', label: 'Sim: 256 é mais que 200.' },
          { id: 'nao', label: 'Não.' },
        ],
      },
      setup: { auto: false, size: 512, policy: 'first', coalesce: true, ops: [1, 2, 3, 4].map(() => ({ t: 'alloc' as const, size: 112 })) },
      task: 'Libere #1 e #3 e peça 200 bytes.',
      reached: (_o, s) => !s.auto && s.ops.filter((x) => x.t === 'free').length >= 2 && s.ops.some((x) => x.t === 'alloc' && x.size === 200),
      measure: (o) => (Number(o.failed) > 0 ? 'nao' : 'sim'),
      explain: 'Explique que propriedade do espaço livre importa para o pedido, e por que o total não basta.',
      reference: 'Uma alocação precisa de bytes **contíguos**. Os 256 livres são dois pedaços de 128 separados por um bloco ocupado; nenhum comporta 224 (200 arredondado + cabeçalho). A fusão não ajuda porque os livres não são vizinhos, e o alocador não pode mover #2: o programa guarda o endereço dele.',
      verify: {
        ask: 'Partindo dos mesmos quatro blocos, que par liberar faz o pedido de 200 B caber?',
        question: {
          kind: 'choice',
          options: [
            { id: '1,3', label: '#1 e #3' },
            { id: '2,4', label: '#2 e #4' },
            { id: '2,3', label: '#2 e #3' },
            { id: 'nenhum', label: 'Nenhum par basta' },
          ],
        },
        answer: () => {
          const base: HeapOp[] = [1, 2, 3, 4].map(() => ({ t: 'alloc', size: 112 }));
          const fits = (a: number, b: number) => runOps([...base, { t: 'free', id: a }, { t: 'free', id: b }, { t: 'alloc', size: 200 }], { size: 512, policy: 'first', coalesce: true }).failed === 0;
          return fits(2, 3) ? '2,3' : 'nenhum';
        },
        why: 'Só vizinhos se fundem: #2 e #3 viram um pedaço de 256 bytes, que comporta os 224.',
      },
    },
    {
      id: 'best-fit',
      title: 'Contraexemplo para best-fit',
      hypothesis: '“Best-fit escolhe o bloco mais justo, então recusa menos pedidos que first-fit, qualquer que seja a carga.” Vale sempre?',
      question: {
        kind: 'choice',
        options: [
          { id: 'sempre', label: 'Vale: desperdiça menos, recusa menos.' },
          { id: 'nem-sempre', label: 'Não vale sempre.' },
        ],
      },
      setup: { auto: true, size: 1024, policy: 'best', coalesce: true, seed: 1, count: 60, step: 60 },
      task: 'Com best-fit e a carga automática, procure uma seed em que “recusas a mais que first-fit” seja maior que 0. Se não achar, aumente a carga ou mude o tamanho do heap.',
      reached: (o, s) => s.auto && s.policy === 'best' && o.vsFirst !== null && Number(o.vsFirst) > 0,
      measure: (o) => (Number(o.vsFirst) > 0 ? 'nem-sempre' : 'sempre'),
      explain: 'Explique por que escolher o bloco mais justo pode atrapalhar pedidos futuros.',
      reference: 'O bloco mais justo deixa sobras pequenas, que quase nenhum pedido aproveita. Nenhuma política é melhor para toda carga: o alocador decide sem conhecer o futuro. Por isso se mede a carga real, e não se escolhe política por argumento.',
      verify: {
        ask: 'Um pool entrega sempre blocos do mesmo tamanho fixo, e só recebe pedidos que cabem nele. Pode haver fragmentação **externa** dentro dele?',
        question: {
          kind: 'choice',
          options: [
            { id: 'sim', label: 'Sim, depois de muitas liberações.' },
            { id: 'nao', label: 'Não: qualquer bloco livre serve a qualquer pedido.' },
          ],
        },
        answer: () => 'nao',
        why: 'Com tamanho único, todo pedaço livre atende todo pedido. O pool troca fragmentação externa por interna: quem pede menos que o bloco desperdiça a diferença.',
      },
    },
  ],
  criteria: [
    'Calcular os bytes reservados por uma alocação, dadas as regras do alocador.',
    'Construir uma sequência de alocações e liberações que fragmente o heap.',
    'Argumentar, com um contraexemplo, por que não existe política ótima para toda carga.',
  ],
  real: [
    { kind: 'demo', demo: 'alocacao-dinamica', why: 'Objetos no heap de um processo, antes e depois de `delete`.' },
    { kind: 'program', program: 'alocador', why: 'Distância real entre alocações vizinhas no alocador do sistema. O modelo **não** prevê esses números: anote o que for diferente.' },
  ],
  relatedLabs: ['cpp-allocators-lab', 'memory-machine'],
};
