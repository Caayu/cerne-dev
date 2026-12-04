# Cerne — lote editorial 05

Quatro revisões declarativas, uma por aula:

- cpp-polymorphism-deep
- cpp-stl-containers
- cpp-undefined-behavior
- cpp-debugging-native

O lote acrescenta 12 verificações rápidas, quatro exercícios (17 casos novos no total), duas questões abertas de domínio e duas práticas nativas, além das atividades do Debugger, Workbench e Performance Lab. Mantém os contratos de exercícios existentes, figuras, labs e as evidências de práticas antigas. Cada conceito possui ao menos duas questões de domínio na composição local com o dossiê. A rubrica oficial não foi executada aqui.

## Integração

O ZIP original deve permanecer em `%USERPROFILE%\Downloads\cerne_lote_05.zip`. Extraia para pasta temporária exclusiva. A partir da main atualizada, crie `feat/cerne-editorial-lote-05`. Leia `FONTES-E-REVISAO.md` e `VALIDACAO-LOCAL.txt`.

1. Execute `node cli/cerne.mjs content validate <arquivo>` para cada JSON.
2. Execute `node cli/cerne.mjs content import <arquivo> --dry-run --sandbox` em todos antes de importar.
3. Faça revisão de mérito e coerência da aula resultante inteira, incluindo elementos antigos; confira fontes reabertas, linhas de notas, exercícios e instruções para Windows. Não trate nota estrutural como mérito. Corrija incompatibilidades comprovadas. Conflito de hash exige export atualizado, não hash inventado.
4. Instale com `node cli/cerne.mjs content import <arquivo> --sandbox`. Preserve as evidências e IDs, não recalcule o histórico. Não reescreva lesson.ts.
5. Execute `content verify`, `content audit`, `verify:cpp` direcionado, `typecheck`, `npm test`, `build`, teste real de navegador (desktop/mobile) e atividades pertinentes. Teste especialmente o exercício de cura com UBSan quando suportado, a prática de regressão com debugger real e expectativa errada (FAIL, código 1). Não execute UB propositalmente. Não execute benchmarks demorados nem Unreal sem necessidade; quaisquer fragmentos não compilados continuam ilustrativos.
6. Valide preservação de progresso com perfil temporário e atualização do roadmap. Relatório em `docs/editorial/lote-05/RELATORIO.md`. Só após aprovação faça commit, push, merge na main e push da main; confirme o hash. Não crie tag nem comece outro lote.

## Validação auxiliar

84 verificações de compilação/execução, incluindo 28 verificações de starters, 104 execuções de exemplos/soluções e cenários complementares (24 exemplos, 64 soluções, 14 UBSan, 2 testes negativos esperados). Os 28 starters não satisfazem todos os casos. Nenhum warning nas compilações de soluções/exemplos com -Werror. A contagem inclui os dois compiladores e exercícios antigos preservados. Confira o log individual; estes não são resultados do importador oficial nem de GDB/Unreal.
