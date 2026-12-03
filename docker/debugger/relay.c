/*
 * cerne-relay — entrada e saída do programa depurado, dentro do container.
 *
 *   cerne-relay <max_output_bytes>
 *
 * Cria dois pseudoterminais (um para stdout, outro para stderr) e escreve em
 * stdout a linha "ready <pts de stdout> <pts de stderr>". O GDB inicia o
 * programa com a saída ligada a eles, e o relay repassa o que chega em quadros:
 *
 *   1 byte de tipo ('O' stdout, 'E' stderr, 'T' limite atingido)
 *   4 bytes de tamanho (big-endian), seguidos dos dados
 *
 * Por que pseudoterminais e não arquivos: a libc bufferiza stdout por linha em
 * um terminal e em blocos fora dele. Com blocos, o texto escrito antes de um
 * breakpoint só apareceria no fim do programa.
 *
 * O stdin do relay é o fio da sessão: um byte 'r' zera o limite de saída (novo
 * início do programa) e o fim do arquivo quer dizer que o serviço local morreu
 * ou largou a sessão. Nesse caso o relay encerra o PID 1, e com ele o container
 * inteiro: nada fica para trás mesmo que o serviço seja morto à força.
 */
#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <poll.h>
#include <signal.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <termios.h>
#include <unistd.h>

static int write_all(const void *data, size_t size) {
  const char *p = data;
  while (size > 0) {
    ssize_t n = write(1, p, size);
    if (n < 0) {
      if (errno == EINTR) continue;
      return -1;
    }
    p += n;
    size -= (size_t)n;
  }
  return 0;
}

static int frame(char kind, const void *data, uint32_t size) {
  unsigned char head[5] = {(unsigned char)kind, (unsigned char)(size >> 24), (unsigned char)(size >> 16), (unsigned char)(size >> 8), (unsigned char)size};
  if (write_all(head, sizeof head) != 0) return -1;
  return size ? write_all(data, size) : 0;
}

/* Abre um par; o lado escravo fica aberto aqui para o mestre não ver EIO entre dois inícios do programa. */
static int open_pty(char *name, size_t size) {
  int master = posix_openpt(O_RDWR | O_NOCTTY | O_CLOEXEC);
  if (master < 0 || grantpt(master) != 0 || unlockpt(master) != 0) return -1;
  if (ptsname_r(master, name, size) != 0) return -1;
  int slave = open(name, O_RDWR | O_NOCTTY | O_CLOEXEC);
  struct termios raw;
  if (slave < 0 || tcgetattr(slave, &raw) != 0) return -1;
  cfmakeraw(&raw); /* sem eco e sem trocar \n por \r\n: os bytes são os do programa */
  if (tcsetattr(slave, TCSANOW, &raw) != 0) return -1;
  return master;
}

int main(int argc, char **argv) {
  if (argc != 2) return 64;
  char *end;
  long long limit = strtoll(argv[1], &end, 10);
  if (*end || limit < 1024 || limit > 100000000) return 64;

  char names[2][64];
  struct pollfd fds[3] = {{.fd = 0, .events = POLLIN}};
  for (int i = 0; i < 2; i++) {
    int fd = open_pty(names[i], sizeof names[i]);
    if (fd < 0) {
      fprintf(stderr, "pty: %s\n", strerror(errno));
      return 70;
    }
    fds[i + 1] = (struct pollfd){.fd = fd, .events = POLLIN};
  }
  dprintf(1, "ready %s %s\n", names[0], names[1]);

  long long sent = 0;
  int limited = 0;
  char buffer[8192];
  for (;;) {
    if (poll(fds, 3, -1) < 0) {
      if (errno == EINTR) continue;
      return 70;
    }
    if (fds[0].revents) {
      ssize_t n = read(0, buffer, sizeof buffer);
      if (n == 0 || (n < 0 && errno != EINTR)) {
        kill(1, SIGTERM);
        return 0;
      }
      for (ssize_t i = 0; i < n; i++) {
        if (buffer[i] == 'r') sent = 0, limited = 0;
      }
    }
    for (int i = 1; i < 3; i++) {
      if (!(fds[i].revents & POLLIN)) continue;
      ssize_t n = read(fds[i].fd, buffer, sizeof buffer);
      if (n <= 0) continue;
      /* Além do limite a saída é lida e descartada: o programa não trava escrevendo. */
      if (sent >= limit) {
        if (!limited && frame('T', NULL, 0) != 0) return 70;
        limited = 1;
        continue;
      }
      if (n > limit - sent) n = (ssize_t)(limit - sent);
      sent += n;
      if (frame(i == 1 ? 'O' : 'E', buffer, (uint32_t)n) != 0) {
        kill(1, SIGTERM);
        return 70;
      }
    }
  }
}
