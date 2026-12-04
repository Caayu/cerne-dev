# Cerne — lote 01: primeiros programas C++

Quatro revisões declarativas, formato cerne-content-revision 1, release 1.0.0. Base: dossiês fornecidos em briefs.zip, main de referência 1fc1bd0. Não instalam código de plataforma. Aplique cada JSON individualmente e mantenha os arquivos de evidência.

## Conteúdo

- Primeiro programa: diferença entre build, execução, saída e status; modelo de estado sequencial; entrada variável; observação real no debugger; novo exercício de debugging sobre ordem de atualização e saída.
- Tipos: tipo dos operandos, quociente e resto negativos, agrupamento versus ordem de avaliação, conversão antes da divisão, narrowing; exercício de carregadores com quatro casos.
- Condições: fronteiras, tabela verdade, curto-circuito como proteção contra operação inválida, diferenças de JavaScript e Blueprint; quatro combinações de autorização de uma porta.
- Laços: teste anterior ao corpo, limite exclusivo, invariante de soma, progresso, continue, custo não medido; exercício de acumular recompensas variáveis com casos vazio, unitário e outros.

Todos incluem verificações no meio da aula, vocabulário técnico, pontes com TypeScript, atividade do debugger e trecho Unreal ilustrativo. Duração proposta: 65 min por aula, estimativa ajustável. Figuras e laboratórios preexistentes são preservados. Algumas associações de questões com conceitos foram corrigidas; IDs, tipos de questão e respostas corretas permanecem. A reformulação das questões de ordenação preserva o raciocínio e a ordem esperados, mas o mantenedor deve conferir o efeito nas respostas já gravadas. Novas evidências obrigatórias podem reabrir requisitos de conclusão; não apagar nem recalcular automaticamente o histórico. Rascunhos antigos permanecem e não recebem automaticamente os novos starters.

## Verificação

VALIDACAO-LOCAL.txt contém os resultados reais de GCC 14.2, C++20, -O1 -Wall -Wextra -Werror: 37 execuções de exemplos e soluções com saída esperada, nenhum erro. Os starters revisados não resolvem todos os casos. Foram conferidos os hashes copiados dos dossiês, os IDs de atividades, as notas de código, os contratos de exercícios existentes, a preservação de figuras e a cobertura de conceitos das questões. Esta não é uma execução do validador Cerne, nem teste no Windows, navegador, MSVC, Clang, Docker ou Unreal. Os trechos Unreal estão marcados como ilustrativos e não compilados. A revisão de mérito independente continua pendente.

## Instalação

1. Atualize a main, confirme árvore limpa e crie feat/cerne-editorial-lote-01 a partir da main atualizada. Não altere lesson.ts.
2. Com Docker aberto, valide cada arquivo por `node cli/cerne.mjs content validate <arquivo>`; depois `node cli/cerne.mjs content import <arquivo> --dry-run --sandbox`. Se houver conflito, exporte um dossiê novo; não invente hash. Corrija falhas verificadas antes de importar.
3. Importe cada JSON com `node cli/cerne.mjs content import <arquivo> --sandbox`. Confira `node cli/cerne.mjs content verify` e `node cli/cerne.mjs content audit`.
4. Confira no navegador as quatro aulas, verificações rápidas, retorno do debugger à aula, figuras, laboratórios, exercícios e preservação de progresso (perfil temporário). Execute typecheck, npm test, build, e testes pertinentes. Compare rubrica estrutural, sem tratá-la como mérito. Não altere conteúdo não relacionado.
5. Registre resultados e pendências. Após aprovação, commit, push da branch, merge na main atualizada, push da main e confirme hash remoto. Não crie tag v1.0. Não inicie outro lote sem os JSONs correspondentes.
