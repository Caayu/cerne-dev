# Cerne — Lote 08

Três revisões declarativas `cerne-content-revision` v1, uma por aula. Base conhecida: `f4b9e650ec44c9b6e65c3d0d1d8d98a89130a4e4`. Origem: briefs.zip. O ZIP deve estar em `%USERPROFILE%\Downloads` no Windows. Extraia para uma pasta temporária exclusiva, mantendo o original.

- cpp-allocators-revisao.cerne-revision.json
- cpp-data-oriented-revisao.cerne-revision.json
- cpp-concurrency-revisao.cerne-revision.json

Leia FONTES-E-REVISAO.md e VALIDACAO-LOCAL.txt. Execute o `content validate` e `content import --dry-run --sandbox` nas três antes de instalar. Depois `content import --sandbox` e `content verify`. Não altere lesson.ts nem hashes; em caso de conflito exporte um dossiê novo e reconcilie. Verifique também `content audit`, `verify:cpp` direcionado, typecheck, npm test e build.

Resultados locais: 20 exemplos (10 por compilador), 78 casos de soluções antigas e novas, 18 starters não passam em todos os casos. 24 casos dos novos exercícios allocator/layout repetidos com UBSan; 200 entradas pseudoaleatórias adicionais com oráculos Python sob UBSan; 20 execuções adicionais da prática de concorrência (10 com load/store e barreira, 10 com fetch_add). GCC 14.2 e Clang 17, Linux, C++20 -O1 -Wall -Wextra -Werror -pthread. Starters avaliados com as mesmas flags, inclusive falha de compilação. Nenhuma falha inesperada. Não é execução do importador oficial.

A prática field-atomic-interleaving usa apenas operações atômicas e uma barreira de duas partes; saída 1 2, variante 2 2. Não troque n por int comum. Verifique com MSVC e Clang reais. Atividades de performance podem ser apenas inspecionadas; não dispare a suíte completa. Fragmentos Unreal ilustrativos, validar headers e rotulagem, não afirmar UBT executado.

Os três blocos que repetiam literalmente m-open foram substituídos por cenários de investigação. As outras sete aulas Modern C++ exigem uma etapa editorial separada, partindo de releases instaladas; não há revisões antigas nesse ZIP.

O relatório de integração deve registrar notas estruturais (não mérito), cobertura de compreensão/domínio, testes, preservação de progresso em perfil temporário, browser desktop/mobile e limitações. Não crie tag nem inicie o próximo lote.
