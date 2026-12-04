import { beforeAll, describe, expect, it } from 'vitest';
import { getDebugDemo } from '@/content/debugDemos';
import { lessons } from '@/content/lessons';
import { DEBUG_PROTOCOL } from '@/debug/contract';
import { parseLaunch } from '@/debug/validate';
import { labs } from '@/labs/registry';
import { DEFAULT_BUILD, DEFAULT_LIMITS } from '@/runtime/contract';
import { createManifest, parseManifest } from '@/runtime/manifest';
import { allEntries, experimentPath, findEntry, workbenches } from './catalog';
import { exploration as orders } from './concurrency/interleaving/model';
import { preset as isaPreset } from './cpu/isa/model';
import { MEMBERS } from './memory/aos-soa/model';
import { PRESETS as LAYOUTS } from './memory/layout/model';
import { breakpointLine, dataModelOf, expectationsFor, getProgram, labPrograms, programPath, programSubject } from './programs';
import type { Answer, Experiment, Investigation } from './types';

/**
 * Contrato dos Workbenches: todo experimento publicado tem tudo o que promete, e toda investigação pode ser
 * concluída por um estado que os controles alcançam (com a resposta que o modelo dá nesse estado).
 */
const all = new Map<string, Experiment<any>>();
beforeAll(async () => {
  for (const { entry } of allEntries()) all.set(entry.id, (await entry.load()).default.experiment);
});
const ids = allEntries().map(({ entry }) => entry.id);
const produced = new Set(lessons.filter((l) => l.sections.length > 0).map((l) => l.id));

type Solution = { state: (s: any, x: Experiment<any>) => any; answer: Answer };
const patch = (p: object, answer: Answer): Solution => ({ state: (s) => ({ ...s, ...p }), answer });
/** Avança o passo até a condição valer. */
const until = (answer: Answer, key = 'step', limit = 400): Solution => ({
  state: (s, x) => {
    const inv = current!;
    for (let step = 0; step < limit; step++) {
      const at = { ...s, [key]: step };
      if (inv.reached(x.observe(at), at)) return at;
    }
    return s;
  },
  answer,
});
/** Tenta cada alternativa até a investigação aceitar. */
const search = (options: object[], answer: Answer): Solution => ({ state: (s, x) => options.map((o) => ({ ...s, ...o })).find((at) => current!.reached(x.observe(at), at)) ?? s, answer });
let current: Investigation<any> | null = null;
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const npc = LAYOUTS.find((p) => p.id === 'npc')!.fields;
const rank: Record<string, number> = { int64: 8, double: 8, pointer: 8, long: 8, int32: 4, float: 4, vec3f: 4, int16: 2, char: 1, bool: 1 };
const loadIsa = (id: string) => ({ preset: id, source: isaPreset(id).text });
const v = (x: number, y: number) => ({ x, y, w: 1, attr: 0 });
const UNROLLED = 'li r1, 0\nli r2, 32\nli r3, 0\nlaco: ld r4, [r1]\nld r6, [r1+4]\nadd r3, r3, r4\nadd r3, r3, r6\naddi r1, r1, 8\nblt r1, r2, laco\nli r5, 64\nst r3, [r5]\nhalt';
const REORDERED = 'li r1, 0\nld r2, [r1]\nld r3, [r1+4]\nld r5, [r1+8]\nadd r4, r2, r3\nst r4, [r1+64]\nadd r6, r2, r5\nst r6, [r1+68]\nhalt';
const worst = (c: Parameters<typeof orders>[0], pick: (vars: Record<string, number>) => number) => [...orders(c).outcomes].sort((a, b) => pick(a.vars) - pick(b.vars))[0].example;

const SOLUTIONS: Record<string, Solution | (() => Solution)> = {
  'pilha/pico': until(96),
  'pilha/recursao': until(8),
  'pilha/chamadas-vs-profundidade': until(6),
  'pilha/local-devolvido': until('ub'),
  'ponteiros/copia-ou-endereco': patch({ ops: [{ t: 'copy-hp' }, { t: 'point', p: 'p', to: 'hp' }, { t: 'write', p: 'p', v: 55 }] }, 100),
  'ponteiros/religar-referencia': patch({ ops: [{ t: 'ref-assign' }, { t: 'ref-write', v: 1 }] }, 40),
  'ponteiros/mesmo-lugar': patch({ ops: [{ t: 'open' }, { t: 'point', p: 'p', to: 'temp' }, { t: 'close' }, { t: 'open' }] }, 'nao'),
  'heap/custo-interno': patch({ ops: Array.from({ length: 8 }, () => ({ t: 'alloc', size: 24 })) }, 384),
  'heap/recusa-com-sobra': { state: (s) => ({ ...s, ops: [...s.ops, { t: 'free', id: 1 }, { t: 'free', id: 3 }, { t: 'alloc', size: 200 }] }), answer: 'nao' },
  'heap/best-fit': search(range(1, 200).map((seed) => ({ seed })), 'nem-sempre'),
  'ownership/mover-compartilhado': patch({ ops: [{ t: 's-make', to: 's1' }, { t: 's-copy', from: 's1', to: 's2' }, { t: 's-move', from: 's2', to: 's3' }] }, 2),
  'ownership/ciclo': { state: (s) => ({ ...s, ops: [...s.ops, { t: 'link', from: 's1', to: 's2', strong: true }, { t: 'link', from: 's2', to: 's1', strong: true }, { t: 'scope-end' }] }), answer: 0 },
  'ownership/weak-memoria': patch({ ops: [{ t: 's-make', to: 's1' }, { t: 'w-from', from: 's1' }, { t: 's-reset', on: 's1' }] }, 'retida'),
  'ownership/raw-contra-raii': patch({ ops: [{ t: 'raw-new' }, { t: 'raw-null' }, { t: 'scope-end' }] }, 1),
  'layout/sizeof-npc': patch({ fields: npc }, 48),
  'layout/reordenar': patch({ fields: [...npc].sort((a, b) => rank[b.type] - rank[a.type]) }, 40),
  'layout/mudar-abi': patch({ abi: 'llp64' }, 16),
  'aos-soa/um-campo': patch({ layout: 'soa' }, 4),
  'aos-soa/contraexemplo': search(range(1, 64).map((count) => ({ pattern: 'one', used: MEMBERS.map((m) => m.name), count })), 'nao'),
  'aos-soa/hibrido': patch({ layout: 'aosoa', block: 8 }, 8),
  'cache/passo': patch({ trace: 'stride', stride: 16 }, 100),
  'cache/conflito': patch({ ways: 2, sets: 4 }, 2),
  'cache/politica': search([...range(1, 40).map((seed) => ({ policy: 'random', seed })), { policy: 'fifo' }], 'sim'),
  'localidade/colunas': patch({ n: 16 }, 12.5),
  'localidade/potencia': patch({ n: 48 }, 'menor'),
  'localidade/blocagem': search([4, 8, 16, 32].map((block) => ({ block })), 'sim'),
  'instrucoes/acumulador': patch(loadIsa('memoria'), 24),
  'instrucoes/desenrolar': patch({ source: UNROLLED }, 'sim'),
  'instrucoes/desvio': patch(loadIsa('maximo-sem-desvio'), 'desvio'),
  'pipeline/load-use': patch({ forwarding: true }, 2),
  'pipeline/reordenar': patch({ source: REORDERED }, 'sim'),
  'pipeline/desvios': patch(loadIsa('registrador'), 14),
  'simd/resto': patch({ n: 19 }, 7),
  'simd/sobreposto': patch({ tail: 'overlap' }, 'errado'),
  'simd/organizacao': patch({ layout: 'aos', n: 16 }, 20),
  'escalonamento/um-nucleo': patch({ quantum: 2 }, 24),
  'escalonamento/espera': patch({ cores: 4 }, 8),
  'escalonamento/troca': search(range(1, 12).map((quantum) => ({ quantum })), 'antes'),
  'interleaving/minimo': () => patch({ schedule: worst({ scenario: 'counter', protection: 'none', threads: 2, times: 2 }, (x) => x.kills) }, 2),
  'interleaving/atomico': () => patch({ protection: 'atomic', schedule: worst({ scenario: 'counter', protection: 'atomic', threads: 2, times: 1 }, (x) => x.kills) }, 'sim'),
  'interleaving/ouro': () => patch({ schedule: worst({ scenario: 'gold', protection: 'atomic', threads: 2, times: 1 }, (x) => x.gold) }, 'sim'),
  'deadlock/provocar': patch({ schedule: [0, 1] }, 2),
  'deadlock/ordem': patch({ strategy: 'ordered', schedule: [0, 0, 0, 0, 0, 1, 1, 1, 1, 1] }, 0),
  'deadlock/preco': patch({ strategy: 'single', schedule: [0, 0] }, 1),
  'jobs/limite': search(range(1, 8).map((workers) => ({ workers })), 3),
  'jobs/fila': search([{ queue: 'lifo' }, { queue: 'critical' }], 10),
  'jobs/anomalia': patch({ workers: 4 }, 'nao'),
  'memory-order/publicar': patch({ mode: 'relaxed', data: 'relaxed' }, 'permitido'),
  'memory-order/indefinido': patch({ mode: 'relaxed', data: 'plain' }, 'indefinido'),
  'memory-order/olhar': patch({ mode: 'relacq' }, 'permitido'),
  'transformacoes/ordem': patch({ order: 'RTS' }, -5),
  'transformacoes/divisao': patch({ position: [0, 0, -9] }, 8),
  'transformacoes/atras': patch({ position: [0, 0, 8] }, 'sim'),
  'rasterizacao/aresta': patch({ rule: 'inclusive' }, 17),
  'rasterizacao/fino': patch({ vertices: [v(3, 6.6), v(29, 6.7), v(29, 6.9), v(16, 19)] }, 'nao'),
  'rasterizacao/perspectiva': search(range(4, 18).map((py) => ({ py })), 'menor'),
  'profundidade/ordem': patch({ order: [2, 1, 0] }, 'trabalho'),
  'profundidade/metade': patch({ near: 0.1 }, 0.2),
  'profundidade/z-fighting': patch({ near: 0.5 }, 'near'),
  'texturas/memoria': patch({ size: 1024, mips: 'linear' }, 33.3),
  'texturas/distancia': patch({ filter: 'bilinear' }, 'nao'),
  'texturas/sem-efeito': patch({ size: 16, repeat: 0.05, height: 0.25 }, 'nao'),
  'iluminacao/cosseno': patch({ azimuth: 60 }, 0.4),
  'iluminacao/brilho': patch({ model: 'blinn' }, 'blinn'),
  'iluminacao/normais': patch({ stretch: 2 }, 'nao'),
  'frame-budget/gargalo': patch({ game: 4 }, 0),
  'frame-budget/escala': patch({ scale: 0.7 }, 11.23),
  'frame-budget/vsync': patch({ scale: 0.95 }, 30),
};

describe('catálogo', () => {
  it('quatro Workbenches, 22 experimentos e ids únicos', () => {
    expect(workbenches.map((w) => w.id)).toEqual(['memoria', 'cpu', 'concorrencia', 'rendering']);
    expect(ids).toHaveLength(22);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('caminhos e busca', () => {
    expect(experimentPath('cpu', 'cache')).toBe('/workbenches/cpu/cache');
    expect(findEntry('cache')!.bench.id).toBe('cpu');
    expect(findEntry('nada')).toBeUndefined();
  });
});

describe.each(ids)('experimento %s', (id) => {
  const x = () => all.get(id)!;
  it('a definição corresponde ao catálogo', () => {
    const { bench, entry } = findEntry(id)!;
    expect([x().id, x().workbench, x().title]).toEqual([entry.id, bench.id, entry.title]);
    expect(entry.summary.length).toBeGreaterThan(20);
  });
  it('declara objetivo, modelo, termos, parâmetros, ações, limites e critérios', () => {
    const e = x();
    expect(e.objective.length).toBeGreaterThan(40);
    expect(e.model.length).toBeGreaterThan(80);
    expect(e.parameters.length).toBeGreaterThanOrEqual(1);
    expect(e.actions.length).toBeGreaterThanOrEqual(2);
    expect(e.terms.length).toBeGreaterThanOrEqual(3);
    expect(e.limitations.length).toBeGreaterThanOrEqual(2);
    expect(e.criteria.length).toBeGreaterThanOrEqual(2);
    expect(e.investigations.length).toBeGreaterThanOrEqual(3);
    expect(new Set(e.terms.map((t) => t.term)).size).toBe(e.terms.length);
  });
  it('os pré-requisitos são aulas produzidas; laboratórios, programas e demonstrações existem', () => {
    const e = x();
    expect(e.prerequisites.length).toBeGreaterThan(0);
    e.prerequisites.forEach((p) => expect(produced.has(p.lessonId), p.lessonId).toBe(true));
    e.relatedLabs.forEach((l) => expect(labs.some((lab) => lab.id === l), l).toBe(true));
    e.real.forEach((r) => expect(r.kind === 'program' ? getProgram(r.program) : getDebugDemo(r.demo), JSON.stringify(r)).toBeDefined());
    // Sem equivalente real, o experimento diz por quê.
    if (!e.real.length) expect(e.realNote).toBeTruthy();
  });
  it('mede exatamente o que anuncia', () => {
    const e = x();
    const measured = e.observe(e.initial);
    const keys = e.observables.map((o) => o.key);
    expect(new Set(keys).size).toBe(keys.length);
    // Pode haver medidas internas, usadas só pelas investigações; nenhuma anunciada pode faltar.
    expect(keys.filter((k) => !(k in measured))).toEqual([]);
    for (const value of Object.values(measured)) expect(typeof value === 'number' ? Number.isFinite(value) : true).toBe(true);
  });
  it('é determinístico, serializável e não altera o estado que recebe', () => {
    const e = x();
    const before = JSON.stringify(e.initial);
    const first = e.observe(e.initial);
    expect(e.observe(JSON.parse(before))).toEqual(first);
    expect(JSON.stringify(e.initial)).toBe(before);
  });
  it('o programa real aceita o estado inicial', () => {
    const e = x();
    for (const r of e.real) if (r.kind === 'program') expect(getProgram(r.program)!.build(r.param ? r.param(e.initial) : getProgram(r.program)!.defaultParam), r.program).not.toBeNull();
  });
  it('investigações: bem formadas, não resolvidas na partida e alcançáveis', () => {
    const e = x();
    expect(new Set(e.investigations.map((i) => i.id)).size).toBe(e.investigations.length);
    for (const inv of e.investigations) {
      current = inv;
      const name = `${id}/${inv.id}`;
      expect([inv.hypothesis, inv.task, inv.explain, inv.reference, inv.verify.ask, inv.verify.why].every((t) => t.length > 15), name).toBe(true);
      expect(inv.verify.ask).not.toBe(inv.hypothesis);
      for (const q of [inv.question, inv.verify.question])
        if (q.kind === 'choice') {
          expect(q.options.length, name).toBeGreaterThanOrEqual(2);
          expect(new Set(q.options.map((o) => o.id)).size).toBe(q.options.length);
        }
      const valid = (q: Investigation['question'], a: Answer) => (q.kind === 'choice' ? q.options.some((o) => o.id === a) : typeof a === 'number' && Number.isFinite(a));
      expect(valid(inv.verify.question, inv.verify.answer()), `${name}: verificação`).toBe(true);
      // A tolerância existe para arredondar, não para aceitar qualquer número.
      if (inv.question.kind === 'number') expect(inv.question.tolerance ?? 0, name).toBeLessThanOrEqual(1);

      const start = { ...e.initial, ...inv.setup };
      const given = SOLUTIONS[name];
      expect(given, `${name} sem solução de teste`).toBeDefined();
      const solution = typeof given === 'function' ? given() : given;
      const s = solution.state(start, e);
      const o = e.observe(s);
      expect(inv.reached(o, s), `${name}: a solução não chega lá`).toBe(true);
      const answer = inv.measure(o, s);
      expect(valid(inv.question, answer), `${name}: mediu ${answer}`).toBe(true);
      expect(typeof answer === 'number' ? Math.abs(answer - (solution.answer as number)) < 1e-6 : answer === solution.answer, `${name}: ${answer}`).toBe(true);
      // Nem o estado inicial nem o de partida já mostram o resultado que o aluno vai prever.
      for (const early of [start, e.initial]) expect(inv.reached(e.observe(early), early), `${name} já realizada`).toBe(false);
    }
    current = null;
  });
});

it('toda solução de teste pertence a uma investigação que existe', () => {
  const names = [...all].flatMap(([id, e]) => e.investigations.map((i) => `${id}/${i.id}`));
  expect(Object.keys(SOLUTIONS).sort()).toEqual(names.sort());
});
it('nenhum enunciado se repete entre investigações', () => {
  const texts = [...all.values()].flatMap((e) => e.investigations.flatMap((i) => [i.hypothesis, i.verify.ask, i.reference, i.explain]));
  expect(new Set(texts).size).toBe(texts.length);
});

describe.each(labPrograms.map((p) => [p.id, p] as const))('programa %s', (_id, program) => {
  const source = program.build(program.defaultParam)!;
  it('pertence a um experimento que aponta para ele', () => {
    expect(findEntry(program.experiment)).toBeDefined();
    expect(all.get(program.experiment)!.real.some((r) => r.kind === 'program' && r.program === program.id)).toBe(true);
  });
  it('é aceito pelo Debugger e pelo Cerne Runtime existentes', () => {
    const breakpoints = source.breakpoints.map((b) => ({ file: b.file, line: breakpointLine(source, b) }));
    const launch = { protocol: DEBUG_PROTOCOL, subject: programSubject(program), files: source.files, toolchain: 'gcc' as const, optimization: 'O0' as const, stdin: '', breakpoints };
    expect(parseLaunch(launch)).toEqual(launch);
    const manifest = createManifest(programSubject(program), { files: source.files, build: DEFAULT_BUILD, cases: [{ label: 'Execução', stdin: '' }], limits: DEFAULT_LIMITS });
    expect(parseManifest(JSON.stringify(manifest))).toEqual(manifest);
  });
  it('tem breakpoints únicos com motivo, observações e perguntas', () => {
    expect(source.breakpoints.length).toBeGreaterThanOrEqual(2);
    expect(new Set(source.breakpoints.map((b) => breakpointLine(source, b))).size).toBe(source.breakpoints.length);
    expect(program.observe.length).toBeGreaterThanOrEqual(2);
    expect(program.questions.length).toBeGreaterThanOrEqual(2);
    expect(new Set(source.expected.map((e) => e.key)).size).toBe(source.expected.length);
  });
  it('comentários específicos, sem repetição nem rótulo genérico', () => {
    const comments = source.files.flatMap((f) => f.content.split('\n')).flatMap((l) => (/^\s*\/\/ /.test(l) ? [l.trim()] : []));
    expect(new Set(comments).size).toBe(comments.length);
    comments.forEach((c) => expect(c).not.toMatch(/\bTODO\b|FIXME|seu código/));
  });
  it('recusa parâmetros inválidos em vez de gerar código com eles', () => {
    for (const bad of ['\n', '1;system("ls")', '-999999', 'x"', '../..', '9'.repeat(40)]) expect(program.build(bad), bad).toBeNull();
  });
  it('o endereço leva de volta ao mesmo programa', () => {
    expect(programPath(program.id, program.defaultParam, program.defaultParam)).toBe(`/debugger/lab/${program.id}`);
    const url = new URL(programPath(program.id, 'a,b c', program.defaultParam, 'cache'), 'http://x');
    expect([url.searchParams.get('p'), url.searchParams.get('de')]).toEqual(['a,b c', 'cache']);
  });
});

describe('previsão por plataforma', () => {
  it('o modelo de dados vem do alvo: LLP64 só no Windows', () => {
    expect(['win32 x64', 'Windows x64', 'msvc 19.52'].map(dataModelOf)).toEqual(['llp64', 'llp64', 'llp64']);
    expect(['linux x86_64', 'darwin arm64', 'x86-64 Linux', 'aarch64-unknown-linux-gnu'].map(dataModelOf)).toEqual(['lp64', 'lp64', 'lp64', 'lp64']);
  });
  it('layout com `long`: 8 bytes em LP64, 4 no Windows x64', () => {
    const program = getProgram('layout')!;
    const source = program.build('int32:a,long:b,int32:c')!;
    const offsets = (target: string) => expectationsFor(source, target).filter((e) => e.key.startsWith('offset') || e.key === 'sizeof').map((e) => `${e.key}=${e.value}`);
    expect(offsets('darwin arm64')).toEqual(['sizeof=24', 'offset a=0', 'offset b=8', 'offset c=16']);
    expect(offsets('win32 x64')).toEqual(['sizeof=12', 'offset a=0', 'offset b=4', 'offset c=8']);
    // Sem alvo conhecido, vale a previsão padrão (LP64).
    expect(source.expected).toEqual(expectationsFor(source, 'linux x86_64'));
  });
  it('programas sem dependência de ABI usam a mesma previsão em qualquer alvo', () => {
    for (const p of labPrograms.filter((x) => x.id !== 'layout')) {
      const source = p.build(p.defaultParam)!;
      expect(expectationsFor(source, 'win32 x64')).toEqual(source.expected);
    }
  });
});
