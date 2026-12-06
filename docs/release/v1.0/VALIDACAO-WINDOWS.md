# Validação técnica da v1.0 — Windows 11 x64

| Campo | Valor |
| --- | --- |
| Commit validado | `ad1e865525f6209adbb1cf067e0f18753ab86ee2` (branch `fix/container-cleanup-race`; árvore de trabalho limpa na execução) |
| Commit da primeira validação | `80ff08bc25f34540c329bcdce31ebbeed7a8768f` (`main`; reprovou em `verify:debugger`) |
| Plataforma | Windows 11 x64 (única plataforma-alvo; nenhuma validação macOS foi executada) |
| Execução | 2026-12-05 (primeira rodada) e 2026-12-06 (correção, `verify:cpp` e rodada final), horário local |
| Evidências | `docs/release/v1.0/evidencias/` (logs sanitizados, sem caminhos pessoais) |

## Veredito técnico

**O critério 1 da v1.0 está atendido em `ad1e865`:** um único `validate:platform` completo, sem filtros, com a máquina
ociosa, terminou com os oito portões em PASS (`evidencias/validacao-win32-x64-ad1e865.json`, árvore "limpo").
O critério 2 (`verify:cpp`) vale pela execução do commit anterior, com a justificativa abaixo. O critério 3 está
atendido. Os critérios 4 e 5 (decisão sobre as pendências e revisão de mérito) não fazem parte desta etapa e seguem
abertos. **A tag `v1.0` não foi criada e não deve ser criada enquanto os critérios 4 e 5 estiverem abertos.**

Um limite que o veredito não esconde: a falha original (asserção do `afterEach`) **não foi reproduzida** durante a
investigação. O mecanismo foi demonstrado e medido; o defeito corrigido é real; a prova de que ele era *a* causa das 6
falhas de 2026-12-05 é circunstancial (seção "Causa").

## Ambiente

| Item | Valor |
| --- | --- |
| Máquina | AMD Ryzen 7 5800X (8 núcleos, 16 lógicos), Windows 11 Pro 10.0.26300 |
| Node | v24.12.0 |
| Docker | Docker Desktop 29.10.1 (linux/amd64, WSL2) |
| MSVC | 19.52.37029 (VS 2026 Community, 14.52.37025) |
| Clang nativo | 22.1.3 (pacote LLVM do VS 2026) |
| Clang no Sandbox | Ubuntu clang 18.1.3 (GCC e Clang em container) |
| Navegador do `verify:browser` | Chrome 158.0.8127.108 (`CERNE_BROWSER`; o `cdp.mjs` prefere o Edge no Windows) |
| Editor Unreal | fechado durante toda a validação |

Na rodada final nenhum processo concorrente foi iniciado por mim; os portões `verify:sandbox`, `verify:debugger` e
`verify:performance` rodaram sozinhos antes, em sequência, e o `validate:platform` rodou depois, uma única vez.

## Matriz dos oito portões

`npm run validate:platform`, sem filtros, em `ad1e865`. A coluna da direita é a primeira rodada, em `80ff08b`.

| Portão | Resultado | Duração | Detalhe | Rodada anterior (`80ff08b`) |
| --- | --- | ---: | --- | --- |
| `typecheck` | PASS | 1 s | sem erros | PASS |
| `test` | PASS | 50 s | 87 arquivos aprovados, 6 ignorados; 2029 testes aprovados, 685 ignorados | PASS (2014 / 684) |
| `verify:runtime` | PASS | 471 s | 146 aprovados, 114 ignorados | PASS |
| `verify:sandbox` | PASS | 155 s | 69 aprovados (68 + o teste novo em Docker real) | PASS (68) |
| `verify:debugger` | **PASS** | 715 s | 343 aprovados, 2 ignorados (345) | **FAIL** (6 reprovados) |
| `verify:performance` | PASS | 3199 s | 84 aprovados | PASS |
| `verify:browser` | PASS | 813 s | 185 verificações aprovadas, 0 reprovadas | PASS |
| `build` | PASS | 3 s | build de produção concluído (aviso de chunk grande, já existente, não é falha) | PASS |
| `portabilidade` | PASS | 0 s | releitura de resultado gravado em outra plataforma; **não é critério** | PASS |

Nenhum portão foi BLOCKED. Os 15 testes novos de `cli/sandbox/container.test.ts` entram em `test` (2014 → 2029);
nenhum teste existente foi alterado, removido nem ignorado, e nenhum limite ou critério foi mudado.

Antes do `validate:platform`, os três portões do escopo foram executados isoladamente com o commit da correção:
`verify:sandbox` 69/69 (144 s), `verify:debugger` 343 aprovados e 2 ignorados (735 s), `verify:performance` 84/84
(3232 s). Logs: `evidencias/portoes/` (`verify-sandbox.txt`, `verify-debugger.txt`, `verify-performance.txt`; console
completo do `validate:platform` em `portoes/validate-platform-console.txt`).
O script sobrescreveu `docs/fase-3/validacao-win32-x64.json`; o original foi restaurado do Git e a cópia da rodada
ficou em `evidencias/validacao-win32-x64-ad1e865.json`.

### Limitações do Performance Lab neste ambiente (registradas pelo próprio portão)

Instruções, ciclos, amostragem de pilha integrada e ETW exigem elevação e ficam Indisponíveis/Não suportados; contadores
de cache e de desvio, tráfego físico de memória, energia e GPU não são medidos; o Sandbox não tem acesso à PMU. Nada
disso é estimado. O portão verifica o comportamento da ferramenta; não afirma desempenho absoluto.

## `verify:cpp` — resultado reaproveitado do commit anterior

**38 aulas, 256 testes, 256 aprovados, 0 reprovados**, executados em lotes em `80ff08b` (procedimento e executor em
`evidencias/verify-cpp-lotes.mjs`; evidências em `evidencias/verify-cpp/`). As 24 falhas intermediárias daquela rodada
foram todas indisponibilidade externa (504/timeout do Compiler Explorer e falha de rede), nenhuma asserção.

**Não foi repetido em `ad1e865`, por decisão justificada.** `git diff 80ff08b ad1e865` toca exatamente três arquivos:
`cli/sandbox/container.ts`, `cli/sandbox/container.test.ts` e `cli/sandbox.verify.test.ts`. Isso não altera nenhuma
aula, nenhum exercício, nenhum exemplo, nem o mecanismo de compilação do `verify:cpp`, que compila as soluções pelo
Compiler Explorer (`src/content/exercises.verify.test.ts`) sem passar por `Container`. O `Container` só participa do
Sandbox local e do Debugger, cobertos pelos portões `verify:sandbox` e `verify:debugger`, repetidos. Repetir os 256 testes
só exercitaria a rede externa, que foi a fonte de todas as falhas anteriores. Se qualquer aula, exercício ou o
mecanismo de verificação mudar antes da tag, o `verify:cpp` deve ser refeito.

## Content Manager

`content verify` repetido em `ad1e865`: coerente (0 pacotes, 38 revisões instaladas; lock, arquivos, módulo gerado e
conteúdo conferem). `content audit` e `content coverage` seguem os valores da rodada anterior, pois o conteúdo não mudou
(38 aulas produzidas, média 99,7/100 na rubrica estrutural, que **não mede mérito técnico**; 38 de 198 aulas produzidas).

## Defeito corrigido: corrida em `Container.remove()`

### O que falhou

Em 2026-12-05, `verify:debugger` reprovou 6 de 345 testes no `validate:platform`, todos com a mesma asserção, no
`afterEach` global de `cli/debugger.verify.test.ts:84`:

```
AssertionError: expected [ 'cerne-sbx-df7277aa-debug-82f6' ] to deeply equal []
```

Um container do Debugger do próprio processo ainda estava listado ao fim do teste. A repetição integral do portão passou,
o que tornou a falha intermitente (`evidencias/diagnostico-debugger/`).

### Causa — o que está confirmado e o que não está

Containers do Sandbox e do Debugger são criados com `--rm`. Ao encerrar o PID 1, o daemon inicia a autoremoção; por
isso `docker rm -f` costuma responder exit 1 com `removal of container … is already in progress` enquanto o container
**ainda existe por alguns milissegundos**. A versão antiga de `Container.remove()` tratava essa resposta como remoção
concluída, e `session.shutdown()` e a resposta do `DELETE` voltavam nesse intervalo.

**Confirmado por medição** (`evidencias/corrida-de-remocao/`, eventos do daemon via `docker events`, 150 ciclos sob
carga de 16 processos de CPU, código antigo): nas respostas `already in progress`, o retorno do `rm` e o início da
listagem vieram **antes** do `destroy` do daemon em 67 de 150 ciclos (mediana −13 ms, até −37 ms). As respostas de
exit 0, usadas como controle, voltam sempre depois do `destroy` (mínimo +10 ms). Com a correção, sob a mesma carga, o
início da listagem veio ≥ +100 ms depois do `destroy` em todos os 150 ciclos (0 com margem ≤ 0), enquanto o retorno do
`rm` continua antecipado — é o que a espera por `inspect` compensa.

**Segundo defeito, achado no código:** `remove()` usava um booleano `removed`; uma segunda chamada simultânea
(por exemplo `close()` do serviço e o `DELETE` do cliente) voltava na hora, enquanto a primeira ainda aguardava o
daemon. A correção compartilha uma única promessa.

**Não reproduzido:** a asserção do `afterEach` em si. Em cerca de 600 ciclos observados com o código antigo (rajadas
paralelas, churn do daemon e carga de CPU), nenhum terminou com container listado. A janela é de milissegundos e a falha
original aconteceu em 6 de 345 testes numa execução longa. Portanto: a corrida existe, foi medida e é consistente com o
sintoma, mas **não há uma captura da falha original com este mecanismo**. A afirmação "a falha de 2026-12-05 foi causada
por isso" continua sendo uma inferência; a evidência que a sustenta é a ausência de qualquer outra explicação
encontrada e o fato de que a correção remove a janela medida. Se a asserção voltar a reprovar com a correção, a
investigação deve ser reaberta.

### Correção (`cli/sandbox/container.ts`)

`remove()` agora devolve **uma promessa compartilhada** (idempotente e segura para chamadas simultâneas) que só resolve
quando o container deixou de existir no daemon:

- `rm -f` com exit 0 ou `No such container`: removido.
- `already in progress`: espera por `docker container inspect` em polling (25 ms, dobrando até 250 ms) até
  `No such container`, limitado ao **mesmo `CLEANUP_TIMEOUT_MS` da chamada original**; nunca espera sem limite.
- Falha de comunicação com o Docker (exit diferente de "não existe", timeout, erro ao executar) **não** é tratada como
  ausência: a promessa resolve sem marcar o container como removido, e uma nova chamada tenta de novo.
- Nenhuma exceção sai de `remove()`; a limpeza de órfãos (`sandbox clean`) e o encerramento síncrono continuam como rede
  de segurança.

A asserção do `afterEach` **não foi alterada**, não há pausas artificiais nos testes e nenhum timeout foi aumentado.

### Testes

`cli/sandbox/container.test.ts` (novo, 15 testes, determinísticos): um Docker falso com relógio virtual (timers
falsos do Vitest) e os cenários `rm: ok | in-progress | no-such | daemon-error | hang | reject` e
`inspect: state | daemon-error | hang | reject`. Cobre: remoção imediata; remoção já em andamento (teste de regressão
principal); container existente e depois removido; container inexistente; timeout (nunca some, polling limitado);
`inspect` pendurado cortado no prazo restante; `rm` pendurado; falha do Docker não confundida com ausência; falhas
inesperadas sem lançar; nova tentativa depois da falha; chamadas simultâneas do mesmo container compartilham um único
`rm`; containers diferentes são independentes.

| Execução | Resultado | Evidência |
| --- | --- | --- |
| Antes da correção (mesmos testes, `container.ts` original) | **9 reprovados, 6 aprovados** (15) | `corrida-de-remocao/teste-regressao-ANTES.txt` |
| Depois da correção | **15 aprovados** | `corrida-de-remocao/teste-regressao-DEPOIS.txt` |

Também em Docker real, `cli/sandbox.verify.test.ts` ganhou um teste (8 iterações): cria e inicia um container,
chama `remove()` duas vezes ao mesmo tempo e exige zero containers do projeto na listagem no instante em que as duas
voltam. Passou na execução dirigida e no `verify:sandbox` (69/69).

## Limitações desta validação

- A falha original não foi reproduzida (ver "Causa"). O PASS do `verify:debugger` numa execução não prova ausência de
  intermitência; ele é a segunda amostra completa depois da correção (as duas, a isolada e a do `validate:platform`,
  passaram).
- Uma única execução completa do `validate:platform` após a correção, conforme o escopo; sem repetições para estimar taxa
  de falha.
- `verify:cpp` reaproveitado de `80ff08b` (justificativa acima); depende do Compiler Explorer, que foi instável na época.
- `docker events` usa o relógio da VM do daemon; as margens entre eventos e o relógio do host têm esse viés possível. As
  comparações usam diferenças dentro do mesmo conjunto e o controle exit 0.
- Chrome 158 foi o navegador do `verify:browser`; a evidência anterior (commit `c901be6`) pode ter usado o Edge.
- Instrumentos de hardware/ETW indisponíveis sem elevação; nenhum limiar de desempenho é critério.
- Os resultados valem para este commit e esta máquina; não cobrem macOS (fora de escopo).
- Não validam mérito técnico nem clareza das aulas (critério 5), nem classificam as pendências editoriais (critério 4).

## Matriz dos critérios da v1.0

| # | Critério | Estado |
| --- | --- | --- |
| 1 | `validate:platform` com os oito portões PASS | **Atendido** em `ad1e865` |
| 2 | `verify:cpp` inteiro, em lotes | Atendido (256/256 em `80ff08b`; reaproveitado, ver justificativa) |
| 3 | `content verify` coerente | Atendido (repetido em `ad1e865`) |
| 4 | Decisão sobre pendências editoriais, defeitos de avaliação e residuais | Aberto |
| 5 | Revisão de mérito humana ou independente | Aberto |

Tag `v1.0`: **não criada**.
