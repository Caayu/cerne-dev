/**
 * Posse: ponteiro cru, unique_ptr, shared_ptr e weak_ptr. O estado é o replay das operações.
 * Contadores como em std::shared_ptr: `strong` (donos) e `weak` (observadores). O objeto é destruído
 * quando strong chega a 0; o bloco de controle, quando os dois chegam a 0. Com make_shared o modelo
 * põe objeto e controle em uma alocação só, que é devolvida junto com o bloco de controle.
 */

export type UName = 'u1' | 'u2';
export type SName = 's1' | 's2' | 's3';
export type Op =
  | { t: 'raw-new' }
  | { t: 'raw-delete' }
  | { t: 'raw-null' }
  | { t: 'u-make'; to: UName }
  | { t: 'u-move'; from: UName; to: UName }
  | { t: 'u-copy' }
  | { t: 'u-reset'; on: UName }
  | { t: 's-make'; to: SName }
  | { t: 's-copy'; from: SName; to: SName }
  | { t: 's-move'; from: SName; to: SName }
  | { t: 's-reset'; on: SName }
  | { t: 'w-from'; from: SName }
  | { t: 'w-lock'; to: SName }
  | { t: 'w-reset' }
  | { t: 'link'; from: SName; to: SName; strong: boolean }
  | { t: 'scope-end' };

export interface Obj {
  id: number;
  type: 'Weapon' | 'Npc';
  alive: boolean;
  /** A memória já foi devolvida? Com weak_ptr, pode ser depois da destruição. */
  released: boolean;
  strong: number;
  weak: number;
  /** Só Npc: membro `std::shared_ptr<Npc> partner`. */
  partner: number | null;
  /** Só Npc: membro `std::weak_ptr<Npc> rival`. */
  rival: number | null;
  managed: 'raw' | 'unique' | 'shared';
}
export interface World {
  objects: Obj[];
  raw: number | null;
  u1: number | null;
  u2: number | null;
  s1: number | null;
  s2: number | null;
  s3: number | null;
  w: number | null;
  ended: boolean;
  error: { kind: 'compile' | 'ub'; text: string } | null;
  log: { code: string; text: string }[];
  destroyed: number;
}

const U: UName[] = ['u1', 'u2'];
const S: SName[] = ['s1', 's2', 's3'];
export const initialWorld = (): World => ({ objects: [], raw: null, u1: null, u2: null, s1: null, s2: null, s3: null, w: null, ended: false, error: null, log: [], destroyed: 0 });

export function toCode(op: Op): string {
  switch (op.t) {
    case 'raw-new':
      return 'raw = new Weapon;';
    case 'raw-delete':
      return 'delete raw;';
    case 'raw-null':
      return 'raw = nullptr;';
    case 'u-make':
      return `${op.to} = std::make_unique<Weapon>();`;
    case 'u-move':
      return `${op.to} = std::move(${op.from});`;
    case 'u-copy':
      return 'u2 = u1;';
    case 'u-reset':
      return `${op.on}.reset();`;
    case 's-make':
      return `${op.to} = std::make_shared<Npc>();`;
    case 's-copy':
      return `${op.to} = ${op.from};`;
    case 's-move':
      return `${op.to} = std::move(${op.from});`;
    case 's-reset':
      return `${op.on}.reset();`;
    case 'w-from':
      return `w = ${op.from};`;
    case 'w-lock':
      return `${op.to} = w.lock();`;
    case 'w-reset':
      return 'w.reset();';
    case 'link':
      return op.strong ? `${op.from}->partner = ${op.to};` : `${op.from}->rival = ${op.to};`;
    case 'scope-end':
      return '} // fim do escopo';
  }
}

export const get = (w: World, id: number | null): Obj | null => (id === null ? null : (w.objects.find((o) => o.id === id) ?? null));

function destroy(w: World, o: Obj): void {
  o.alive = false;
  w.destroyed++;
  // O destrutor destrói os membros: um shared_ptr membro solta a sua parte da posse.
  const rival = get(w, o.rival);
  const partner = get(w, o.partner);
  o.rival = null;
  o.partner = null;
  if (rival) dropWeak(rival);
  if (partner) dropStrong(w, partner);
  if (o.managed !== 'shared') o.released = true;
  else if (o.weak === 0) o.released = true;
}
function dropStrong(w: World, o: Obj): void {
  o.strong--;
  if (o.strong === 0) destroy(w, o);
}
function dropWeak(o: Obj): void {
  o.weak--;
  if (o.weak === 0 && !o.alive) o.released = true;
}
function setShared(w: World, name: SName, id: number | null): void {
  const old = get(w, w[name]);
  // A ordem importa: a posse nova é tomada antes de a antiga ser solta (autoatribuição é segura).
  if (id !== null) get(w, id)!.strong++;
  w[name] = id;
  if (old) dropStrong(w, old);
}
function setUnique(w: World, name: UName, id: number | null): void {
  const old = get(w, w[name]);
  w[name] = id;
  if (old && old.id !== id) destroy(w, old);
}
function setWeak(w: World, id: number | null): void {
  const old = get(w, w.w);
  if (id !== null) get(w, id)!.weak++;
  w.w = id;
  if (old) dropWeak(old);
}
function create(w: World, type: Obj['type'], managed: Obj['managed']): Obj {
  const o: Obj = { id: w.objects.length + 1, type, alive: true, released: false, strong: 0, weak: 0, partner: null, rival: null, managed };
  w.objects.push(o);
  return o;
}

function apply(w: World, op: Op): void {
  let text = '';
  const ub = (t: string) => {
    w.error = { kind: 'ub', text: t };
  };
  switch (op.t) {
    case 'raw-new': {
      const lost = get(w, w.raw);
      w.raw = create(w, 'Weapon', 'raw').id;
      text = lost?.alive ? `#${lost.id} ficou sem ninguém que conheça seu endereço: vazou.` : 'Quem chamar `delete` é responsabilidade de quem escreve o código; o tipo `Weapon*` não diz.';
      break;
    }
    case 'raw-delete': {
      const o = get(w, w.raw);
      if (w.raw === null) text = '`delete` em ponteiro nulo não faz nada.';
      else if (!o!.alive) ub('`raw` já foi liberado: **double free**, comportamento indefinido. O modelo para aqui.');
      else {
        destroy(w, o!);
        text = `#${o!.id} foi destruído. \`raw\` continua guardando o endereço antigo (dangling).`;
      }
      break;
    }
    case 'raw-null': {
      const o = get(w, w.raw);
      w.raw = null;
      text = o?.alive ? `O objeto #${o.id} continua vivo e ninguém mais sabe onde: vazou. Zerar um ponteiro não libera nada.` : '`raw` não aponta para nada.';
      break;
    }
    case 'u-make': {
      const o = create(w, 'Weapon', 'unique');
      setUnique(w, op.to, o.id);
      text = `\`${op.to}\` é o único dono de #${o.id}.`;
      break;
    }
    case 'u-move': {
      const id = w[op.from];
      if (op.from === op.to) break;
      w[op.from] = null;
      setUnique(w, op.to, id);
      text = id === null ? `\`${op.from}\` já estava vazio: \`${op.to}\` também fica.` : `A posse de #${id} mudou de mão. \`${op.from}\` ficou vazio; o objeto não saiu do lugar.`;
      break;
    }
    case 'u-copy':
      w.error = { kind: 'compile', text: 'Não compila: a cópia de `std::unique_ptr` é proibida (`= delete`). Dois donos fariam dois `delete`. O programa para aqui; desfaça a operação.' };
      break;
    case 'u-reset': {
      const id = w[op.on];
      setUnique(w, op.on, null);
      text = id === null ? 'Já estava vazio.' : `#${id} foi destruído: perdeu o único dono.`;
      break;
    }
    case 's-make': {
      const o = create(w, 'Npc', 'shared');
      setShared(w, op.to, o.id);
      text = `#${o.id} nasce com um dono. Objeto e bloco de controle em uma alocação só.`;
      break;
    }
    case 's-copy': {
      const id = w[op.from];
      setShared(w, op.to, id);
      text = id === null ? `\`${op.from}\` está vazio: \`${op.to}\` também fica.` : `Mais um dono de #${id}: strong = ${get(w, id)!.strong}.`;
      break;
    }
    case 's-move': {
      if (op.from === op.to) break;
      const id = w[op.from];
      const old = get(w, w[op.to]);
      w[op.to] = id;
      w[op.from] = null;
      if (old) dropStrong(w, old);
      text = id === null ? `\`${op.from}\` já estava vazio.` : `Posse transferida: o contador de #${id} não mudou (strong = ${get(w, id)!.strong}).`;
      break;
    }
    case 's-reset': {
      const o = get(w, w[op.on]);
      setShared(w, op.on, null);
      text = !o ? 'Já estava vazio.' : o.alive ? `Um dono a menos: strong de #${o.id} = ${o.strong}.` : `#${o.id} foi destruído: o último dono saiu.${o.released ? '' : ' A memória continua reservada enquanto houver weak_ptr.'}`;
      break;
    }
    case 'w-from': {
      const id = w[op.from];
      setWeak(w, id);
      text = id === null ? `\`${op.from}\` está vazio: \`w\` também.` : `\`w\` observa #${id} sem ser dono: strong continua ${get(w, id)!.strong}.`;
      break;
    }
    case 'w-lock': {
      const o = get(w, w.w);
      if (o?.alive) {
        setShared(w, op.to, o.id);
        text = `#${o.id} ainda vive: \`lock()\` devolveu um dono novo (strong = ${o.strong}).`;
      } else {
        setShared(w, op.to, null);
        text = 'Não há objeto vivo: `lock()` devolve um `shared_ptr` vazio. É seguro perguntar.';
      }
      break;
    }
    case 'w-reset': {
      setWeak(w, null);
      text = '`w` deixou de observar.';
      break;
    }
    case 'link': {
      const a = get(w, w[op.from]);
      const b = get(w, w[op.to]);
      if (!a) {
        ub(`\`${op.from}\` está vazio: usar \`->\` nele é comportamento indefinido.`);
        break;
      }
      const member = op.strong ? 'partner' : 'rival';
      const old = get(w, a[member]);
      if (b) b[op.strong ? 'strong' : 'weak']++;
      a[member] = b?.id ?? null;
      if (old && op.strong) dropStrong(w, old);
      else if (old) dropWeak(old);
      text = !b ? 'O membro ficou vazio.' : op.strong ? `#${a.id} virou **dono** de #${b.id} (membro \`shared_ptr\`).` : `#${a.id} **observa** #${b.id} (membro \`weak_ptr\`): strong não muda.`;
      break;
    }
    case 'scope-end': {
      // Destruição na ordem inversa da declaração: raw, u1, u2, s1, s2, s3, w.
      setWeak(w, null);
      for (const n of [...S].reverse()) setShared(w, n, null);
      for (const n of [...U].reverse()) setUnique(w, n, null);
      w.raw = null;
      w.ended = true;
      const left = w.objects.filter((o) => o.alive).length;
      text = left ? `Os ponteiros foram destruídos, mas ${left} objeto(s) continuam vivos sem dono alcançável: **vazamento**.` : 'Tudo foi destruído na saída do escopo.';
      break;
    }
  }
  w.log.push({ code: toCode(op), text });
}

export function replay(ops: Op[]): World {
  const w = initialWorld();
  for (const op of ops) {
    if (w.error || w.ended) break;
    apply(w, op);
  }
  return w;
}

/** Objetos vivos que nenhuma variável alcança, direta ou indiretamente por membros donos. */
export function leaked(w: World): Obj[] {
  const reach = new Set<number>();
  const visit = (id: number | null) => {
    const o = get(w, id);
    if (!o?.alive || reach.has(o.id)) return;
    reach.add(o.id);
    visit(o.partner);
  };
  [w.raw, w.u1, w.u2, w.s1, w.s2, w.s3].forEach(visit);
  return w.objects.filter((o) => o.alive && !reach.has(o.id));
}

/** Confere os contadores contra quem de fato aponta. */
export function violations(w: World): string[] {
  const out: string[] = [];
  for (const o of w.objects) {
    const strong = S.filter((n) => w[n] === o.id).length + w.objects.filter((x) => x.alive && x.partner === o.id).length;
    const weak = (w.w === o.id ? 1 : 0) + w.objects.filter((x) => x.alive && x.rival === o.id).length;
    if (o.managed === 'shared') {
      if (o.strong !== strong) out.push(`#${o.id}: strong ${o.strong}, donos reais ${strong}`);
      if (o.weak !== weak) out.push(`#${o.id}: weak ${o.weak}, observadores reais ${weak}`);
      if (o.alive !== o.strong > 0) out.push(`#${o.id}: vivo=${o.alive} com strong ${o.strong}`);
      if (o.released !== (!o.alive && o.weak === 0)) out.push(`#${o.id}: released=${o.released}`);
    }
    if (o.managed === 'unique') {
      const owners = U.filter((n) => w[n] === o.id).length;
      if (o.alive && owners !== 1) out.push(`#${o.id}: ${owners} donos unique`);
      if (!o.alive && owners !== 0) out.push(`#${o.id}: dono de objeto destruído`);
    }
  }
  if (w.destroyed !== w.objects.filter((o) => !o.alive).length) out.push('contagem de destruições');
  return out;
}
