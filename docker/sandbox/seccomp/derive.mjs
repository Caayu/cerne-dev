// Deriva seccomp.json do perfil padrão do moby (https://github.com/moby/profiles, seccomp/default.json).
//
//   node docker/sandbox/seccomp/derive.mjs <default.json> > docker/sandbox/seccomp.json
//
// O perfil padrão já nega tudo o que não lista e libera por capability (que o Runtime remove
// com --cap-drop ALL) as chamadas administrativas. A derivação o estreita ainda mais:
//   - socket: só AF_UNIX (a rede já é desabilitada; nenhum exercício precisa de AF_INET/NETLINK/...);
//   - memfd_create, name_to_handle_at, pidfd_open, process_vm_readv/writev: removidas;
//     (memfd_create + execveat é o caminho clássico para executar código fora de um tmpfs noexec);
//   - ptrace permanece: o LeakSanitizer precisa dele para parar as threads do próprio programa.
// O Debugger Workbench futuro terá um perfil próprio, revisado à parte.
import { readFileSync } from 'node:fs';

const REMOVE = new Set(['memfd_create', 'name_to_handle_at', 'pidfd_open', 'process_vm_readv', 'process_vm_writev']);
const profile = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const AF_UNIX = 1;

const syscalls = [];
for (const rule of profile.syscalls) {
  const names = rule.names.filter((n) => !REMOVE.has(n));
  if (!names.length) continue;
  const isSocketArg = names.length === 1 && (names[0] === 'socket' || names[0] === 'socketpair') && rule.args;
  if (isSocketArg) {
    // Mantém apenas a regra que libera AF_UNIX (para `socket`, a original era "< 3": UNIX e INET).
    const only = rule.args.length === 1 && rule.args[0].op === 'SCMP_CMP_LT' ? [{ ...rule.args[0], op: 'SCMP_CMP_EQ', value: AF_UNIX }] : rule.args.filter((a) => a.value === AF_UNIX);
    if (!only.length) continue;
    syscalls.push({ ...rule, names, args: only });
  } else syscalls.push({ ...rule, names });
}

const out = { ...profile, syscalls };
process.stdout.write(`${JSON.stringify(out, null, '\t')}\n`);
