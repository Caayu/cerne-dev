/**
 * Ponteiros, referências e cópias como um programa montado pelo aluno. O estado é sempre o replay
 * das operações, o que torna o desfazer exato. Posições são conceituais. Operações inválidas são
 * reportadas e interrompem o programa: o modelo não inventa o que aconteceria depois delas.
 */

export type Name = 'hp' | 'shield' | 'copy' | 'temp';
export type Op =
  | { t: 'copy-hp' } // copy = hp;
  | { t: 'set'; name: 'hp' | 'shield' | 'copy'; v: number }
  | { t: 'point'; p: 'p' | 'q'; to: Name }
  | { t: 'null'; p: 'p' | 'q' }
  | { t: 'alias' } // q = p;
  | { t: 'write'; p: 'p' | 'q'; v: number } // *p = v;
  | { t: 'read'; p: 'p' | 'q' } // copy = *p;
  | { t: 'ref-write'; v: number } // ref = v;
  | { t: 'ref-assign' } // ref = shield;
  | { t: 'open' } // { int temp = 7;
  | { t: 'close' }; // }

export interface Obj {
  name: Name;
  position: number;
  value: number;
  alive: boolean;
  /** Distingue objetos sucessivos no mesmo lugar. */
  generation: number;
}
export interface Ptr {
  target: Name | null;
  generation: number;
}
export type PtrStatus = 'null' | 'valid' | 'dangling';
export interface World {
  objects: Record<Name, Obj>;
  p: Ptr;
  q: Ptr;
  error: { kind: 'null' | 'dangling' | 'compile'; at: number; text: string } | null;
  log: { code: string; text: string; changed: Name[] }[];
}

const POSITION: Record<Name, number> = { hp: 0, shield: 4, copy: 8, temp: 12 };
export const initialWorld = (): World => ({
  objects: {
    hp: { name: 'hp', position: POSITION.hp, value: 100, alive: true, generation: 1 },
    shield: { name: 'shield', position: POSITION.shield, value: 40, alive: true, generation: 1 },
    copy: { name: 'copy', position: POSITION.copy, value: 0, alive: true, generation: 1 },
    temp: { name: 'temp', position: POSITION.temp, value: 0, alive: false, generation: 0 },
  },
  p: { target: null, generation: 0 },
  q: { target: null, generation: 0 },
  error: null,
  log: [],
});

export const PROLOGUE = ['int hp = 100;', 'int shield = 40;', 'int copy = 0;', 'int& ref = hp;', 'int* p = nullptr;', 'int* q = nullptr;'];

export function toCode(op: Op): string {
  switch (op.t) {
    case 'copy-hp':
      return 'copy = hp;';
    case 'set':
      return `${op.name} = ${op.v};`;
    case 'point':
      return `${op.p} = &${op.to};`;
    case 'null':
      return `${op.p} = nullptr;`;
    case 'alias':
      return 'q = p;';
    case 'write':
      return `*${op.p} = ${op.v};`;
    case 'read':
      return `copy = *${op.p};`;
    case 'ref-write':
      return `ref = ${op.v};`;
    case 'ref-assign':
      return 'ref = shield;';
    case 'open':
      return '{ int temp = 7;';
    case 'close':
      return '}';
  }
}

export function status(w: World, p: Ptr): PtrStatus {
  if (p.target === null) return 'null';
  const o = w.objects[p.target];
  return o.alive && o.generation === p.generation ? 'valid' : 'dangling';
}

/** Nomes pelos quais o objeto pode ser lido ou escrito agora. */
export function aliases(w: World, name: Name): string[] {
  const out: string[] = w.objects[name].alive ? [name] : [];
  if (name === 'hp') out.push('ref');
  for (const p of ['p', 'q'] as const) if (w[p].target === name && status(w, w[p]) === 'valid') out.push(`*${p}`);
  return out;
}

export const blockOpen = (ops: Op[]): boolean => ops.filter((o) => o.t === 'open').length > ops.filter((o) => o.t === 'close').length;

function apply(w: World, op: Op, at: number): void {
  const entry = { code: toCode(op), text: '', changed: [] as Name[] };
  const put = (n: Name, v: number) => {
    w.objects[n].value = v;
    entry.changed.push(n);
  };
  const deref = (which: 'p' | 'q'): Obj | null => {
    const st = status(w, w[which]);
    if (st === 'valid') return w.objects[w[which].target!];
    w.error =
      st === 'null'
        ? { kind: 'null', at, text: `\`${which}\` é nulo: usar \`*${which}\` é comportamento indefinido. Em muitas plataformas o programa recebe um sinal e termina, mas a linguagem não promete isso.` }
        : { kind: 'dangling', at, text: `\`${which}\` guarda a posição de um objeto que já terminou: usar \`*${which}\` é comportamento indefinido, mesmo que exista outro objeto no mesmo lugar.` };
    return null;
  };
  switch (op.t) {
    case 'copy-hp':
      put('copy', w.objects.hp.value);
      entry.text = 'Copia o **valor**. `copy` e `hp` continuam sendo objetos diferentes.';
      break;
    case 'set':
      put(op.name, op.v);
      entry.text = `Escreve diretamente em \`${op.name}\`.`;
      break;
    case 'point': {
      const o = w.objects[op.to];
      if (!o.alive) {
        w.error = { kind: 'compile', at, text: `\`${op.to}\` não está em escopo aqui: o programa não compila.` };
        break;
      }
      w[op.p] = { target: op.to, generation: o.generation };
      entry.text = `\`${op.p}\` passa a guardar a posição de \`${op.to}\`. Nenhum \`int\` mudou.`;
      break;
    }
    case 'null':
      w[op.p] = { target: null, generation: 0 };
      entry.text = `\`${op.p}\` não aponta para nada. O objeto que ele apontava não é afetado.`;
      break;
    case 'alias':
      w.q = { ...w.p };
      entry.text = 'Copia o **endereço**: dois ponteiros, um alvo (aliasing).';
      break;
    case 'write': {
      const o = deref(op.p);
      if (o) {
        put(o.name, op.v);
        entry.text = `Segue o endereço e escreve em \`${o.name}\` (indireção).`;
      }
      break;
    }
    case 'read': {
      const o = deref(op.p);
      if (o) {
        put('copy', o.value);
        entry.text = `Segue o endereço e lê \`${o.name}\`.`;
      }
      break;
    }
    case 'ref-write':
      put('hp', op.v);
      entry.text = '`ref` é outro nome de `hp`: escrever nela é escrever em `hp`.';
      break;
    case 'ref-assign':
      put('hp', w.objects.shield.value);
      entry.text = 'Uma referência não pode ser religada: isto copia o **valor** de `shield` para `hp`.';
      break;
    case 'open':
      w.objects.temp = { ...w.objects.temp, alive: true, value: 7, generation: w.objects.temp.generation + 1 };
      entry.changed.push('temp');
      entry.text = 'Um bloco abre e `temp` nasce.';
      break;
    case 'close':
      w.objects.temp = { ...w.objects.temp, alive: false };
      entry.text = 'O bloco fecha e `temp` termina. Ponteiros para ele não são avisados.';
      break;
  }
  w.log.push(entry);
}

/** Executa até o fim ou até o primeiro erro. */
export function replay(ops: Op[]): World {
  const w = initialWorld();
  for (let i = 0; i < ops.length && !w.error; i++) apply(w, ops[i], i);
  return w;
}
