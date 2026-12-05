# Cerne — lote editorial 07

Três revisões: cpp-generic-design, cpp-metaprogramming e cpp-memory-layout. Base de integração e26d19e5c2058127b3beaf731dee23e7c5a8c6e8.

- 3 exercícios novos, 16 casos no total; 9 verificações rápidas; 7 questões abertas novas e 1 nova questão de compreensão.
- Cobertura compreensão (c1/c2/c3): 5/1/1, 2/1/3, 3/2/1; domínio: 6/3/3, 5/3/6, 6/5/3.
- 22 execuções de exemplos e 72 de soluções em GCC/Clang; 18 verificações de starter, 6 rejeições de compilação esperadas, 100 casos adicionais do modelo de cache sob UBSan, comparados com oráculo independente.
- Dois exercícios antigos de layout têm aritmética alargada nas soluções; contratos e starters originais preservados.
- Não executar benchmark longo. A documentação técnica e limitações estão em FONTES-E-REVISAO.md e os resultados em VALIDACAO-LOCAL.txt.

## Importação no Windows

Extraia o ZIP de `%USERPROFILE%\Downloads` para pasta temporária. No repositório, branch baseada na main atualizada, rode `node cli/cerne.mjs content validate <arquivo>` para os três JSONs; depois `node cli/cerne.mjs content import <arquivo> --dry-run --sandbox` em todos, antes de instalar qualquer um. Se houver conflito, não invente hashes: exporte dossiê novo e reconcilie. Revise todo conteúdo resultante e preserve os contratos anteriores. Importe com `--sandbox`, verifique a experiência real do aluno e rode `content verify`, `content audit`, `verify:cpp` direcionado, `typecheck`, `npm test` e `build`.

As revisões não mudam lesson.ts; não criar tag v1.0. Commit, push, merge e push da main somente após gates aprovados. A nota estrutural não mede mérito. Validação de fontes, UBT, navegador e revisão independente são pendências explícitas.
