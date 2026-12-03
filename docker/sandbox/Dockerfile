# Cerne Sandbox — imagem de compilação e execução (Linux x86-64 ou AArch64, C++20).
# É construída na arquitetura nativa do daemon; o Runtime recusa imagem emulada.
#
# A imagem é identificada por um hash do seu contexto (Dockerfile + launch.c):
# `node cli/cerne.mjs sandbox build` a constrói com a etiqueta
# `cerne-sandbox:<versão>-<hash>`, e o Runtime recusa uma imagem cujo rótulo
# `dev.cerne.sandbox.context` não corresponda ao contexto deste diretório.
#
# Reprodutibilidade: a base é fixada por digest e os pacotes vêm de um snapshot
# do Ubuntu fixado por data; as versões efetivas ficam em /opt/cerne/versions.txt.
FROM ubuntu:24.04@sha256:168a88cc61bdd95c8f871e3903d4e0a525e340c2b28a70dadd6d1503ecc7c391

# Data do snapshot do Ubuntu de onde vêm os pacotes. No ARM64 a base aponta para
# ports.ubuntu.com; o snapshot publica todas as arquiteturas em /ubuntu/. Vazio = sem fixação (usa o
# repositório corrente): serve a redes que interceptam TLS, e a etiqueta abaixo
# registra "none" para que a imagem não pareça reproduzível sem ser.
# A data não pode ser anterior à da imagem-base: o snapshot precisa conter as
# versões que ela já traz (libc6), ou o apt não resolve as dependências.
ARG SNAPSHOT=20261201T000000Z
LABEL dev.cerne.sandbox="1" \
      dev.cerne.sandbox.snapshot="${SNAPSHOT:-none}"

# O snapshot só responde por HTTPS, e a base não traz certificados: eles vêm antes
# do repositório corrente (o apt confere as assinaturas); o resto vem do snapshot.
RUN set -eux; \
    if [ -n "${SNAPSHOT}" ]; then \
      apt-get update; \
      apt-get install -y --no-install-recommends ca-certificates; \
      sed -i -E "s#http://(archive\.ubuntu\.com/ubuntu|security\.ubuntu\.com/ubuntu|ports\.ubuntu\.com/ubuntu-ports)/#https://snapshot.ubuntu.com/ubuntu/${SNAPSHOT}/#" /etc/apt/sources.list.d/ubuntu.sources; \
      # Um repositório que escape da troca faria a etiqueta mentir sobre a origem dos pacotes.
      if grep -E "^URIs:" /etc/apt/sources.list.d/ubuntu.sources | grep -v "snapshot.ubuntu.com/ubuntu/${SNAPSHOT}/"; then echo "repositório fora do snapshot" >&2; exit 1; fi; \
    fi; \
    apt-get update; \
    apt-get install -y --no-install-recommends g++ clang libclang-rt-18-dev llvm binutils tini; \
    rm -rf /var/lib/apt/lists/*

# Supervisor do programa do exercício (ver launch.c). Pertence ao root e não é
# modificável pelo usuário do sandbox.
COPY launch.c /opt/cerne/src/launch.c
RUN mkdir -p /opt/cerne/bin \
 && gcc -std=c11 -O2 -Wall -Wextra -Werror -o /opt/cerne/bin/cerne-launch /opt/cerne/src/launch.c \
 && chmod 0555 /opt/cerne/bin/cerne-launch \
 && { echo "g++:     $(g++ --version | head -1)"; \
      echo "clang++: $(clang++ --version | head -1)"; \
      echo "ld:      $(ld --version | head -1)"; \
      echo "llvm-symbolizer: $(dpkg-query -W -f='llvm-18 ${Version}' llvm-18)"; \
      echo "libasan: $(dpkg-query -W -f='${Version}' libasan8)"; \
      echo "libubsan: $(dpkg-query -W -f='${Version}' libubsan1)"; \
      echo "libclang-rt: $(dpkg-query -W -f='${Version}' libclang-rt-18-dev)"; \
      echo "tini:    $(dpkg-query -W -f='${Version}' tini)"; \
    } > /opt/cerne/versions.txt

# Usuário sem privilégios; o Runtime ainda o impõe com --user.
RUN useradd --uid 10001 --no-create-home --shell /usr/sbin/nologin cerne
USER 10001:10001
WORKDIR /work
ENV PATH=/usr/local/bin:/usr/bin:/bin LANG=C.UTF-8
