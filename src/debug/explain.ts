/** Textos curtos que explicam ao aluno o que um estado quer dizer — e o que ele não quer dizer. */
import type { MemoryRegion, StopInfo, VariableDoubt, VariableNode, VariableState } from './contract.ts';

export const STATE_TEXT: Record<VariableState, { label: string; explain: string }> = {
  ok: { label: 'disponível', explain: 'O GDB leu os bytes do objeto e os interpretou pelo tipo declarado. Ele não sabe se alguém já escreveu ali: uma variável declarada sem inicializador mostra o que já estava na memória.' },
  pending: { label: 'ainda não declarada', explain: 'A execução não chegou à declaração. O espaço já existe na pilha, mas o objeto não: os bytes que estão lá são restos e não são mostrados como valor.' },
  'optimized-out': { label: 'otimizada pelo compilador', explain: 'O compilador não guardou este valor em memória nem em registrador neste ponto. Compile com -O0 para vê-lo.' },
  unavailable: { label: 'valor indisponível', explain: 'O GDB não conseguiu avaliar este valor. Nenhum valor é mostrado no lugar dele.' },
  unreadable: { label: 'endereço ilegível', explain: 'O endereço onde este objeto deveria estar não pôde ser lido no processo.' },
  null: { label: 'ponteiro nulo', explain: 'O ponteiro não aponta para objeto nenhum. Desreferenciá-lo é comportamento indefinido.' },
  'bad-pointer': { label: 'destino ilegível', explain: 'O ponteiro guarda um endereço que o processo não pode ler. Desreferenciá-lo derrubaria o programa. O contrário não vale: um destino legível ainda pode ser memória já liberada.' },
};

export const DOUBT_TEXT: Record<VariableDoubt, string> = {
  prologue: 'A execução está no prólogo da função: o valor ainda pode não ter sido copiado do registrador para o lugar do parâmetro.',
  declaring: 'A declaração está em andamento: o objeto pode ainda não ter recebido seu valor inicial.',
  constructing: 'O construtor está executando: membros ainda não inicializados mostram restos de memória.',
  destroying: 'O destrutor está executando: membros podem já ter sido destruídos.',
};

/** O que "fora de escopo" quer dizer para esta variável: o nome sumiu; o objeto, depende. */
export function leftText(node: Pick<VariableNode, 'role' | 'kind'>): string {
  if (node.role === 'static') return 'O bloco que dá acesso a este nome terminou. O objeto tem duração estática: continua existindo, com o mesmo valor.';
  if (node.kind === 'reference') return 'O bloco em que o nome foi declarado terminou. O objeto a que a referência se refere pode continuar existindo.';
  return 'O bloco em que foi declarada terminou: o objeto não existe mais, mesmo que os bytes ainda estejam lá.';
}

export const LEFT_UNKNOWN_TEXT = 'A lista de variáveis está incompleta: não dá para dizer o que saiu de escopo.';

export const ROLE_TEXT: Record<VariableNode['role'], string> = {
  argument: 'parâmetro',
  local: 'local',
  static: 'static',
  synthetic: 'criada pelo compilador',
  member: 'membro',
  base: 'subobjeto da classe base',
  artificial: 'criado pelo compilador',
  element: 'elemento',
  pointee: 'objeto apontado',
};

export function stopText(stop: StopInfo): string {
  switch (stop.reason) {
    case 'entry':
      return 'Entrada de main';
    case 'breakpoint':
      return 'Parado em breakpoint';
    case 'step':
      return 'Passo concluído';
    case 'function-finished':
      return stop.returnValue !== undefined ? `Função retornou ${stop.returnValue}` : 'Função retornou';
    case 'paused':
      return 'Pausado por você';
    case 'run-limit':
      return 'Pausado: executou tempo demais sem parar';
    case 'signal':
      return `Sinal ${stop.signal?.name ?? ''}${stop.signal?.meaning ? ` — ${stop.signal.meaning}` : ''}`;
    case 'other':
      return 'Parado';
  }
}

/** Só afirma o que /proc/<pid>/maps diz: sem nome de mapeamento, não há evidência de pilha nem de heap. */
export function regionText(region: MemoryRegion | null): { label: string; explain: string } {
  if (!region) return { label: 'fora de qualquer mapeamento', explain: 'O kernel não tem nenhuma região mapeada neste endereço para o processo.' };
  if (region.name === '[stack]') return { label: '[stack]', explain: 'Dentro da região que o kernel reservou como pilha da thread principal.' };
  if (region.name === '[heap]') return { label: '[heap]', explain: 'Dentro da região que o alocador obteve com brk. Estar aqui não diz se a alocação ainda está viva.' };
  if (region.name === '') return { label: 'mapeamento anônimo', explain: 'Região sem arquivo associado: pode ser de alocações grandes, da pilha de outra thread ou de uma biblioteca. O nome sozinho não permite afirmar qual.' };
  if (region.name.startsWith('[')) return { label: region.name, explain: 'Região especial fornecida pelo kernel.' };
  return { label: region.name.split('/').at(-1)!, explain: `Mapeada do arquivo ${region.name} (permissões ${region.permissions}): código, constantes ou variáveis de duração estática.` };
}
