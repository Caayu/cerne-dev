import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ContainerLimits } from '../../src/runtime/contract.ts';

/** Versão do perfil de isolamento; muda sempre que uma proteção ou limite muda. */
export const PROFILE_VERSION = 1;
export const PROFILE_NAME = `cerne-sandbox/${PROFILE_VERSION}`;

export const SANDBOX_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'docker', 'sandbox');
export const SECCOMP_PATH = join(SANDBOX_DIR, 'seccomp.json');

export const USER_ID = 10001;
export const USER = `${USER_ID}:${USER_ID}`;

/** Marcadores de propriedade: tudo o que o Runtime cria os leva, e a limpeza só toca no que os tem. */
export const LABEL = {
  owner: 'dev.cerne.runtime',
  run: 'dev.cerne.runtime.run',
  role: 'dev.cerne.runtime.role',
  expires: 'dev.cerne.runtime.expires',
  pid: 'dev.cerne.runtime.pid',
} as const;
export const OWNER_VALUE = 'sandbox';
export const NAME_PREFIX = 'cerne-sbx-';
/** Perfil dos containers de debugging: as mesmas proteções do Sandbox, com limites próprios e nenhuma permissão a mais. */
export const DEBUG_PROFILE_NAME = 'cerne-debugger/1';
export const IMAGE_REPOSITORY = 'cerne-sandbox';

const MiB = 1024 * 1024;

/**
 * `debug`: uma sessão do Debugger Workbench (compilador, GDB e programa no mesmo container).
 * `bench`: uma execução do Performance Lab (compilador e programa no mesmo container; mais CPUs, porque mede threads).
 */
export type Role = 'build' | 'case' | 'debug' | 'bench';

/** Limites por papel. O build precisa de mais memória (cc1plus) e processos (driver, cc1plus, as, ld). */
export const LIMITS = {
  build: { cpus: 2, memoryBytes: 1536 * MiB, pids: 512, work: 192 * MiB, tmp: 64 * MiB },
  case: { cpus: 1, memoryBytes: 512 * MiB, pids: 128, work: 64 * MiB, tmp: 16 * MiB },
  debug: { cpus: 2, memoryBytes: 1536 * MiB, pids: 256, work: 192 * MiB, tmp: 64 * MiB },
  bench: { cpus: 4, memoryBytes: 2048 * MiB, pids: 256, work: 192 * MiB, tmp: 64 * MiB },
} as const;

/** Tmpfs de entrada e saída: cabe stdin e os dois streams do programa com folga para a leitura do supervisor (2 ms). */
export const ioBytes = (maxOutputBytes: number): number => 2 * maxOutputBytes + 8 * MiB;

export function limitsFor(role: Role, maxOutputBytes: number): ContainerLimits {
  const l = LIMITS[role];
  return { cpus: l.cpus, memoryBytes: l.memoryBytes, pids: l.pids, tmpfsBytes: l.work + l.tmp + ioBytes(maxOutputBytes) };
}

/** Ambiente completo do container. Nada do ambiente do usuário entra aqui. */
export const CONTAINER_ENV = { PATH: '/usr/local/bin:/usr/bin:/bin', LANG: 'C.UTF-8', TMPDIR: '/tmp', HOME: '/work/run' } as const;

export const LAUNCHER = '/opt/cerne/bin/cerne-launch';

export interface ContainerSpec {
  name: string;
  role: Role;
  runId: string;
  /** ID da imagem (`sha256:…`): não a etiqueta, que pode mudar entre a verificação e a criação. */
  imageId: string;
  maxOutputBytes: number;
  /** Instante em que o container se encerra sozinho, mesmo que o CLI tenha morrido. */
  lifetimeSeconds: number;
  expiresAt: number;
}

const tmpfs = (path: string, options: string, bytes: number, mode: string) => ['--tmpfs', `${path}:rw,${options},nosuid,nodev,size=${bytes},uid=${USER_ID},gid=${USER_ID},mode=${mode}`];

/**
 * Argumentos de `docker create`. São derivados só das constantes deste módulo e
 * do identificador da execução: nenhum campo de manifesto chega aqui.
 */
export function createArgs(spec: ContainerSpec): string[] {
  const l = LIMITS[spec.role];
  return [
    'create',
    '--name', spec.name,
    '--pull', 'never',
    '--label', `${LABEL.owner}=${OWNER_VALUE}`,
    '--label', `${LABEL.run}=${spec.runId}`,
    '--label', `${LABEL.role}=${spec.role}`,
    '--label', `${LABEL.expires}=${spec.expiresAt}`,
    '--label', `${LABEL.pid}=${process.pid}`,
    '--user', USER,
    '--network', 'none',
    // Em daemons com cgroup v1 o padrão é compartilhar o namespace de cgroup do host.
    '--cgroupns', 'private',
    '--ipc', 'private',
    '--read-only',
    '--cap-drop', 'ALL',
    '--security-opt', 'no-new-privileges',
    '--security-opt', `seccomp=${SECCOMP_PATH}`,
    '--pids-limit', String(l.pids),
    '--memory', String(l.memoryBytes),
    '--memory-swap', String(l.memoryBytes),
    '--cpus', String(l.cpus),
    '--ulimit', 'nofile=1024:1024',
    '--ulimit', 'core=0:0',
    '--log-driver', 'none',
    '--rm',
    ...tmpfs('/work', 'exec', l.work, '0700'),
    ...tmpfs('/work/io', 'noexec', ioBytes(spec.maxOutputBytes), '0700'),
    ...tmpfs('/tmp', 'noexec', l.tmp, '1777'),
    ...Object.entries(CONTAINER_ENV).flatMap(([k, v]) => ['--env', `${k}=${v}`]),
    '--workdir', '/work',
    '--entrypoint', '/usr/bin/tini',
    spec.imageId,
    '--', 'sleep', String(spec.lifetimeSeconds),
  ];
}

export function seccompProfile(): { sha256: string } {
  const normalized = readFileSync(SECCOMP_PATH, 'utf8').replace(/\r\n/g, '\n');
  return { sha256: createHash('sha256').update(normalized).digest('hex') };
}

/* ------------------------------------------------------------------ */
/* Verificação da configuração que o Docker realmente aplicou          */
/* ------------------------------------------------------------------ */

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (typeof v === 'object' && v !== null ? (v as Json) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const empty = (v: unknown): boolean => v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0) || (typeof v === 'object' && v !== null && Object.keys(v).length === 0);

/**
 * Compara o `docker inspect` de um container criado com o que o perfil exige.
 * Devolve cada divergência; uma lista vazia é o único estado em que o container
 * pode iniciar. (A prova de que as proteções valem está nos testes em Docker
 * de verdade e na leitura de /proc feita dentro do container antes de rodar.)
 */
export function configProblems(inspect: unknown, spec: ContainerSpec): string[] {
  const c = obj(inspect);
  const h = obj(c.HostConfig);
  const cfg = obj(c.Config);
  const l = LIMITS[spec.role];
  const problems: string[] = [];
  const expect = (ok: boolean, message: string) => {
    if (!ok) problems.push(message);
  };

  expect(c.Image === spec.imageId, 'a imagem do container não é a verificada');
  expect(h.Privileged === false, 'modo privileged');
  expect(list(h.CapDrop).map(String).some((x) => x.toUpperCase() === 'ALL') && empty(h.CapAdd), 'capabilities não foram todas removidas');
  const security = list(h.SecurityOpt).map(String);
  expect(security.some((s) => /^no-new-privileges(?:[:=]true)?$/.test(s)), 'no-new-privileges ausente');
  expect(security.some((s) => s.startsWith('seccomp=')), 'perfil seccomp ausente');
  expect(!security.some((s) => /unconfined/i.test(s)), 'perfil de segurança "unconfined"');
  expect(h.ReadonlyRootfs === true, 'sistema de arquivos raiz gravável');
  expect(h.NetworkMode === 'none', 'rede habilitada');
  expect(empty(h.PidMode), 'namespace de processos do host');
  expect(h.IpcMode === 'private', 'namespace de IPC compartilhado');
  expect(empty(h.UTSMode), 'namespace de hostname do host');
  expect(empty(h.UsernsMode), 'namespace de usuários do host');
  expect(h.CgroupnsMode === 'private', 'namespace de cgroup do host');
  expect(empty(h.Binds), 'diretórios do host montados');
  expect(list(c.Mounts).every((m) => obj(m).Type === 'tmpfs'), 'montagem que não é tmpfs');
  expect(empty(h.Devices) && empty(h.DeviceRequests), 'dispositivos expostos');
  expect(empty(h.VolumesFrom) && empty(h.Links) && empty(h.ExtraHosts), 'volumes, links ou hosts extras');
  expect(empty(h.PortBindings) && h.PublishAllPorts !== true, 'portas publicadas');
  expect(empty(h.Sysctls), 'sysctls alterados');
  expect(h.Memory === l.memoryBytes && h.MemorySwap === l.memoryBytes, 'limite de memória ou de swap diferente do perfil');
  expect(h.NanoCpus === l.cpus * 1e9, 'limite de CPU diferente do perfil');
  expect(h.PidsLimit === l.pids, 'limite de processos diferente do perfil');
  expect(h.AutoRemove === true, 'remoção automática ausente');
  expect(cfg.User === USER, 'o usuário não é o do perfil');
  const tmpfsMounts = Object.keys(obj(h.Tmpfs)).sort().join(',');
  expect(tmpfsMounts === '/tmp,/work,/work/io', `tmpfs inesperados: ${tmpfsMounts}`);
  const wantedTmpfs: [string, boolean, number][] = [['/work', true, l.work], ['/work/io', false, ioBytes(spec.maxOutputBytes)], ['/tmp', false, l.tmp]];
  for (const [path, executable, bytes] of wantedTmpfs) {
    const options = String(obj(h.Tmpfs)[path] ?? '').split(',');
    expect(options.includes('nosuid') && options.includes('nodev'), `${path}: faltam nosuid/nodev`);
    expect(options.includes('noexec') === !executable, `${path}: ${executable ? 'precisa permitir' : 'não pode permitir'} execução`);
    expect(options.includes(`size=${bytes}`), `${path}: tamanho diferente do perfil`);
  }
  const names = list(cfg.Env).map((e) => String(e).split('=')[0]);
  const extra = names.filter((n) => !(n in CONTAINER_ENV));
  expect(extra.length === 0, `variáveis de ambiente fora do perfil: ${extra.join(', ')}`);
  expect(obj(cfg.Labels)[LABEL.owner] === OWNER_VALUE && obj(cfg.Labels)[LABEL.run] === spec.runId, 'rótulos de propriedade ausentes');
  return problems;
}

/** Fatos lidos de /proc dentro do container (saída de `cerne-launch probe`). */
export function parseProbe(output: string): { uid: number; capEff: string; noNewPrivs: boolean; seccompMode: number; foreignInterfaces: number } | null {
  const values = new Map(output.split('\n').map((l) => l.split('=') as [string, string]));
  const num = (k: string) => (values.has(k) && /^-?\d+$/.test(values.get(k)!) ? Number(values.get(k)) : NaN);
  const probe = { uid: num('uid'), capEff: values.get('cap_eff') ?? '', noNewPrivs: values.get('no_new_privs') === '1', seccompMode: num('seccomp'), foreignInterfaces: num('foreign_interfaces') };
  return Number.isNaN(probe.uid) || Number.isNaN(probe.seccompMode) || Number.isNaN(probe.foreignInterfaces) || !/^[0-9a-f]{16}$/.test(probe.capEff) ? null : probe;
}

/** Por que um probe contradiz o isolamento exigido; vazio quando está de acordo. */
export function probeProblems(p: NonNullable<ReturnType<typeof parseProbe>>): string[] {
  const out: string[] = [];
  if (p.uid !== USER_ID) out.push(`o processo roda como uid ${p.uid}, não ${USER_ID}`);
  if (/[^0]/.test(p.capEff)) out.push(`há capabilities efetivas (${p.capEff})`);
  if (!p.noNewPrivs) out.push('no-new-privileges não está ativo');
  if (p.seccompMode !== 2) out.push(`o filtro seccomp não está ativo (modo ${p.seccompMode})`);
  if (p.foreignInterfaces !== 0) out.push(`há ${p.foreignInterfaces} interface(s) de rede ativa(s) além de lo`);
  return out;
}
