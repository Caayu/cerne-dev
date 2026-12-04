# Debugger Workbench — identidade das variáveis e indicação de escopo (2026-12-04)

## Problema

Na demonstração `condicoes-loops`, depois do `for`, `hp` e `turn` apareciam com o valor correto **e**, na mesma lista,
como "fora de escopo".

## Causa raiz

`docker/debugger/cerne_inspect.py` montava a chave como `nome@linha.profundidade`, e a profundidade era contada do
bloco **atual** para fora. A distância até a declaração muda quando a execução entra ou sai de um bloco; a declaração,
não. `diffVariables` compara por chave: a chave antiga sumia (virava "fora de escopo") e a nova aparecia.

O defeito acontecia em toda troca de bloco, não só na saída do `for`. Os mesmos nós também perdiam o marcador de
mudança, a seleção e a expansão.

## Evidências anteriores (GDB 15.1, `-O0`, linux/amd64)

Blocos léxicos lidos pela API Python do GDB na demonstração (GCC; deslocamentos relativos ao início de `main`):

| Variável | Bloco de declaração | Nível a partir da função | Distância do bloco atual: linha 8 / 10 / 22 |
| --- | --- | --- | --- |
| `hp`, `turn` | `[+0x0, +0xb7)` | 0 | 1 / 2 / 0 |
| `i` | `[+0x1a, +0x49)` | 1 | 0 / 1 / — |
| `damage` | `[+0x23, +0x3f)` | 2 | — / 0 / — |

No clang, os blocos são `[+0x0, +0xd3)`, `[+0x1d, +0x69)` e `[+0x2e, +0x5b)`, com os mesmos níveis e distâncias.

Pelo serviço real (GCC; todas `int`):

| Parada | Linha | `hp` (0x…94c0) | `turn` (0x…94c4) | `i` (0x…94c8) | `damage` (0x…94cc) | Dadas como "fora" |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 4 | `hp@4.0` pendente | `turn@5.0` pendente | — | — | — |
| 3 | 8 | `hp@4.1` | `turn@5.1` | `i@8.0` pendente | — | `hp`, `turn` |
| 4 | 10 | `hp@4.2` | `turn@5.2` | `i@8.1` | `damage@10.0` pendente | `hp`, `turn`, `i` |
| 8 | 8 | `hp@4.1` | `turn@5.1` | `i@8.0` | — | `hp`, `turn`, `i`, `damage` |
| 26 | 22 | `hp@4.0` | `turn@5.0` | — | — | `hp`, `turn`, `i` |

O endereço de cada variável não mudou em nenhuma parada. No clang o comportamento foi o mesmo. O ambiente roda com
ASLR: endereços absolutos mudam a cada execução.

## Correção

1. **Identidade da declaração** (inspetor): `nome@linha.nível.deslocamento`.
   - nível: contado a partir do bloco da função;
   - deslocamento: início do bloco menos início do bloco da função, em hexadecimal.

   Nenhum dos dois depende do ponto de execução nem do endereço de carga, então a expansão continua valendo depois de
   reiniciar. O deslocamento separa blocos irmãos, mesmo na mesma linha; o nível separa blocos que começam na mesma
   instrução. O endereço do objeto não entra na chave: pilha é reaproveitada.
2. **Ausência de informação não é saída de escopo:** o inspetor informa `omitted` quando há variáveis em escopo que não
   couberam na lista. Com isso, ou sem informação de debug, nada é declarado fora de escopo, e o painel e o histórico
   dizem que não dá para saber. Só filhos cortados não escondem as saídas.
3. **Chamadas diferentes:** se uma parada intermediária mostra a pilha sem o frame, a comparação não volta além dela.
   Antes, a segunda chamada herdava os valores da primeira (reproduzido com GDB nos dois compiladores).
4. **Texto de "fora de escopo":** uma `static` continua existindo e o objeto referido por uma referência pode continuar;
   o painel não diz mais que "o objeto não existe mais" nesses casos.
5. A validação do contrato aceita o terceiro componente da chave.

Nenhuma linha "fora de escopo" foi escondida para o caso observado, e nenhum conteúdo de aula foi alterado.

## Evidências posteriores

`hp@4.0.0` e `turn@5.0.0` em todas as paradas; `i@8.1.1a` e `damage@10.2.23` (clang: `i@8.1.1d`, `damage@10.2.2e`).
Na demonstração inteira, por compilador: `damage` sai quatro vezes (fim de cada volta) e `i` uma (fim do laço).

## Testes

Antes da correção, os cinco testes novos de unidade falharam em `src/debug/debug.test.ts`, e os oito novos com GDB real
(quatro por compilador) falharam em `cli/debugger.verify.test.ts`.

| Verificação pedida | Onde |
| --- | --- |
| `hp` e `turn` mantêm a identidade; `i` e `damage` saem nas transições certas | `condições e loops…` |
| mesmo nome em blocos diferentes, shadowing, irmãos na mesma linha (passo de instrução) | `shadowing, irmãos…` |
| `static`, parâmetro dentro de bloco aninhado, não inicializada, expansão atravessando blocos | `shadowing, irmãos…` |
| valor que muda não é remoção; inicialização identificada | `condições e loops…` e `shadowing…` |
| frames, recursão e chamadas seguidas | `chamadas e recursão…` e unidade |
| lista cortada | `lista cortada…` e unidade |

| Comando (Windows) | Resultado |
| --- | --- |
| `node cli/cerne.mjs debug build` | imagem `cerne-debugger:1-ec396faec198` |
| `npm run typecheck` | sem erros |
| `npm test` | 2010 aprovados, 612 pulados |
| `npm run verify:debugger` | 319 aprovados, 2 pulados (sinais, no Windows) |
| `npm run build` | concluído |
| Interface real (Chrome headless, perfil temporário, Docker e GDB) | 10 conferências, nenhuma falha, nenhum erro de página |

Na interface: nenhuma linha repetida em 22 paradas de `condicoes-loops`; só `i` aparece como fora de escopo na primeira
parada depois do `for`; `hp` marcada como alterada a cada volta; seleção mantida; histórico coerente; expansão de `this`
e `weapon` em `construcao-destruicao` mantida depois de um passo.

## Depois de atualizar

Um `npm run workbench` que já estava aberto roda o código antigo: encerre, rode `node cli/cerne.mjs debug build` e
abra de novo.

## Limitações

- A chave identifica a **declaração**, não o objeto. `damage` de voltas diferentes tem a mesma chave; se nenhuma parada
  observou o fim de uma volta, a diferença aparece como mudança de valor ou nem aparece.
- Duas chamadas seguidas do mesmo ponto, sem parada observada fora da função, continuam indistinguíveis. O mesmo vale
  quando a parada intermediária já saiu do histórico (40 paradas).
- O **clang** registra uma `static` declarada em um bloco no escopo da função: o GDB a lista em `main` inteira e ela
  nunca aparece como fora de escopo. O GCC a mantém no bloco. O painel mostra o que o GDB lê.
- A identidade segue os blocos da informação de debug. Com otimização (`-O2`) os testes existentes passam, mas não há
  teste específico de identidade nem garantia sobre blocos que o compilador funda ou remova.
- Membros e elementos que deixam de existir (um `vector` que encolhe) não são anunciados, como antes.
- Não verificado em linux/arm64 (Mac).
