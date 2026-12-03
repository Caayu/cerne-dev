# Cerne Debugger — a imagem do Cerne Sandbox mais o GDB.
# Deriva da imagem do Sandbox já construída nesta máquina (mesma base, mesmo snapshot
# de pacotes, mesmo usuário): nada do contexto de docker/sandbox muda, então a
# imagem padrão não é invalidada.
#
#   node cli/cerne.mjs debug build
#
# O rótulo dev.cerne.debugger.context é o hash deste diretório combinado com o do
# Sandbox; o Runtime recusa uma imagem que não corresponda aos dois.
ARG BASE
FROM ${BASE}

USER root
# O repositório já aponta para o snapshot fixado pela imagem-base.
# gdb (e não gdb-minimal): a inspeção de variáveis usa a API Python do GDB, e os
# pretty-printers da libstdc++ (do pacote libstdc++6) precisam dela.
RUN set -eux; \
    apt-get update; \
    apt-get install -y --no-install-recommends gdb; \
    rm -rf /var/lib/apt/lists/*; \
    { cat /opt/cerne/versions.txt; echo "gdb:     $(gdb --version | head -1)"; } > /opt/cerne/versions-debugger.txt

# Ponte de entrada e saída do programa depurado (ver relay.c) e inspeção de
# variáveis (ver cerne_inspect.py). Pertencem ao root.
COPY relay.c /opt/cerne/src/relay.c
COPY cerne_inspect.py /opt/cerne/debugger/cerne_inspect.py
RUN gcc -std=c11 -O2 -Wall -Wextra -Werror -o /opt/cerne/bin/cerne-relay /opt/cerne/src/relay.c \
 && chmod 0555 /opt/cerne/bin/cerne-relay \
 && chmod 0444 /opt/cerne/debugger/cerne_inspect.py

LABEL dev.cerne.debugger="1"
USER 10001:10001
