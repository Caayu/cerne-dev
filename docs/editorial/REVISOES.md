# Revisões de aula — formato `cerne-content-revision` 1

Este documento basta para escrever uma revisão de uma aula existente da Cerne **sem alterar código da plataforma**. Ele
vale para uma pessoa e para outra IA.

A Cerne é uma plataforma de estudo em pt-BR (nomes técnicos em inglês) de um único aluno: desenvolvedor web sênior em
TypeScript que **não** domina C++ nem desenvolvimento de jogos, e quer trabalhar como Gameplay Engineer (C++ e Unreal).
Os exercícios são feitos pelo aluno sem IA.

## O que você recebe

| Arquivo | Para quê |
| --- | --- |
| `docs/editorial/REVISOES.md` (este) | regras |
| `docs/editorial/cerne-content-revision.schema.json` | forma exata do JSON (JSON Schema 2020-12, gerado do próprio validador) |
| `examples/content/cpp-copy-move.cerne-revision.json` | revisão completa e válida de uma aula real |
| `<aula>.cerne-lesson.json` (um por aula) | **dossiê**: a aula atual como dados, os hashes e o que falta |

`examples/content/cpp-copy-move.source.mjs` é opcional: mostra como gerar o JSON escrevendo o C++ em várias linhas.

## O que você entrega

1. `<id-da-revisão>.cerne-revision.json` — só dados. Não envie TypeScript, componente nem alteração de plataforma.
2. Em texto, fora do JSON: cada afirmação técnica nova e a fonte oficial em que você a conferiu; o que não conseguiu
   confirmar; e o que quis fazer mas o formato não permite.

Uma revisão **por aula** é o recomendado: instala, atualiza e retira-se sem arrastar as outras.

## O que uma revisão pode e não pode

Pode: substituir ou acrescentar seções, verificações, questões, exercícios, práticas, desafios, flashcards e termos;
substituir campos de texto da aula; reordenar seções; criar figuras declarativas.

Não pode:

- remover nada por id (seção, verificação, questão, exercício, prática, desafio, flashcard ou termo);
- criar ou alterar conceitos, laboratórios, perguntas de entrevista, atividades, título, área, nível ou pré-requisitos
  de aula (`lessonId`);
- trazer código executável (a única figura nova é declarativa);
- revisar aula planejada (use um pacote, `cerne-content-package`) ou aula instalada por pacote (use uma release do
  pacote). Só aulas escritas em TypeScript são revisáveis.

## O dossiê

```powershell
node cli/cerne.mjs content export cpp-raii-ownership cpp-const-correctness --out .cerne/briefs
```

| Campo | Conteúdo |
| --- | --- |
| `lesson` | a aula como está hoje, no mesmo formato que a revisão aceita de volta |
| `expects` | o hash de cada alvo existente |
| `curriculum` | título, resultado esperado, nível e camadas que o currículo atribui à aula |
| `concepts` | conceitos desta aula (use só estes e os já ensinados) |
| `priorConcepts` | conceitos de aulas anteriores que estes exigem: podem ser usados sem explicação |
| `structuralAudit` | nota da rubrica estrutural e a lista do que falta |
| `labs` | o laboratório da aula |
| `activities`, `otherActivities` | atividades existentes para o bloco `activity` (as primeiras são dos conceitos da aula) |
| `glossaryElsewhere` | termos de outras aulas: podem ser citados com `[[id]]`, nunca redefinidos |
| `baseline` | versões de Unreal e C++ em que o conteúdo precisa valer |
| `revisedBy` | revisões já aplicadas |

Antes de escrever, leia `lesson` inteira: o que já é bom fica como está.

## Estrutura do arquivo

```json
{
  "format": "cerne-content-revision",
  "version": 1,
  "id": "cpp-raii-ownership-revisao",
  "release": "1.0.0",
  "title": "RAII e ownership: verificações e ponte",
  "summary": "O que muda, em uma ou duas frases.",
  "authors": ["Quem escreveu"],
  "lessons": [
    {
      "lessonId": "cpp-raii-ownership",
      "reason": "Por que a aula está sendo revisada (ao menos 15 caracteres).",
      "expects": { "sections/model": "0123456789abcdef", "summary": "0123456789abcdef" },
      "sections": [],
      "summary": []
    }
  ],
  "examples": []
}
```

O trecho acima mostra só a forma: listas vazias e hashes fictícios não passam. `id` é kebab-case, `release` é `X.Y.Z`.
Chave desconhecida é erro em qualquer nível.

### Três maneiras de mudar

| Onde | Como funciona |
| --- | --- |
| Campos `subtitle`, `duration`, `layers`, `objectives`, `prerequisites`, `mistakes`, `summary`, `references` | o valor enviado substitui o campo **inteiro**: copie o que quer manter |
| `sections` | seção com id existente é substituída **inteira** (todos os blocos); id novo exige `after` (id da seção anterior) |
| `comprehension`, `mastery`, `exercises`, `unrealTasks`, `challenges`, `flashcards`, `glossary` | envie só o que muda ou entra; cada item vem **completo**; id existente substitui, id novo vai para o fim |

`sectionOrder` (opcional) lista **todas** as seções, já contando as novas, na ordem desejada.

Não envie `concepts`, `labs` nem nada que não esteja nestas três linhas e em `sectionOrder`.

### `expects`: como declarar o que você substitui

O nome do alvo é o campo (`summary`, `sectionOrder`) ou `coleção/id` (`sections/model`, `exercises/ex-1`,
`mastery/m-1`).

- Alvo que **já existe** e você substitui: copie o hash de `expects` do dossiê. Sem ele, ou com outro valor, é conflito.
- Alvo **novo**: não declare.
- Não declare alvo que a revisão não toca.

Nunca invente nem recalcule um hash. Conflito significa que a aula mudou: peça um dossiê novo e reconcilie.

## Blocos

| `type` | Campos | Observação |
| --- | --- | --- |
| `p`, `h` | `text` | |
| `list` | `items`, `ordered?` | |
| `code` | `code`, `context?`, `title?`, `lang?`, `highlight?`, `notes?` | `context`: `cpp-standard`, `unreal`, `typescript`, `pseudo`, `output`, `build`, `config` |
| `compare` | `left`, `right` (cada um é um trecho com `label`), `note?` | |
| `callout` | `tone`, `text`, `title?`, `items?` | `tone`: `note`, `insight`, `pitfall`, `warning`, `bridge`, `unreal`, `cost`, `industry`, `english`, `simplification` |
| `table` | `head`, `rows`, `caption?` | |
| `steps` | `items` (`title`, `text`) | |
| `define` | `termId` | |
| `check` | `question` | verificação rápida dentro da seção |
| `lab` | `labId` | só o laboratório que a aula já tem |
| `activity` | `kind` (`workbench`, `debugger`, `performance`), `id`, `text` | ids no dossiê; `text` diz o que observar |
| `figure` (existente) | `keep`, e opcionalmente `caption`, `simplified`, `wide` | copie `keep` do dossiê |
| `figure` (nova) | `figure`, `caption`, `simplified?`, `wide?` | `figure.kind`: `diagram` ou `trace` (ver esquema); legenda com mais de 20 caracteres |

`kind` de seção: `problem`, `intuition`, `model`, `lab`, `deep`, `cpp`, `unreal`, `blueprint`, `cost`, `debug`,
`industry` — esta é também a ordem da progressão pedagógica.

Marcação dentro de textos: `` `código` ``, `**forte**`, `*ênfase*`, `[rótulo](https://…)`, `[[id-do-termo]]`,
`[[id-do-termo|rótulo]]`.

## Preservação (recusa automática)

O aluno já pode ter progresso, rascunhos e respostas nesta aula.

- Todo id existente continua existindo. Ao substituir uma seção, mantenha as verificações (`check`) dela.
- Verificação e questão de compreensão não mudam de `kind` (a resposta gravada perderia o sentido).
- Exercício existente: `kind`, `target`, `requirements`, `expectedStdout` e `testCases` **não mudam**. Para pedir outra
  coisa, crie um exercício novo. Título, enunciado, starter, dicas, solução e conceitos podem mudar.
- Prática de campo existente: `env` e `evidence` não mudam (as marcas do aluno são por posição). Para trocar a prática,
  crie outra e marque a antiga com `"optional": true`.
- O conjunto de laboratórios é o mesmo.
- Cada figura da aula original continua aparecendo o mesmo número de vezes (`keep`); pode mudar de seção.
- Os `lessonId` de `prerequisites` são os mesmos; o texto pode mudar.
- Termo definido por outra aula não é redefinido.
- Uma release nova também não pode remover o que a release anterior acrescentou.

Aviso esperado (não bloqueia): questão, seção ou prática obrigatória nova faz a aula voltar a pedir essa evidência;
quem tem rascunho continua vendo o rascunho, e não o starter novo.

## Portão estrutural (a aula resultante precisa cumprir)

- Duração ≥ 30 minutos. Ao menos: 4 objetivos, 1 pré-requisito, 6 seções, 4 erros comuns, 6 questões de compreensão,
  2 exercícios, 2 práticas, 2 desafios, 8 questões de domínio, 5 itens de resumo, 8 flashcards, 8 termos, 5 referências.
- A primeira seção é `problem`; há `model` ou `intuition`, uma seção `unreal`, um laboratório, uma figura e ao menos
  3 blocos `code`/`compare`.
- Compreensão **e** domínio cobrem todos os conceitos da aula.
- Ids únicos; o id é único entre verificações, compreensão e domínio juntos. **Id novo é kebab-case.**
- Questões: enunciado > 10 caracteres, explicação > 20, ao menos um conceito existente. `choice`: ≥ 3 alternativas, uma
  correta. `multi`: ao menos uma correta e uma errada. `predict`: `accept` não vazio. `order`: ≥ 3 itens distintos.
  `lines`: `correctLines` dentro do código. `open`: rubrica com ≥ 3 critérios e `modelAnswer` > 40 caracteres.
- Domínio: ≥ 4 habilidades, ≥ 4 formatos, ≥ 1 aberta, no máximo metade `choice`, nenhum enunciado repetido da
  compreensão.
- Exercícios: ≥ 2 requisitos, ≥ 2 dicas, solução diferente do starter, explicação > 80 caracteres; ao menos um `cpp`.
  `cpp`: `expectedStdout` e `main` na solução. Com `testCases`: ≥ 2, rótulos e entradas distintos, o primeiro igual a
  `expectedStdout`.
- Práticas: ≥ 3 passos, ≥ 2 evidências observáveis; ao menos uma na Unreal. Desafios: ao menos um `open: true`.
- Glossário: definição > 30 caracteres; ≥ 6 termos com `usage` (frase em inglês).
- Toda figura com legenda de mais de 20 caracteres; `[[id]]`, `define`, `lab` e `activity` apontam para o que existe.
- Referências `https`. Link da documentação da Epic sem `?application_version=5.8` gera aviso: corrija.

## Compilação real

O import compila e executa de verdade (C++20, `-O1 -Wall -Wextra` no GCC do Sandbox; `/W4` no MSVC):

- a **solução** de todo exercício `cpp` enviado precisa compilar com **zero warnings** e passar em todos os casos;
- o **starter** do mesmo exercício **não pode passar** (pode compilar e errar a saída, ou não compilar);
- cada item de `examples` precisa compilar sem warnings e produzir `stdout`.

A comparação de saída ignora espaços no fim das linhas e quebras de linha no fim do texto; todo o resto precisa ser
igual. Cada execução precisa terminar com código zero, em até 5 s.

```json
{ "lessonId": "cpp-copy-move", "title": "Quem é chamado", "code": "#include <iostream>\n…", "stdin": "", "stdout": "copia\n" }
```

Declare em `examples` todo programa completo (com `main`) que a aula mostra afirmando uma saída. O `code` precisa ser
idêntico ao de um bloco, lado de `compare` ou solução da aula revisada. Programa `cpp-standard` novo sem exemplo gera
aviso. Código de Unreal **não** é compilado pela plataforma: diga isso no título do bloco.

## Contratos pedagógicos (a revisão humana cobra; o validador não vê tudo)

1. Prioridades: qualidade pedagógica → correção e profundidade → retenção e aplicação → interatividade → acabamento →
   quantidade. Não é preciso mudar o que está bom.
2. Progressão: problema real → intuição → modelo mental → visualização → explicação técnica → C++ padrão → Unreal →
   Blueprint → experimentação → exercício independente → avaliação.
3. Experiência em TypeScript **não** é domínio de C++. Use TypeScript como ponte **e diga onde a analogia quebra**.
4. Nunca introduza função, macro, tipo ou sintaxe sem explicar, na primeira ocorrência. Não exija, na avaliação, o que
   só será ensinado depois. Antecipação é opcional e rotulada.
5. Dificuldade cresce pela profundidade do raciocínio, não pelo número de termos novos ao mesmo tempo.
6. `notes` de código explicam o **porquê**, não o quê. `line` precisa apontar a linha certa do código final.
7. Profundidade não é volume de texto. Sem emojis, sem texto promocional.
8. Direção: RPGs 3D, sistemas de gameplay, arquitetura, internals e performance. Nada de 2D, Paper2D ou pixel art.
9. Jogos comerciais servem como referência de problemas de engenharia; não presuma implementação não documentada.

### Precisão (inegociável)

- Baseline: **Unreal Engine 5.8 (hotfix 5.8.4)** e **C++20**.
- Fontes primárias: documentação oficial da Epic, cppreference, C++ Core Guidelines.
- **Não invente** API, assinatura, comportamento interno nem número de benchmark. O que não foi confirmado é descrito
  como objetivo com o link da documentação, ou marcado como não confirmado.
- Distinga fato documentado, simplificação pedagógica (callout `simplification` ou `simplified` da figura) e
  comportamento que depende de plataforma, versão ou compilador.
- Nunca simule compilação nem execução da Unreal.

### Comentários em exercícios

Vale para `starter` e `solution.code`.

- Releia a aula, os pré-requisitos, o enunciado, os requisitos e os casos antes de comentar. Nenhum texto repetido
  entre exercícios.
- **Starter:** proibido comentário genérico (`// TODO`, `// Coloque seu código aqui`). A instrução fica onde o aluno
  implementa; cada operação significativa pede um comentário, com espaço para o código. Oriente o raciocínio sem
  entregar a sintaxe. Em debug e review, não revele o defeito; se qualquer comentário entregaria, não comente.
- **Solução:** comente cada operação relevante — o que faz, por que e, quando pertinente, o efeito em memória,
  performance ou linguagem — usando só o que já foi ensinado.
- Mudou linhas da solução: atualize `solution.notes[].line`.

## Responder à rubrica estrutural

`structuralAudit.findings` diz o que falta. Os mais comuns nas aulas atuais:

| Achado | O que fazer |
| --- | --- |
| menos de 3 verificações rápidas | blocos `check` dentro das seções, de preferência um por conceito, logo depois da explicação |
| sem callout `bridge` | onde o hábito de TypeScript engana, com o contraexemplo |
| sem callout `english` | frases que se ouvem em code review ou entrevista, com o sentido em pt-BR |
| nenhum código de Unreal | bloco `context: "unreal"` na seção `unreal`, conferido na documentação da 5.8 |
| sem atividade ligada | bloco `activity` com um id do dossiê, se houver um que sirva de verdade |
| ordem fora da progressão | `sectionOrder` |
| exercícios de um só tipo | exercício novo de outro `kind` (`debug`, `review`, `refactor`, `read`, `design`) |
| entrada sem casos de teste | só em exercício novo (casos de exercício existente não mudam) |

A nota mede presença de elementos, **não** correção. Não acrescente algo vazio só para pontuar.

## Instalar (quem mantém o repositório)

```powershell
node cli/cerne.mjs content validate minha.cerne-revision.json
```

```powershell
node cli/cerne.mjs content import minha.cerne-revision.json --dry-run --sandbox
```

```powershell
node cli/cerne.mjs content import minha.cerne-revision.json --sandbox
```

```powershell
node cli/cerne.mjs content verify
```

`validate` não compila nem escreve. `--dry-run` compila e não escreve. O import escreve com backup em
`.cerne/content-backups/`, roda `vitest run src/content` e `tsc --noEmit` e restaura tudo se falharem. Use
`--trust-host-code` no lugar de `--sandbox` só para conteúdo em que você confia: o código roda sem isolamento. Depois,
leia a aula no navegador e faça o commit dos arquivos em `src/content/revisions/`.

Códigos de saída: 0 certo · 1 compilação ou verificação reprovada · 2 revisão inválida ou recusada · 4 faltou escolher a
modalidade de execução.

O `lesson.ts` não é reescrito: a revisão é uma camada por cima, guardada em
`src/content/revisions/installed/<id>.json`, com a ordem em `lock.json` e o histórico em `history.json`. Não edite esses
arquivos à mão. Editar o `lesson.ts` num trecho que uma revisão substitui faz `content verify` e os testes acusarem
conflito.

### Atualizar e retirar

Release nova: mesmo `id`, `release` maior, contendo **tudo** o que a revisão quer manter (não só a diferença). Os hashes
são os do estado anterior à revisão:

```powershell
node cli/cerne.mjs content export cpp-copy-move --without cpp-copy-move-revisao --out .cerne/briefs
```

A mesma release com outro conteúdo é recusada; a mesma release e o mesmo conteúdo não fazem nada.

```powershell
node cli/cerne.mjs content revert cpp-copy-move-revisao --dry-run
```

```powershell
node cli/cerne.mjs content revert cpp-copy-move-revisao
```

Retirar faz o conteúdo acrescentado deixar de aparecer; o progresso e os rascunhos continuam no navegador. É recusado se
uma revisão posterior depender da retirada.

## Quando é recusado

| Mensagem | Significa | Faça |
| --- | --- | --- |
| `chave desconhecida no formato 1` | campo que não existe | confira o esquema |
| `CONFLITO: "…" mudou desde a exportação` | hash antigo | dossiê novo e reconciliação |
| `falta o hash de "…"` | substituiu sem declarar (ou reusou um id sem querer) | copie o hash, ou troque o id |
| `espera substituir algo que não existe` | hash para alvo novo | tire de `expects` |
| `desapareceria: uma revisão nunca remove` | id sumiu de uma seção substituída ou coleção | devolva o item |
| `não muda em exercício existente` | preservação | crie um exercício novo |
| `a figura "…" precisa continuar` | faltou o bloco `keep` | devolva a figura |
| `a seção nova "…" precisa de "after"` | sem posição | informe `after` |
| `já está instalada com OUTRO conteúdo` | release repetida | aumente a versão |
| `[--] … deve passar` ou `não deve passar` | compilação real reprovou | corrija o código; o starter não pode resolver |

## Lista de conferência antes de entregar

- [ ] Li a aula inteira e os conceitos; não usei nada que ainda não foi ensinado sem explicar.
- [ ] Cada alvo substituído tem o hash do dossiê; alvos novos não têm.
- [ ] Seções substituídas mantêm verificações, laboratório e figuras (`keep`).
- [ ] Compilei mentalmente **não basta**: soluções sem warnings, saídas exatas, starters que não passam. Se você não
      pode compilar, diga isso na entrega — o import vai compilar.
- [ ] Todo fato novo tem fonte oficial conferida; o resto está marcado como não confirmado.
- [ ] `notes[].line` e textos que citam números de linha estão certos.
- [ ] O JSON valida contra o esquema.
