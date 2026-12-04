# Etapa 8C — revisão de aulas existentes por pacotes editoriais

Windows 11, 2026-12-04, branch `feat/cerne-content-revisions`. Não há documento próprio da Etapa 8C no repositório; os
requisitos são os do pedido que abriu a etapa.

## O que foi feito

- Formato `cerne-content-revision` 1: JSON declarativo aplicado por cima da aula em TypeScript. O `lesson.ts` não é
  reescrito; desfazer é tirar do lock. Especificação em `docs/editorial/REVISOES.md`; esquemas JSON gerados do próprio
  validador (`content schema`), com teste que confere os arquivos publicados.
- Comandos: `content export` (dossiê com hashes), `validate`, `inspect`, `import [--dry-run]`, `revert [--dry-run]`.
- Conflito por hash em `expects`; preservação de ids, formatos de questão, casos de exercício, evidências de prática,
  laboratórios, figuras e pré-requisitos; o mesmo portão estrutural das aulas.
- Transação dos pacotes reaproveitada: mutex, backup, `vitest run src/content`, `tsc`, restauração em falha.
- Nenhuma das 38 aulas foi alterada no repositório. A revisão de demonstração não está instalada na `main`.

## Demonstração em worktree isolado

Aula `cpp-copy-move`, revisão `cpp-copy-move-revisao` 1.0.0 (`examples/content/`). Rubrica estrutural 75 → 96 (mede
presença de elementos, não correção). Saídas em `evidencias/`.

| Passo | Resultado | Evidência |
| --- | --- | --- |
| Dry-run com Sandbox | solução passa, starter não passa, exemplo passa; nada escrito | `01-dry-run.txt` |
| Import | 3 compilações reais (GCC 13.3), suíte de conteúdo e `tsc` aprovados | `02-import.txt` |
| `content verify` | coerente | `03-verify.txt` |
| Reimport | nada a fazer | `04-reimport.txt` |
| Mesma release, outro conteúdo | recusado | `05-mesma-release.txt` |
| Outra revisão sobre o estado antigo | conflito, 23 erros | `06-conflito-outra.txt` |
| `lesson.ts` editado num trecho revisado | `verify` reprova; restaurado, aprova | `07-aula-editada.txt`, `08-aula-restaurada.txt` |
| `npm test` e build com a revisão instalada | 2005 aprovados, 580 pulados; build certo | `09-npm-test-resumo.txt` |
| Retirada (dry-run e real) | `revised.ts` idêntico ao do commit | `11-revert-dry-run.txt`, `12-revert.txt`, `13-verify-pos-revert.txt` |

No navegador (mesma origem antes, durante e depois): uma resposta de compreensão, as seções percorridas e um rascunho de
exercício gravados na aula sem revisão continuaram idênticos com a revisão instalada e depois da retirada; a figura em
componente e o laboratório continuaram funcionando; seção, verificações e exercício novos apareceram; o link da atividade
voltou ao ponto da aula; console sem erros.

## Defeito encontrado fora do escopo e corrigido

O rastreamento guiado (as "bancadas de rastreamento") desenhava o código num `<pre>` sem realce. Passou a usar o
`CodeBlock` das aulas (`f769eb3`).

## Limites

- Uma revisão não remove ids nem altera conceitos, laboratórios, perguntas de entrevista ou o currículo.
- Os hashes detectam mudança, não a reconciliam.
- O código de Unreal de uma revisão não é compilado pela plataforma.
- O validador não julga mérito técnico: a revisão humana contra as fontes continua obrigatória.
- Pendente no Mac e `verify:cpp` completo.
