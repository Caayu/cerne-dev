import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EXIT, main } from '../main.ts';
import { contextHash, CONTEXT_LABEL, imageReference, locateImage } from './image.ts';
import { parseOwned, requireNativeImage, selectOrphans } from './environment.ts';
import { controlFailure } from '../../src/runtime/controls.ts';
import { assemblyArgs } from '../toolchains.ts';
import { configProblems, createArgs, LIMITS, LABEL, parseProbe, probeProblems, SECCOMP_PATH, type ContainerSpec } from './profile.ts';
import { parseStatus, signalName } from './sandboxExecutor.ts';
import { createTar, readTar, TarError } from './tar.ts';
import { dockerFailed, type Docker } from './docker.ts';
import { readFileSync, statSync } from 'node:fs';

const spec: ContainerSpec = {
  name: 'cerne-sbx-0a1b2c3d-case-0-ab12',
  role: 'case',
  runId: '0a1b2c3d-1111-2222-3333-444455556666',
  imageId: `sha256:${'a'.repeat(64)}`,
  maxOutputBytes: 65_536,
  lifetimeSeconds: 40,
  expiresAt: 1_900_000_000_000,
};

describe('tar', () => {
  it('ida e volta de arquivos e pastas, com caminhos longos e binários', () => {
    const binary = Buffer.from(Array.from({ length: 1500 }, (_, i) => i % 256));
    const long = `${'pasta-longa/'.repeat(8)}arquivo.cpp`;
    const tar = createTar([{ path: 'src', mode: 0o755 }, { path: 'src/main.cpp', mode: 0o644, content: Buffer.from('int main() {}\n') }, { path: long, mode: 0o644, content: Buffer.from('x') }, { path: 'bin/program', mode: 0o500, content: binary }]);
    expect(tar.length % 512).toBe(0);
    const out = readTar(tar, ['src/main.cpp', long, 'bin/program'], 1 << 20);
    expect(out.get('src/main.cpp')?.toString()).toBe('int main() {}\n');
    expect(out.get(long)?.toString()).toBe('x');
    expect(out.get('bin/program')).toEqual(binary);
  });

  it('o `tar` do sistema entende o que o Runtime escreve (nomes, modos e pastas)', async () => {
    const archive = createTar([{ path: 'src', mode: 0o755 }, { path: 'src/a.cpp', mode: 0o644, content: Buffer.from('abc') }, { path: 'bin/p', mode: 0o500, content: Buffer.from('#!') }]);
    // Só o `tar` do sistema (bsdtar no Windows e no macOS, GNU tar no Linux): utilitários de shell não são presumidos.
    // A listagem detalhada mostra os modos *gravados no arquivo*, lidos pelo próprio tar, em qualquer sistema de arquivos.
    const listed = new Map(
      execFileSync('tar', ['-tvf', '-'], { input: archive })
        .toString()
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => {
          const fields = line.trim().split(/\s+/);
          return [fields[fields.length - 1].replace(/\/$/, ''), fields[0]] as const;
        }),
    );
    expect(listed.get('src')).toBe('drwxr-xr-x');
    expect(listed.get('src/a.cpp')).toBe('-rw-r--r--');
    expect(listed.get('bin/p')).toBe('-r-x------');

    const dir = await mkdtemp(join(tmpdir(), 'cerne-tar-'));
    try {
      execFileSync('tar', ['-x', '--no-same-owner', '-C', dir, '-f', '-'], { input: archive });
      expect(readFileSync(join(dir, 'src', 'a.cpp'), 'utf8')).toBe('abc');
      expect(readFileSync(join(dir, 'bin', 'p'), 'utf8')).toBe('#!');
      expect(statSync(join(dir, 'src')).isDirectory()).toBe(true);
      if (process.platform !== 'win32') {
        // Permissões POSIX de verdade no disco. No NTFS não há bits de modo: o Windows só reflete o atributo
        // somente-leitura, por isso lá o modo é conferido na listagem acima, e não no arquivo extraído.
        expect(statSync(join(dir, 'bin', 'p')).mode & 0o777).toBe(0o500);
        expect(statSync(join(dir, 'src', 'a.cpp')).mode & 0o777).toBe(0o644);
      }
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('só devolve os nomes pedidos e recusa o que não é arquivo comum, soma errada ou tamanho acima do limite', () => {
    const tar = createTar([{ path: 'stdout', mode: 0o600, content: Buffer.from('ok') }, { path: 'outro', mode: 0o600, content: Buffer.from('x') }]);
    expect([...readTar(tar, ['stdout'], 10).keys()]).toEqual(['stdout']);
    expect(() => readTar(tar, ['stdout'], 1)).toThrow(TarError);
    const link = Buffer.from(tar);
    link[156] = '2'.charCodeAt(0); // symlink
    expect(() => readTar(link, ['stdout'], 10)).toThrow(/soma de verificação|tipo de entrada/);
    const corrupt = Buffer.from(tar);
    corrupt[0] ^= 0xff;
    expect(() => readTar(corrupt, ['stdout'], 10)).toThrow(/soma de verificação/);
    const twice = Buffer.concat([tar.subarray(0, 1024), tar]);
    expect(() => readTar(twice, ['stdout'], 10)).toThrow(/duas vezes/);
    expect(() => readTar(tar.subarray(0, 700), ['stdout'], 10)).toThrow(/truncado/);
  });
});

describe('perfil de isolamento (argumentos de docker create)', () => {
  const args = createArgs(spec);
  const value = (flag: string) => args[args.indexOf(flag) + 1];

  it('exige cada proteção obrigatória', () => {
    expect(value('--user')).toBe('10001:10001');
    expect(value('--network')).toBe('none');
    expect(value('--cap-drop')).toBe('ALL');
    expect(args).toContain('--read-only');
    expect(args).toContain('--rm');
    expect(args.filter((_a, i) => args[i - 1] === '--security-opt')).toEqual(['no-new-privileges', `seccomp=${SECCOMP_PATH}`]);
    expect(value('--cgroupns')).toBe('private');
    expect(value('--ipc')).toBe('private');
    expect(value('--pull')).toBe('never');
    expect(value('--memory')).toBe(String(LIMITS.case.memoryBytes));
    expect(value('--memory-swap')).toBe(value('--memory'));
    expect(value('--cpus')).toBe('1');
    expect(value('--pids-limit')).toBe(String(LIMITS.case.pids));
    expect(args.filter((_a, i) => args[i - 1] === '--tmpfs').map((t) => t.split(':')[0]).sort()).toEqual(['/tmp', '/work', '/work/io']);
    // O que roda é a imagem verificada (pelo ID) com tini; nada além disso.
    expect(args.slice(args.indexOf(spec.imageId))).toEqual([spec.imageId, '--', 'sleep', '40']);
  });

  it('nunca monta nada, nem dá privilégio, nem compartilha namespaces do host', () => {
    for (const forbidden of ['--privileged', '-v', '--volume', '--mount', '--device', '--cap-add', '--pid', '--userns', '--uts', '--add-host', '--publish', '-p', '--volumes-from', '--security-opt=seccomp=unconfined']) {
      expect(args).not.toContain(forbidden);
    }
    expect(args.join(' ')).not.toMatch(/docker\.sock|unconfined|\/var\/run|host/);
    // Só o perfil seccomp (lido pelo CLI do Docker) aponta para o repositório.
    expect(args.filter((a) => a.includes(process.cwd()) && !a.startsWith('seccomp='))).toEqual([]);
  });

  it('o ambiente do container é só o do perfil', () => {
    const env = args.filter((_a, i) => args[i - 1] === '--env');
    expect(env.map((e) => e.split('=')[0]).sort()).toEqual(['HOME', 'LANG', 'PATH', 'TMPDIR']);
  });

  it('os rótulos de propriedade identificam a execução e o prazo', () => {
    const labels = args.filter((_a, i) => args[i - 1] === '--label');
    expect(labels).toContain(`${LABEL.owner}=sandbox`);
    expect(labels).toContain(`${LABEL.run}=${spec.runId}`);
    expect(labels).toContain(`${LABEL.expires}=${spec.expiresAt}`);
  });

  it('o build tem limites próprios e a saída de cada caso dimensiona o tmpfs de I/O', () => {
    const build = createArgs({ ...spec, role: 'build', name: 'cerne-sbx-0a1b2c3d-build-ab12' });
    expect(build[build.indexOf('--memory') + 1]).toBe(String(LIMITS.build.memoryBytes));
    const big = createArgs({ ...spec, maxOutputBytes: 1_000_000 }).find((a) => a.startsWith('/work/io:'))!;
    const small = args.find((a) => a.startsWith('/work/io:'))!;
    expect(Number(/size=(\d+)/.exec(big)![1])).toBeGreaterThan(Number(/size=(\d+)/.exec(small)![1]));
  });
});

describe('verificação da configuração aplicada (docker inspect real)', () => {
  /** `docker inspect` de um container criado de verdade com createArgs (Docker 29.9.3). */
  const real = JSON.parse(readFileSync(new URL('./fixtures/inspect-case.json', import.meta.url), 'utf8'));
  const realSpec: ContainerSpec = { ...spec, imageId: real.Image };
  const change = (fn: (x: any) => void) => {
    const copy = structuredClone(real);
    fn(copy);
    return configProblems(copy, realSpec);
  };

  it('o que o Docker aplicou ao perfil é aceito', () => {
    expect(configProblems(real, realSpec)).toEqual([]);
  });

  it.each([
    ['privileged', (x: any) => (x.HostConfig.Privileged = true), /privileged/],
    ['capabilities', (x: any) => (x.HostConfig.CapDrop = []), /capabilities/],
    ['cap-add', (x: any) => (x.HostConfig.CapAdd = ['SYS_ADMIN']), /capabilities/],
    ['rede', (x: any) => (x.HostConfig.NetworkMode = 'host'), /rede/],
    ['raiz gravável', (x: any) => (x.HostConfig.ReadonlyRootfs = false), /raiz gravável/],
    ['no-new-privileges', (x: any) => (x.HostConfig.SecurityOpt = x.HostConfig.SecurityOpt.filter((s: string) => !s.startsWith('no-new'))), /no-new-privileges/],
    ['seccomp', (x: any) => (x.HostConfig.SecurityOpt = ['no-new-privileges']), /seccomp/],
    ['seccomp unconfined', (x: any) => (x.HostConfig.SecurityOpt = ['no-new-privileges', 'seccomp=unconfined']), /unconfined/],
    ['pid do host', (x: any) => (x.HostConfig.PidMode = 'host'), /processos do host/],
    ['ipc do host', (x: any) => (x.HostConfig.IpcMode = 'host'), /IPC/],
    ['cgroup do host', (x: any) => (x.HostConfig.CgroupnsMode = 'host'), /cgroup/],
    ['userns do host', (x: any) => (x.HostConfig.UsernsMode = 'host'), /usuários/],
    ['bind', (x: any) => (x.HostConfig.Binds = ['/home/user:/h']), /montados/],
    ['volume', (x: any) => x.Mounts.push({ Type: 'bind', Source: '/', Destination: '/host' }), /não é tmpfs/],
    ['socket', (x: any) => x.Mounts.push({ Type: 'bind', Source: '/var/run/docker.sock', Destination: '/var/run/docker.sock' }), /não é tmpfs/],
    ['dispositivo', (x: any) => (x.HostConfig.Devices = [{ PathOnHost: '/dev/sda' }]), /dispositivos/],
    ['porta', (x: any) => (x.HostConfig.PortBindings = { '80/tcp': [{}] }), /portas/],
    ['memória', (x: any) => (x.HostConfig.Memory = 0), /memória/],
    ['swap', (x: any) => (x.HostConfig.MemorySwap = -1), /swap/],
    ['CPU', (x: any) => (x.HostConfig.NanoCpus = 0), /CPU/],
    ['processos', (x: any) => (x.HostConfig.PidsLimit = -1), /processos/],
    ['usuário', (x: any) => (x.Config.User = 'root'), /usuário/],
    ['imagem trocada', (x: any) => (x.Image = `sha256:${'b'.repeat(64)}`), /imagem/],
    ['ambiente', (x: any) => x.Config.Env.push('AWS_SECRET_ACCESS_KEY=x'), /variáveis de ambiente/],
    ['tmpfs extra', (x: any) => (x.HostConfig.Tmpfs['/etc'] = 'rw'), /tmpfs inesperados/],
    ['tmpfs executável em /tmp', (x: any) => (x.HostConfig.Tmpfs['/tmp'] = x.HostConfig.Tmpfs['/tmp'].replace('noexec', 'exec')), /execução/],
    ['tmpfs maior', (x: any) => (x.HostConfig.Tmpfs['/work'] = x.HostConfig.Tmpfs['/work'].replace(/size=\d+/, 'size=99999999999')), /tamanho/],
    ['rótulos', (x: any) => (x.Config.Labels = {}), /rótulos/],
  ])('recusa: %s', (_name, mutate, expected) => {
    const problems = change(mutate);
    expect(problems.length).toBeGreaterThan(0);
    expect(problems.join(' | ')).toMatch(expected);
  });
});

describe('probe e relato do supervisor', () => {
  const good = 'uid=10001\ncap_eff=0000000000000000\nno_new_privs=1\nseccomp=2\nforeign_interfaces=0\n';
  it('aceita o isolamento exigido', () => {
    expect(probeProblems(parseProbe(good)!)).toEqual([]);
  });
  it.each([
    ['uid=0', 'uid=10001', 'uid=0'],
    ['capabilities', 'cap_eff=0000000000000000', 'cap_eff=00000000a80425fb'],
    ['no-new-privs', 'no_new_privs=1', 'no_new_privs=0'],
    ['seccomp', 'seccomp=2', 'seccomp=0'],
    ['rede', 'foreign_interfaces=0', 'foreign_interfaces=2'],
  ])('reprova: %s', (_name, from, to) => {
    expect(probeProblems(parseProbe(good.replace(from, to))!)).toHaveLength(1);
  });
  it('lixo não é um probe', () => {
    expect(parseProbe('')).toBeNull();
    expect(parseProbe(good.replace('cap_eff=0000000000000000', 'cap_eff=zz'))).toBeNull();
  });

  it('interpreta o status do supervisor e exige a linha final', () => {
    expect(parseStatus('version=1\nexit=3\nelapsed_ms=12\nstdout_bytes=1\nstderr_bytes=0\nleftover=2\noom_kills=0\nend=1\n')).toMatchObject({ exit: 3, elapsedMs: 12, leftover: 2, complete: true });
    expect(parseStatus('version=1\nsignal=11\nend=1\n')).toMatchObject({ signal: 11, exit: undefined });
    expect(parseStatus('version=1\ntimeout=1\nend=1\n').timeout).toBe(true);
    expect(parseStatus('version=1\nexit=0\n').complete).toBe(false);
    expect(parseStatus('exit=0\nend=1\n').complete).toBe(false);
    expect(signalName(11)).toBe('SIGSEGV');
    expect(signalName(40)).toBe('SIG40');
  });

  it('distingue falha do Docker de saída do compilador', () => {
    const r = (stderr: string, exitCode = 1) => ({ stderr: Buffer.from(stderr), exitCode });
    expect(dockerFailed(r('Error response from daemon: No such container: x\n'))).toBe(true);
    expect(dockerFailed(r('OCI runtime exec failed: exec failed\n', 126))).toBe(true);
    expect(dockerFailed(r("main.cpp:1:5: error: 'x' was not declared in this scope\n"))).toBe(false);
    // Um texto parecido, mas que não abre a saída, é do programa.
    expect(dockerFailed(r("main.cpp:1:2: error: #error Error response from daemon: x\n"))).toBe(false);
  });
});

describe('localização da imagem (decisão sobre as respostas do Docker; o Docker real é de verify:sandbox)', () => {
  const reference = imageReference();
  const id = `sha256:${'b'.repeat(64)}`;
  const denied = { exitCode: 1, stdout: '\n', stderr: `Error response from daemon: No such image: ${reference}\n` };
  const described = (label = contextHash()) => ({ exitCode: 0, stdout: JSON.stringify({ Id: id, Os: 'linux', Architecture: 'arm64', Config: { Labels: { [CONTEXT_LABEL]: label } } }), stderr: '' });
  const listed = (...ids: string[]) => ({ exitCode: 0, stdout: ids.map((x) => `${x}\n`).join(''), stderr: '' });
  /** Responde a cada comando pela sua última palavra; o que não foi previsto é erro do teste. */
  const docker = (answers: Record<string, { exitCode: number; stdout: string; stderr: string }>) => {
    const calls: string[][] = [];
    const call = async (args: string[]) => {
      calls.push(args);
      const r = answers[args[args.length - 1]];
      if (!r) throw new Error(`comando inesperado: ${args.join(' ')}`);
      return { exitCode: r.exitCode, stdout: Buffer.from(r.stdout), stderr: Buffer.from(r.stderr), timedOut: false, cancelled: false, overflow: false, durationMs: 1 };
    };
    return { calls, docker: { call } as unknown as Docker };
  };
  const list = `reference=${reference}`;

  it('achada pelo nome, nada mais é perguntado', async () => {
    const { docker: d, calls } = docker({ [reference]: described() });
    expect((await locateImage(d)).id).toBe(id);
    expect(calls).toHaveLength(1);
  });

  it('negada pelo nome, mas listada: é inspecionada pelo ID', async () => {
    const { docker: d, calls } = docker({ [reference]: denied, [list]: listed(id, id), [id]: described() });
    expect(await locateImage(d)).toMatchObject({ reference, id });
    expect(calls.map((c) => c.slice(0, 2).join(' '))).toEqual(['image inspect', 'image ls', 'image inspect']);
  });

  it('ausente de verdade, ou listada de forma ambígua: a recusa continua a mesma', async () => {
    for (const answer of [listed(), listed(id, `sha256:${'c'.repeat(64)}`), listed('qualquer-coisa'), { exitCode: 1, stdout: '', stderr: 'erro' }]) {
      await expect(locateImage(docker({ [reference]: denied, [list]: answer }).docker)).rejects.toThrow('não existe nesta máquina');
    }
  });

  it('o rótulo do contexto vale também para a imagem achada pelo ID', async () => {
    await expect(locateImage(docker({ [reference]: denied, [list]: listed(id), [id]: described('outro') }).docker)).rejects.toThrow('não foi construída a partir do contexto atual');
  });

  it('outro erro do Docker não vira busca por ID', async () => {
    const { docker: d, calls } = docker({ [reference]: { exitCode: 1, stdout: '', stderr: 'Cannot connect to the Docker daemon\n' } });
    await expect(locateImage(d)).rejects.toThrow('Não foi possível inspecionar');
    expect(calls).toHaveLength(1);
  });
});

describe('propriedade dos containers', () => {
  const row = (over: Record<string, unknown> = {}, labels = `${LABEL.owner}=sandbox,${LABEL.run}=${spec.runId},${LABEL.role}=case,${LABEL.expires}=2000,${LABEL.pid}=99`) =>
    JSON.stringify({ ID: 'abcdef012345', Names: spec.name, State: 'running', Labels: labels, ...over });

  it('reconhece só o que tem TODOS os sinais de propriedade', () => {
    expect(parseOwned([row()])).toHaveLength(1);
    expect(parseOwned([row({ Names: 'projeto-x' })])).toEqual([]); // rótulos, mas nome de outro
    expect(parseOwned([row({}, 'com.docker.compose.project=x')])).toEqual([]); // nome parecido, sem rótulos
    expect(parseOwned([row({}, `${LABEL.owner}=outro,${LABEL.run}=${spec.runId},${LABEL.expires}=1,${LABEL.pid}=1`)])).toEqual([]);
    expect(parseOwned([row({}, `${LABEL.owner}=sandbox,${LABEL.run}=nao-uuid,${LABEL.expires}=1,${LABEL.pid}=1`)])).toEqual([]);
    expect(parseOwned([row({}, `${LABEL.owner}=sandbox,${LABEL.run}=ffffffff-1111-2222-3333-444455556666,${LABEL.expires}=1,${LABEL.pid}=1`)])).toEqual([]); // execução que não bate com o nome
    expect(parseOwned([row({ ID: 'não-é-id' })])).toEqual([]);
    expect(parseOwned(['{não json', ''])).toEqual([]);
  });

  it('órfão = parado ou com prazo vencido; em uso e dentro do prazo, fica', () => {
    const [c] = parseOwned([row()]);
    expect(selectOrphans([c], 1000, false)).toEqual({ remove: [], keep: [c] });
    expect(selectOrphans([c], 3000, false).remove).toEqual([c]);
    expect(selectOrphans([{ ...c, state: 'exited' }], 1000, false).remove).toHaveLength(1);
    // `created` é um container ainda iniciando: só é órfão sem o CLI que o criou, ou vencido.
    const created = { ...c, state: 'created' };
    expect(selectOrphans([created], 1000, false, () => true).keep).toEqual([created]);
    expect(selectOrphans([created], 1000, false, () => false).remove).toEqual([created]);
    expect(selectOrphans([created], 3000, false, () => true).remove).toEqual([created]);
    expect(selectOrphans([c], 1000, true).remove).toEqual([c]);
  });
});

describe('imagem versionada', () => {
  it('o hash do contexto é estável e a etiqueta o carrega', () => {
    const hash = contextHash();
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(imageReference(hash)).toBe(`cerne-sandbox:1-${hash.slice(0, 12)}`);
    expect(contextHash()).toBe(hash);
  });
  it('a base do Dockerfile é fixada por digest e o supervisor roda sem privilégios', () => {
    const dockerfile = readFileSync(new URL('../../docker/sandbox/Dockerfile', import.meta.url), 'utf8');
    expect(dockerfile).toMatch(/^FROM ubuntu:24\.04@sha256:[0-9a-f]{64}$/m);
    expect(dockerfile).toMatch(/^USER 10001:10001$/m);
    expect(dockerfile).not.toMatch(/\bsudo\b|chmod\s+[0-7]*[2367][0-7]{2}\s|setuid|--privileged/);
  });
  it('o perfil seccomp nega por padrão, libera só AF_UNIX para socket e remove memfd_create', () => {
    const profile = JSON.parse(readFileSync(SECCOMP_PATH, 'utf8'));
    expect(profile.defaultAction).toBe('SCMP_ACT_ERRNO');
    const rules = (name: string) => profile.syscalls.filter((s: { names: string[] }) => s.names.includes(name));
    expect(rules('socket')).toHaveLength(1);
    expect(rules('socket')[0].args).toEqual([{ index: 0, value: 1, op: 'SCMP_CMP_EQ' }]);
    for (const gone of ['memfd_create', 'process_vm_readv', 'process_vm_writev', 'name_to_handle_at', 'pidfd_open']) expect(rules(gone)).toEqual([]);
    // Continua compatível com o que os sanitizers precisam.
    for (const needed of ['ptrace', 'mmap', 'clone', 'close_range', 'personality']) expect(rules(needed).length).toBeGreaterThan(0);
  });
});

describe('CLI: modalidades e recusas (sem Docker)', () => {
  const io = () => {
    const lines: string[] = [];
    return { lines, io: { out: (l: string) => lines.push(l), err: (l: string) => lines.push(l) } };
  };
  async function manifest(): Promise<{ path: string; dir: string; marker: string }> {
    const dir = await mkdtemp(join(tmpdir(), 'cerne-cli-'));
    const marker = join(dir, 'rodou');
    await writeFile(join(dir, 'm.json'), JSON.stringify({ format: 'cerne-runtime-manifest', version: 1, id: 'cli-test', title: 'CLI', files: [{ path: 'main.cpp', content: `#include <cstdio>\nint main() { if (FILE* f = std::fopen(${JSON.stringify(marker)}, "w")) std::fclose(f); }\n` }], cases: [{ label: 'a', stdin: '' }] }));
    return { path: join(dir, 'm.json'), dir, marker };
  }

  it('sem Docker no PATH, --sandbox é recusado e nada é executado no host', async () => {
    const { path, dir, marker } = await manifest();
    const saved = process.env.PATH;
    process.env.PATH = '/nonexistent-cerne';
    try {
      const sink = io();
      expect(await main(['run', path, '--sandbox', '--out', join(dir, 'r.json')], sink.io, new AbortController().signal)).toBe(EXIT.unsupported);
      expect(sink.lines.join('\n')).toMatch(/docker.*PATH/);
      expect(sink.lines.join('\n')).not.toMatch(/sem isolamento/);
      expect(await exists(marker)).toBe(false);
      expect(await exists(join(dir, 'r.json'))).toBe(false);
    } finally {
      process.env.PATH = saved;
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('exige escolher UMA modalidade', async () => {
    const { path, dir } = await manifest();
    try {
      const none = io();
      expect(await main(['run', path], none.io, new AbortController().signal)).toBe(EXIT.untrusted);
      expect(none.lines.join('\n')).toMatch(/--sandbox[\s\S]*--trust-host-code/);
      expect(await main(['run', path, '--sandbox', '--trust-host-code'], io().io, new AbortController().signal)).toBe(EXIT.invalid);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('o sandbox não oferece MSVC nem aceita família desconhecida, e a sua limpeza não aceita argumentos livres', async () => {
    const { path, dir } = await manifest();
    try {
      expect(await main(['run', path, '--sandbox', '--toolchain', 'msvc'], io().io, new AbortController().signal)).toBe(EXIT.unsupported);
      expect(await main(['run', path, '--sandbox', '--toolchain', '/usr/bin/evil'], io().io, new AbortController().signal)).toBe(EXIT.invalid);
      expect(await main(['sandbox', 'rm', '-rf'], io().io, new AbortController().signal)).toBe(EXIT.invalid);
      expect(await main(['sandbox'], io().io, new AbortController().signal)).toBe(EXIT.invalid);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

import { existsSync } from 'node:fs';
const exists = async (p: string) => existsSync(p);

describe('arquitetura', () => {
  it('só os alvos x86 recebem -masm=intel', () => {
    const args = (target?: string) => assemblyArgs({ family: 'gcc', target }, ['-O1'], 'a.cpp', 'a.s', 'a.o');
    for (const t of ['x86_64-linux-gnu', 'x86_64-pc-windows-msvc', 'x86_64-w64-mingw32', 'i686-linux-gnu']) expect(args(t)).toContain('-masm=intel');
    for (const t of ['aarch64-linux-gnu', 'aarch64-unknown-linux-gnu', 'arm64-apple-darwin27.2.0', undefined]) expect(args(t)).not.toContain('-masm=intel');
  });

  it('recusa uma imagem que só rodaria emulada', () => {
    expect(() => requireNativeImage({ reference: 'x', arch: 'arm64' }, { arch: 'aarch64' })).not.toThrow();
    expect(() => requireNativeImage({ reference: 'x', arch: 'amd64' }, { arch: 'x86_64' })).not.toThrow();
    expect(() => requireNativeImage({ reference: 'x', arch: 'amd64' }, { arch: 'aarch64' })).toThrow(/emulação/);
  });
});

describe('recusa de sanitizer', () => {
  it('diferencia falta de suporte no build de um controle que rodou sem acusar', () => {
    const missing = controlFailure('address', 'clang', { buildOutput: '/usr/bin/ld: cannot find libclang_rt.asan.a\nclang: error: linker command failed' });
    expect(missing).toMatch(/não compilou ou não linkou.*cannot find libclang_rt/);
    const silent = controlFailure('undefined', 'clang', { exitCode: 0, stderr: '' });
    expect(silent).toMatch(/compilou, mas terminou sem o relatório esperado \(código 0\)/);
    for (const m of [missing, silent]) expect(m).toContain('nada foi executado');
  });
});
