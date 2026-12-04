import { describe, expect, it } from 'vitest';
import { BENCH_LIMITS, BENCH_PROTOCOL, trustText } from './contract';
import { HARNESS_FILES, harnessInput, parseHarness, parseProbe } from './harness';
import { testConfig, testResult, testVariant } from './fixtures';
import { checkResult, parseRequest, parseRequestDocument, parseResult, requestDocument, serializeResult } from './validate';

const request = (more = {}) => ({ protocol: BENCH_PROTOCOL, trust: null, ...testConfig(), ...more });

describe('pedido', () => {
  it('aceita o que o contrato enumera e devolve cópia limpa', () => {
    expect(parseRequest(request())).toEqual(request());
    expect(parseRequestDocument(JSON.stringify(requestDocument(testConfig())))).toEqual(testConfig());
  });
  it.each<[string, object]>([
    ['campo desconhecido', { command: 'rm' }],
    ['flag livre', { variants: [{ ...testVariant('base'), flags: ['-O3'] }, testVariant('outra')] }],
    ['caminho com subida', { variants: [testVariant('base', { files: [{ path: '../variant.cpp', content: '' }] }), testVariant('outra')] }],
    ['arquivo da moldura', { shared: [{ path: 'world.hpp', content: '' }, { path: 'bench.hpp', content: '' }] }],
    ['sem world.hpp', { shared: [{ path: 'x.hpp', content: '' }] }],
    ['sem variant.cpp', { variants: [testVariant('base', { files: [{ path: 'x.cpp', content: '' }] }), testVariant('outra')] }],
    ['uma variante só', { variants: [testVariant('base')] }],
    ['ids repetidos', { variants: [testVariant('base'), testVariant('base')] }],
    ['linha de base inexistente', { baseline: 'nada' }],
    ['sete variantes', { variants: Array.from({ length: BENCH_LIMITS.variants + 1 }, (_, i) => testVariant(`v${i}`)), baseline: 'v0' }],
    ['dois controles', { variants: [testVariant('base'), testVariant('a', { control: true }), testVariant('b', { control: true })] }],
    ['pontos que variam em dois eixos', { points: [{ n: 1, threads: 1, arg: 0 }, { n: 2, threads: 2, arg: 0 }], axis: 'n' }],
    ['vários pontos sem eixo', { points: [{ n: 1, threads: 1, arg: 0 }, { n: 2, threads: 1, arg: 0 }] }],
    ['processos demais', { points: Array.from({ length: 12 }, (_, i) => ({ n: i + 1, threads: 1, arg: 0 })), axis: 'n', variants: Array.from({ length: 6 }, (_, i) => testVariant(`v${i}`)), baseline: 'v0', plan: { ...testConfig().plan, rounds: 60 } }],
    ['entrada acima do teto', { points: [{ n: BENCH_LIMITS.n + 1, threads: 1, arg: 0 }] }],
    ['threads demais', { points: [{ n: 1, threads: BENCH_LIMITS.threads + 1, arg: 0 }] }],
    ['memória acima do teto', { limits: { ...testConfig().limits, memoryBytes: BENCH_LIMITS.memoryBytes + 1 } }],
    ['rodadas zero', { plan: { ...testConfig().plan, rounds: 0 } }],
    ['nível inventado', { variants: [testVariant('base', { build: { optimization: 'Ofast' as never, isa: 'baseline', vectorize: true } }), testVariant('outra')] }],
    ['tolerância que aceitaria qualquer coisa', { tolerance: 0.5 }],
    ['autorização malformada', { trust: 'sim' }],
    ['outro protocolo', { protocol: 2 }],
  ])('recusa: %s', (_name, more) => {
    expect(() => parseRequest(request(more))).toThrow(/recusado/);
  });
  it('a autorização cobre exatamente as fontes: muda com qualquer arquivo e com o dono dele', () => {
    const a = testConfig();
    const b = testConfig({ variants: [a.variants[0], testVariant('outra', { files: [{ path: 'variant.cpp', content: 'void kernel(World&) { }\n' }] })] });
    expect(trustText(a)).not.toBe(trustText(b));
    expect(trustText(a)).not.toBe(trustText({ ...a, variants: [...a.variants].reverse() }));
  });
});

describe('resultado', () => {
  const result = () => testResult({ base: (_, a) => 100_000 + a, outra: (_, a) => 60_000 + a * 2 });
  it('vai e volta sem perda, com as amostras intactas', () => {
    expect(parseResult(serializeResult(result()))).toEqual(result());
  });
  it.each<[string, (r: ReturnType<typeof result>) => void]>([
    ['estatística que não vem das amostras', (r) => void (r.derived[1].medianNs *= 0.9)],
    ['speedup editado', (r) => void (r.derived[1].speedup!.value = 9)],
    ['amostra alterada', (r) => r.points[0].series[1].samples.forEach((s) => void (s.ns = Math.round(s.ns / 2)))],
    ['amostra repetida', (r) => void r.points[0].series[0].samples.push(r.points[0].series[0].samples[0])],
    ['amostra de rodada inexistente', (r) => void (r.points[0].series[0].samples[0].round = 99)],
    ['tempo de variante incorreta', (r) => void (r.variants[1].status = 'incorrect')],
    ['série de variante desconhecida', (r) => void (r.points[0].series[0].variant = 'fantasma')],
    ['modalidade trocada', (r) => void (r.environment.modality = 'sandbox')],
    ['compilador trocado', (r) => void (r.environment.toolchain.family = 'gcc')],
    ['pontos que não são os da configuração', (r) => void (r.points[0].n = 999)],
    ['campo a mais', (r) => void Object.assign(r, { extra: 1 })],
    ['campo a menos', (r) => void delete (r as Partial<typeof r>).timings],
    ['número não finito', (r) => void (r.points[0].series[0].samples[0].ns = -1)],
    ['versão futura', (r) => void ((r as { version: number }).version = 2)],
    ['hash malformado', (r) => void (r.hashes.harness = 'abc')],
    ['data inválida', (r) => void (r.producedAt = 'ontem')],
  ])('recusa: %s', (_name, change) => {
    const r = structuredClone(result());
    change(r);
    expect(() => checkResult(JSON.parse(JSON.stringify(r)))).toThrow();
  });
  it('recusa o que não é JSON ou passa do tamanho', () => {
    expect(() => parseResult('{')).toThrow();
    expect(() => parseResult(' '.repeat(BENCH_LIMITS.resultBytes + 1))).toThrow();
  });
});

describe('protocolo da moldura', () => {
  const good = ['@@cerne begin 1', '@@cerne shape 100 800 3', '@@cerne iterations 10', '@@cerne warmup 900 800', '@@cerne sample 1000 990 -1 -1 -1 0 0', '@@cerne sample 1001 991 5 6 7 0 0', '@@cerne time 5000 10 1700 2001 30', '@@cerne rss 4096', '@@cerne end'];
  it('lê amostras, contadores ausentes e tempos', () => {
    const r = parseHarness(good.join('\n'), 2);
    if (r.kind !== 'ok') throw new Error(JSON.stringify(r));
    expect(r.output).toMatchObject({ items: 100, bytes: 800, checks: 3, iterations: 10, warmup: [900, 800], peakRssBytes: 4096, time: { main: 5000, measured: 2001 } });
    expect(r.output.samples[0]).toEqual({ ns: 1000, cpuNs: 990, instructions: null, cycles: null, pCycles: null, switches: 0, faults: 0 });
  });
  it('texto do aluno antes ou no meio não esconde nem falsifica o protocolo', () => {
    expect(parseHarness(`oi\n${good.join('\r\n')}\nresto`, 2).kind).toBe('ok');
    expect(parseHarness(`sem quebra${good.join('\n')}`, 2).kind).toBe('ok');
    expect(parseHarness([...good.slice(0, -1), '@@cerne sample 1 1 1 1 1 0 0', '@@cerne end'].join('\n'), 2).kind).toBe('protocol');
    expect(parseHarness([...good, ...good].join('\n'), 2).kind).toBe('protocol');
  });
  it('saída parcial, incorreta e limites', () => {
    expect(parseHarness(good.slice(0, -1).join('\n'), 2).kind).toBe('protocol');
    expect(parseHarness('', 2).kind).toBe('protocol');
    expect(parseHarness('@@cerne begin 1\n@@cerne limit memory', 2)).toEqual({ kind: 'limit', what: 'memory' });
    expect(parseHarness('@@cerne begin 1\n@@cerne wrong 0 1.5 2.5\n@@cerne incorrect', 2)).toEqual({ kind: 'incorrect', mismatch: [{ index: 0, expected: 1.5, actual: 2.5 }] });
  });
  it('a sonda', () => {
    expect(parseProbe('@@cerne begin 1\n@@cerne clock 41 20\n@@cerne cpus 10\n@@cerne simd neon\n@@cerne counters proc_pid_rusage\n@@cerne end')).toEqual({ tickNs: 41, overheadNs: 20, cpus: 10, simd: ['neon'], counters: 'proc_pid_rusage' });
    expect(parseProbe('nada')).toBeNull();
  });
  it('a moldura não cita caminhos nem sistemas fora dos blocos condicionais, e usa relógio monotônico', () => {
    const source = HARNESS_FILES.map((f) => f.content).join('\n');
    expect(source).toContain('std::chrono::steady_clock');
    expect(source).not.toMatch(/system_clock|high_resolution_clock|\/Users\/|C:\\/);
    expect(harnessInput({ mode: 'measure', n: 1, threads: 2, arg: 3, seed: 4, samples: 5, iterations: 6, warmupMs: 7, minRegionMs: 0.5, deadlineMs: 9, memoryBytes: 10, tolerance: 0 })).toBe('measure 1 2 3 4 5 6 7000000 500000 9 10 0\n');
  });
});
