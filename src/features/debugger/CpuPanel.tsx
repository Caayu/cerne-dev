import { Fragment, useEffect, useMemo, useRef } from 'react';
import type { Snapshot, TargetInfo } from '@/debug/contract';
import { diffRegisters } from '@/debug/diff';
import { statusFlags } from '@/debug/interpret';
import { Hint, Note } from './parts';

const ALIASES: Record<string, Record<string, string>> = {
  aarch64: { x29: 'frame pointer', x30: 'link register: endereço de retorno', sp: 'stack pointer: topo da pilha', pc: 'program counter: próxima instrução', cpsr: 'estado do processador (PSTATE)', fpsr: 'status de ponto flutuante', fpcr: 'controle de ponto flutuante', x0: 'primeiro argumento e valor de retorno', x8: 'endereço de retorno indireto' },
  'x86-64': { rbp: 'frame pointer', rsp: 'stack pointer: topo da pilha', rip: 'instruction pointer: próxima instrução', eflags: 'flags', rax: 'valor de retorno', rdi: 'primeiro argumento' },
};

export function RegistersPanel({ snapshot, previous, target }: { snapshot: Snapshot; previous: Snapshot | null; target: TargetInfo | null }) {
  const machine = target?.machine ?? '';
  const changed = useMemo(() => (previous && previous.stop.run === snapshot.stop.run ? diffRegisters(previous.registers, snapshot.registers) : new Map<string, string>()), [previous, snapshot]);
  if (!snapshot.registers.length) return <Hint>O conjunto de registradores de {machine || 'uma arquitetura desconhecida'} não é conhecido pelo Workbench; nada é mostrado no lugar.</Hint>;
  const status = snapshot.registers.filter((r) => r.group === 'status');
  return (
    <div>
      <dl className="grid grid-cols-2 gap-x-4 px-3 py-1.5 font-mono text-[0.74rem] leading-5 min-[1500px]:grid-cols-3">
        {snapshot.registers
          .filter((r) => r.group !== 'status')
          .map((r) => {
            const before = changed.get(r.name);
            const alias = ALIASES[machine]?.[r.name];
            return (
              <div key={r.name} className={`flex items-baseline gap-2 rounded-xs px-1 ${before !== undefined ? 'bg-accent-soft' : ''}`} title={[alias, before !== undefined ? `antes: ${before}` : ''].filter(Boolean).join(' · ') || undefined}>
                <dt className={`w-7 shrink-0 ${r.group === 'pointer' ? 'text-info' : alias ? 'text-fg' : 'text-faint'}`}>{r.name}</dt>
                <dd className={`truncate ${before !== undefined ? 'text-accent-strong' : r.value === '0x0' ? 'text-faint' : 'text-fg'}`}>{r.value ?? 'indisponível'}</dd>
              </div>
            );
          })}
      </dl>
      <dl className="border-t border-line px-3 py-1.5 font-mono text-[0.74rem] leading-5">
        {status.map((r) => {
          const before = changed.get(r.name);
          return (
            <div key={r.name} className={`flex flex-wrap items-baseline gap-x-3 rounded-xs px-1 ${before !== undefined ? 'bg-accent-soft' : ''}`} title={before !== undefined ? `antes: ${before}` : ALIASES[machine]?.[r.name]}>
              <dt className="w-10 shrink-0 text-teal">{r.name}</dt>
              <dd className={before !== undefined ? 'text-accent-strong' : 'text-fg'}>{r.value ?? 'indisponível'}</dd>
              {r.value
                ? statusFlags(machine, r.name, r.value).map((f) => (
                    <dd key={f.name} className={f.set ? 'text-accent' : 'text-faint'} title={f.meaning}>
                      {f.name}={f.set ? 1 : 0}
                    </dd>
                  ))
                : null}
              {r.description ? <dd className="text-faint" title="Como o GDB descreve este registrador">{r.description}</dd> : null}
            </div>
          );
        })}
      </dl>
      <Note title="O que são estes valores">
        <p>São os registradores físicos do processo no ponto em que ele parou (frame 0), lidos pelo GDB na arquitetura real do container: {machine}. Selecionar outro frame não os muda.</p>
        <p>{machine === 'aarch64' ? 'No AArch64 cada instrução tem 4 bytes. Os 64 bits de x0 também podem ser usados pela metade, com o nome w0.' : 'Em x86-64 as instruções têm tamanho variável.'} Um registrador que mudou não quer dizer que uma variável mudou: o compilador os reaproveita o tempo todo.</p>
        {machine === 'aarch64' ? <p>O bit SS (software step) de cpsr é ligado pelo próprio passo a passo do debugger: quando só ele muda, o programa não alterou flag nenhuma.</p> : null}
      </Note>
    </div>
  );
}

export function DisassemblyPanel({ snapshot, target, sources }: { snapshot: Snapshot; target: TargetInfo | null; sources: ReadonlyMap<string, string[]> }) {
  const { disassembly } = snapshot.view;
  const current = useRef<HTMLTableRowElement>(null);
  const address = disassembly?.current;
  useEffect(() => {
    current.current?.scrollIntoView({ block: 'nearest' });
  }, [address]);
  if (!disassembly) return <Hint>O GDB não conseguiu desmontar o código neste endereço.</Hint>;
  const caller = snapshot.view.level > 0;
  return (
    <div>
      <table className="w-full border-collapse font-mono text-[0.74rem] leading-5" aria-label="Instruções da função">
        <tbody>
          {disassembly.instructions.map((ins, i) => {
            const before = disassembly.instructions[i - 1];
            const heading = !before || before.line !== ins.line || before.file !== ins.file;
            const here = ins.address === disassembly.current;
            const text = ins.file && ins.line ? sources.get(ins.file)?.[ins.line - 1]?.trim() : undefined;
            return (
              <Fragment key={ins.address}>
                {heading ? (
                  <tr className="border-t border-line/60 bg-raised/40">
                    <td colSpan={4} className="truncate px-2 text-2xs text-muted">
                      {ins.line ? (
                        <>
                          <span className="text-faint">{ins.file ?? 'biblioteca'}:{ins.line}</span> {text ?? ''}
                        </>
                      ) : (
                        <span className="text-faint">sem linha de origem</span>
                      )}
                    </td>
                  </tr>
                ) : null}
                <tr ref={here ? current : undefined} aria-current={here ? 'true' : undefined} className={here ? (caller ? 'bg-info-soft' : 'bg-accent-soft') : ''}>
                  <td className={`pr-2 pl-2 whitespace-nowrap ${here ? (caller ? 'text-info' : 'text-accent') : 'text-faint'}`}>
                    <span className="inline-block w-3">{here ? '▶' : ''}</span>
                    {ins.address}
                    <span className="text-faint">{ins.offset !== null ? ` +${ins.offset}` : ''}</span>
                  </td>
                  <td className="pr-3 whitespace-nowrap text-faint">{ins.bytes.match(/../g)?.join(' ') ?? ''}</td>
                  <td className="pr-3 whitespace-nowrap text-violet">{ins.mnemonic}</td>
                  <td className="w-full pr-2 text-fg">{ins.operands}</td>
                </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table>
      {disassembly.truncated ? <Hint>A função é grande demais: só o trecho em torno da instrução atual aparece.</Hint> : null}
      <Note title="C++ e Assembly">
        <p>
          Disassembly real, feito pelo GDB a partir dos bytes do programa em memória ({target?.machine}, {target?.compiler}, {target?.flags.find((f) => /^-O/.test(f))}). {caller ? 'A linha marcada é a instrução para onde a chamada em andamento vai voltar.' : 'A linha marcada é a próxima instrução a executar.'}
        </p>
        <p>Uma linha de C++ costuma virar várias instruções, e a relação não é direta: a mesma linha pode aparecer em mais de um trecho, e com otimização instruções de linhas diferentes se misturam ou desaparecem.</p>
      </Note>
    </div>
  );
}
