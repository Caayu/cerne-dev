# Lote editorial 01 — primeiros programas C++ (integrado em 2026-12-04)

Quatro revisões `cerne-content-revision` 1, release 1.0.0, escritas pelo ChatGPT sobre a `main` `1fc1bd0`. Nenhum
`lesson.ts` foi reescrito e nenhum id ou hash foi alterado. Documentos do lote: `LEIA-ME.md`, `FONTES-E-REVISAO.md` e
`VALIDACAO-LOCAL.txt` (a verificação do autor, não a da Cerne).

## Por aula

| Aula | Rubrica antes → depois | Compilações no Sandbox | Exercício novo | O que reabre |
| --- | --- | --- | --- | --- |
| `cerne-intro-first-program` | 79 → 99 | 10/10 | `e-order-debug` | praticada |
| `cerne-intro-types` | 79 → 98 | 10/10 | `ex-ammo-packs` (4 casos) | praticada |
| `cerne-intro-conditions` | 79 → 100 | 10/10 | `ex-door-matrix` (4 casos) | praticada |
| `cerne-intro-loops` | 79 → 100 | 10/10 | `ex-patrol-rewards` (4 casos) | praticada |

Média das 38 aulas: 82,6 → 84,7 (máxima 98 → 100; mínima 75 nas duas). A rubrica é estrutural: não mede correção.

Perdas de pontos que restam: `first-program`, ordem das seções fora da progressão (já era assim); `types`, o conceito
`cerne-intro-types-c1` ficou com **uma** questão de domínio (10 → 8 em `dominio`), porque o lote moveu etiquetas de
conceito. Não foi alterado: é escolha editorial do lote.

## Correções feitas na integração

Os starters novos de `ex-1` (tipos e laços) não trazem mais o código com defeito, mas três textos ainda o citavam. Só
esses textos mudaram, antes do import; o JSON instalado é o corrigido, e uma release nova precisa partir dele.

| Revisão | Onde | Era | Ficou |
| --- | --- | --- | --- |
| tipos | dica de `ex-1` | Troque o divisor por 100.0. | Faça ao menos um operando ser double; o máximo pode ser escrito como 100.0. |
| laços | enunciado de `ex-1` | Corrija o limite para conceder exatamente cinco recompensas de 10. | Escreva um laço que conceda exatamente cinco recompensas de 10 e mostre o total. |
| laços | dica de `ex-1` | Troque <= por <. | Partindo de zero, o teste precisa deixar o 5 de fora do intervalo. |

## Verificação (Windows)

- `content validate` e `content import --dry-run --sandbox` aprovados nas quatro; `content verify` coerente.
- `verify:cpp` filtrado nas quatro aulas (Compiler Explorer): todos os casos aprovados; um falhou antes por DNS
  (`ENOTFOUND godbolt.org`) e passou ao ser repetido.
- `typecheck` e `build` aprovados; `npm test`: 2005 aprovados, 589 pulados, nenhuma falha.
- Chrome real, perfil temporário, Debugger real (Docker e GDB), nas quatro aulas: seções e figuras, 12 verificações
  rápidas, laboratórios, starters, o exercício novo (starter reprovado e solução aprovada pela interface), aula → Debugger
  → três Step Over → volta à seção, persistência após recarregar, 1440 px e 390 px sem rolagem horizontal, nenhum erro de
  página. O roteiro acusou "figura ausente" no modelo de três aulas: era o roteiro procurando SVG numa figura feita em
  HTML; conferida nas capturas.
- Preservação (`preservacao.txt`): progresso semeado no conteúdo antigo. Tentativas (36), rascunhos, notas, cartões,
  seções vistas, respostas, exercícios, práticas e avaliações de domínio idênticos depois do import. Rascunho antigo
  aparece no editor; sem rascunho, aparece o starter novo. Nível `dominada` mantido; só `praticada` reabre.

## Pendências

- Revisão de mérito independente: o texto foi lido na integração, sem erro técnico encontrado, mas as fontes de
  `FONTES-E-REVISAO.md` não foram reabertas.
- Os trechos `UE_LOG` não foram compilados (rotulados como ilustrativos na aula).
- Tentativas antigas conservam as etiquetas de conceito anteriores; nada foi recalculado.
