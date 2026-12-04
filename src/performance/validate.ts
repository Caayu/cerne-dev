/**
 * Validação de tudo o que entra: o pedido que chega ao serviço ou ao CLI e o resultado importado de outra máquina.
 * Um campo desconhecido é recusado, e a estatística de um resultado importado é recalculada das amostras: um arquivo
 * cujos números derivados não batem com as amostras não entra.
 */
import { CEILING, OPTIMIZATIONS, type Diagnostic, type SourceFile } from '../runtime/contract.ts';
import { checkSubject, isTranslationUnit, pathProblem } from '../runtime/manifest.ts';
import { Checker, parseJson, utf8Bytes } from '../runtime/validate.ts';
import { derive } from './analysis.ts';
import {
  AXES,
  BENCH_LIMITS,
  BENCH_PROTOCOL,
  DEFAULT_BENCH_LIMITS,
  DEFAULT_PLAN,
  FAILURES,
  FAMILIES,
  ISAS,
  KINDS,
  MODALITIES,
  ORDERS,
  pointKey,
  REQUEST_FORMAT,
  RESULT_FORMAT,
  RESULT_VERSION,
  SIMD_FEATURES,
  type BenchConfig,
  type BenchRequest,
  type BenchResult,
  type BenchStatus,
  type Environment,
  type Inspection,
  type Plan,
  type Point,
  type PointResult,
  type Profile,
  type RequestDocument,
  type VariantBuild,
  type VariantResult,
  type VariantSpec,
} from './contract.ts';
import { RESERVED } from './harness.ts';

const SLUG = /^[a-z0-9][a-z0-9-]{0,39}$/;
const HEX64 = /^[0-9a-f]{64}$/;

const slug = (c: Checker, v: unknown, at: string): string => {
  const s = c.line(v, at, 40);
  if (!SLUG.test(s)) c.fail(at, 'use minúsculas, números e hífens');
  return s;
};
const num = (c: Checker, v: unknown, at: string, min = -Number.MAX_VALUE, max = Number.MAX_VALUE): number => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) {
    c.fail(at, 'deveria ser um número finito na faixa aceita');
    return 0;
  }
  return v;
};
const orNull = <T>(v: unknown, f: (v: unknown) => T): T | null => (v === null ? null : f(v));
const hash = (c: Checker, v: unknown, at: string): string => {
  const s = c.text(v, at, 64);
  if (!HEX64.test(s)) c.fail(at, 'deveria ser um SHA-256');
  return s;
};

function files(c: Checker, value: unknown, at: string, min: number): SourceFile[] {
  return c.array(value, at, min, 8).map((v, i) => {
    const o = c.object(v, `${at}[${i}]`, ['path', 'content']);
    const path = c.line(o.path, `${at}[${i}].path`, 120);
    const problem = pathProblem(path);
    if (problem) c.fail(`${at}[${i}].path`, problem);
    if (RESERVED.includes(path)) c.fail(`${at}[${i}].path`, 'nome reservado à moldura de medição');
    return { path, content: c.text(o.content, `${at}[${i}].content`, 256 * 1024) };
  });
}

function build(c: Checker, value: unknown, at: string): VariantBuild {
  const o = c.object(value, at, ['optimization', 'isa', 'vectorize']);
  return { optimization: c.oneOf(o.optimization, `${at}.optimization`, OPTIMIZATIONS), isa: c.oneOf(o.isa, `${at}.isa`, ISAS), vectorize: c.bool(o.vectorize, `${at}.vectorize`) };
}

function variant(c: Checker, value: unknown, at: string): VariantSpec {
  const o = c.object(value, at, ['id', 'label', 'files', 'build', 'requires', 'control']);
  const list = files(c, o.files, `${at}.files`, 1);
  if (!list.some((f) => f.path === 'variant.cpp')) c.fail(`${at}.files`, 'falta variant.cpp, que define kernel');
  return {
    id: slug(c, o.id, `${at}.id`),
    label: c.line(o.label, `${at}.label`, 120),
    files: list,
    build: build(c, o.build, `${at}.build`),
    requires: c.array(o.requires, `${at}.requires`, 0, SIMD_FEATURES.length).map((f, i) => c.oneOf(f, `${at}.requires[${i}]`, SIMD_FEATURES)),
    control: c.bool(o.control, `${at}.control`),
  };
}

function point(c: Checker, o: Record<string, unknown>, at: string): Point {
  return {
    n: c.int(o.n, `${at}.n`, 1, BENCH_LIMITS.n),
    threads: c.int(o.threads, `${at}.threads`, 1, BENCH_LIMITS.threads),
    arg: c.int(o.arg, `${at}.arg`, -1_000_000_000, 1_000_000_000),
  };
}

function plan(c: Checker, value: unknown, at: string): Plan {
  const o = value === undefined ? { ...DEFAULT_PLAN } : c.object(value, at, Object.keys(DEFAULT_PLAN));
  return {
    rounds: c.int(o.rounds, `${at}.rounds`, 1, BENCH_LIMITS.rounds),
    samples: c.int(o.samples, `${at}.samples`, 1, BENCH_LIMITS.samplesPerProcess),
    iterations: c.int(o.iterations, `${at}.iterations`, 0, BENCH_LIMITS.iterations),
    warmupMs: c.int(o.warmupMs, `${at}.warmupMs`, 0, BENCH_LIMITS.warmupMs),
    minRegionMs: num(c, o.minRegionMs, `${at}.minRegionMs`, 0.01, BENCH_LIMITS.minRegionMs),
    order: c.oneOf(o.order, `${at}.order`, ORDERS),
    orderSeed: c.int(o.orderSeed, `${at}.orderSeed`, 0, 0xffffffff),
  };
}

const CONFIG_KEYS = ['kind', 'subject', 'modality', 'toolchain', 'shared', 'variants', 'baseline', 'points', 'axis', 'seed', 'plan', 'tolerance', 'inspect', 'limits'] as const;

export function checkConfig(c: Checker, o: Record<string, unknown>, at = ''): BenchConfig {
  const s = c.object(o.subject, `${at}subject`, ['id', 'title']);
  const shared = files(c, o.shared, `${at}shared`, 1);
  if (!shared.some((f) => f.path === 'world.hpp')) c.fail(`${at}shared`, 'falta world.hpp, que define World');
  if (shared.some((f) => f.path === 'variant.cpp')) c.fail(`${at}shared`, 'variant.cpp pertence a cada variante');
  const variants = c.array(o.variants, `${at}variants`, 1, BENCH_LIMITS.variants).map((v, i) => variant(c, v, `${at}variants[${i}]`));
  const ids = variants.map((v) => v.id);
  if (new Set(ids).size !== ids.length) c.fail(`${at}variants`, 'há ids repetidos');
  for (const [i, v] of variants.entries()) {
    const paths = [...shared, ...v.files].map((f) => f.path.toLowerCase());
    if (new Set(paths).size !== paths.length) c.fail(`${at}variants[${i}].files`, 'arquivos repetidos');
    if (![...shared, ...v.files].some((f) => isTranslationUnit(f.path))) c.fail(`${at}variants[${i}].files`, 'nenhum arquivo a compilar');
  }
  const baseline = slug(c, o.baseline, `${at}baseline`);
  if (!ids.includes(baseline)) c.fail(`${at}baseline`, 'não é uma das variantes');
  if (variants.filter((v) => v.control).length > 1) c.fail(`${at}variants`, 'no máximo um controle A/A');
  const points = c.array(o.points, `${at}points`, 1, BENCH_LIMITS.points).map((p, i) => point(c, c.object(p, `${at}points[${i}]`, ['n', 'threads', 'arg']), `${at}points[${i}]`));
  if (new Set(points.map(pointKey)).size !== points.length) c.fail(`${at}points`, 'há pontos repetidos');
  const l = o.limits === undefined ? { ...DEFAULT_BENCH_LIMITS } : c.object(o.limits, `${at}limits`, Object.keys(DEFAULT_BENCH_LIMITS));
  const config: BenchConfig = {
    kind: c.oneOf(o.kind, `${at}kind`, KINDS),
    subject: checkSubject(c, s.id, s.title, `${at}subject.`),
    modality: c.oneOf(o.modality, `${at}modality`, MODALITIES),
    toolchain: c.oneOf(o.toolchain, `${at}toolchain`, FAMILIES),
    shared,
    variants,
    baseline,
    points,
    axis: orNull(o.axis, (v) => c.oneOf(v, `${at}axis`, AXES)),
    seed: c.int(o.seed, `${at}seed`, 0, 0xffffffff),
    plan: plan(c, o.plan, `${at}plan`),
    tolerance: num(c, o.tolerance, `${at}tolerance`, 0, 0.01),
    inspect: c.bool(o.inspect, `${at}inspect`),
    limits: {
      buildTimeoutMs: c.int(l.buildTimeoutMs, `${at}limits.buildTimeoutMs`, 1_000, BENCH_LIMITS.buildTimeoutMs),
      processTimeoutMs: c.int(l.processTimeoutMs, `${at}limits.processTimeoutMs`, 200, BENCH_LIMITS.processTimeoutMs),
      totalTimeoutMs: c.int(l.totalTimeoutMs, `${at}limits.totalTimeoutMs`, 1_000, BENCH_LIMITS.totalTimeoutMs),
      memoryBytes: c.int(l.memoryBytes, `${at}limits.memoryBytes`, 16 * 1024 * 1024, BENCH_LIMITS.memoryBytes),
    },
  };
  if (config.kind === 'measure') {
    if (config.axis) {
      const others = AXES.filter((a) => a !== config.axis);
      if (points.some((p) => others.some((a) => p[a] !== points[0][a]))) c.fail(`${at}points`, 'só o eixo declarado pode variar entre os pontos');
    } else if (points.length > 1) c.fail(`${at}axis`, 'vários pontos pedem um eixo');
    if (variants.length < 2) c.fail(`${at}variants`, 'uma comparação precisa de pelo menos duas variantes');
    const processes = points.length * variants.length * (config.plan.rounds + 1);
    if (processes > BENCH_LIMITS.processes) c.fail(`${at}plan.rounds`, `seriam ${processes} processos; o teto é ${BENCH_LIMITS.processes}`);
  }
  if (config.kind === 'profile' && (points.length !== 1 || variants.length !== 1)) c.fail(`${at}variants`, 'a amostragem de pilha recebe uma variante e um ponto');
  const size = [...shared, ...variants.flatMap((v) => v.files)].reduce((n, f) => n + utf8Bytes(f.content), 0);
  if (size > CEILING.totalSourceBytes) c.fail(`${at}shared`, 'as fontes passam do tamanho aceito');
  return config;
}

export function parseRequest(value: unknown): BenchRequest {
  const c = new Checker();
  const o = c.object(value, '', ['protocol', 'trust', ...CONFIG_KEYS]);
  c.oneOf(o.protocol, 'protocol', [BENCH_PROTOCOL]);
  const request: BenchRequest = { protocol: BENCH_PROTOCOL, trust: orNull(o.trust, (v) => hash(c, v, 'trust')), ...checkConfig(c, o) };
  c.finish('Pedido de benchmark recusado');
  return request;
}

/** Pedido gravado em arquivo: repete a mesma medição em outra máquina. */
export function parseRequestDocument(text: string): BenchConfig {
  const value = parseJson(text, 'Pedido de benchmark', BENCH_LIMITS.requestBytes);
  const c = new Checker();
  const o = c.object(value, '', ['format', 'version', ...CONFIG_KEYS]);
  c.oneOf(o.format, 'format', [REQUEST_FORMAT]);
  c.oneOf(o.version, 'version', [1]);
  const config = checkConfig(c, o);
  c.finish('Pedido de benchmark recusado');
  return config;
}
export const requestDocument = (config: BenchConfig): RequestDocument => ({ format: REQUEST_FORMAT, version: 1, ...config });

/* ------------------------------------------------------------------ */
/* Resultado                                                           */
/* ------------------------------------------------------------------ */

const ns = (c: Checker, v: unknown, at: string): number => c.int(v, at, 0, 3_600_000_000_000);
const count = (c: Checker, v: unknown, at: string): number => c.int(v, at, 0, Number.MAX_SAFE_INTEGER);
const ms = (c: Checker, v: unknown, at: string): number => num(c, v, at, 0, 24 * 3600_000);

function environment(c: Checker, value: unknown, at: string): Environment {
  const o = c.object(value, at, ['os', 'machine', 'modality', 'toolchain', 'simd', 'conditions', 'container']);
  const os = c.object(o.os, `${at}.os`, ['platform', 'release', 'name']);
  const m = c.object(o.machine, `${at}.machine`, ['cpu', 'arch', 'physicalCores', 'logicalCores', 'groups', 'memoryBytes', 'cacheLineBytes', 'fingerprint']);
  const t = c.object(o.toolchain, `${at}.toolchain`, ['family', 'name', 'target']);
  const container = o.container === undefined ? undefined : c.object(o.container, `${at}.container`, ['image', 'imageId', 'engine', 'cpus', 'memoryBytes']);
  return {
    os: { platform: c.line(os.platform, `${at}.os.platform`, 40), release: c.line(os.release, `${at}.os.release`, 120), name: c.line(os.name, `${at}.os.name`, 120) },
    machine: {
      cpu: c.line(m.cpu, `${at}.machine.cpu`, 160),
      arch: c.line(m.arch, `${at}.machine.arch`, 40),
      physicalCores: orNull(m.physicalCores, (v) => c.int(v, `${at}.machine.physicalCores`, 1, 4096)),
      logicalCores: c.int(m.logicalCores, `${at}.machine.logicalCores`, 1, 4096),
      groups: c.array(m.groups, `${at}.machine.groups`, 0, 8).map((g, i) => {
        const x = c.object(g, `${at}.machine.groups[${i}]`, ['name', 'physical', 'logical', 'l1dBytes', 'l2Bytes']);
        const where = `${at}.machine.groups[${i}]`;
        return {
          name: c.line(x.name, `${where}.name`, 60),
          physical: c.int(x.physical, `${where}.physical`, 0, 4096),
          logical: c.int(x.logical, `${where}.logical`, 0, 4096),
          ...(x.l1dBytes === undefined ? {} : { l1dBytes: count(c, x.l1dBytes, `${where}.l1dBytes`) }),
          ...(x.l2Bytes === undefined ? {} : { l2Bytes: count(c, x.l2Bytes, `${where}.l2Bytes`) }),
        };
      }),
      memoryBytes: count(c, m.memoryBytes, `${at}.machine.memoryBytes`),
      cacheLineBytes: orNull(m.cacheLineBytes, (v) => c.int(v, `${at}.machine.cacheLineBytes`, 1, 4096)),
      fingerprint: c.line(m.fingerprint, `${at}.machine.fingerprint`, 64),
    },
    modality: c.oneOf(o.modality, `${at}.modality`, MODALITIES),
    toolchain: { family: c.oneOf(t.family, `${at}.toolchain.family`, FAMILIES), name: c.line(t.name, `${at}.toolchain.name`, 240), target: orNull(t.target, (v) => c.line(v, `${at}.toolchain.target`, 120)) },
    simd: c.array(o.simd, `${at}.simd`, 0, SIMD_FEATURES.length).map((f, i) => c.oneOf(f, `${at}.simd[${i}]`, SIMD_FEATURES)),
    conditions: c.array(o.conditions, `${at}.conditions`, 0, 20).map((x, i) => {
      const y = c.object(x, `${at}.conditions[${i}]`, ['label', 'value']);
      return { label: c.line(y.label, `${at}.conditions[${i}].label`, 120), value: c.line(y.value, `${at}.conditions[${i}].value`, 240) };
    }),
    ...(container
      ? {
          container: {
            image: c.line(container.image, `${at}.container.image`, 200),
            imageId: c.line(container.imageId, `${at}.container.imageId`, 100),
            engine: c.line(container.engine, `${at}.container.engine`, 240),
            cpus: num(c, container.cpus, `${at}.container.cpus`, 0.1, 4096),
            memoryBytes: count(c, container.memoryBytes, `${at}.container.memoryBytes`),
          },
        }
      : {}),
  };
}

function inspection(c: Checker, value: unknown, at: string): Inspection {
  const o = c.object(value, at, ['functions', 'truncated', 'syntax', 'flags', 'codeBytes', 'remarks', 'remarksSource']);
  return {
    functions: c.array(o.functions, `${at}.functions`, 0, 200).map((f, i) => {
      const w = `${at}.functions[${i}]`;
      const x = c.object(f, w, ['symbol', 'name', 'body', 'instructions', 'vector', 'branches']);
      return {
        symbol: c.line(x.symbol, `${w}.symbol`, 2000),
        name: c.line(x.name, `${w}.name`, 2000),
        body: c.array(x.body, `${w}.body`, 0, 10_000).map((b, j) => {
          const y = c.object(b, `${w}.body[${j}]`, ['text', 'line', 'label']);
          return { text: c.text(y.text, `${w}.body[${j}].text`, 4000), line: orNull(y.line, (v) => c.int(v, `${w}.body[${j}].line`, 0, 1_000_000)), ...(y.label === undefined ? {} : { label: c.bool(y.label, `${w}.body[${j}].label`) }) };
        }),
        instructions: count(c, x.instructions, `${w}.instructions`),
        vector: count(c, x.vector, `${w}.vector`),
        branches: count(c, x.branches, `${w}.branches`),
      };
    }),
    truncated: c.bool(o.truncated, `${at}.truncated`),
    syntax: c.oneOf(o.syntax, `${at}.syntax`, ['aarch64', 'x86-64 intel', 'x86-64 msvc', 'outra'] as const),
    flags: c.array(o.flags, `${at}.flags`, 0, 60).map((f, i) => c.line(f, `${at}.flags[${i}]`, 300)),
    codeBytes: orNull(o.codeBytes, (v) => count(c, v, `${at}.codeBytes`)),
    remarks: c.array(o.remarks, `${at}.remarks`, 0, BENCH_LIMITS.remarks).map((r, i) => {
      const x = c.object(r, `${at}.remarks[${i}]`, ['kind', 'pass', 'message', 'line']);
      return {
        kind: c.oneOf(x.kind, `${at}.remarks[${i}].kind`, ['applied', 'missed', 'analysis'] as const),
        pass: c.text(x.pass, `${at}.remarks[${i}].pass`, 120),
        message: c.text(x.message, `${at}.remarks[${i}].message`, 4000),
        line: orNull(x.line, (v) => c.int(v, `${at}.remarks[${i}].line`, 0, 1_000_000)),
      };
    }),
    remarksSource: orNull(o.remarksSource, (v) => c.line(v, `${at}.remarksSource`, 240)),
  };
}

function diagnostic(c: Checker, value: unknown, at: string): Diagnostic {
  const o = c.object(value, at, ['stage', 'severity', 'message', 'file', 'line', 'column', 'code']);
  return {
    stage: c.oneOf(o.stage, `${at}.stage`, ['compile', 'link'] as const),
    severity: c.oneOf(o.severity, `${at}.severity`, ['error', 'warning', 'note'] as const),
    message: c.text(o.message, `${at}.message`, 16_000),
    ...(o.file === undefined ? {} : { file: c.text(o.file, `${at}.file`, 400) }),
    ...(o.line === undefined ? {} : { line: c.int(o.line, `${at}.line`, 0, 10_000_000) }),
    ...(o.column === undefined ? {} : { column: c.int(o.column, `${at}.column`, 0, 10_000_000) }),
    ...(o.code === undefined ? {} : { code: c.text(o.code, `${at}.code`, 120) }),
  };
}

function variantResult(c: Checker, value: unknown, at: string): VariantResult {
  const o = c.object(value, at, ['id', 'label', 'control', 'build', 'status', 'message', 'compile', 'mismatch', 'inspection']);
  return {
    id: slug(c, o.id, `${at}.id`),
    label: c.line(o.label, `${at}.label`, 120),
    control: c.bool(o.control, `${at}.control`),
    build: build(c, o.build, `${at}.build`),
    status: c.oneOf(o.status, `${at}.status`, ['ok', ...FAILURES] as const),
    ...(o.message === undefined ? {} : { message: c.text(o.message, `${at}.message`, 8_000) }),
    compile: orNull(o.compile, (v) => {
      const x = c.object(v, `${at}.compile`, ['durationMs', 'warnings', 'diagnostics', 'output', 'flags']);
      const f = c.object(x.flags, `${at}.compile.flags`, ['compile', 'link']);
      const list = (w: unknown, k: string) => c.array(w, `${at}.compile.flags.${k}`, 0, 60).map((y, i) => c.line(y, `${at}.compile.flags.${k}[${i}]`, 300));
      return {
        durationMs: ms(c, x.durationMs, `${at}.compile.durationMs`),
        warnings: c.int(x.warnings, `${at}.compile.warnings`, 0, 100_000),
        diagnostics: c.array(x.diagnostics, `${at}.compile.diagnostics`, 0, CEILING.diagnostics).map((d, i) => diagnostic(c, d, `${at}.compile.diagnostics[${i}]`)),
        output: c.text(x.output, `${at}.compile.output`, 256 * 1024),
        flags: { compile: list(f.compile, 'compile'), link: list(f.link, 'link') },
      };
    }),
    ...(o.mismatch === undefined
      ? {}
      : {
          mismatch: c.array(o.mismatch, `${at}.mismatch`, 0, 8).map((m, i) => {
            const x = c.object(m, `${at}.mismatch[${i}]`, ['index', 'expected', 'actual']);
            // NaN e infinito não existem em JSON: viram null na gravação.
            const value = (v: unknown, k: string) => (v === null ? Number.NaN : num(c, v, `${at}.mismatch[${i}].${k}`));
            return { index: c.int(x.index, `${at}.mismatch[${i}].index`, 0, 1_000), expected: value(x.expected, 'expected'), actual: value(x.actual, 'actual') };
          }),
        }),
    inspection: orNull(o.inspection, (v) => inspection(c, v, `${at}.inspection`)),
  };
}

function pointResult(c: Checker, value: unknown, at: string): PointResult {
  const o = c.object(value, at, ['n', 'threads', 'arg', 'items', 'bytes', 'series']);
  return {
    ...point(c, o, at),
    items: count(c, o.items, `${at}.items`),
    bytes: count(c, o.bytes, `${at}.bytes`),
    series: c.array(o.series, `${at}.series`, 0, BENCH_LIMITS.variants).map((v, i) => {
      const w = `${at}.series[${i}]`;
      const s = c.object(v, w, ['variant', 'iterations', 'samples', 'warmup', 'processes', 'anatomy']);
      const iterations = c.int(s.iterations, `${w}.iterations`, 1, BENCH_LIMITS.iterations);
      return {
        variant: slug(c, s.variant, `${w}.variant`),
        iterations,
        samples: c.array(s.samples, `${w}.samples`, 0, BENCH_LIMITS.rounds * BENCH_LIMITS.samplesPerProcess).map((x, j) => {
          const z = `${w}.samples[${j}]`;
          const y = c.object(x, z, ['round', 'position', 'index', 'ns', 'iterations', 'cpuNs', 'instructions', 'cycles', 'pCycles', 'switches', 'faults']);
          const maybe = (k: string) => orNull(y[k], (n) => count(c, n, `${z}.${k}`));
          const own = c.int(y.iterations, `${z}.iterations`, 1, BENCH_LIMITS.iterations);
          if (own !== iterations) c.fail(`${z}.iterations`, 'difere da série');
          return {
            round: c.int(y.round, `${z}.round`, 0, BENCH_LIMITS.rounds),
            position: c.int(y.position, `${z}.position`, 0, 10_000),
            index: c.int(y.index, `${z}.index`, 0, BENCH_LIMITS.samplesPerProcess),
            ns: c.int(y.ns, `${z}.ns`, 1, 3_600_000_000_000),
            iterations: own,
            cpuNs: maybe('cpuNs'),
            instructions: maybe('instructions'),
            cycles: maybe('cycles'),
            pCycles: maybe('pCycles'),
            switches: maybe('switches'),
            faults: maybe('faults'),
          };
        }),
        warmup: c.array(s.warmup, `${w}.warmup`, 0, 64).map((x, j) => ns(c, x, `${w}.warmup[${j}]`)),
        processes: c.array(s.processes, `${w}.processes`, 0, BENCH_LIMITS.rounds).map((x, j) => {
          const z = `${w}.processes[${j}]`;
          const y = c.object(x, z, ['round', 'position', 'wallMs', 'mainMs', 'prepareMs', 'warmupMs', 'measuredMs', 'verifyMs', 'peakRssBytes']);
          return {
            round: c.int(y.round, `${z}.round`, 0, BENCH_LIMITS.rounds),
            position: c.int(y.position, `${z}.position`, 0, 10_000),
            wallMs: ms(c, y.wallMs, `${z}.wallMs`),
            mainMs: ms(c, y.mainMs, `${z}.mainMs`),
            prepareMs: ms(c, y.prepareMs, `${z}.prepareMs`),
            warmupMs: ms(c, y.warmupMs, `${z}.warmupMs`),
            measuredMs: ms(c, y.measuredMs, `${z}.measuredMs`),
            verifyMs: ms(c, y.verifyMs, `${z}.verifyMs`),
            peakRssBytes: orNull(y.peakRssBytes, (n) => count(c, n, `${z}.peakRssBytes`)),
          };
        }),
        anatomy: orNull(s.anatomy, (x) => {
          const y = c.object(x, `${w}.anatomy`, ['workers', 'createNs', 'totalNs', 'lastStartNs', 'busyNs', 'imbalanceNs']);
          return {
            workers: c.int(y.workers, `${w}.anatomy.workers`, 2, BENCH_LIMITS.threads),
            createNs: ns(c, y.createNs, `${w}.anatomy.createNs`),
            totalNs: ns(c, y.totalNs, `${w}.anatomy.totalNs`),
            lastStartNs: ns(c, y.lastStartNs, `${w}.anatomy.lastStartNs`),
            busyNs: c.array(y.busyNs, `${w}.anatomy.busyNs`, 2, BENCH_LIMITS.threads).map((n, j) => ns(c, n, `${w}.anatomy.busyNs[${j}]`)),
            imbalanceNs: ns(c, y.imbalanceNs, `${w}.anatomy.imbalanceNs`),
          };
        }),
      };
    }),
  };
}

function profile(c: Checker, value: unknown): Profile {
  const o = c.object(value, 'profile', ['variant', 'tool', 'intervalMs', 'durationMs', 'samples', 'functions', 'raw']);
  return {
    variant: slug(c, o.variant, 'profile.variant'),
    tool: c.line(o.tool, 'profile.tool', 200),
    intervalMs: num(c, o.intervalMs, 'profile.intervalMs', 0.001, 10_000),
    durationMs: ms(c, o.durationMs, 'profile.durationMs'),
    samples: count(c, o.samples, 'profile.samples'),
    functions: c.array(o.functions, 'profile.functions', 0, 500).map((f, i) => {
      const x = c.object(f, `profile.functions[${i}]`, ['name', 'self', 'total', 'location']);
      return {
        name: c.text(x.name, `profile.functions[${i}].name`, 2000),
        self: count(c, x.self, `profile.functions[${i}].self`),
        total: count(c, x.total, `profile.functions[${i}].total`),
        location: orNull(x.location, (v) => c.text(v, `profile.functions[${i}].location`, 400)),
      };
    }),
    raw: c.text(o.raw, 'profile.raw', 256 * 1024),
  };
}

const RESULT_KEYS = ['format', 'version', 'id', 'producedAt', 'outcome', 'config', 'hashes', 'environment', 'clock', 'counters', 'variants', 'points', 'derived', 'timings', 'notes', 'profile'];

export function checkResult(value: unknown): BenchResult {
  const c = new Checker();
  const o = c.object(value, '', RESULT_KEYS);
  c.oneOf(o.format, 'format', [RESULT_FORMAT]);
  c.oneOf(o.version, 'version', [RESULT_VERSION]);
  const config = checkConfig(c, c.object(o.config, 'config', CONFIG_KEYS), 'config.');
  const h = c.object(o.hashes, 'hashes', ['harness', 'shared', 'variants']);
  const hv = c.object(h.variants, 'hashes.variants', config.variants.map((v) => v.id));
  const producedAt = c.line(o.producedAt, 'producedAt', 40);
  if (Number.isNaN(Date.parse(producedAt))) c.fail('producedAt', 'não é uma data');
  const t = c.object(o.timings, 'timings', ['environmentMs', 'compileMs', 'pilotMs', 'measuredMs', 'prepareMs', 'warmupMs', 'verifyMs', 'processMs', 'collectMs', 'inspectMs', 'totalMs']);
  const time = (k: string) => ms(c, t[k], `timings.${k}`);
  const result: BenchResult = {
    format: RESULT_FORMAT,
    version: RESULT_VERSION,
    id: c.line(o.id, 'id', 60),
    producedAt,
    outcome: c.oneOf(o.outcome, 'outcome', ['complete', 'cancelled', 'failed'] as const),
    config,
    hashes: { harness: hash(c, h.harness, 'hashes.harness'), shared: hash(c, h.shared, 'hashes.shared'), variants: Object.fromEntries(config.variants.map((v) => [v.id, hash(c, hv[v.id], `hashes.variants.${v.id}`)])) },
    environment: environment(c, o.environment, 'environment'),
    clock: orNull(o.clock, (v) => {
      const x = c.object(v, 'clock', ['source', 'tickNs', 'overheadNs']);
      return { source: c.line(x.source, 'clock.source', 120), tickNs: ns(c, x.tickNs, 'clock.tickNs'), overheadNs: ns(c, x.overheadNs, 'clock.overheadNs') };
    }),
    counters: orNull(o.counters, (v) => {
      const x = c.object(v, 'counters', ['source', 'what']);
      return { source: c.line(x.source, 'counters.source', 120), what: c.line(x.what, 'counters.what', 400) };
    }),
    variants: c.array(o.variants, 'variants', 1, BENCH_LIMITS.variants).map((v, i) => variantResult(c, v, `variants[${i}]`)),
    points: c.array(o.points, 'points', 0, BENCH_LIMITS.points).map((p, i) => pointResult(c, p, `points[${i}]`)),
    derived: c.array(o.derived, 'derived', 0, BENCH_LIMITS.points * BENCH_LIMITS.variants).map((d, i) => {
      const x = c.object(d, `derived[${i}]`, ['point', 'variant', 'medianNs', 'ci', 'speedup']);
      const ci = (v: unknown, at: string, withValue: boolean) => {
        const y = c.object(v, at, withValue ? ['value', 'low', 'high'] : ['low', 'high']);
        return { low: num(c, y.low, `${at}.low`, 0), high: num(c, y.high, `${at}.high`, 0), ...(withValue ? { value: num(c, y.value, `${at}.value`, 0) } : {}) };
      };
      return {
        point: c.int(x.point, `derived[${i}].point`, 0, BENCH_LIMITS.points),
        variant: slug(c, x.variant, `derived[${i}].variant`),
        medianNs: num(c, x.medianNs, `derived[${i}].medianNs`, 0),
        ci: orNull(x.ci, (v) => ci(v, `derived[${i}].ci`, false)),
        speedup: orNull(x.speedup, (v) => ci(v, `derived[${i}].speedup`, true) as { value: number; low: number; high: number }),
      };
    }),
    timings: {
      environmentMs: time('environmentMs'),
      compileMs: time('compileMs'),
      pilotMs: time('pilotMs'),
      measuredMs: time('measuredMs'),
      prepareMs: time('prepareMs'),
      warmupMs: time('warmupMs'),
      verifyMs: time('verifyMs'),
      processMs: time('processMs'),
      collectMs: time('collectMs'),
      inspectMs: time('inspectMs'),
      totalMs: time('totalMs'),
    },
    notes: c.array(o.notes, 'notes', 0, 100).map((n, i) => {
      const x = c.object(n, `notes[${i}]`, ['code', 'severity', 'message', 'variant']);
      return { code: slug(c, x.code, `notes[${i}].code`), severity: c.oneOf(x.severity, `notes[${i}].severity`, ['info', 'warning', 'error'] as const), message: c.text(x.message, `notes[${i}].message`, 4000), ...(x.variant === undefined ? {} : { variant: slug(c, x.variant, `notes[${i}].variant`) }) };
    }),
    profile: orNull(o.profile, (v) => profile(c, v)),
  };
  c.finish('Resultado recusado');

  // Coerência: o que o arquivo afirma precisa combinar com o que ele contém.
  if (result.variants.map((v) => v.id).join() !== config.variants.map((v) => v.id).join()) c.fail('variants', 'não são as variantes da configuração');
  if (result.environment.modality !== config.modality || result.environment.toolchain.family !== config.toolchain) c.fail('environment', 'modalidade ou compilador diferem da configuração');
  if (config.modality === 'sandbox' && !result.environment.container) c.fail('environment.container', 'uma execução no Sandbox registra o container');
  if (result.points.length > config.points.length || result.points.some((p, i) => pointKey(p) !== pointKey(config.points[i]))) c.fail('points', 'não são os pontos da configuração');
  for (const [i, p] of result.points.entries()) {
    for (const [j, s] of p.series.entries()) {
      const at = `points[${i}].series[${j}]`;
      const owner = result.variants.find((v) => v.id === s.variant);
      if (!owner) c.fail(at, 'série de uma variante desconhecida');
      // Uma variante inválida não tem tempo: é a regra do produtor, e vale na importação.
      else if (owner.status !== 'ok' && s.samples.length) c.fail(at, 'há amostras de uma variante que falhou');
      if (new Set(s.samples.map((x) => `${x.round}/${x.index}`)).size !== s.samples.length) c.fail(`${at}.samples`, 'há amostras repetidas');
      if (s.samples.some((x) => x.round >= config.plan.rounds)) c.fail(`${at}.samples`, 'há amostras de uma rodada que a configuração não tem');
    }
    if (new Set(p.series.map((s) => s.variant)).size !== p.series.length) c.fail(`points[${i}].series`, 'há séries repetidas');
  }
  c.finish('Resultado incoerente');
  const again = derive(result);
  const close = (a: number, b: number) => Math.abs(a - b) <= 1e-6 * Math.max(1e-9, Math.abs(a), Math.abs(b));
  const same = again.length === result.derived.length && again.every((a, i) => {
    const b = result.derived[i];
    return a.point === b.point && a.variant === b.variant && close(a.medianNs, b.medianNs) && (a.ci === null) === (b.ci === null) && (!a.ci || (close(a.ci.low, b.ci!.low) && close(a.ci.high, b.ci!.high))) && (a.speedup === null) === (b.speedup === null) && (!a.speedup || (close(a.speedup.value, b.speedup!.value) && close(a.speedup.low, b.speedup!.low) && close(a.speedup.high, b.speedup!.high)));
  });
  if (!same) c.fail('derived', 'a estatística gravada não corresponde às amostras');
  c.finish('Resultado incoerente');
  return result;
}

export const parseResult = (text: string): BenchResult => checkResult(parseJson(text, 'Resultado de benchmark', BENCH_LIMITS.resultBytes));
export const serializeResult = (result: BenchResult): string => `${JSON.stringify(result)}\n`;

/** O serviço é local e confiável, mas pode ser de outra versão. */
export function looksLikeStatus(value: unknown): value is BenchStatus {
  const v = value as BenchStatus | null;
  return typeof v === 'object' && v !== null && v.protocol === BENCH_PROTOCOL && typeof v.native === 'object' && typeof v.sandbox === 'object' && Array.isArray(v.capabilities);
}
