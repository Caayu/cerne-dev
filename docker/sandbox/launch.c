/*
 * cerne-launch — supervisor do programa de um exercício, dentro do container.
 *
 *   cerne-launch probe
 *   cerne-launch run <timeout_ms> <max_output_bytes> <io_dir> <cwd> <program>
 *
 * O Runtime não passa nada que venha de um manifesto: o programa é sempre o
 * binário que ele mesmo injetou. O supervisor:
 *   - liga stdin/stdout/stderr do programa a ARQUIVOS em <io_dir> (um tmpfs
 *     limitado), não a pipes: um processo-neto que herde a saída não prende a
 *     execução, e o limite de saída é verificado aqui, dentro do container;
 *   - impõe o tempo limite e o limite de saída encerrando o grupo do programa;
 *   - encerra todo descendente que sobrar (é subreaper) antes de terminar;
 *   - relata em stdout, fora do alcance do programa, como ele terminou.
 *
 * Não é uma fronteira de segurança: o programa roda com o mesmo usuário. O
 * isolamento vem do container (usuário, capabilities, seccomp, rede, limites).
 */
#define _GNU_SOURCE
#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <limits.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/prctl.h>
#include <sys/resource.h>
#include <sys/stat.h>
#include <sys/syscall.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

extern char **environ;

static long long now_ms(void) {
  struct timespec ts;
  clock_gettime(CLOCK_MONOTONIC, &ts);
  return (long long)ts.tv_sec * 1000 + ts.tv_nsec / 1000000;
}

static void pause_ms(long ms) {
  struct timespec ts = {ms / 1000, (ms % 1000) * 1000000L};
  nanosleep(&ts, NULL);
}

/* Primeira linha de `path` que começa com `key`, ou -1. */
static long long field(const char *path, const char *key) {
  FILE *f = fopen(path, "r");
  char line[256];
  long long value = -1;
  if (!f) return -1;
  while (fgets(line, sizeof line, f)) {
    size_t n = strlen(key);
    if (strncmp(line, key, n) == 0) {
      value = strtoll(line + n, NULL, 0);
      break;
    }
  }
  fclose(f);
  return value;
}

static void hex_field(const char *key, char *out, size_t size) {
  FILE *f = fopen("/proc/self/status", "r");
  char line[256];
  snprintf(out, size, "?");
  if (!f) return;
  while (fgets(line, sizeof line, f)) {
    size_t n = strlen(key);
    if (strncmp(line, key, n) == 0) {
      char *p = line + n;
      while (*p == ' ' || *p == '\t') p++;
      p[strcspn(p, "\n")] = 0;
      snprintf(out, size, "%s", p);
      break;
    }
  }
  fclose(f);
}

/*
 * Se a interface está ativa (IFF_UP). Sem conseguir ler, conta como ativa.
 * O kernel pode criar em todo namespace de rede dispositivos de túnel inativos
 * (tunl0, sit0, ip6tnl0…: é o caso do kernel do Docker Desktop), e sem
 * CAP_NET_ADMIN nada aqui dentro consegue ativá-los.
 */
static int interface_up(const char *name) {
  char path[128];
  long flags = 1;
  snprintf(path, sizeof path, "/sys/class/net/%.64s/flags", name);
  FILE *f = fopen(path, "r");
  if (!f) return 1;
  if (fscanf(f, "%li", &flags) != 1) flags = 1;
  fclose(f);
  return (flags & 1) != 0;
}

/* Interfaces de rede ativas além de `lo`. */
static int foreign_interfaces(void) {
  FILE *f = fopen("/proc/net/dev", "r");
  char line[512];
  int count = 0, row = 0;
  if (!f) return -1;
  while (fgets(line, sizeof line, f)) {
    char *colon = strchr(line, ':');
    if (++row <= 2 || !colon) continue;
    *colon = 0;
    char *name = line;
    while (*name == ' ') name++;
    if (strcmp(name, "lo") != 0 && interface_up(name)) count++;
  }
  fclose(f);
  return count;
}

static long long oom_kills(void) {
  long long v = field("/sys/fs/cgroup/memory.events", "oom_kill ");
  if (v < 0) v = field("/sys/fs/cgroup/memory/memory.oom_control", "oom_kill ");
  return v;
}

static int probe(void) {
  char uid[64], caps[64], nnp[16], seccomp[16];
  hex_field("Uid:", uid, sizeof uid);
  hex_field("CapEff:", caps, sizeof caps);
  hex_field("NoNewPrivs:", nnp, sizeof nnp);
  hex_field("Seccomp:", seccomp, sizeof seccomp);
  printf("uid=%d\ncap_eff=%s\nno_new_privs=%s\nseccomp=%s\nforeign_interfaces=%d\n", (int)geteuid(), caps, nnp, seccomp, foreign_interfaces());
  return 0;
}

static void kill_descendants(int *killed) {
  /* Processos que sobraram são filhos nossos (subreaper), diretos ou órfãos reparentados. */
  for (int round = 0; round < 400; round++) {
    DIR *d = opendir("/proc");
    struct dirent *e;
    int found = 0;
    if (!d) return;
    while ((e = readdir(d))) {
      char path[64];
      long pid = strtol(e->d_name, NULL, 10);
      if (pid <= 1 || pid == (long)getpid()) continue;
      snprintf(path, sizeof path, "/proc/%ld/stat", pid);
      FILE *f = fopen(path, "r");
      char buf[1024];
      if (!f) continue;
      if (fgets(buf, sizeof buf, f)) {
        char *rp = strrchr(buf, ')');
        long ppid = -1;
        char state = '?';
        if (rp && sscanf(rp + 2, "%c %ld", &state, &ppid) == 2 && ppid == (long)getpid() && state != 'Z') {
          kill((pid_t)pid, SIGKILL);
          (*killed)++;
          found = 1;
        }
      }
      fclose(f);
    }
    closedir(d);
    while (waitpid(-1, NULL, WNOHANG) > 0) {}
    if (!found) return;
    pause_ms(5);
  }
}

static long long file_size(const char *path) {
  struct stat st;
  return stat(path, &st) == 0 ? (long long)st.st_size : -1;
}

static int run(char **argv) {
  char *end;
  long long timeout_ms = strtoll(argv[0], &end, 10);
  if (*end || timeout_ms < 1 || timeout_ms > 600000) return 64;
  long long max_output = strtoll(argv[1], &end, 10);
  if (*end || max_output < 1 || max_output > 100000000) return 64;
  const char *io = argv[2], *cwd = argv[3], *program = argv[4];
  if (io[0] != '/' || cwd[0] != '/' || program[0] != '/') return 64;

  char in_path[PATH_MAX], out_path[PATH_MAX], err_path[PATH_MAX];
  snprintf(in_path, sizeof in_path, "%s/stdin", io);
  snprintf(out_path, sizeof out_path, "%s/stdout", io);
  snprintf(err_path, sizeof err_path, "%s/stderr", io);
  int in_fd = open(in_path, O_RDONLY | O_CLOEXEC);
  int out_fd = open(out_path, O_WRONLY | O_CREAT | O_EXCL | O_CLOEXEC, 0600);
  int err_fd = open(err_path, O_WRONLY | O_CREAT | O_EXCL | O_CLOEXEC, 0600);
  if (in_fd < 0 || out_fd < 0 || err_fd < 0) {
    printf("error=io: %s\n", strerror(errno));
    return 0;
  }
  int exec_pipe[2];
  if (pipe2(exec_pipe, O_CLOEXEC) != 0) return 70;

  prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0);
  prctl(PR_SET_CHILD_SUBREAPER, 1, 0, 0, 0);
  long long oom_before = oom_kills();
  long long started = now_ms();

  pid_t child = fork();
  if (child < 0) {
    printf("error=fork: %s\n", strerror(errno));
    return 0;
  }
  if (child == 0) {
    setsid();
    struct rlimit no_core = {0, 0};
    setrlimit(RLIMIT_CORE, &no_core);
    if (dup2(in_fd, 0) < 0 || dup2(out_fd, 1) < 0 || dup2(err_fd, 2) < 0) _exit(126);
    if (syscall(SYS_close_range, 3U, ~0U, 4U) != 0) { /* 4 = CLOSE_RANGE_CLOEXEC; o resto é CLOEXEC */ }
    if (chdir(cwd) != 0) {
      int e = errno;
      (void)!write(exec_pipe[1], &e, sizeof e);
      _exit(126);
    }
    char *args[] = {(char *)program, NULL};
    execve(program, args, environ);
    int e = errno;
    (void)!write(exec_pipe[1], &e, sizeof e);
    _exit(127);
  }
  close(exec_pipe[1]);
  close(in_fd);

  int status = 0, exited = 0, timed_out = 0, output_limited = 0;
  long long deadline = started + timeout_ms;
  while (!exited) {
    pid_t r = waitpid(child, &status, WNOHANG);
    if (r == child) { exited = 1; break; }
    long long t = now_ms();
    if (file_size(out_path) > max_output || file_size(err_path) > max_output) {
      output_limited = 1;
      kill(-child, SIGKILL);
      kill(child, SIGKILL);
      waitpid(child, &status, 0);
      exited = 1;
    } else if (t >= deadline) {
      timed_out = 1;
      kill(-child, SIGKILL);
      kill(child, SIGKILL);
      waitpid(child, &status, 0);
      exited = 1;
    } else {
      pause_ms(2);
    }
  }
  long long elapsed = now_ms() - started;

  int exec_errno = 0;
  ssize_t got = read(exec_pipe[0], &exec_errno, sizeof exec_errno);

  int leftover = 0;
  kill(-child, SIGKILL);
  kill_descendants(&leftover);

  long long oom_after = oom_kills();
  printf("version=1\n");
  if (got == (ssize_t)sizeof exec_errno) printf("error=exec: %s\n", strerror(exec_errno));
  else if (timed_out) printf("timeout=1\n");
  else if (output_limited) printf("output_limit=1\n");
  else if (WIFEXITED(status)) printf("exit=%d\n", WEXITSTATUS(status));
  else if (WIFSIGNALED(status)) printf("signal=%d\n", WTERMSIG(status));
  printf("elapsed_ms=%lld\nstdout_bytes=%lld\nstderr_bytes=%lld\nleftover=%d\noom_kills=%lld\n", elapsed, file_size(out_path), file_size(err_path), leftover,
         oom_before >= 0 && oom_after >= oom_before ? oom_after - oom_before : -1);
  printf("end=1\n");
  return 0;
}

int main(int argc, char **argv) {
  if (argc == 2 && strcmp(argv[1], "probe") == 0) return probe();
  if (argc == 7 && strcmp(argv[1], "run") == 0) return run(argv + 2);
  fprintf(stderr, "uso: cerne-launch probe | run <timeout_ms> <max_output_bytes> <io_dir> <cwd> <program>\n");
  return 64;
}
