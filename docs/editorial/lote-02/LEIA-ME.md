# Cerne — lote editorial 02

Cinco revisões independentes, release 1.0.0, formato `cerne-content-revision` 1.
Dossiês originais do ZIP `briefs.zip` (cinco aulas ainda sem revisão). A integração do lote 01 está em `634a0813634db295e64d416db593cfefa1fe7f7a`.

## Escopo

| Aula | Nova duração estimada | Exercício novo | Atividades |
|---|---:|---|---|
| Funções | 80 min | `ex-damage-pipeline` | Debugger `funcoes`, Workbench `memoria/pilha` |
| Escopo | 75 min | `ex-reward-namespace` | Debugger `condicoes-loops` |
| Objetos | 80 min | `ex-two-stamina` | Debugger `construcao-destruicao` (recorte de membros, não exige herança) |
| Endereços | 90 min | `ex-optional-heal` | Debugger `ponteiros-referencias`, Workbench `memoria/ponteiros` |
| Arquivos | 85 min | `ex-contract-before-body` | Debugger `funcoes`, prática real multif arquivo |

Cada revisão acrescenta três checks, um exercício com quatro casos, exemplos de aplicação C++ na Unreal (não compilados no UBT) e explicação de vocabulário técnico e ponte TypeScript. Foram revisados também os starters, dicas e explicações de questões existentes onde necessário. Preservamos todos os IDs, formatos, requisitos, saídas, casos e figuras/laboratórios originais. Alguns vínculos questão/conceito foram corrigidos; não recalcule as tentativas anteriores. O novo conteúdo obrigatório pode reabrir evidências de progresso, o que é esperado. Os tempos são estimativas.

## Integração (PowerShell, no repositório Cerne)

1. Confirme árvore limpa e atualize a main, sem descartar trabalho local. Crie `feat/cerne-editorial-lote-02` exclusivamente da main atualizada.
2. Use uma pasta externa à árvore do Git para o ZIP extraído. Mantenha Docker aberto.
3. Aponte `$lote` para a pasta que contém os cinco JSONs. Execute **todos** os validates e dry-runs antes de instalar o primeiro arquivo. Em caso de conflito, pare e exporte o dossiê atual da aula para reconciliação; não invente hashes.

```powershell
$lote = 'CAMINHO_DA_PASTA_EXTRAIDA'
$ordem = 'functions','scope','objects','addresses','files'
foreach ($aula in $ordem) {
  $arquivo = Join-Path $lote "cerne-intro-$aula-revisao.cerne-revision.json"
  node cli/cerne.mjs content validate $arquivo
  if ($LASTEXITCODE -ne 0) { throw "Validate falhou: $aula" }
  node cli/cerne.mjs content import $arquivo --dry-run --sandbox
  if ($LASTEXITCODE -ne 0) { throw "Dry-run falhou: $aula" }
}
foreach ($aula in $ordem) {
  $arquivo = Join-Path $lote "cerne-intro-$aula-revisao.cerne-revision.json"
  node cli/cerne.mjs content import $arquivo --sandbox
  if ($LASTEXITCODE -ne 0) { throw "Import falhou: $aula" }
}
node cli/cerne.mjs content verify
if ($LASTEXITCODE -ne 0) { throw 'Content verify falhou' }
node cli/cerne.mjs content audit --out docs/editorial/lote-02/auditoria.json
```

4. Confira exercícios e atividades no navegador real, inclusive o retorno à seção e o uso no Windows. Use perfil temporário para conferir preservação de rascunhos e evidências; não use os dados reais do aluno para testes. Teste a prática multif arquivo com MSVC ou Clang, além do Sandbox conforme o ambiente permitir. Não interprete os snippets da Unreal como compilados pelo UBT.
5. Rode typecheck, npm test, build e a validação direcionada dos cinco conjuntos de exercícios, conforme os scripts reais do repositório. Registre mérito técnico independente como pendente se não executado; não apresente a rubrica estrutural como prova de correção.
6. Salve relatório, fontes e validação local em `docs/editorial/lote-02/`, sem dados pessoais. Após os gates, commit, push da branch, merge na main, push da main e confirmação remota. Não crie a tag v1.0 nem inicie outro lote.

## Limites

A verificação auxiliar neste ambiente compilou e executou C++20 com GCC, não a CLI oficial da Cerne. O Windows/Sandbox/GDB e a interface não foram executados aqui. O exemplo multif arquivo foi testado separadamente; não cabe no contrato `examples` de arquivo único. O UBT não foi executado. A documentação Epic de 5.8 específica não abriu nesta consulta; confira os trechos na instalação 5.8.4 antes de considerá-los validados. Ver FONTES-E-REVISAO.md.
