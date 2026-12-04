# Cerne — Lote editorial 06

Quatro revisões declarativas para aulas já existentes: `cpp-templates`, `cpp-lambdas-callables`, `cpp-value-categories`, `cpp-error-handling`. Formato `cerne-content-revision` 1, release 1.0.0, uma revisão por aula. Não contém mudanças de infraestrutura.

## Integração no Windows

1. Localize `cerne_lote_06.zip` em `%USERPROFILE%\Downloads`, extraia numa pasta temporária e preserve o ZIP original.
2. Atualize a main e crie `feat/cerne-editorial-lote-06` exclusivamente a partir da main atualizada. Confirme que os hashes dos dossiês ainda são válidos; não os recalcule para contornar conflito.
3. Com Docker aberto, execute `node cli/cerne.mjs content validate <arquivo>` e `node cli/cerne.mjs content import <arquivo> --dry-run --sandbox` para cada uma das quatro revisões antes de instalar qualquer uma.
4. Leia `FONTES-E-REVISAO.md` e `VALIDACAO-LOCAL.txt`. Confira precisão técnica, coerência de notas e comentários, fontes e headers locais da Unreal. Execute a prática de instanciação explícita em arquivos separados com MSVC e Clang. Não execute um binário que deveria falhar na ligação.
5. Corrija inconsistências comprovadas sem perder texto, IDs, evidências ou contratos existentes. Revalide as revisões alteradas. Execute `node cli/cerne.mjs content import <arquivo> --sandbox` nas quatro.
6. Execute `content verify`, `content audit`, `verify:cpp` direcionado às quatro aulas, `typecheck`, `npm test`, `build`. Confira cobertura de domínio e atividades no navegador real em desktop e mobile; use perfil temporário para preservar progresso. Não recalcule histórico nem altere lesson.ts. Não execute benchmarks longos; as atividades de performance podem ser inspecionadas sem medição, ou medidas de modo direcionado com máquina ociosa quando necessário.
7. Registre relatório `docs/editorial/lote-06/RELATORIO.md`, evidências e pendências (inclusive mérito, Unreal e Mac); atualize roadmap. Após aprovação faça commit, push, merge da branch na main e push da main, confirmando o hash remoto. Não inicie outro lote nem crie tag.

A validação local de GCC/Clang não substitui o importador oficial. Não atribua nota de mérito à rubrica estrutural. Quatro fragmentos Unreal estão rotulados ilustrativos; se não forem compilados, permaneçam assim. Novos exercícios reabrem praticada; a prática adicional de templates também. A revisão de mérito independente permanece pendente.
