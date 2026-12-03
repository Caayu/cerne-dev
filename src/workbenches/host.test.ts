import { describe, expect, it } from 'vitest';
import { capture, explainDone, formatValue, MIN_EXPLANATION, parseNumber, predict, sameAnswer, START, verify } from './investigation';
import { compare, parseObserved, unpredicted } from './observed';
import { sameRun, useWorkbench } from './store';
import type { Investigation } from './types';

const inv: Investigation<{ n: number }> = {
  id: 'x', title: 'x', hypothesis: 'x', task: 'x', explain: 'x', reference: 'x',
  question: { kind: 'number', tolerance: 0.5 },
  reached: (o) => o.n === 3,
  measure: (o) => Number(o.n) * 2,
  verify: { ask: 'x', question: { kind: 'choice', options: [{ id: 'a', label: 'a' }, { id: 'b', label: 'b' }] }, answer: () => 'b', why: 'x' },
};

describe('ciclo da investigação', () => {
  const text = 'x'.repeat(MIN_EXPLANATION);
  it('percorre as quatro etapas, na ordem', () => {
    let p = predict(START, 6.4);
    expect(p).toMatchObject({ stage: 'experiment', prediction: 6.4 });
    p = capture(p, inv, { n: 3 }, { n: 3 });
    expect(p).toMatchObject({ stage: 'explain', observed: { answer: 6, confirmed: true } });
    p = explainDone(p, text);
    expect(p.stage).toBe('verify');
    p = verify(p, inv, 'b');
    expect(p).toMatchObject({ stage: 'done', verification: { correct: true, attempts: 1 } });
  });
  it('não aceita pular etapas nem registrar sem o experimento', () => {
    expect(capture(START, inv, { n: 3 }, { n: 3 })).toBe(START);
    const p = predict(START, 1);
    expect(capture(p, inv, { n: 2 }, { n: 2 })).toBe(p);
    expect(predict(p, 99)).toBe(p);
    expect(verify(p, inv, 'b')).toBe(p);
    const observed = capture(p, inv, { n: 3 }, { n: 3 });
    expect(observed.observed!.confirmed).toBe(false);
    expect(explainDone(observed, 'ok')).toBe(observed);
    expect(explainDone(observed, ' '.repeat(99))).toBe(observed);
  });
  it('a observação registrada é um retrato', () => {
    const values = { n: 3 };
    const p = capture(predict(START, 1), inv, values, { n: 3 });
    values.n = 8;
    expect(p.observed!.values).toEqual({ n: 3 });
  });
  it('errar a verificação mantém a etapa e conta a tentativa', () => {
    const p = explainDone(capture(predict(START, 6), inv, { n: 3 }, { n: 3 }), text);
    const wrong = verify(p, inv, 'a');
    expect(wrong).toMatchObject({ stage: 'verify', verification: { correct: false, attempts: 1 } });
    expect(verify(wrong, inv, 'b')).toMatchObject({ stage: 'done', verification: { attempts: 2 } });
  });
  it('tolerância e números digitados', () => {
    expect([sameAnswer(inv.question, 6.5, 6), sameAnswer(inv.question, 6.51, 6)]).toEqual([true, false]);
    expect(sameAnswer({ kind: 'number' }, 0.1 + 0.2, 0.3)).toBe(true);
    expect(['1,5', '-2', '.5', ' 3 ', '1e3', '', '1,2,3', 'x'].map(parseNumber)).toEqual([1.5, -2, 0.5, 3, null, null, null, null]);
  });
  it('formata valores', () => {
    expect([formatValue(null), formatValue(true), formatValue('a'), formatValue(1234.5678, 'B')]).toEqual(['—', 'sim', 'a', '1.234,568 B']);
  });
});

describe('resultado observado', () => {
  it('lê só linhas chave = valor', () => {
    expect([...parseObserved('a = 1\nlixo\nmatriz [0][1] = 5\n2 = 3\nb c = x = y\n')]).toEqual([['a', '1'], ['b c', 'x = y']]);
  });
  it('compara números com tolerância e textos por igualdade', () => {
    const out = 'a = 1.0004\nb = sim\nc = \nextra = 9\n';
    const rows = compare([{ key: 'a', label: 'a', value: 1, tolerance: 0.001 }, { key: 'b', label: 'b', value: 'nao' }, { key: 'c', label: 'c', value: 0 }, { key: 'd', label: 'd', value: 1 }], out);
    expect(rows.map((r) => r.verdict)).toEqual(['equal', 'different', 'different', 'missing']);
    expect(unpredicted([{ key: 'a', label: 'a', value: 1 }], out).map(([k]) => k)).toEqual(['b', 'c', 'extra']);
  });
});

describe('estado dos Workbenches', () => {
  it('repetir uma execução substitui; mudar o compilador ou o alvo soma', () => {
    const run = { program: 'p', param: '1', modality: 'debugger' as const, stdout: '', exitCode: 0, compiler: 'gcc', target: 't', flags: '-O0', edited: false, at: 1 };
    const { addRun } = useWorkbench.getState();
    addRun(run);
    addRun({ ...run, at: 2 });
    addRun({ ...run, compiler: 'clang' });
    addRun({ ...run, param: '2' });
    const runs = useWorkbench.getState().runs;
    expect(runs).toHaveLength(3);
    expect(runs.filter((r) => sameRun(r, run)).map((r) => r.at)).toEqual([2]);
  });
  it('fixar e soltar a configuração A', () => {
    const { pin } = useWorkbench.getState();
    pin('x', { n: 1 });
    expect(useWorkbench.getState().pinned.x).toEqual({ n: 1 });
    pin('x', null);
    expect(useWorkbench.getState().pinned.x).toBeUndefined();
  });
});
