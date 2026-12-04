# Fase 5 — Content Manager

**Estado:** aprovada no Windows x64 (todos os portões executáveis aqui); repetição no macOS pendente. Integração na main por
aprovação provisória.

Branch `feat/cerne-content-manager`, criada da main em `40d21fb` (Fase 4 integrada).

## O que existe

Conteúdo novo pode entrar na plataforma sem escrever TypeScript: um **pacote editorial** (JSON) é validado, tem o código
compilado de verdade, é instalado em uma transação com backup e só fica se a suíte de conteúdo e o typecheck aprovarem.

| Peça | Onde | Papel |
| --- | --- | --- |
| Formato `cerne-content-package` 1 | `src/content/packages/format.ts` | aulas planejadas do currículo, conceitos, laboratórios de rastreamento guiado, perguntas de entrevista, remoções com motivo |
| Validação | `src/content/packages/validate.ts` | forma estrita e sentido, com o mesmo portão de `content.test.ts` e as regras do banco de carreira; avisos editoriais |
| Plano | `src/content/packages/plan.ts` | instalar, atualizar, nada a fazer ou recusar, com os motivos |
| Materialização | `src/content/packages/materialize.tsx` | figura declarativa → componente feito com `@/ui/diagram` ou `TraceFigure` |
| Inventário e cobertura | `src/content/packages/report.ts` | o que existe, de quem é, e onde o currículo está raso |
| CLI | `cli/content/` | `content validate`, `inspect`, `import [--dry-run]`, `verify`, `inventory`, `coverage` |
| Atividade com volta | bloco `activity` + `src/app/lessonReturn.tsx` | a aula abre um Workbench, demonstração do Debugger ou experimento do Performance Lab, e a página mostra "Voltar à aula" |
| Pacote de demonstração | `examples/content/` | aula `math-vectors` (área 4), com laboratório e pergunta de entrevista; **não instalado** |

### Decisões

- **Nenhum código vem do pacote.** Figuras são especificações (caixas, setas, rótulos; ou sequência de estados) desenhadas por
  componentes que já existem; laboratórios só podem ser rastreamentos guiados lidos pelo `GuidedTrace`. Chave desconhecida é
  erro em qualquer nível, então nada passa escondido (um campo `render` é recusado).
- **Só aulas planejadas.** Um pacote produz uma aula de `curriculum.ts` cujos pré-requisitos já estão produzidos, com área,
  título e nível do currículo. Aula escrita em TypeScript ou de outro pacote nunca é sobrescrita; conceito, termo, laboratório e
  pergunta de outro dono também não.
- **O portão é o mesmo.** A validação reproduz `content.test.ts` (e as regras de entrevista de `career.test.ts`) para dar o
  erro com caminho antes de escrever; depois de escrever, o próprio `vitest run src/content` e o `tsc --noEmit` rodam de verdade.
  O teste continua sendo o portão final: foi ele que achou a falta de pergunta de entrevista (abaixo).
- **Compilação real, nunca simulada.** O import exige `--sandbox` ou `--trust-host-code` (a mesma escolha explícita de
  `run`): a solução de cada exercício `cpp` precisa compilar sem warnings e passar em todos os casos; o código inicial **não**
  pode passar; cada caso de laboratório precisa imprimir exatamente a saída que a tela chama de "verificada no toolchain".
- **Idempotente e sem surpresas.** A mesma release com o mesmo SHA-256 não muda nada; a mesma release com outro conteúdo é
  recusada; release menor é recusada; o que a release anterior instalou e a nova não traz precisa estar em `removals`, com
  motivo; um conceito ainda exigido por outro não sai. Retirar uma aula avisa que o progresso do aluno continua no IndexedDB e
  no backup: nada é apagado.
- **Transação.** Um import por vez (arquivo exclusivo); antes de escrever, cópia do estado em `.cerne/content-backups/<data>/`
  com manifesto; escrita por renomeação; verificação reprovada restaura tudo. Os backups não são apagados por nenhum comando
  (`.cerne/` fica fora do git).
- **Instalado = dados versionados.** `src/content/packages/installed/<id>.json` (o arquivo validado, byte a byte), `lock.json`
  com SHA-256 e posse, `installed.ts` gerado do lock e `history.json` com cada import e sua verificação. `content verify`
  confere os quatro e revalida cada pacote.
- **O pacote de demonstração não foi instalado na plataforma.** Escrevê-lo exercitou o formato inteiro com conteúdo real
  (fatos de matemática e da Unreal descritos sem detalhes não confirmados), mas uma aula nova entra pela decisão editorial do
  responsável, não por um teste de ferramenta. Instalá-lo é um comando: `node cli/cerne.mjs content import
  examples/content/math-vectors-demo.cerne-package.json --sandbox`.
- O carregamento da plataforma no CLI usa o carregador SSR do Vite (`ssrLoadModule`), que entende TSX e os aliases; nenhum
  servidor é aberto.

## Verificação

### Testes

| Portão | Resultado (Windows x64, 2026-12-04) |
| --- | --- |
| `npm run typecheck` | sem erros |
| `npm test` | 81 arquivos aprovados, 6 pulados; 1901 testes aprovados, 577 pulados (os pulados dependem de toolchain ou Docker e são cobertos pelos `verify:*`) |
| `npm run build` | typecheck e build de produção aprovados |
| `npm run verify:runtime` | 2 arquivos, 146 testes aprovados, 114 pulados (toolchains ausentes nesta máquina) — `cli/main.ts` mudou |
| `npm run verify:browser` | 185 verificações aprovadas, 0 reprovadas (Chrome, Docker e GDB reais; nenhum erro de JavaScript; nenhuma requisição saiu da máquina) |
| `node cli/cerne.mjs content verify` | coerente (0 pacotes instalados na árvore do aluno) |

Testes novos: `src/content/packages/packages.test.ts` (o pacote de demonstração é válido contra a plataforma real; forma;
sentido; portão estrutural; entrevista; avisos que não bloqueiam; materialização renderizada em SVG; plano completo; lock;
inventário e cobertura) e `cli/content.test.ts` (dry-run não escreve; sem modalidade não compila; instalação completa;
idempotência; mesma release com outro conteúdo; compilação reprovada; código inicial que já resolve; verificação reprovada e
restauração; atualização reprovada que preserva a release anterior; um import por vez; `verify` acha arquivo alterado e módulo
editado). `content.test.ts` ganhou a conferência de que todo bloco `activity` aponta uma atividade existente.

### Import real, isolado

Em um worktree temporário (a árvore do aluno não foi tocada), com o Cerne Sandbox (GCC 13.3 em container):

1. **Primeira execução — reprovada e restaurada.** Sete compilações reais aprovadas; depois de escrever, a suíte de conteúdo
   reprovou um teste do próprio Content Manager que supunha a aula de demonstração não instalada. O import restaurou os três
   arquivos e deixou o backup (`evidencias/1-import-real-reprovado-e-restaurado.txt`). Teste corrigido para valer com ou sem o
   pacote.
2. **Segunda execução — reprovada pelo banco de carreira.** `career.test.ts` exige ao menos uma pergunta de entrevista por aula
   produzida, e o formato não tinha como trazê-la. Restaurado de novo (`evidencias/2-import-real-reprovado-career.txt`). O
   formato ganhou `interview`, validado com as mesmas regras, e a categoria `math` entrou no banco de carreira.
3. **Terceira execução — aprovada.** Sete compilações reais, `vitest run src/content` e `tsc --noEmit` aprovados; reimportar
   deu "NADA A FAZER"; `content verify` coerente; `npm test` completo com o pacote instalado: 81 arquivos e 1908 testes
   aprovados (`evidencias/3-*`).
4. **No navegador** (build de produção do worktree, `vite preview` em outra porta): a aula aparece na trilha (159 aulas ainda
   planejadas em vez de 160), a figura declarativa desenha os eixos e os alvos sem sobreposição, o laboratório avança e mostra a
   saída conferida, o bloco de atividade abre o Workbench de iluminação com "Voltar à aula: Vetores, dot e cross", que volta à
   seção do laboratório; um `voltar` externo é ignorado; nenhum erro no console.

### Cobertura do conteúdo atual

`cobertura-2026-12-04.json` e `inventario-2026-12-04.json` (gerados por `content coverage` e `content inventory`): 38 de 198
aulas produzidas; 127 conceitos, 105 com alguma lacuna que o portão não pega — 101 sem verificação rápida dentro das seções,
4 sem exercício de programação, 1 com menos de duas questões de domínio. É a entrada quantitativa da revisão pedagógica (Fase 7).

### Defeito achado depois da integração

Ao voltar para a `main` integrada, `content verify` passou a reprovar: com `core.autocrlf=true` (padrão do Git no Windows), o
checkout reescreveu `installed.ts` com CRLF, e o módulo deixou de ser igual ao que o lock gera. O mesmo aconteceria com um
pacote instalado, conferido byte a byte pelo SHA-256. Corrigido em `fix/content-eol`: `.gitattributes` desliga a conversão de
fim de linha para o módulo gerado, o lock, o histórico, `installed/**` e `*.cerne-package.json`, e um teste confere os atributos
com `git check-attr`. O comando estava certo em reprovar; a falta era do repositório.

## Limitações

- O pacote não traz laboratórios interativos com modelo próprio nem figuras com lógica: só o que pode ser dado sem código.
- A validação editorial automática é estrutural; a revisão de mérito (correção técnica, clareza, progressão) continua humana e
  fica registrada em `authors`.
- Atualizar uma aula instalada não migra rascunhos de exercícios cujo código inicial mudou: o rascunho salvo continua valendo,
  como nas aulas escritas em TypeScript.
- Desinstalar um pacote inteiro é feito por uma release com `removals` de tudo; não há comando de desinstalação separado.

## Pendências no macOS

- `npm test`, `npm run build`, `npm run verify:runtime` e `npm run verify:browser` sobre o commit integrado.
- `content import --dry-run --sandbox` do pacote de demonstração no Mac (o Sandbox é linux/arm64 lá).
