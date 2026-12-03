import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ISOLATIONS, type ExecutionReport } from './contract.ts';
import { MODALITY_LABEL, modalityOf } from './labels.ts';
import { parseReport } from './report.ts';

const read = (name: string): string => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
/** Relatório REAL produzido pelo código da Fase 1A (commit 06427c0), sem nenhum campo da Fase 1B. */
const phase1a = read('report-phase-1a.json');
/** Relatório REAL do Cerne Sandbox (container Docker), com AddressSanitizer. */
const sandbox = read('report-sandbox-1b.json');

const tamper = (text: string, change: (r: Record<string, any>) => void): string => {
  const r = JSON.parse(text);
  change(r);
  return JSON.stringify(r);
};
const rejects = (text: string, fragment: RegExp) => expect(() => parseReport(text)).toThrow(fragment);

describe('compatibilidade com os relatórios da Fase 1A', () => {
  it('um relatório da Fase 1A continua sendo aceito, sem alteração', () => {
    const r = parseReport(phase1a);
    expect(r).toEqual(JSON.parse(phase1a));
    expect(r.isolation).toBe('none');
    expect(r.sandbox).toBeUndefined();
    expect(modalityOf(r)).toBe('cerne-native');
  });

  it('o contrato continua na versão 1 e só acrescenta o isolamento "container"', () => {
    expect(JSON.parse(phase1a).version).toBe(1);
    expect([...ISOLATIONS]).toEqual(['service-sandbox', 'container', 'none']);
  });

  it('um relatório da Fase 1A não pode alegar container sem descrever o ambiente', () => {
    rejects(tamper(phase1a, (r) => (r.isolation = 'container')), /um relatório de container identifica o ambiente/);
  });
});

describe('relatório do Cerne Sandbox', () => {
  it('é aceito e identificado como Cerne Sandbox', () => {
    const r: ExecutionReport = parseReport(sandbox);
    expect(r).toMatchObject({ origin: 'cerne-runtime', isolation: 'container', status: 'failed' });
    expect(modalityOf(r)).toBe('cerne-sandbox');
    expect(MODALITY_LABEL[modalityOf(r)]).toBe('Cerne Sandbox');
    expect(r.sandbox?.image.id).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(r.cases[0]).toMatchObject({ outcome: 'sanitizer', finding: { tool: 'AddressSanitizer', kind: 'heap-use-after-free' } });
  });

  it('a seção sandbox só existe em relatório de container', () => {
    rejects(tamper(sandbox, (r) => delete r.sandbox), /identifica o ambiente/);
    rejects(tamper(sandbox, (r) => (r.isolation = 'none')), /só um relatório de container tem esta seção/);
    rejects(tamper(phase1a, (r) => (r.sandbox = JSON.parse(sandbox).sandbox)), /só um relatório de container tem esta seção/);
  });

  it.each([
    ['root', (r: any) => (r.sandbox.observed.uid = 0), /não executa como root/],
    ['capabilities', (r: any) => (r.sandbox.observed.capEff = '00000000a80425fb'), /não mantém capabilities/],
    ['no-new-privileges', (r: any) => (r.sandbox.observed.noNewPrivs = false), /no-new-privileges é obrigatório/],
    ['seccomp', (r: any) => (r.sandbox.observed.seccompMode = 0), /seccomp é obrigatório/],
    ['rede', (r: any) => (r.sandbox.observed.foreignInterfaces = 1), /a rede é desabilitada/],
  ])('recusa um relatório cujo próprio isolamento observado contradiz o container (%s)', (_name, change, expected) => {
    rejects(tamper(sandbox, change), expected);
  });

  it.each([
    ['MSVC', (r: any) => (r.toolchain.family = 'msvc'), /GCC ou Clang/],
    ['Windows', (r: any) => (r.platform = 'win32 x64'), /containers do Cerne Sandbox são Linux/],
    ['hash de imagem inválido', (r: any) => (r.sandbox.image.id = 'sha256:xyz'), /hexadecimal/],
    ['campo desconhecido', (r: any) => (r.sandbox.privileged = true), /campo desconhecido/],
    ['limite absurdo', (r: any) => (r.sandbox.run.pids = 0), /inteiro/],
    ['origem remota', (r: any) => (r.origin = 'compiler-explorer'), /./],
  ])('recusa: %s', (_name, change, expected) => {
    rejects(tamper(sandbox, change), expected);
  });

  it('o estado continua derivado dos fatos: um achado de sanitizer não vira "passed"', () => {
    rejects(tamper(sandbox, (r) => (r.status = 'passed')), /status/);
  });
});
