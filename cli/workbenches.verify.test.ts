import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { DEBUG_PROTOCOL, type LaunchRequest } from '../src/debug/contract.ts';
import { DEFAULT_BUILD, DEFAULT_LIMITS } from '../src/runtime/contract.ts';
import { encode as encodeTransform } from '../src/workbenches/rendering/transforms/model';
import { base as transformBase } from '../src/workbenches/rendering/transforms/experiment';
import { encode as encodeLayout, MAX_FIELDS, TYPES, type Field } from '../src/workbenches/memory/layout/model';
import { compare } from '../src/workbenches/observed';
import { breakpointLine, expectationsFor, getProgram, labPrograms, programSubject, type LabProgram, type ProgramSource } from '../src/workbenches/programs';
import { rng } from '../src/workbenches/shared/rng';
import { Client, ORIGIN, variable } from './debugger/testClient.ts';
import { locateDebugImage } from './debugger/image.ts';
import { startService, type DebugService } from './debugger/server.ts';
import { createLocalExecutor } from './localExecutor.ts';
import { liveContainers, type SandboxEnv } from './sandbox/container.ts';
import { prepareEnvironment } from './sandbox/environment.ts';
import { findToolchains } from './toolchains.ts';

/**
 * Integração REAL dos Workbenches: os programas são compilados, executados e depurados pelo Runtime e pelo
 * Debugger existentes, e o que eles escrevem é comparado com o que os modelos preveem. Sem mocks.
 *
 *   npm run verify:debugger   (Docker, GCC e Clang, GDB)
 *   npm run verify:runtime    (compiladores desta máquina)
 */

/** Casos além do padrão: fronteiras de cada modelo. */
const PARAMS: Record<string, string[]> = {
  mvp: [
    encodeTransform({ ...transformBase, order: 'RTS', position: [4, 0, 0], turn: 90, vertex: [1, 0, 0] }),
    encodeTransform({ ...transformBase, order: 'TSR', size: [2, 0.5, 1], yaw: 25, pitch: -10, camera: [1, 2, 3], turn: -45 }),
    encodeTransform({ ...transformBase, position: [0, 0, 8] }),
  ],
  cobertura: ['104,40,360,40,360,296', '0,0,32,0,0,32', '0,0,0,32,32,0', '0,0,128,128,256,256', '48,106,464,107,464,110', '-64,-64,570,-20,100,380'],
  profundidade: ['0.01,1000,16', '0.5,50,8', '5,10000,24'],
  mips: ['1024,rgba8', '1024,bc7', '16,bc1'],
  brilho: ['0,0,1,0,0,-1,16', '0.6,0,0.8,0.5,0.5,0.707,64', '0,1,0,1,0,0,1'],
  simd: ['1', '3', '4', '19', '64'],
  compra: ['2', '8'],
  'contador-atomico': ['2x1', '4x1000'],
  jobs: ['1', '8'],
  matriz: ['2x2', '3x7', '16x16'],
};
/** Structs sorteados (semente fixa): tamanho, alinhamento e posições dos membros. */
const random = rng(2024);
PARAMS.layout = Array.from({ length: 8 }, () =>
  encodeLayout(Array.from({ length: 1 + Math.floor(random() * (MAX_FIELDS - 1)) }, (_, i): Field => ({ name: `m${i}`, type: TYPES[Math.floor(random() * TYPES.length)].id }))),
);
const paramsOf = (p: LabProgram): string[] => [...new Set([p.defaultParam, ...(PARAMS[p.id] ?? [])])];
const cases = labPrograms.flatMap((p) => paramsOf(p).map((param) => [`${p.id} (${param || 'fixo'})`, p, param] as const));
const build = (p: LabProgram, param: string): ProgramSource => {
  const source = p.build(param);
  if (!source) throw new Error(`parâmetro recusado: ${p.id} ${param}`);
  return source;
};
// A previsão é a do alvo em que o programa rodou: o GDB roda em Linux; o Cerne Native, no sistema desta máquina.
const differences = (source: ProgramSource, stdout: string, target: string) => compare(expectationsFor(source, target), stdout).filter((c) => c.verdict !== 'equal');

const withDebugger = process.env.VERIFY_DEBUGGER === '1';
let env: SandboxEnv | null = null;
if (withDebugger) env = await prepareEnvironment(undefined, locateDebugImage).catch(() => null);
it.skipIf(!withDebugger)('imagem do debugger preparada', () => expect(env).not.toBeNull());

describe.skipIf(!env).each(['gcc', 'clang'] as const)('Debugger Workbench · %s', (toolchain) => {
  let service: DebugService | null = null;
  let client: Client | null = null;
  const launch = (p: LabProgram, source: ProgramSource, breakpoints: LaunchRequest['breakpoints']): LaunchRequest => ({ protocol: DEBUG_PROTOCOL, subject: programSubject(p), files: source.files, toolchain, optimization: 'O0', stdin: '', breakpoints });
  const open = async (p: LabProgram, source: ProgramSource, withBreakpoints: boolean): Promise<Client> => {
    service ??= await startService({ port: 0, origins: [ORIGIN] });
    client = await Client.create(service, launch(p, source, withBreakpoints ? source.breakpoints.map((b) => ({ file: b.file, line: breakpointLine(source, b) })) : []));
    await client.reach('ready', 'error');
    const warnings = client.events.filter((e) => e.type === 'build');
    if (client.state !== 'ready') throw new Error(`${client.message}\n${JSON.stringify(warnings)}`);
    expect(JSON.stringify(warnings)).not.toContain('warning:');
    return client;
  };
  afterEach(async () => {
    await client?.close();
    client = null;
  });
  afterAll(async () => {
    await service?.close();
    expect(liveContainers()).toEqual([]);
  });

  it.each(cases)('%s: compila sem warnings, para nos breakpoints e confirma o modelo', async (_name, program, param) => {
    const source = build(program, param);
    const c = await open(program, source, param === program.defaultParam);
    if (param === program.defaultParam) {
      const wanted = new Set(source.breakpoints.map((b) => breakpointLine(source, b)));
      const hit = new Set<number>();
      for (let stops = 0, op: 'start' | 'continue' = 'start'; stops < 600; stops++, op = 'continue') {
        const event = c.next((e) => e.type === 'snapshot' || (e.type === 'status' && ['finished', 'error', 'cancelled'].includes(e.status.state)));
        await c.ok({ op });
        const got = await event;
        if (got.type !== 'snapshot') break;
        if (got.snapshot.stop.location.line) hit.add(got.snapshot.stop.location.line);
      }
      expect([...wanted].filter((l) => !hit.has(l)), 'breakpoints nunca atingidos').toEqual([]);
    } else {
      // Sem breakpoints, a primeira parada é a entrada de main.
      await c.step('start');
      await c.drain();
    }
    expect(c.state).toBe('finished');
    // O fim do programa (GDB) e a última saída (ponte) chegam por caminhos separados.
    const different = () => differences(source, c.stdout.replace(/\r\n/g, '\n'), 'linux');
    for (let wait = 0; wait < 50 && different().length; wait++) await new Promise((done) => setTimeout(done, 50));
    expect(different()).toEqual([]);
    expect(c.stderr).toBe('');
  });

  it('o código mostrado no breakpoint guarda o que o modelo prevê: w em clip space', async () => {
    const program = getProgram('mvp')!;
    const source = build(program, program.defaultParam);
    const c = await open(program, source, true);
    let stop = await c.step('start');
    while (stop.stop.location.line !== breakpointLine(source, source.breakpoints[1])) stop = await c.step('continue');
    stop = await c.step('stepOver');
    const w = source.expected.find((e) => e.key === 'clip w')!.value as number;
    expect(Number(variable(stop, 'w').value)).toBeCloseTo(w, 9);
  });
});

const withRuntime = process.env.VERIFY_RUNTIME === '1';
const toolchains = withRuntime ? await findToolchains() : [];
describe.skipIf(!withRuntime).each(toolchains)('Cerne Native · $family · $name', (toolchain) => {
  const executor = createLocalExecutor({ toolchain });
  it.each(cases)('%s', async (_name, program, param) => {
    const source = build(program, param);
    const report = await executor.run(programSubject(program), { files: source.files, build: DEFAULT_BUILD, cases: [{ label: 'Execução', stdin: '' }], limits: DEFAULT_LIMITS });
    expect(report.build).toMatchObject({ status: 'ok' });
    expect(report.build.output).not.toContain('warning:');
    expect(report.cases[0]).toMatchObject({ exitCode: 0, stderr: '' });
    expect(differences(source, report.cases[0].stdout, report.platform ?? '')).toEqual([]);
  });
});
