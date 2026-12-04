# Cerne — lote editorial 03

Base editorial: dossiês enviados em `briefs(1).zip`, após a integração de `00b4000450d6688682d52318a6de0979cdab3339` informada pelo responsável. Cinco revisões `cerne-content-revision` versão 1, release 1.0.0. Importar cada JSON separadamente. As revisões das aulas anteriores não são modificadas.

## Objetivo

As aulas já tinham notas estruturais altas. O objetivo é corrigir simplificações que se transformaram em regras absolutas, integrar as ferramentas e reforçar o raciocínio. Não perseguimos 100/100. Algumas seções profundas antecedem laboratórios que dependem delas: não reordenar mecanicamente para ganhar pontos.

- `cpp-build-pipeline`: fases de tradução versus processos, ODR, inspeção de símbolos, artefatos separados, hipóteses de LNK2019; corrigido comando que não compilava `player.cpp` antes de linkar.
- `cpp-types-memory`: tamanho versus representação, conversões, inspeção com memcpy, padding e medição; um exercício novo.
- `cpp-stack-heap-lifetime`: quatro durações de armazenamento, separação de escopo/lifetime/storage, limites de frames e ASan; atividades de recursão e fragmentação.
- `cpp-pointers-references`: aliasing, const, nulidade, lifetime de temporários e limites de IsValid; atividade real no Debugger e exemplo executável.
- `cpp-classes-objects`: invariantes desde a inicialização, ordem de construção, destruição e dispatch; exemplos de Health agora normalizam máximo negativo a zero, política explícita. Atividade real de construção/destruição.

## Instalação (PowerShell na raiz do repo)

O ZIP `cerne_lote_03.zip` está em `%USERPROFILE%\Downloads`. Extraia para pasta temporária única, preserve o ZIP original. Atualize a main e crie `feat/cerne-editorial-lote-03` a partir dela. Para cada arquivo use:

```powershell
node cli/cerne.mjs content validate <arquivo.cerne-revision.json>
node cli/cerne.mjs content import <arquivo.cerne-revision.json> --dry-run --sandbox
```

Todos os cinco dry-runs precisam passar antes de instalar. Não substitua hashes para evitar conflito: reexporte dossiê e reconcilie. Depois importe cada um com `--sandbox` (sem `--dry-run`). Execute content verify, content audit, verify:cpp filtrado nas cinco aulas, typecheck, npm test, build e verificação direcionada no navegador. Use perfil temporário; preserve progresso e rascunhos. Leia `FONTES-E-REVISAO.md` e `VALIDACAO-LOCAL.txt`.

## Verificações adicionais

- Execute o programa de Player em três arquivos. Compile os dois `.cpp` separadamente; confirme símbolos e falha de ligação sem player.obj, depois sucesso com ambos. Não reutilize executável anterior. No Windows, prefira MSVC/dumpbin, ou clang++ com os comandos equivalentes.
- Confirme que as referências às bancadas são válidas, e que as instruções de passos correspondem à versão atual do Debugger (chave de declaração corrigida na main). Teste retorno à seção e persistência.
- Confira as práticas antigas de ASan e de destrutor virtual: foram mantidas como registros opcionais para preservar ids/evidências; novas práticas obrigatórias substituem os procedimentos que exigiam executar código com UB sem instrumentação ou assumir sintomas específicos. Não execute a prática antiga. A nova prática pode reabrir a evidência praticada; não apague respostas ou marcas anteriores.
- Inspecione as questões e as notas de linha, inclusive alternativas antigas que não foram alteradas. Não trate a nota da rubrica como precisão técnica.
- Não compile ou execute código ilustrativo da Unreal apenas para obter uma nota. Validação real UBT pode ser uma etapa posterior, e permanece pendente para os snippets.

## Limites da validação local

Foram testados os três exercícios enviados no pacote (dois revisados e um novo), os dois exemplos declarados e a investigação multiarquivo, em GCC 14.2 e Clang 17, Linux x64. Não houve execução de todos os exercícios antigos, importador oficial da Cerne, GDB da Cerne, navegador, MSVC ou UBT nesta entrega. As verificações de hashes e contratos são auxiliares, não substituem o gate oficial. As páginas Epic fixadas em 5.8 não abriram na consulta; os trechos Unreal são ilustrativos. Não houve revisão humana independente.
