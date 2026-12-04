import { describe, expect, it } from 'vitest';
import { findEntry } from '../../workbenches/catalog';
import { BENCH_LIMITS } from '../contract';
import { parseRequestDocument, requestDocument } from '../validate';
import { experiments, getExperiment, labs, subjectId } from './index';
import { buildOf, configFor, initialChoices, MINE, pointsFor, sharedFiles, starterFiles, threadSweep, variantFiles } from './request';
import { LABS } from './types';

const at = { modality: 'native', toolchain: 'clang', maxThreads: 10 } as const;
const cases = experiments.map((e) => [e.id, e] as const);

describe('catálogo', () => {
  it('quatro laboratórios, ids únicos, cada um no seu lugar', () => {
    expect(labs.map((l) => l.id)).toEqual([...LABS]);
    expect(new Set(experiments.map((e) => e.id)).size).toBe(experiments.length);
    for (const l of labs) for (const e of l.experiments) expect(e.lab).toBe(l.id);
    expect(getExperiment('inexistente')).toBeUndefined();
  });
  it('cobre o que cada laboratório promete', () => {
    const has = (...ids: string[]) => ids.filter((id) => !getExperiment(id));
    expect(has('controle-aa', 'livre', 'percurso', 'stride', 'linhas-colunas', 'aos-soa', 'selecao-atributos', 'padding', 'alocacao', 'vector-crescimento', 'banda')).toEqual([]);
    expect(has('escala', 'balanceamento', 'contencao', 'false-sharing', 'granularidade', 'despacho', 'particionamento')).toEqual([]);
    expect(has('niveis', 'inlining', 'constantes', 'eliminacao', 'desenrolar', 'autovetorizacao', 'simd', 'abstracoes', 'funcoes-pequenas')).toEqual([]);
  });
});

describe.each(cases)('%s', (_id, e) => {
  it('está completo e coerente', () => {
    expect(e.variants.length).toBeGreaterThanOrEqual(2);
    expect(new Set(e.variants.map((v) => v.id)).size).toBe(e.variants.length);
    expect(e.variants.some((v) => v.id === MINE)).toBe(false);
    expect(e.variants.some((v) => v.id === e.baseline)).toBe(true);
    for (const id of e.initial ?? []) expect(e.variants.some((v) => v.id === id)).toBe(true);
    expect(e.problem.join('').length).toBeGreaterThan(80);
    expect(e.region.length).toBeGreaterThan(15);
    expect(e.limits.length).toBeGreaterThanOrEqual(1);
    expect(e.predict.options.length).toBeGreaterThanOrEqual(3);
    expect(e.analyze.length).toBeGreaterThanOrEqual(2);
    expect(e.discussion.length).toBeGreaterThanOrEqual(1);
    expect(e.n.options.some((o) => o.value === e.defaults.n)).toBe(true);
    if (e.arg) expect(e.arg.options.some((o) => o.value === (e.defaults.arg ?? 0))).toBe(true);
    for (const s of e.sweeps) expect(s === 'n' || (s === 'arg' && e.arg) || (s === 'threads' && e.threads)).toBeTruthy();
    for (const m of e.models ?? []) expect(findEntry(m.id), `modelo ${m.id}`).toBeDefined();
  });
  it('gera pedidos que o serviço aceita, no padrão e em toda varredura', () => {
    const choices = { ...initialChoices(e, at), variants: [...e.variants.map((v) => v.id), MINE] };
    for (const axis of [null, ...e.sweeps]) {
      const config = configFor(e, { ...choices, axis }, { maxThreads: 10, fastCores: 4, mine: starterFiles(e) });
      expect(config.subject.id).toBe(subjectId(e));
      expect(parseRequestDocument(JSON.stringify(requestDocument(config)))).toEqual(config);
      expect(config.points.length).toBeGreaterThan(axis ? 1 : 0);
      expect(config.variants.length).toBeLessThanOrEqual(BENCH_LIMITS.variants);
    }
  });
  it('todas as variantes implementam o mesmo contrato, sem caminhos, I/O nem recursos de um compilador só', () => {
    for (const id of [...e.variants.map((v) => v.id)]) {
      const files = variantFiles(e, id);
      const code = files.map((f) => f.content).join('\n');
      expect(files.at(-1)!.path).toBe('variant.cpp');
      expect(files.at(-1)!.content).toMatch(/void kernel\(World&/);
      expect(code).not.toMatch(/std::cout|printf|fopen|ifstream|system\(|rand\(\)|random_device|system_clock|__asm__?\b/);
      // Desligar o otimizador por trecho compara outra coisa.
      expect(code).not.toMatch(/optnone|#pragma\s+(?:clang|GCC)\s+optimize/);
    }
    const world = sharedFiles(e).find((f) => f.path === 'world.hpp')!.content;
    expect(world).toMatch(/check\(/);
    expect(world).toMatch(/expect\(/);
  });
  it('não revela no enunciado o que só a medição mostra', () => {
    const before = [...e.problem, e.summary, e.task, e.predict.ask, ...e.variants.map((v) => v.summary)].join('\n');
    expect(before).not.toMatch(/\d+(?:[,.]\d+)?\s*(?:×|x|vezes) mais (?:rápid|lent)/i);
  });
});

describe('escolhas', () => {
  it('threads: só o que cabe, com a fronteira dos núcleos rápidos', () => {
    expect(threadSweep(10, 4)).toEqual([1, 2, 4, 8, 10]);
    expect(threadSweep(4, null)).toEqual([1, 2, 4]);
    expect(threadSweep(16, null)).toEqual([1, 2, 4, 8, 16]);
    expect(threadSweep(1, null)).toEqual([1]);
  });
  it('um experimento sem threads nunca pede mais de uma', () => {
    const e = experiments.find((x) => !x.threads)!;
    expect(pointsFor(e, { n: 1, threads: 8, arg: 0, axis: null }, 8, null)[0].threads).toBe(1);
  });
  it('a variante pode fixar o próprio build, e a escolha explícita vence', () => {
    const e = getExperiment('niveis')!;
    expect(buildOf(e, 'o0', { builds: {}, optimization: 'O2' }).optimization).toBe('O0');
    expect(buildOf(e, 'o0', { builds: { o0: { optimization: 'O1' } }, optimization: 'O2' }).optimization).toBe('O1');
  });
});
