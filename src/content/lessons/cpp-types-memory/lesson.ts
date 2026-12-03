import type { Lesson } from '../../schema';
import { code } from '../../helpers';
import { epicDoc, epicDocs } from '../../baseline';
import { BlueprintConversionFigure, FloatSpacingFigure, SameBytesFigure, StructPaddingFigure } from './figures';

export const lesson: Lesson = {
  id: 'cpp-types-memory',
  areaId: 'cpp-foundations',
  title: 'Tipos, valores e representação na memória',
  subtitle:
    'Um tipo é um tamanho e uma regra de leitura. Contadores que dão a volta, posições que param de andar e structs que pesam mais que a soma dos membros: três bugs de gameplay com a mesma origem.',
  tier: 'fundamental',
  layers: ['fundamentos', 'cpp-padrao', 'custos', 'unreal'],
  duration: 95,
  objectives: [
    'Explicar um valor como um padrão de bits de tamanho fixo mais um tipo que diz como lê-lo.',
    'Prever o resultado de operações com inteiros nos limites do tipo, distinguindo o que é definido (unsigned, conversões) do que é undefined behavior (overflow de signed).',
    'Estimar a precisão de um `float` em uma dada magnitude e decidir quando ele não basta.',
    'Reconhecer conversões implícitas que perdem informação e escolher a forma de inicialização e de conversão que as torna visíveis.',
    'Calcular o `sizeof` de um struct simples a partir da ordem dos membros e reordená-lo para reduzir padding.',
    'Relacionar os tipos de C++ padrão com os tipos numéricos da Unreal e com os pinos de Blueprint.',
  ],
  prerequisites: [
    { lessonId: 'cpp-build-pipeline', text: 'Do código-fonte ao executável: saber o que o compilador faz e ler uma mensagem de erro de compilação.' },
    { lessonId: 'ue-project-anatomy', text: 'Anatomia de um projeto Unreal: conseguir criar uma classe C++ no projeto e compilar.' },
    { text: 'Nenhum conhecimento prévio de ponteiros, classes ou gerenciamento de memória.' },
  ],
  concepts: ['object-representation', 'integer-representation', 'floating-point', 'type-conversions', 'alignment-padding'],

  sections: [
    {
      id: 'problema',
      title: 'Três bugs, uma causa',
      kind: 'problem',
      blocks: [
        {
          type: 'p',
          text: 'Três relatos de bug chegam na mesma semana em um RPG de mundo aberto:',
        },
        {
          type: 'list',
          ordered: true,
          items: [
            '**O veneno que cura.** Um inimigo acumula cargas de veneno, guardadas em um `uint8`. Com 250 cargas, um chefe aplica mais 10. O contador passa a mostrar **4**, e o dano por segundo despenca.',
            '**A plataforma que para.** O sistema de plataformas móveis guarda posições em `float`. Perto da origem do mapa tudo funciona. A 100 km dali, uma plataforma lenta simplesmente não sai do lugar, e os objetos presos a ela tremem.',
            '**O servidor sem memória.** O servidor mantém 100 000 registros de estado de inimigos e gasta 4 MB com eles. Alguém muda a **ordem** de sete linhas, sem remover nenhum dado, e o consumo cai para 2,4 MB.',
          ],
        },
        {
          type: 'p',
          text: 'Nenhum dos três é um erro de lógica no sentido habitual: as fórmulas estão certas. E nenhum aconteceria desse jeito em TypeScript. Os três nascem de um fato que C++ não esconde de você: **um valor é um grupo de bytes de tamanho fixo**, e o tipo é o que determina quantos bytes são e como eles devem ser lidos.',
        },
        {
          type: 'callout',
          tone: 'insight',
          title: 'A pergunta desta aula',
          text: 'O que exatamente o compilador reserva quando você escreve `int32 Health;` — e o que acontece quando o valor que você quer guardar não cabe ali?',
        },
      ],
    },
    {
      id: 'tipo-como-leitura',
      title: 'Um tipo é um tamanho e uma regra de leitura',
      kind: 'intuition',
      blocks: [
        {
          type: 'p',
          text: 'A memória de um programa é uma longa fila de [[byte|bytes]]. Cada byte tem 8 bits e um endereço — um número que diz a posição dele na fila. É só isso: a memória não sabe o que está guardando. Os mesmos quatro bytes podem ser um inteiro, um número fracionário ou quatro letras.',
        },
        {
          type: 'figure',
          render: SameBytesFigure,
          wide: true,
          caption: 'Os mesmos quatro bytes valem três coisas diferentes. O tipo — que existe no código-fonte, não na memória — decide qual.',
          simplified:
            'A ordem dos bytes mostrada é a de processadores little-endian, como os x86-64 de PCs e consoles atuais. Em C++ real, reler os bytes de um tipo como se fossem de outro obedece a regras estritas, que veremos junto com ponteiros; aqui interessa apenas o modelo.',
        },
        {
          type: 'p',
          text: 'Em C++, o tipo de uma variável decide três coisas, todas **em tempo de compilação**:',
        },
        {
          type: 'list',
          items: [
            '**Quantos bytes** o valor ocupa. Um `float` ocupa 4; nunca cresce nem encolhe.',
            '**Como os bits são interpretados**: inteiro sem sinal, inteiro com sinal, ponto flutuante.',
            '**Quais operações existem** e em quais instruções de máquina elas se transformam. Somar dois inteiros e somar dois `float` são instruções diferentes do processador.',
          ],
        },
        {
          type: 'p',
          text: 'Depois da compilação, o tipo desaparece. O executável não guarda uma etiqueta dizendo “isto é um float”; ele contém uma instrução de soma de ponto flutuante apontada para aqueles 4 bytes. Se o código ler os mesmos bytes com outro tipo, obterá outro valor, sem erro algum.',
        },
        {
          type: 'callout',
          tone: 'bridge',
          title: 'Ponte com TypeScript — e onde ela quebra',
          text: 'Em TypeScript, `number` é sempre um ponto flutuante de 64 bits, e os tipos são apagados antes de o código rodar: eles nunca mudam o que a máquina faz. Em C++ o tipo **é** a decisão sobre o que a máquina faz. A ponte honesta são os *typed arrays*: um elemento de `Uint8Array` tem 1 byte e dá a volta em 255; um elemento de `Float32Array` perde precisão como um `float`. Uma variável C++ se comporta como um elemento de typed array. A ponte quebra em três pontos: em JavaScript todo caso-limite tem resultado definido (dá a volta, vira `NaN` ou `Infinity`), enquanto em C++ alguns casos não têm resultado definido nenhum; uma variável local de C++ não nasce com `undefined`, nasce com os bits que já estavam ali; e não existe `typeof` em tempo de execução para perguntar o que um valor é.',
        },
        {
          type: 'compare',
          left: {
            label: 'TypeScript (typed arrays)',
            context: 'typescript',
            code: code`
              const stacks = new Uint8Array(1);
              stacks[0] = 250;
              stacks[0] += 10;
              console.log(stacks[0]); // 4

              const pos = new Float32Array(1);
              pos[0] = 16_777_216;
              pos[0] += 1;
              console.log(pos[0]); // 16777216
            `,
          },
          right: {
            label: 'C++',
            context: 'cpp-standard',
            code: code`
              std::uint8_t stacks = 250;
              stacks += 10;
              // stacks vale 4

              float pos = 16'777'216.0f;
              pos += 1.0f;
              // pos continua valendo 16777216
            `,
            notes: [
              { line: 1, text: '`std::uint8_t` é um inteiro sem sinal de exatamente 8 bits, declarado no header `<cstdint>`. Na Unreal o mesmo tipo se chama `uint8`.' },
              { line: 5, text: 'O sufixo `f` faz do literal um `float`; sem ele, `16777216.0` seria um `double`. O apóstrofo é só um separador de dígitos para leitura, como o `_` do TypeScript.' },
            ],
          },
          note: 'Nos dois lados o resultado é o mesmo, pelo mesmo motivo: o espaço reservado tem tamanho fixo. A diferença é que em C++ esse é o comportamento de **toda** variável, não de uma estrutura especial.',
        },
        {
          type: 'check',
          question: {
            id: 'check-type-erased',
            kind: 'choice',
            skill: 'explain',
            concepts: ['object-representation'],
            prompt: 'Um programa compilado guarda uma variável `float` em 4 bytes. Durante a execução, como o processador sabe que aqueles bytes são um `float` e não um inteiro?',
            options: [
              { text: 'Há um byte extra de etiqueta, antes do valor, que identifica o tipo.', why: 'Isso descreve o que algumas linguagens dinâmicas fazem. Em C++ um `float` ocupa exatamente 4 bytes, sem etiqueta.' },
              {
                text: 'Ele não sabe. O compilador já escolheu instruções de ponto flutuante para todo código que usa essa variável.',
                correct: true,
                why: 'O tipo é consumido na compilação: ele decide o tamanho reservado e as instruções geradas. Na memória restam apenas bits.',
              },
              { text: 'O sistema operacional mantém uma tabela com o tipo de cada endereço.', why: 'O sistema operacional administra páginas de memória, não tipos de variáveis.' },
            ],
            explanation:
              'Tipos de C++ existem para o compilador. É por isso que ler os mesmos bytes com o tipo errado não produz erro em tempo de execução — produz um valor errado.',
          },
        },
      ],
    },
    {
      id: 'objetos-e-tamanhos',
      title: 'Objetos, bytes e sizeof',
      kind: 'model',
      blocks: [
        {
          type: 'p',
          text: 'O padrão C++ chama de **objeto** uma região de memória que tem um tipo. Uma variável `int` é um objeto; um `float` é um objeto; um struct inteiro é um objeto. A representação de um objeto é a sequência de bytes que ele ocupa.',
        },
        {
          type: 'callout',
          tone: 'note',
          title: 'Objeto não é “instância de classe”',
          text: 'Em C++, “objeto” não tem relação com orientação a objetos. A documentação de referência usa a palavra o tempo todo nesse sentido amplo: *object*, *object representation*, *object lifetime*. Vale fixar o vocabulário agora.',
        },
        {
          type: 'p',
          text: 'O operador [[sizeof]] informa quantos bytes um tipo ou uma variável ocupa. O resultado é calculado pelo compilador; não custa nada em tempo de execução.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'sizes.cpp',
          code: code`
            #include <cstdint>
            #include <iostream>

            int main() {
                std::cout << sizeof(bool) << ' '
                          << sizeof(int) << ' '
                          << sizeof(long) << ' '
                          << sizeof(double) << ' '
                          << sizeof(std::int32_t) << '\n';
            }
          `,
          notes: [
            { line: 1, text: '`<cstdint>` declara os inteiros de largura fixa: `std::int8_t`, `std::int16_t`, `std::int32_t`, `std::int64_t` e as versões sem sinal `std::uint8_t`…`std::uint64_t`.' },
            { line: 5, text: '`sizeof(tipo)` é uma expressão constante. O valor é do tipo `std::size_t`, um inteiro sem sinal.' },
            { line: 7, text: 'Esta é a linha que muda: o GCC para Linux de 64 bits imprime `1 4 8 8 4`; o MSVC para Windows de 64 bits imprime `1 4 4 8 4`.' },
          ],
        },
        {
          type: 'p',
          text: 'O padrão **não fixa** o tamanho dos tipos básicos. Ele garante mínimos e uma ordem (`short` não é maior que `int`, que não é maior que `long`…). Cada plataforma escolhe o resto.',
        },
        {
          type: 'table',
          head: ['Tipo', 'O que o padrão garante', 'Windows x64 (MSVC)', 'Linux x64 (GCC, Clang)', 'Na Unreal, use'],
          rows: [
            ['`bool`', 'Guarda `true` ou `false`; tamanho definido pela implementação', '1', '1', '`bool`'],
            ['`char`', 'Exatamente 1 byte; pelo menos 8 bits', '1', '1', '`uint8` para bytes crus'],
            ['`short`', 'Pelo menos 16 bits', '2', '2', '`int16`'],
            ['`int`', 'Pelo menos 16 bits', '4', '4', '`int32`'],
            ['`long`', 'Pelo menos 32 bits', '**4**', '**8**', 'nenhum: evite'],
            ['`long long`', 'Pelo menos 64 bits', '8', '8', '`int64`'],
            ['`float`', 'Precisão não maior que a de `double`', '4', '4', '`float`'],
            ['`double`', 'Precisão não menor que a de `float`', '8', '8', '`double`'],
          ],
          caption: 'Tamanhos em bytes. As duas colunas do meio são fatos dessas plataformas, não da linguagem.',
        },
        {
          type: 'p',
          text: 'A resposta da linguagem para essa variação são os [[fixed-width-integer|inteiros de largura fixa]] de `<cstdint>`. A resposta da Unreal são nomes próprios para a mesma ideia: `int8`, `int16`, `int32`, `int64`, `uint8`, `uint16`, `uint32` e `uint64`. O [padrão de código da Epic](' +
            epicDocs.codingStandard +
            ') aceita `int` e `unsigned int` onde a largura não importa, e exige tipos de tamanho explícito em qualquer formato serializado ou replicado. Nesta formação, os exemplos de C++ padrão usam os nomes `std::`; os de Unreal usam os da engine.',
        },
        {
          type: 'table',
          head: ['Bits', 'Padrões possíveis', 'Com sinal', 'Sem sinal'],
          rows: [
            ['8', '256', '−128 … 127', '0 … 255'],
            ['16', '65 536', '−32 768 … 32 767', '0 … 65 535'],
            ['32', '4 294 967 296', '−2 147 483 648 … 2 147 483 647', '0 … 4 294 967 295'],
            ['64', '≈ 1,8 × 10^19', '≈ ±9,2 × 10^18', '0 … ≈ 1,8 × 10^19'],
          ],
          caption: 'N bits formam 2^N padrões distintos. O tipo só decide a que valores esses padrões correspondem.',
        },
        {
          type: 'h',
          text: 'Em que ordem os bytes ficam',
        },
        {
          type: 'p',
          text: 'Um valor de mais de um byte levanta uma pergunta: qual byte vai no endereço mais baixo? A resposta é a [[endianness]] da arquitetura. Processadores *little-endian* — os x86-64 de PCs e consoles atuais — guardam primeiro o byte **menos** significativo: o `std::uint32_t` de valor `0x0A0B0C0D` aparece na memória como `0D 0C 0B 0A`. Isso importa em duas situações: quando você lê memória crua no debugger, e quando bytes gravados em arquivo ou enviados pela rede são lidos por uma máquina de outra arquitetura.',
        },
        {
          type: 'check',
          question: {
            id: 'check-patterns',
            kind: 'predict',
            skill: 'explain',
            concepts: ['integer-representation'],
            prompt: 'Quantos valores diferentes um tipo de 16 bits consegue representar?',
            accept: ['65536', '65 536', '65.536', '65,536', '2^16'],
            placeholder: 'um número',
            explanation: 'São 2^16 = 65 536 padrões de bits. Com sinal eles cobrem −32 768 … 32 767; sem sinal, 0 … 65 535. A quantidade é a mesma; muda a leitura.',
          },
        },
      ],
    },
    {
      id: 'inteiros',
      title: 'Inteiros: complemento de dois, volta completa e overflow',
      kind: 'deep',
      blocks: [
        {
          type: 'p',
          text: 'Um inteiro **sem sinal** de N bits é um número em base 2: o bit de posição *i* vale 2^i, e o valor é a soma dos bits ligados. Um inteiro **com sinal** usa [[twos-complement|complemento de dois]]: tudo igual, exceto que o bit mais alto vale **−2^(N−1)**. Desde C++20 o padrão exige essa representação; antes disso ela já era universal na prática.',
        },
        {
          type: 'table',
          head: ['Bits', 'Lidos como `uint8`', 'Lidos como `int8`', 'Conta em `int8`'],
          rows: [
            ['`0000 0000`', '0', '0', 'nenhum bit ligado'],
            ['`0111 1111`', '127', '127', '64 + 32 + 16 + 8 + 4 + 2 + 1'],
            ['`1000 0000`', '128', '−128', '−128'],
            ['`1111 1111`', '255', '−1', '−128 + 127'],
          ],
          caption: 'A faixa com sinal é assimétrica: existe −128, mas não +128.',
        },
        {
          type: 'h',
          text: 'Quando o valor não cabe: três regras diferentes',
        },
        {
          type: 'p',
          text: 'Aqui está o ponto em que C++ exige mais precisão do que a intuição oferece. “Passar do limite” tem três significados, com três regras:',
        },
        {
          type: 'table',
          head: ['Situação', 'Regra da linguagem', 'Exemplo'],
          rows: [
            ['Aritmética **sem sinal** passa do limite', 'Definido: o resultado é calculado módulo 2^N — “dá a volta”', '`std::uint32_t` com 0, menos 1 → 4 294 967 295'],
            ['Aritmética **com sinal** passa do limite ([[integer-overflow]])', '[[undefined-behavior]]', 'maior `int` + 1'],
            ['**Conversão** de um valor para um tipo inteiro em que ele não cabe', 'Definido desde C++20: módulo 2^N. Antes, para destino com sinal, dependia da implementação', '`std::uint8_t x = 260;` → 4'],
          ],
        },
        {
          type: 'define',
          termId: 'undefined-behavior',
        },
        {
          type: 'p',
          text: 'Undefined behavior (UB) não quer dizer “resultado imprevisível, mas algum resultado”. Quer dizer que o padrão não impõe exigência alguma sobre o programa. Na prática, o compilador tem permissão para **supor que aquilo nunca acontece** e usa a suposição para otimizar. O exemplo clássico é uma checagem de overflow escrita depois do fato:',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'Uma checagem que o compilador remove',
          code: code`
            bool willOverflow(int x) {
                return x + 1 < x;
            }
          `,
          notes: [
            {
              line: 2,
              text: 'Para um `int`, `x + 1 < x` só poderia ser verdadeiro se a soma passasse do limite — o que é UB. O compilador conclui que a expressão é sempre falsa. No GCC 16, com `-O0`, `-O1` ou `-O2`, chamar esta função com o maior `int` devolve `false`.',
            },
          ],
        },
        {
          type: 'p',
          text: 'A forma correta é testar **antes** de operar (`x == std::numeric_limits<int>::max()`, de `<limits>`), fazer a conta em um tipo mais largo, ou usar um tipo sem sinal quando a volta completa é o comportamento desejado — em um hash, por exemplo.',
        },
        {
          type: 'h',
          text: 'A promoção para int: por que uint8 + uint8 não é uint8',
        },
        {
          type: 'p',
          text: 'Antes de qualquer operação aritmética, operandos de tipos menores que `int` são convertidos para `int`. Somar dois `std::uint8_t` é, portanto, uma soma de `int`: 250 + 10 dá 260, sem volta alguma. A volta acontece **ao guardar** o resultado de novo em 8 bits — uma [[narrowing-conversion]]. É por isso que o bug do veneno não envolve overflow no sentido formal, não é UB e, por padrão, não gera warning.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'promotion.cpp',
          code: code`
            #include <cstdint>
            #include <iostream>

            int main() {
                std::uint8_t stacks = 250;
                std::uint8_t added = 10;

                int wide = stacks + added;
                std::uint8_t narrow = stacks + added;

                std::cout << wide << ' ' << static_cast<int>(narrow) << '\n';

                std::uint8_t level = 65;
                std::cout << level << ' ' << static_cast<int>(level) << '\n';
            }
          `,
          notes: [
            { line: 8, text: 'A soma é feita em `int` e guardada em `int`: 260.' },
            { line: 9, text: 'A mesma soma, guardada em 8 bits: 260 módulo 256 = 4. O compilador aceita em silêncio.' },
            { line: 11, text: '`static_cast<int>(valor)` é uma conversão explícita: “converta para `int`, eu sei o que estou fazendo”. A linha imprime `260 4`.' },
            {
              line: 14,
              text: 'Armadilha: nas plataformas que usamos, `std::uint8_t` é um apelido de `unsigned char`, e `std::cout` imprime `char` como **caractere**. Esta linha imprime `A 65`. Para ver o número, converta para `int`.',
            },
          ],
        },
        {
          type: 'h',
          text: 'Misturar tipos com e sem sinal',
        },
        {
          type: 'p',
          text: 'Quando uma operação mistura `int` e `unsigned int`, o valor com sinal é convertido para sem sinal antes da conta. O −1 vira 4 294 967 295.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          code: code`
            int balance = -1;
            unsigned int price = 100;

            if (balance < price) {
                // nunca executa
            }
          `,
          notes: [{ line: 4, text: '`balance` é convertido para `unsigned int` e passa a valer 4 294 967 295, que não é menor que 100.' }],
        },
        {
          type: 'code',
          context: 'output',
          title: 'GCC com -Wall',
          code: code`
            warning: comparison of integer expressions of different signedness: 'int' and 'unsigned int' [-Wsign-compare]
          `,
        },
        {
          type: 'p',
          text: 'A variante mais comum aparece em laços: os contêineres da biblioteca padrão informam o tamanho como `std::size_t`, sem sinal. Um laço decrescente com a condição `i >= 0` nunca termina, porque um valor sem sinal é sempre maior ou igual a zero; e `size() - 1` em um contêiner vazio é um número enorme. Os contêineres da Unreal evitam o problema pela raiz: `Num()` devolve `int32`.',
        },
        {
          type: 'callout',
          tone: 'pitfall',
          title: 'Unsigned não é “inteiro que não pode ficar negativo”',
          text: 'Escolher um tipo sem sinal para impedir valores negativos não impede nada: `health -= damage` com `health` menor que `damage` produz um número gigantesco em vez de um negativo fácil de detectar. As [C++ Core Guidelines](https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines#res-nonnegative) são diretas: use tipos com sinal para aritmética e reserve os sem sinal para máscaras de bits, bytes crus e hashes. Tipos pequenos sem sinal (`uint8`, `uint16`) continuam úteis para **armazenar** valores de faixa conhecida — faça a conta em `int32`, limite o resultado e só então guarde.',
        },
      ],
    },
    {
      id: 'laboratorio-bits',
      title: 'Laboratório: um padrão de bits, várias leituras',
      kind: 'lab',
      blocks: [
        {
          type: 'p',
          text: 'Antes de seguir para ponto flutuante, mexa nos bits. O laboratório mantém um único padrão de bits e mostra todas as leituras dele ao mesmo tempo. Faça os experimentos na ordem e **escreva sua previsão antes de conferir**.',
        },
        { type: 'lab', labId: 'bit-inspector' },
        {
          type: 'p',
          text: 'O que levar daqui: trocar o tipo não altera os bits, altera a leitura; a volta de um `uint8` é uma consequência direta de só existirem 8 posições; e o limite de um `int32` é o único caso em que o laboratório precisa avisar que a linguagem não garante o que a tela mostra.',
        },
      ],
    },
    {
      id: 'ponto-flutuante',
      title: 'Ponto flutuante: uma régua que estica',
      kind: 'deep',
      blocks: [
        {
          type: 'p',
          text: 'Um `float` guarda um número em notação científica de base 2, no formato definido pela norma [[ieee-754]]: um bit de sinal, um expoente e uma mantissa (os dígitos significativos). O valor é `±1,mantissa × 2^expoente`. A quantidade de bits da mantissa é fixa — e é ela que determina a precisão.',
        },
        {
          type: 'table',
          head: ['', '`float`', '`double`'],
          rows: [
            ['Tamanho', '4 bytes', '8 bytes'],
            ['Sinal · expoente · mantissa', '1 · 8 · 23 bits', '1 · 11 · 52 bits'],
            ['Bits de precisão', '24', '53'],
            ['Dígitos decimais confiáveis', 'cerca de 7', 'cerca de 15'],
            ['Todos os inteiros são exatos até', '16 777 216 (2^24)', '9 007 199 254 740 992 (2^53)'],
            ['Distância entre vizinhos perto de 1', '≈ 0,00000012', '≈ 0,00000000000000022'],
          ],
          caption: 'O `number` de JavaScript é o `double` desta tabela: 2^53 é o limite que você conhece como `Number.MAX_SAFE_INTEGER` + 1.',
        },
        {
          type: 'p',
          text: 'Duas consequências saem direto desse formato. A primeira: a maioria das frações decimais **não existe** em ponto flutuante. Um décimo não tem expansão finita em base 2, assim como um terço não tem em base 10; `0.1f` guarda, na verdade, 0,100000001490116…. A segunda: como a precisão é um número fixo de bits, a distância entre dois valores representáveis vizinhos **cresce com a magnitude**. É a [[floating-point-precision|precisão do ponto flutuante]]: relativa, não absoluta.',
        },
        {
          type: 'figure',
          render: FloatSpacingFigure,
          wide: true,
          caption: 'A cada vez que a magnitude dobra, o passo entre valores representáveis dobra. A quantidade de marcas por faixa é sempre a mesma.',
          simplified:
            'O formato de brinquedo tem 3 bits de precisão para as marcas ficarem visíveis; o `float` real tem 24, o que dá 8 388 608 valores em cada faixa entre potências de 2. A figura omite o zero, os valores subnormais, os infinitos e NaN.',
        },
        {
          type: 'p',
          text: 'Agora o bug da plataforma tem explicação numérica. Na Unreal, uma unidade de distância é um centímetro. Veja o passo de um `float` conforme a posição se afasta da origem:',
        },
        {
          type: 'table',
          head: ['Distância da origem', 'Valor em centímetros', 'Passo do `float`'],
          rows: [
            ['1 km', '100 000', '≈ 0,008 cm'],
            ['10 km', '1 000 000', '0,0625 cm'],
            ['100 km', '10 000 000', '1 cm'],
            ['168 km', '16 777 216', '2 cm'],
          ],
        },
        {
          type: 'p',
          text: 'Uma plataforma a 20 cm/s anda 0,33 cm por frame a 60 quadros por segundo. A 100 km da origem, a posição só pode valer 10 000 000 ou 10 000 001: somar 0,33 produz um resultado que é arredondado **de volta** para o valor anterior. A plataforma não anda. O que consegue se mover salta de centímetro em centímetro: é o tremor.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'float.cpp',
          code: code`
            #include <iostream>

            int main() {
                float sum = 0.0f;
                for (int i = 0; i < 10; ++i) {
                    sum += 0.1f;
                }
                std::cout << std::boolalpha << (sum == 1.0f) << '\n';

                float far = 10'000'000.0f;
                far += 0.25f;
                std::cout << (far == 10'000'000.0f) << '\n';
            }
          `,
          notes: [
            { line: 6, text: 'Cada soma arredonda para o `float` mais próximo. Depois de dez somas, `sum` vale 1,00000012.' },
            { line: 8, text: '`std::boolalpha` faz `bool` ser impresso como `true`/`false` em vez de `1`/`0`. A linha imprime `false`.' },
            { line: 11, text: 'O acréscimo é menor que metade do passo nessa magnitude; o resultado é arredondado para o valor que já estava lá.' },
            { line: 12, text: 'Imprime `true`: a soma não teve efeito.' },
          ],
        },
        {
          type: 'h',
          text: 'Comparar valores de ponto flutuante',
        },
        {
          type: 'p',
          text: 'Resultados de contas com ponto flutuante não devem ser comparados com `==`. Compare a distância entre eles com uma tolerância: `std::abs(a - b) <= tolerance` (`std::abs` está em `<cmath>`). A tolerância não é um número mágico; é uma decisão sobre o domínio. Uma tolerância absoluta de 0,0001 serve para uma barra de progresso entre 0 e 1. Aplicada a posições a 100 km da origem, onde o passo é 1, ela é menor que a distância entre vizinhos e equivale a um `==`.',
        },
        {
          type: 'h',
          text: 'Valores especiais',
        },
        {
          type: 'list',
          items: [
            '**Infinito** (`inf`, `-inf`): resultado de uma conta que passa do maior valor representável, ou de dividir um valor não nulo por 0.0.',
            '**NaN** (*not a number*): resultado de operações sem resposta, como 0.0 / 0.0 ou a raiz quadrada de um negativo. NaN contamina: qualquer conta com NaN dá NaN. E toda comparação com NaN é falsa — inclusive `x == x`. Um NaN em uma posição se espalha para tudo que é calculado a partir dela.',
            '**Verificação**: `std::isnan` e `std::isfinite`, de `<cmath>`.',
          ],
        },
        {
          type: 'p',
          text: 'Não confunda com inteiros: dividir um **inteiro** por zero é undefined behavior, e em x86-64 costuma encerrar o programa na hora.',
        },
        {
          type: 'callout',
          tone: 'cost',
          title: 'float ou double?',
          text: 'Um `double` ocupa o dobro da memória: metade dos valores por linha de cache e metade por instrução vetorial. `float` basta para a maior parte dos valores de gameplay — vida, velocidade, multiplicadores, temporizadores curtos. Use `double` onde a magnitude cresce sem controle: posições em mundos grandes e tempo acumulado por horas.',
        },
        {
          type: 'check',
          question: {
            id: 'check-float-exact',
            kind: 'choice',
            skill: 'explain',
            concepts: ['floating-point'],
            prompt: 'Qual destes valores um `float` de 32 bits **não** consegue guardar exatamente?',
            options: [
              { text: '0.5', why: 'É 2^−1: uma potência de 2, representável com um único bit.' },
              { text: '1 048 576.25', why: 'Em 2^20 o passo é 0,125; 0,25 é múltiplo do passo.' },
              { text: '16 777 217', correct: true, why: 'É 2^24 + 1. A partir de 2^24 o passo é 2: o valor é guardado como 16 777 216.' },
              { text: '−2.75', why: 'É −(2 + 0,5 + 0,25): soma de potências de 2, com folga dentro dos 24 bits.' },
            ],
            explanation: 'Um valor é exato em `float` quando cabe em 24 bits significativos em base 2. Ser “redondo” em base 10 não tem relação com isso: 0,1 não é exato, 0,5 é.',
          },
        },
      ],
    },
    {
      id: 'inicializacao-e-conversoes',
      title: 'Inicialização e conversões: onde os valores se perdem',
      kind: 'cpp',
      blocks: [
        {
          type: 'p',
          text: 'C++ tem mais de uma sintaxe para inicializar uma variável, e a diferença entre elas é exatamente o que nos interessa: quais aceitam perder informação em silêncio.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'Formas de inicialização',
          code: code`
            int a;
            int b = 3.7;
            int c(3.7);
            int d{3};
            int e{};
            int f{3.7};
          `,
          highlight: [6],
          notes: [
            { line: 1, text: 'Sem inicializador, uma variável local de tipo básico tem **valor indeterminado**: os bits que já estavam naquela memória. Ler `a` antes de atribuir é undefined behavior.' },
            { line: 2, text: 'Inicialização por cópia. A conversão de `double` para `int` é feita em silêncio: `b` vale 3.' },
            { line: 3, text: 'Inicialização direta, com parênteses. Mesma conversão silenciosa.' },
            { line: 4, text: 'Inicialização por lista, com chaves. Aceita, porque 3 cabe em `int`.' },
            { line: 5, text: 'Chaves vazias: zero. É a forma mais curta de garantir um valor inicial.' },
            { line: 6, text: 'Erro de compilação: com chaves, uma conversão que pode perder informação é proibida.' },
          ],
        },
        {
          type: 'code',
          context: 'output',
          title: 'GCC',
          code: code`
            error: narrowing conversion of '3.7000000000000002e+0' from 'double' to 'int' [-Wnarrowing]
          `,
        },
        {
          type: 'p',
          text: 'A [[list-initialization|inicialização por lista]] recusa [[narrowing-conversion|conversões de estreitamento]]: de ponto flutuante para inteiro, de `double` para `float`, de um inteiro para outro em que nem todo valor cabe. Há uma exceção sensata: se o valor é uma **constante** e cabe no destino, a conversão é aceita. Por isso `std::uint8_t team{3};` compila e `std::uint8_t team{300};` não.',
        },
        {
          type: 'callout',
          tone: 'note',
          title: 'Os compiladores não são igualmente rígidos',
          text: 'Para uma variável comum (`int n = 3; std::uint8_t team{n};`), o padrão manda recusar. O Clang e o MSVC recusam (no MSVC, erro `C2397`). O GCC emite apenas um warning quando o valor não é uma constante. Não conte com o erro em todo lugar; conte com a intenção que as chaves deixam registrada.',
        },
        {
          type: 'callout',
          tone: 'insight',
          title: 'A regra prática',
          text: 'Toda variável nasce com um valor. Em C++ padrão, prefira chaves quando houver conversão envolvida, para que o compilador a examine. Em código Unreal você verá principalmente `=` com literais do tipo certo (`float Health = 100.0f;`), o que também é seguro: o perigo não está na sintaxe, está em inicializar com um valor de **outro** tipo — ou em não inicializar.',
        },
        {
          type: 'h',
          text: 'Conversões implícitas que você precisa reconhecer de vista',
        },
        {
          type: 'p',
          text: 'Uma [[implicit-conversion|conversão implícita]] é feita pelo compilador sem que você peça. O tipo de uma expressão é decidido **pelos operandos**, nunca pela variável que vai receber o resultado.',
        },
        {
          type: 'table',
          head: ['Expressão', 'Resultado', 'Por quê'],
          rows: [
            ['`7 / 2`', '3', 'Dois `int`: divisão inteira, que descarta a fração.'],
            ['`-7 / 2`', '−3', 'A divisão inteira trunca em direção a zero; não arredonda para baixo.'],
            ['`7 / 2.0`', '3.5', 'Um operando é `double`; o outro é convertido para `double`.'],
            ['`50 * (30 / 100)`', '0', '`30 / 100` é 0 antes de a multiplicação acontecer.'],
            ['`50 * 30 / 100`', '15', 'Multiplica primeiro; a divisão inteira vem depois.'],
            ['`static_cast<int>(3.9f)`', '3', 'Ponto flutuante para inteiro: trunca, não arredonda.'],
            ['`static_cast<int>(-3.9f)`', '−3', 'Trunca em direção a zero.'],
            ['`-1 < 100u`', '`false`', 'O −1 é convertido para `unsigned int`.'],
          ],
          caption: 'O sufixo `u` faz do literal um `unsigned int`. Todos os resultados foram conferidos no GCC.',
        },
        {
          type: 'p',
          text: 'Duas conversões são piores que “perder a fração”: converter para inteiro um ponto flutuante **fora da faixa** do tipo de destino, ou um NaN, é undefined behavior. `static_cast<std::uint8_t>(300.0f)` não vale 44 nem 255: não tem valor garantido. Limite o valor à faixa antes de converter.',
        },
        {
          type: 'p',
          text: '`static_cast<T>(expressão)` é a conversão explícita de C++. Ela diz ao compilador e a quem lê: “esta perda é intencional”. Use-a no ponto exato em que a informação se perde, depois de garantir a faixa. A sintaxe herdada de C, `(int)valor`, também compila, mas faz conversões bem mais perigosas com a mesma aparência; a formação não a usa.',
        },
        {
          type: 'compare',
          left: {
            label: 'Sempre zero',
            context: 'cpp-standard',
            code: code`
              int applyPercent(int damage, int percent) {
                  return damage * (percent / 100);
              }
              // applyPercent(50, 30) vale 0
            `,
          },
          right: {
            label: 'Multiplica antes de dividir',
            context: 'cpp-standard',
            code: code`
              int applyPercent(int damage, int percent) {
                  return damage * percent / 100;
              }
              // applyPercent(50, 30) vale 15
            `,
          },
          note: 'A correção troca um defeito por um risco menor: `damage * percent` pode passar do limite de `int` com valores grandes. Quando a fração importa, converta para ponto flutuante de forma explícita e escolha o arredondamento.',
        },
      ],
    },
    {
      id: 'alinhamento-e-padding',
      title: 'Structs, alinhamento e padding',
      kind: 'deep',
      blocks: [
        {
          type: 'p',
          text: 'Um `struct` agrupa vários valores sob um tipo novo. Para quem vem de TypeScript, parece um tipo de objeto — com uma diferença de fundo: uma variável desse tipo **é** os bytes dos membros, um depois do outro. Não há mapa de propriedades nem referência escondida.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'EnemyState, como foi escrito',
          code: code`
            #include <cstdint>

            struct EnemyState {
                bool          isAlive;
                double        health;
                std::uint8_t  team;
                std::int32_t  level;
                bool          isStunned;
                float         speed;
                std::uint16_t flags;
            };

            EnemyState boss{true, 5000.0, 2, 40, false, 320.0f, 0};
          `,
          notes: [
            { line: 3, text: '`struct Nome { … };` declara um tipo. Cada linha interna é um **membro**: um tipo e um nome.' },
            { line: 11, text: 'O ponto e vírgula depois da chave é obrigatório — esquecê-lo gera erros confusos nas linhas seguintes.' },
            { line: 13, text: 'Chaves inicializam os membros na ordem em que foram declarados. O acesso é com ponto: `boss.health`.' },
          ],
        },
        {
          type: 'p',
          text: 'Some os membros: 1 + 8 + 1 + 4 + 1 + 4 + 2 = **21 bytes**. Agora pergunte ao compilador: `sizeof(EnemyState)` é **40**. Os 19 bytes de diferença não guardam nada.',
        },
        {
          type: 'p',
          text: 'A causa é o [[alignment|alinhamento]]. Cada tipo tem um requisito: o endereço de um valor desse tipo precisa ser múltiplo de um certo número. Para os tipos básicos em x86-64, esse número é o próprio tamanho: 1 para `bool` e `std::uint8_t`, 2 para `std::int16_t`, 4 para `std::int32_t` e `float`, 8 para `std::int64_t` e `double`. O operador `alignof(T)` informa o valor. O requisito vem do hardware — o processador lê um valor de N bytes com mais eficiência, e em alguns casos só consegue ler, quando ele começa em um endereço múltiplo de N — e é fixado pelas convenções de cada plataforma, que o compilador obedece.',
        },
        {
          type: 'steps',
          items: [
            {
              title: 'Cada membro vai para o próximo offset válido',
              text: 'O membro é colocado no menor offset, a partir do fim do anterior, que seja múltiplo do seu alinhamento. Os bytes pulados são [[padding]].',
            },
            {
              title: 'O alinhamento do struct é o do membro mais exigente',
              text: 'Um struct que contém um `double` tem alinhamento 8, mesmo que os outros membros sejam todos de 1 byte.',
            },
            {
              title: 'O tamanho é arredondado para um múltiplo do alinhamento',
              text: 'Se sobrar espaço no fim, entra padding final. Sem ele, o segundo elemento de um array desses structs começaria desalinhado.',
            },
            {
              title: 'O compilador não reordena os membros',
              text: 'A ordem na memória é a ordem de declaração. Outros arquivos, bibliotecas e dados gravados dependem desse layout; mudá-lo é uma decisão sua.',
            },
          ],
        },
        {
          type: 'figure',
          render: StructPaddingFigure,
          wide: true,
          caption: 'Os mesmos sete membros em duas ordens. Declarar do maior alinhamento para o menor elimina o padding interno: de 40 para 24 bytes.',
          simplified:
            'Layout de x86-64 para um struct simples, só com membros de dados. Herança, funções virtuais e diretivas de empacotamento acrescentam regras que ainda não vimos.',
        },
        {
          type: 'p',
          text: 'Quando o tamanho de um struct importa, registre a expectativa no código. Assim, quem acrescentar um membro no lugar errado descobre na compilação, não em um relatório de memória.',
        },
        {
          type: 'code',
          context: 'cpp-standard',
          title: 'EnemyState, reordenado e vigiado',
          code: code`
            #include <cstddef>
            #include <cstdint>

            struct EnemyState {
                double        health;
                std::int32_t  level;
                float         speed;
                std::uint16_t flags;
                bool          isAlive;
                std::uint8_t  team;
                bool          isStunned;
            };

            static_assert(sizeof(EnemyState) == 24, "EnemyState cresceu: revise a ordem dos membros");
            static_assert(alignof(EnemyState) == 8);
            static_assert(offsetof(EnemyState, flags) == 16);
          `,
          notes: [
            { line: 14, text: '`static_assert(condição, mensagem)` é verificado pelo compilador. Se a condição for falsa, o build falha com a mensagem. Não gera código nem custa nada em tempo de execução.' },
            { line: 15, text: 'A mensagem é opcional.' },
            { line: 16, text: '`offsetof(Tipo, membro)`, de `<cstddef>`, dá a distância em bytes do início do struct até o membro.' },
          ],
        },
        { type: 'lab', labId: 'struct-layout' },
        {
          type: 'callout',
          tone: 'pitfall',
          title: 'Não elimine padding à força',
          text: 'Existem diretivas para proibir o padding (`#pragma pack`). Elas produzem membros desalinhados: o acesso fica mais lento em algumas CPUs e é inválido para certas instruções. Reordenar resolve quase sempre, sem esse custo. Reserve o empacotamento para formatos binários definidos por terceiros.',
        },
      ],
    },
    {
      id: 'na-unreal',
      title: 'Na Unreal: os mesmos bytes, com outros nomes',
      kind: 'unreal',
      blocks: [
        {
          type: 'p',
          text: 'Código Unreal é C++: tudo o que você viu até aqui vale sem alteração. O que muda são os nomes dos tipos e algumas convenções da engine.',
        },
        {
          type: 'table',
          head: ['Unreal', 'C++ padrão', 'Bytes', 'Uso típico'],
          rows: [
            ['`bool`', '`bool`', '1', 'Estados e opções.'],
            ['`uint8`', '`std::uint8_t`', '1', 'Bytes crus, enums pequenos, flags.'],
            ['`int32`', '`std::int32_t`', '4', 'O inteiro padrão da engine: quantidades, índices, contadores.'],
            ['`int64`', '`std::int64_t`', '8', 'Identificadores, marcas de tempo, valores que passam de 2 bilhões.'],
            ['`float`', '`float`', '4', 'A maioria dos valores de gameplay.'],
            ['`double`', '`double`', '8', 'Posições no mundo e tempo acumulado.'],
          ],
          caption: 'Também existem `int8`, `int16`, `uint16`, `uint32` e `uint64`, usados sobretudo para armazenamento compacto e formatos binários.',
        },
        {
          type: 'p',
          text: 'Um struct simples, no estilo da engine, fica assim:',
        },
        {
          type: 'code',
          context: 'unreal',
          title: 'EnemyState.h',
          code: code`
            #pragma once

            #include "CoreMinimal.h"

            enum class EEnemyTeam : uint8
            {
                Neutral,
                Hostile,
                Friendly,
            };

            struct FEnemyState
            {
                double Health = 100.0;
                int32 Level = 1;
                float Speed = 300.0f;
                EEnemyTeam Team = EEnemyTeam::Neutral;
                uint8 bIsAlive : 1 = true;
                uint8 bIsStunned : 1 = false;
            };

            static_assert(sizeof(FEnemyState) == 24, "FEnemyState: revise a ordem dos membros");
          `,
          notes: [
            { line: 3, text: '`CoreMinimal.h` é onde `int32`, `uint8` e os demais tipos básicos da engine ficam disponíveis.' },
            {
              line: 5,
              text: '`enum class` declara um tipo cujos valores são nomes (`EEnemyTeam::Hostile`). O `: uint8` fixa o tipo usado para guardá-lo: 1 byte em vez dos 4 de um `int`, que seria o padrão. O prefixo `E` é a convenção da engine para enums.',
            },
            { line: 12, text: 'O prefixo `F` é a convenção para structs. Nomes de membros em PascalCase, também por convenção da Epic.' },
            { line: 14, text: 'Cada membro tem um inicializador padrão: um `FEnemyState` nunca nasce com valores indeterminados.' },
            {
              line: 18,
              text: '`uint8 bIsAlive : 1` é um **bitfield**: um membro que ocupa 1 bit. Bitfields vizinhos do mesmo tipo dividem o mesmo byte. O custo: ler e escrever exige operações de máscara. O prefixo `b` é obrigatório para booleanos no padrão de código da Epic. Dar um valor inicial a um bitfield na própria declaração é sintaxe de C++20.',
            },
            { line: 22, text: 'Layout: `Health` em 0, `Level` em 8, `Speed` em 12, `Team` em 16, os dois bits em 17. São 18 bytes de dados, arredondados para 24.' },
          ],
        },
        {
          type: 'callout',
          tone: 'unreal',
          title: 'Reflexão fica para depois',
          text: 'Este struct é C++ puro: o editor, os Blueprints e o sistema de save não sabem que ele existe. Para isso servem as macros de reflexão da engine, assunto de uma aula própria. Elas não mudam as regras de tamanho e alinhamento que você acabou de ver.',
        },
        {
          type: 'h',
          text: 'float e double na engine: Large World Coordinates',
        },
        {
          type: 'p',
          text: 'O tipo que representa uma posição ou direção na Unreal é `FVector`, com três componentes: `X`, `Y` e `Z`. A partir da Unreal 5, com o recurso [Large World Coordinates](' +
            epicDocs.largeWorldCoordinates +
            '), esses componentes são `double`. Um `FVector` ocupa 24 bytes; a variante de precisão simples, `FVector3f`, ocupa 12. A 100 km da origem, onde um `float` anda de 1 em 1 centímetro, um `double` anda em passos de cerca de 0,000000002 cm.',
        },
        {
          type: 'p',
          text: 'O `float` não desapareceu: ele continua sendo o tipo da maior parte dos valores de gameplay. O bug da plataforma volta sempre que alguém converte uma posição de mundo para `float` — ao construir um `FVector3f` a partir de um `FVector`, ao copiar `X` para uma variável `float`, ao passar a posição para um sistema que trabalha em precisão simples. Copiar um `double` para um `float` compila (no máximo com um warning); a precisão se perde no momento da cópia.',
        },
        {
          type: 'h',
          text: 'Comparar e converter com as funções da engine',
        },
        {
          type: 'code',
          context: 'unreal',
          code: code`
            const float Progress = ComputeProgress();

            if (FMath::IsNearlyEqual(Progress, 1.0f, UE_KINDA_SMALL_NUMBER))
            {
                CompleteObjective();
            }

            const int32 WholeSeconds = FMath::FloorToInt(RemainingTime);
          `,
          notes: [
            { line: 1, text: '`const` declara que o valor não muda depois de inicializado. `ComputeProgress` e `CompleteObjective` são funções hipotéticas deste exemplo, e `RemainingTime` é uma variável `float`.' },
            {
              line: 3,
              text: '`FMath` reúne as funções matemáticas da engine. `IsNearlyEqual(A, B, Tolerância)` compara a distância entre os valores com a tolerância. `UE_KINDA_SMALL_NUMBER` é uma das constantes de tolerância da engine. A referência da API mostra a assinatura com três parâmetros, mas não lista o valor das constantes nem o argumento padrão: no header `Math/UnrealMathUtility.h` do código-fonte, `UE_KINDA_SMALL_NUMBER` vale 0,0001 e a tolerância usada quando você omite o terceiro argumento, `UE_SMALL_NUMBER`, vale 0,00000001 — confira na sua versão. Esse padrão é menor que o passo de um `float` perto de 1, o que o torna quase um `==` para valores dessa ordem. Escolha a tolerância de propósito.',
            },
            {
              line: 8,
              text: '`FMath::FloorToInt`, `RoundToInt`, `CeilToInt` e `TruncToInt` convertem para inteiro dizendo **como** arredondar. Prefira-as a um `static_cast` solto: o nome documenta a intenção.',
            },
          ],
        },
      ],
    },
    {
      id: 'blueprint',
      title: 'No Blueprint: menos tipos, conversões à vista',
      kind: 'blueprint',
      blocks: [
        {
          type: 'p',
          text: 'O Blueprint trabalha com um subconjunto dos tipos numéricos de C++:',
        },
        {
          type: 'table',
          head: ['Tipo no Blueprint', 'Tipo em C++', 'Observação'],
          rows: [
            ['Boolean', '`bool`', ''],
            ['Byte', '`uint8`', 'De 0 a 255.'],
            ['Integer', '`int32`', 'O inteiro padrão.'],
            ['Integer64', '`int64`', ''],
            ['Float', '`float` ou `double`', 'Um único tipo de pino para os dois.'],
          ],
          caption: 'Não há equivalente para `int8`, `int16`, `uint16`, `uint32` nem `uint64`.',
        },
        {
          type: 'p',
          text: 'Isso tem consequência de projeto: um valor que designers vão ler ou ajustar em Blueprint precisa ser de um desses cinco tipos. Tipos compactos, como `uint16`, ficam para dados internos do C++.',
        },
        {
          type: 'figure',
          render: BlueprintConversionFigure,
          wide: true,
          caption:
            'Ligar um pino Integer a um pino Float faz o editor inserir um nó de conversão. Para voltar a Integer, é você quem escolhe o nó — Truncate, Round, Floor ou Ceil — e, com ele, o arredondamento.',
          simplified: 'Representação esquemática para leitura. Os títulos exatos dos nós podem variar entre versões do editor.',
        },
        {
          type: 'p',
          text: 'As regras são as mesmas do C++, porque os nós chamam funções C++: dividir dois Integer descarta a fração, um Byte só tem os 8 bits de um `uint8` (some 10 a 250 e imprima o resultado para ver a volta na sua versão), um Float perde precisão longe da origem. A diferença está na visibilidade. Em C++, uma conversão implícita não aparece no código. Em Blueprint, ela é um nó no grafo. Nenhum dos dois protege você da representação; o Blueprint apenas a mostra.',
        },
      ],
    },
    {
      id: 'diagnostico',
      title: 'Diagnóstico: reconhecer o bug pela assinatura',
      kind: 'debug',
      blocks: [
        {
          type: 'p',
          text: 'Bugs de representação têm sintomas característicos. Vale decorar a tabela: ela encurta horas de investigação.',
        },
        {
          type: 'table',
          head: ['Sintoma', 'Suspeita', 'Como confirmar'],
          rows: [
            ['Um contador cresce e de repente volta para um valor pequeno', 'Volta completa de tipo sem sinal, ou resultado guardado em tipo menor', 'Compare o valor máximo do tipo (255, 65 535…) com o valor em que o salto acontece.'],
            ['Aparece um número perto de 4 294 967 295', 'Um valor sem sinal de 32 bits ficou “abaixo de zero”', 'Procure subtrações em variáveis sem sinal.'],
            ['Porcentagem ou proporção sempre 0 (ou sempre 100)', 'Divisão inteira', 'Verifique os tipos dos dois operandos de `/`.'],
            ['Condição nunca verdadeira; laço que não termina', 'Comparação entre tipos com e sem sinal, ou `==` entre valores de ponto flutuante', 'Warnings do compilador; imprima os valores com mais dígitos.'],
            ['Tremor ou movimento em degraus longe da origem; incrementos pequenos sem efeito', 'Passo do `float` naquela magnitude', 'Calcule o passo; repita o teste perto da origem.'],
            ['Valor diferente a cada execução, ou entre build de depuração e build otimizada', 'Variável lida sem inicialização (ou outro undefined behavior)', 'Warnings; sanitizers; inicialize tudo.'],
            ['`nan` ou `inf` no log; objeto que some da tela', 'Divisão por zero ou operação inválida em ponto flutuante', 'Verifique com `std::isfinite` (na Unreal, `FMath::IsFinite`) perto da origem do valor.'],
            ['Arquivo ou pacote ilegível em outra plataforma', 'Tamanho de tipo (`long`), padding ou ordem dos bytes', 'Tipos de largura fixa; gravação campo a campo.'],
          ],
        },
        {
          type: 'h',
          text: 'Ferramentas',
        },
        {
          type: 'list',
          items: [
            '**Warnings do compilador.** No GCC e no Clang, `-Wall -Wextra` já aponta comparações entre tipos com e sem sinal e variáveis usadas sem inicialização; `-Wconversion` acrescenta conversões implícitas com perda, como `float f = 0.1;`. No MSVC, `/W4` cobre o mesmo terreno: `C4244` (conversão com possível perda de dados), `C4018` (comparação com e sem sinal), `C4305` (truncamento de `double` para `float`).',
            '**UndefinedBehaviorSanitizer.** Compilar com `-fsanitize=undefined` (GCC, Clang) faz o programa denunciar o UB no momento em que ele acontece.',
            '**`static_assert`** para tamanho, alinhamento e offsets de structs cujo layout importa.',
            '**O debugger.** No Visual Studio, a janela *Memory* mostra os bytes crus de um endereço — em ordem little-endian — e acrescentar `,x` a uma expressão na janela *Watch* exibe o valor em hexadecimal.',
            '**Compiler Explorer.** Ver o Assembly gerado mostra o que o otimizador fez com uma expressão suspeita.',
          ],
        },
        {
          type: 'code',
          context: 'output',
          title: 'Saída de um programa compilado com -fsanitize=undefined',
          code: code`
            runtime error: signed integer overflow: 2147483647 + 1 cannot be represented in type 'int'
          `,
        },
        {
          type: 'callout',
          tone: 'english',
          title: 'Vocabulário que você vai ouvir',
          text: 'Em code reviews e entrevistas: *“That counter is going to wrap around.”* · *“Signed overflow is UB — the optimizer assumes it never happens.”* · *“You’re losing precision that far from the origin.”* · *“Don’t compare floats with ==; use a tolerance.”* · *“That’s a narrowing conversion — make the cast explicit.”* · *“Reorder the members to get rid of the padding.”* · *“Use fixed-width types for anything that goes over the wire.”*',
        },
      ],
    },
    {
      id: 'custo',
      title: 'Custo: bytes viram orçamento',
      kind: 'cost',
      blocks: [
        {
          type: 'p',
          text: 'O tamanho de um tipo pesa duas vezes. Uma é óbvia: memória é um orçamento fixo em um console. A outra é velocidade. O processador não busca bytes soltos na memória; busca blocos, as *linhas de cache*, tipicamente de 64 bytes. Percorrer 100 000 structs de 40 bytes toca 62 500 linhas; com 24 bytes, 37 500. Quanto isso rende em tempo depende de como os dados são percorridos e precisa ser medido — é assunto das aulas de cache e profiling. O que esta aula entrega é a conta de bytes, que vem antes.',
        },
        {
          type: 'list',
          items: [
            '**Escolha o tipo pela faixa de valores, com margem, e deixe a faixa escrita** — em um `static_assert`, em um limite aplicado na entrada ou no nome de uma constante.',
            '**Calcule em `int32` e `float`; use tipos compactos só para armazenar.** Limite o valor e converta de forma explícita no momento de guardar.',
            '**Em structs com muitas instâncias, declare do maior alinhamento para o menor** e vigie o `sizeof`.',
            '**Tudo o que é gravado em disco ou enviado pela rede usa tipos de largura fixa.** Nunca `long`. E nunca os bytes crus de um struct: o padding tem conteúdo indeterminado e o layout muda entre compiladores e plataformas.',
            '**`float` por padrão; `double` para posições de mundo e acumulações longas.** Somar 1/60 de segundo em um `float` durante uma hora de jogo (216 000 frames) resulta em 3597,2 em vez de 3600.',
          ],
        },
        {
          type: 'callout',
          tone: 'industry',
          title: 'O que um revisor experiente pergunta',
          text: 'Em um estúdio AAA, um pull request que acrescenta um membro numérico costuma receber as mesmas perguntas: qual é a faixa desse valor, e o que acontece no limite? Ele é salvo ou replicado — e, nesse caso, por que o tipo não tem largura explícita? Quantas instâncias existem? Sistemas de replicação e de save vão além: *quantizam* valores, guardando uma posição ou um ângulo em poucos bits, com um erro máximo escolhido de propósito. Precisão vira decisão de projeto, com orçamento. O desafio aberto desta aula é um exercício desse tipo.',
        },
      ],
    },
  ],

  mistakes: [
    {
      title: 'Usar unsigned para “garantir” que o valor não fica negativo',
      symptom: 'Depois de um golpe forte, a vida do personagem aparece como 4 294 967 286 e ele se torna imortal.',
      cause: 'A subtração em um tipo sem sinal dá a volta em vez de ficar negativa. A checagem `Health < 0` é sempre falsa e o compilador a remove.',
      fix: 'Faça a aritmética em um tipo com sinal e limite o resultado antes de guardar. Se o valor precisa ser armazenado sem sinal, compare antes de subtrair.',
      code: {
        context: 'cpp-standard',
        code: code`
          std::uint32_t health = 30;
          health -= 40;          // 4294967286
          if (health < 0) { }    // nunca executa
        `,
      },
    },
    {
      title: 'Comparar valores de ponto flutuante com ==',
      symptom: 'Uma barra de progresso chega visualmente a 100%, mas o evento de conclusão nunca dispara.',
      cause: 'O valor foi acumulado em passos que não são representáveis exatamente (0,1, 1/60…). O resultado fica a um passo de distância do valor esperado.',
      fix: 'Compare com tolerância (`std::abs(a - b) <= tolerance`; na Unreal, `FMath::IsNearlyEqual` com tolerância explícita) ou use `>=` quando a pergunta real for “já chegou?”.',
    },
    {
      title: 'Divisão inteira em fórmula de proporção',
      symptom: 'Um bônus de 30% não tem efeito algum; um de 100% funciona.',
      cause: '`percent / 100` com dois inteiros descarta a fração: vale 0 para qualquer `percent` abaixo de 100.',
      fix: 'Multiplique antes de dividir, ou converta um dos operandos para ponto flutuante de forma explícita. Confira os tipos dos dois lados de todo `/`.',
    },
    {
      title: 'Imprimir um uint8 e ver um símbolo estranho',
      symptom: '`std::cout << level` imprime `A`, um caractere invisível ou nada, em vez de 65.',
      cause: '`std::uint8_t` é um apelido de `unsigned char`, e `std::cout` imprime tipos `char` como caracteres.',
      fix: 'Converta para `int` na impressão: `static_cast<int>(level)`. O valor guardado sempre esteve correto.',
    },
    {
      title: 'Declarar uma variável local sem valor inicial',
      symptom: 'O programa funciona em uma máquina e falha em outra, ou muda de comportamento entre a build de depuração e a otimizada.',
      cause: 'Uma variável local de tipo básico sem inicializador contém os bits que já estavam na memória. Ler esse valor é undefined behavior.',
      fix: 'Inicialize sempre (`int total{};`). Em structs, dê um inicializador padrão a cada membro. Trate o warning de variável não inicializada como erro.',
    },
    {
      title: 'Supor que sizeof(struct) é a soma dos membros',
      symptom: 'Um arquivo de save tem o dobro do tamanho calculado à mão, e o que foi gravado por uma plataforma não é lido corretamente por outra.',
      cause: 'O struct tem padding, e o código gravou os bytes crus dele. O padding foi junto, com conteúdo indeterminado; tamanhos de tipo e layout variam entre plataformas.',
      fix: 'Grave campo a campo, com tipos de largura fixa. Use `static_assert` para vigiar o `sizeof` dos structs que existem em grande quantidade.',
    },
    {
      title: 'Testar o overflow depois que ele aconteceu',
      symptom: 'Uma proteção contra overflow funciona em um teste isolado e é ignorada no jogo.',
      cause: 'Overflow de inteiro com sinal é undefined behavior. O compilador supõe que não ocorre e remove a checagem `x + 1 < x`.',
      fix: 'Teste antes de operar, contra `std::numeric_limits<int>::max()`, ou faça a conta em um tipo mais largo.',
    },
  ],

  comprehension: [
    {
      id: 'c-uint8-sum',
      kind: 'predict',
      skill: 'trace',
      concepts: ['integer-representation'],
      prompt: 'O que este trecho imprime?',
      code: {
        context: 'cpp-standard',
        code: code`
          std::uint8_t stacks = 250;
          stacks = stacks + 10;
          std::cout << static_cast<int>(stacks);
        `,
      },
      accept: ['4'],
      placeholder: 'um número',
      explanation: 'A soma é feita em `int` e vale 260. Ao ser guardada em 8 bits, sobra 260 módulo 256 = 4. Nenhum erro, nenhum warning por padrão: é o bug do veneno.',
    },
    {
      id: 'c-size-guarantee',
      kind: 'choice',
      skill: 'explain',
      concepts: ['object-representation'],
      prompt: 'O que o padrão C++ garante sobre o tamanho de `int`?',
      options: [
        { text: 'Exatamente 4 bytes em qualquer plataforma.', why: 'É o que acontece nas plataformas atuais de PC e console, mas não é uma garantia da linguagem.' },
        { text: 'Pelo menos 16 bits, e não menor que `short`.', correct: true, why: 'O padrão fixa mínimos e uma ordem entre os tipos; o tamanho exato é escolha da plataforma.' },
        { text: 'O mesmo tamanho de `long`.', why: 'No Linux de 64 bits `int` tem 4 bytes e `long` tem 8.' },
        { text: 'O mesmo tamanho de um endereço de memória.', why: 'Em x86-64 um endereço tem 8 bytes e `int` tem 4.' },
      ],
      explanation: 'Quando o tamanho importa — dados gravados, enviados pela rede ou muito numerosos —, use um tipo de largura fixa: `std::int32_t` em C++ padrão, `int32` na Unreal.',
    },
    {
      id: 'c-float-far',
      kind: 'choice',
      skill: 'trace',
      concepts: ['floating-point'],
      prompt: 'Uma variável `float` vale 20 000 000. A cada frame o código soma 0,5 a ela. Quanto ela vale depois de 600 frames?',
      options: [
        { text: '20 000 300', why: 'Seria o resultado com precisão infinita — ou com `double`.' },
        { text: '20 000 000', correct: true, why: 'Nessa magnitude o passo do `float` é 2. Somar 0,5 dá um resultado que é arredondado de volta para o valor anterior, todas as vezes.' },
        { text: '20 000 600', why: 'O arredondamento é para o vizinho mais próximo, que é o próprio valor; ele não sobe de 1 em 1.' },
        { text: 'É undefined behavior.', why: 'Aritmética de ponto flutuante com arredondamento é bem definida. O resultado é previsível — e errado para o propósito.' },
      ],
      explanation: 'Acima de 16 777 216 um `float` só representa números pares. Um incremento menor que metade do passo não altera o valor, não importa quantas vezes seja aplicado.',
    },
    {
      id: 'c-narrowing-reject',
      kind: 'multi',
      skill: 'read',
      concepts: ['type-conversions'],
      prompt: 'Quais destas linhas o padrão C++ manda o compilador **recusar**?',
      options: [
        { text: '`int a = 3.7;`', why: 'Aceita: a conversão é implícita e silenciosa, e `a` vale 3.' },
        { text: '`int b{3.7};`', correct: true, why: 'Ponto flutuante para inteiro dentro de chaves é uma conversão de estreitamento.' },
        { text: '`std::uint8_t c{300};`', correct: true, why: 'A constante 300 não cabe em 8 bits.' },
        { text: '`std::uint8_t d{200};`', why: 'Aceita: é uma constante e o valor cabe no destino.' },
        { text: '`double e{0.5f};`', why: 'Aceita: todo `float` é representável exatamente em `double`. Não há perda.' },
      ],
      explanation: 'Chaves proíbem conversões que podem perder informação. A exceção são constantes cujo valor cabe no tipo de destino.',
    },
    {
      id: 'c-sizeof-sandwich',
      kind: 'predict',
      skill: 'trace',
      concepts: ['alignment-padding'],
      prompt: 'Em x86-64, qual é o `sizeof` deste struct?',
      code: {
        context: 'cpp-standard',
        code: code`
          struct Sample {
              char a;
              int  b;
              char c;
          };
        `,
      },
      accept: ['12'],
      placeholder: 'bytes',
      explanation: '`a` fica no offset 0. `b` precisa de um offset múltiplo de 4: entram 3 bytes de padding e ele fica em 4. `c` fica em 8. O tamanho, 9, é arredondado para 12, o próximo múltiplo do alinhamento do struct.',
    },
    {
      id: 'c-review-health',
      kind: 'lines',
      skill: 'review',
      concepts: ['integer-representation', 'type-conversions'],
      prompt: 'Revise este código. Marque as três linhas que não fazem o que o autor pretendia.',
      code: {
        context: 'cpp-standard',
        code: code`
          #include <cstdint>

          std::uint32_t health = 30;

          void takeDamage(std::uint32_t amount) {
              health -= amount;
              if (health < 0) {
                  health = 0;
              }
          }

          int healthPercent(int current, int max) {
              return (current / max) * 100;
          }
        `,
      },
      correctLines: [6, 7, 13],
      explanation:
        'Linha 6: com `amount` maior que `health`, a subtração sem sinal dá a volta para um número enorme. Linha 7: um valor sem sinal nunca é menor que zero; a condição é sempre falsa (o GCC avisa com `-Wextra`). Linha 13: `current / max` é divisão inteira e vale 0 para qualquer vida abaixo da máxima.',
    },
    {
      id: 'c-explain-jitter',
      kind: 'open',
      skill: 'explain',
      concepts: ['floating-point'],
      prompt: 'Um designer pergunta por que a arma treme na mão do personagem só na região mais distante do mapa. Explique em até cinco frases, sem usar as palavras “bit” e “mantissa”.',
      rubric: [
        'Diz que o tipo usado guarda uma quantidade fixa de dígitos significativos, não uma precisão fixa em centímetros.',
        'Relaciona o problema à distância da origem: quanto maior o número, maior o menor passo que ele consegue representar.',
        'Dá uma ordem de grandeza (por exemplo, passos de cerca de 1 cm a 100 km da origem).',
        'Aponta uma saída: guardar a posição com precisão dupla, ou manter os cálculos perto da origem.',
      ],
      modelAnswer:
        'O número que guarda a posição tem uns sete dígitos significativos no total. Perto do centro do mapa, esses dígitos sobram para frações de milímetro. A 100 km dali, a parte inteira da posição já consome quase todos, e o menor passo possível passa a ser de cerca de 1 centímetro. A arma, que deveria deslizar suavemente, salta de centímetro em centímetro: é o tremor. A correção é guardar essas posições com precisão dupla, como a própria engine faz, ou calcular o movimento em relação a um ponto próximo.',
      explanation: 'Explicar sem jargão obriga a ter o modelo certo: precisão relativa, não absoluta.',
    },
    {
      id: 'c-order-members',
      kind: 'order',
      skill: 'design',
      concepts: ['alignment-padding'],
      prompt: 'Ordene os membros para que o struct não tenha padding interno em x86-64.',
      items: ['`double health;`', '`std::int32_t level;`', '`std::uint16_t flags;`', '`bool isAlive;`'],
      explanation: 'Do maior alinhamento para o menor: 8, 4, 2, 1. Os offsets ficam 0, 8, 12 e 14, sem buracos; o tamanho, 15, é arredondado para 16 com 1 byte de padding final.',
    },
  ],

  exercises: [
    {
      id: 'e-saturating-stacks',
      title: 'O veneno que cura',
      kind: 'debug',
      target: 'cpp',
      concepts: ['integer-representation', 'type-conversions'],
      prompt:
        'Este é o bug que abriu a aula, reduzido a um arquivo. `addStacks` deveria somar cargas de veneno e **parar em 255** quando o resultado não couber. Compile e execute antes de mexer: a saída tem dois defeitos diferentes. Corrija os dois.',
      requirements: [
        'A assinatura de `addStacks` não muda: recebe e devolve `std::uint8_t`.',
        'Quando a soma passa de 255, o resultado é 255 (saturação), não a volta completa.',
        'A saída mostra números, não caracteres: `150` e depois `255`.',
        'O programa compila sem warnings.',
      ],
      starter: code`
        #include <cstdint>
        #include <iostream>

        std::uint8_t addStacks(std::uint8_t current, std::uint8_t amount) {
            // Faça a soma e guarde-a em um tipo que comporte o total sem dar a volta.

            // Compare o total com o maior valor que o tipo de retorno representa e limite.

            // Devolva o valor já limitado, convertendo de forma explícita para o tipo da
            // assinatura (adapte o return abaixo).
            return current + amount;
        }

        int main() {
            std::uint8_t stacks = 100;

            stacks = addStacks(stacks, 50);
            // Veja o que aparece para este valor. O objetivo é exibir o número.
            std::cout << stacks << '\n';

            stacks = addStacks(stacks, 200);
            // A segunda exibição tem o mesmo problema de representação; trate-a também.
            std::cout << stacks << '\n';
        }
      `,
      expectedStdout: '150\n255\n',
      hints: [
        'Primeiro defeito: o que `std::cout` faz com um valor cujo tipo é, por baixo, `unsigned char`?',
        'Segundo defeito: dentro de `addStacks`, `current + amount` é calculado em qual tipo? O valor 350 existe por um instante — onde ele se perde?',
        'Guarde a soma em um `int`, compare com o máximo de `std::uint8_t` (`std::numeric_limits<std::uint8_t>::max()`, de `<limits>`) e só então converta com `static_cast`.',
      ],
      solution: {
        code: code`
          #include <cstdint>
          #include <iostream>
          #include <limits>

          std::uint8_t addStacks(std::uint8_t current, std::uint8_t amount) {
              // current e amount são promovidos a int antes da soma; guardar em int mantém o
              // total verdadeiro.
              const int sum = current + amount;
              // Pergunta ao tipo qual é o seu máximo (255), em vez de repetir um número solto.
              const int max = std::numeric_limits<std::uint8_t>::max();
              // Primeiro satura, depois estreita para 8 bits. O static_cast torna visível uma
              // conversão que agora é segura.
              return static_cast<std::uint8_t>(sum > max ? max : sum);
          }

          int main() {
              std::uint8_t stacks = 100;

              // O valor volta para uma variável de 1 byte.
              stacks = addStacks(stacks, 50);
              // std::uint8_t costuma ser um tipo de caractere: sem converter para int, o
              // stream escreveria um símbolo e não o número.
              std::cout << static_cast<int>(stacks) << '\n';

              // Esta soma passaria de 255; o resultado fica saturado.
              stacks = addStacks(stacks, 200);
              // Mesma conversão, só para a exibição; a variável continua ocupando 1 byte.
              std::cout << static_cast<int>(stacks) << '\n';
          }
        `,
        explanation:
          'A soma nunca esteve errada: operandos de 8 bits são promovidos para `int`, e 150 + 200 = 350 cabe com folga. O valor se perdia no `return`, na conversão implícita de volta para 8 bits (350 módulo 256 = 94). A correção aproveita a promoção: compara enquanto o valor ainda está em `int` e converte só depois de garantir a faixa — o `static_cast` marca o ponto em que a conversão é intencional. O outro defeito era só de exibição: `std::uint8_t` é impresso como caractere. Vale notar o que não mudou: o tipo de armazenamento continua sendo de 1 byte.',
        notes: [
          { line: 8, text: 'A soma é feita e guardada em `int`: nada se perde aqui.' },
          { line: 13, text: '`condição ? a : b` vale `a` se a condição for verdadeira e `b` caso contrário, como em TypeScript. Depois da comparação, o valor está garantidamente entre 0 e 255.' },
        ],
      },
    },
    {
      id: 'e-nearly-equal',
      title: 'Quando 1.0 não é 1.0',
      kind: 'implement',
      target: 'cpp',
      concepts: ['floating-point'],
      prompt:
        'Uma barra de progresso soma 0,1 dez vezes e nunca “chega” a 1. Implemente `nearlyEqual` para comparar dois `float` com uma tolerância absoluta. Antes de compilar, preveja as três linhas da saída do programa corrigido.',
      requirements: [
        '`nearlyEqual(a, b, tolerance)` devolve `true` quando a distância entre `a` e `b` é menor ou igual a `tolerance`.',
        'A função não usa `==` entre valores de ponto flutuante.',
        '`main` não é alterada.',
        'A saída é `false`, `true`, `false`, uma por linha.',
      ],
      starter: code`
        #include <cmath>
        #include <iostream>

        bool nearlyEqual(float a, float b, float tolerance) {
            // Descubra quão distantes estão os dois valores, sem importar qual é o maior.

            // Responda se essa distância cabe na tolerância recebida, incluindo o caso em
            // que é exatamente igual a ela (adapte o return abaixo).

            return a == b;
        }

        int main() {
            float progress = 0.0f;
            for (int i = 0; i < 10; ++i) {
                progress += 0.1f;
            }

            std::cout << std::boolalpha;
            std::cout << (progress == 1.0f) << '\n';
            std::cout << nearlyEqual(progress, 1.0f, 0.0001f) << '\n';
            std::cout << nearlyEqual(progress, 1.1f, 0.0001f) << '\n';
        }
      `,
      expectedStdout: 'false\ntrue\nfalse\n',
      hints: [
        'A distância entre dois números é o valor absoluto da diferença.',
        '`std::abs`, de `<cmath>`, devolve o valor absoluto de um `float`.',
        'O corpo da função é uma linha: `return std::abs(a - b) <= tolerance;`.',
      ],
      solution: {
        code: code`
          #include <cmath>
          #include <iostream>

          bool nearlyEqual(float a, float b, float tolerance) {
              // a - b é a diferença com sinal; std::abs descarta o sinal. Comparar com uma
              // tolerância absorve o erro de arredondamento do float, que não representa 0,1
              // exatamente. A tolerância absoluta serve para magnitudes conhecidas como esta.
              return std::abs(a - b) <= tolerance;
          }

          int main() {
              float progress = 0.0f;
              for (int i = 0; i < 10; ++i) {
                  // Cada soma arredonda o resultado; o erro se acumula.
                  progress += 0.1f;
              }

              std::cout << std::boolalpha;
              // Mostra que a igualdade exata falha depois das dez somas.
              std::cout << (progress == 1.0f) << '\n';
              std::cout << nearlyEqual(progress, 1.0f, 0.0001f) << '\n';
              std::cout << nearlyEqual(progress, 1.1f, 0.0001f) << '\n';
          }
        `,
        explanation:
          'Depois de dez somas, `progress` vale 1,00000012: a um passo de distância de 1. A comparação exata falha; a comparação com tolerância aceita. A tolerância é uma decisão de domínio: 0,0001 é adequada para um valor entre 0 e 1. Ela não serviria para posições a 100 km da origem, onde o passo do `float` é 1 e qualquer tolerância menor que isso se comporta como `==`. Para valores de magnitude muito variável, usa-se uma tolerância relativa, proporcional ao maior dos dois números. Na Unreal, a função equivalente é `FMath::IsNearlyEqual`.',
        notes: [{ line: 8, text: '`<=` e não `<`: com tolerância zero, a função ainda considera iguais dois valores idênticos.' }],
      },
    },
    {
      id: 'e-reorder-struct',
      title: 'De 40 para 24 bytes sem remover nada',
      kind: 'refactor',
      target: 'cpp',
      concepts: ['alignment-padding'],
      prompt:
        'O programa imprime o tamanho e o alinhamento de `EnemyState`. Antes de compilar, calcule à mão o offset de cada membro e o `sizeof`. Depois reordene os membros para que o struct ocupe 24 bytes e acrescente uma verificação em tempo de compilação que impeça o tamanho de crescer sem que alguém perceba.',
      requirements: [
        'Nenhum membro é removido e nenhum tipo é alterado.',
        'Um `static_assert` verifica que `sizeof(EnemyState)` é 24.',
        'A saída é `24 8`.',
      ],
      starter: code`
        #include <cstdint>
        #include <iostream>

        // Antes de mexer, anote tamanho, alinhamento e offset de cada membro, marcando
        // os bytes de padding. Reordene para reduzir esses vazios.
        struct EnemyState {
            bool          isAlive;
            double        health;
            std::uint8_t  team;
            std::int32_t  level;
            bool          isStunned;
            float         speed;
            std::uint16_t flags;
        };

        // Registre aqui, em tempo de compilação, o tamanho que o struct não pode
        // ultrapassar sem alguém perceber.

        int main() {
            std::cout << sizeof(EnemyState) << ' ' << alignof(EnemyState) << '\n';
        }
      `,
      expectedStdout: '24 8\n',
      hints: [
        'Anote o alinhamento de cada membro: 1, 8, 1, 4, 1, 4, 2. Onde um membro de alinhamento alto vem logo depois de um de alinhamento 1, há padding.',
        'Declare do maior alinhamento para o menor: primeiro o de 8, depois os de 4, o de 2 e por fim os de 1.',
        'Depois do struct: `static_assert(sizeof(EnemyState) == 24, "mensagem");`.',
      ],
      solution: {
        code: code`
          #include <cstdint>
          #include <iostream>

          struct EnemyState {
              // Membros do maior alinhamento para o menor. O double (8) abre o struct no
              // offset 0.
              double        health;
              // Dois membros de 4 bytes ocupam os offsets 8 e 12 sem buracos.
              std::int32_t  level;
              float         speed;
              // 2 bytes no offset 16.
              std::uint16_t flags;
              // Os três campos de 1 byte preenchem 18, 19 e 20; sobram 3 bytes de padding
              // final para o tamanho ser múltiplo de 8.
              bool          isAlive;
              std::uint8_t  team;
              bool          isStunned;
          };

          // Verificado pelo compilador: não gera código nem custo em execução.
          static_assert(sizeof(EnemyState) == 24, "EnemyState cresceu: revise a ordem dos membros");

          int main() {
              // Confirma tamanho e alinhamento nesta plataforma.
              std::cout << sizeof(EnemyState) << ' ' << alignof(EnemyState) << '\n';
          }
        `,
        explanation:
          'Na ordem original os offsets eram 0, 8, 16, 20, 24, 28 e 32, com 19 bytes de padding em quatro lugares: 40 bytes. Na nova ordem os offsets são 0, 8, 12, 16, 18, 19 e 20: os dados terminam em 21, e só restam 3 bytes de padding final para completar um múltiplo de 8. O alinhamento continua 8, porque depende do membro mais exigente e não da ordem. O `static_assert` transforma a expectativa em regra do build. O que a ordem por alinhamento não considera é quais membros são usados juntos — quando isso importar, será preciso medir.',
        notes: [{ line: 21, text: 'Se alguém inserir um `bool` no topo do struct, o build falha com esta mensagem.' }],
      },
    },
    {
      id: 'e-widen-before-add',
      title: 'O tipo da expressão vem dos operandos',
      kind: 'read',
      target: 'cpp',
      concepts: ['type-conversions', 'integer-representation'],
      prompt:
        'A variável `total` tem 64 bits, e 2,5 bilhões cabem nela com folga. **Preveja a saída** antes de compilar e explique o resultado para si mesmo. Depois corrija a linha da soma — só ela — para que o programa imprima `2500000000`.',
      requirements: [
        'Os tipos de `gold`, `reward` e `total` não mudam.',
        'Apenas a linha que calcula `total` é alterada.',
        'A saída é `2500000000`.',
      ],
      starter: code`
        #include <cstdint>
        #include <iostream>

        int main() {
            std::int32_t gold = 2'000'000'000;
            std::int32_t reward = 500'000'000;
            // Antes de editar, anote o tipo de cada operando e o tipo em que a soma é
            // calculada. Corrija apenas esta linha.
            std::int64_t total = gold + reward;
            std::cout << total << '\n';
        }
      `,
      expectedStdout: '2500000000\n',
      hints: [
        'Em que tipo a expressão `gold + reward` é calculada? O tipo da variável à esquerda do `=` participa dessa decisão?',
        'A soma acontece em 32 bits, com sinal, e passa do limite antes de ser convertida para 64 bits. Que regra da linguagem se aplica a isso?',
        'Converta **um** dos operandos antes de somar: `static_cast<std::int64_t>(gold) + reward`. O outro é convertido automaticamente para o tipo mais largo.',
      ],
      solution: {
        code: code`
          #include <cstdint>
          #include <iostream>

          int main() {
              // Cada valor cabe em 32 bits; o apóstrofo só separa os milhares na leitura.
              std::int32_t gold = 2'000'000'000;
              std::int32_t reward = 500'000'000;
              // Converter um operando antes da soma faz o outro ser convertido também, e a
              // conta é feita em 64 bits. Converter o resultado seria tarde: o overflow de
              // inteiro com sinal já teria ocorrido, e isso é comportamento indefinido.
              std::int64_t total = static_cast<std::int64_t>(gold) + reward;
              // Exibe o valor completo de 64 bits.
              std::cout << total << '\n';
          }
        `,
        explanation:
          'O compilador decide o tipo de `gold + reward` olhando apenas para os operandos: dois `std::int32_t`, soma em 32 bits. O resultado matemático não cabe: é overflow de inteiro com sinal, undefined behavior. No GCC usado pela plataforma, o programa original imprime −1794967296 — mas nenhum resultado é garantido. Só depois dessa soma o valor seria convertido para 64 bits, tarde demais. Convertendo um operando antes, a soma inteira passa a ser feita em 64 bits. O mesmo raciocínio explica `float ratio = a / b;` com dois inteiros: a divisão é inteira, e a conversão para `float` chega depois.',
        notes: [{ line: 11, text: 'Um operando de 64 bits basta: o outro é convertido para o tipo mais largo antes da soma.' }],
      },
    },
    {
      id: 'e-review-loot',
      title: 'Code review: FLootDrop',
      kind: 'review',
      target: 'unreal',
      concepts: ['alignment-padding', 'type-conversions', 'floating-point'],
      prompt:
        'Você recebeu este trecho para revisar. O jogo mantém dezenas de milhares de `FLootDrop` em memória. Encontre **pelo menos quatro** problemas ligados a esta aula, escreva o comentário de revisão que você deixaria em cada um e proponha a versão corrigida. Compare com a solução só depois de escrever a sua.',
      requirements: [
        'Cada problema apontado vem com a consequência concreta (um valor, um tamanho, um comportamento).',
        'O struct corrigido tem o `sizeof` calculado à mão e protegido por `static_assert`.',
        'Nenhum membro do struct pode nascer com valor indeterminado.',
        '`ScaleQuantity(10, 30)` devolve 13.',
      ],
      starter: code`
        struct FLootDrop
        {
            bool bIsQuestItem;
            double DropChance;
            uint8 Rarity;
            int32 Quantity;
            bool bWasLooted;
        };

        int32 ScaleQuantity(int32 Quantity, int32 BonusPercent)
        {
            return Quantity * (1 + BonusPercent / 100);
        }

        bool ShouldDrop(float Roll, float Chance)
        {
            return Roll == Chance;
        }
      `,
      hints: [
        'Calcule os offsets do struct como está: 0, 8, 16, 20, 24. Qual é o `sizeof`? Quantos bytes são dados?',
        'Uma chance entre 0 e 1 precisa de `double`? O que muda no alinhamento do struct se ela for `float`?',
        'Em `ScaleQuantity`, quanto vale `BonusPercent / 100` para um bônus de 30? Em `ShouldDrop`, qual é a probabilidade de dois `float` sorteados serem exatamente iguais?',
      ],
      solution: {
        code: code`
          struct FLootDrop
          {
              // Valores iniciais em todos os membros: nenhum nasce indeterminado. float basta
              // para uma probabilidade e ocupa metade de um double.
              float DropChance = 0.0f;
              // Membros ordenados por alinhamento reduzem padding, o que importa com dezenas
              // de milhares de instâncias em memória.
              int32 Quantity = 1;
              // Campos de 1 byte ficam juntos no final.
              uint8 Rarity = 0;
              bool bIsQuestItem = false;
              bool bWasLooted = false;
          };

          // Trava o tamanho calculado: um membro mal posicionado quebra a compilação.
          static_assert(sizeof(FLootDrop) == 12, "FLootDrop: revise a ordem dos membros");

          int32 ScaleQuantity(int32 Quantity, int32 BonusPercent)
          {
              // Multiplica antes de dividir. Na versão original, BonusPercent / 100 era
              // divisão inteira e dava 0 para qualquer bônus abaixo de 100.
              return Quantity * (100 + BonusPercent) / 100;
          }

          bool ShouldDrop(float Roll, float Chance)
          {
              // Um sorteio acontece quando o valor rolado fica abaixo da chance; igualdade
              // exata entre floats praticamente nunca ocorre.
              return Roll < Chance;
          }
        `,
        explanation:
          'Cinco pontos. (1) Layout: na ordem original o struct tem 32 bytes para 15 de dados; só reordenar já o levaria a 16. (2) `DropChance` é uma probabilidade entre 0 e 1: `float` sobra, e sem o `double` o alinhamento cai para 4 e o tamanho para 12 bytes — menos de metade do original. (3) Nenhum membro tinha valor inicial; um `FLootDrop` criado sem inicializador nasceria com lixo. (4) `BonusPercent / 100` é divisão inteira: vale 0 para qualquer bônus abaixo de 100, e a função devolvia a quantidade sem alteração. Multiplicar antes de dividir resolve; o resultado continua truncado (13, não 13,5), o que deve ser uma escolha consciente. (5) `Roll == Chance` compara dois valores de ponto flutuante por igualdade: praticamente nunca é verdadeiro. A intenção é “o sorteio ficou abaixo da chance”, que se escreve com `<`. Em uma revisão real, vale ainda perguntar a faixa de `Quantity` e se esse struct é salvo ou replicado.',
        notes: [
          { line: 5, text: 'Do maior alinhamento para o menor: 4, 4, 1, 1, 1. São 11 bytes de dados e 1 de padding final.' },
          { line: 22, text: '`Quantity * (100 + BonusPercent)` pode passar do limite de `int32` com quantidades na casa das dezenas de milhões; se essa faixa for possível, faça a conta em `int64`.' },
        ],
      },
    },
  ],

  unrealTasks: [
    {
      id: 't-sizes-two-compilers',
      env: 'toolchain',
      title: 'Medir os tipos em dois compiladores',
      goal: 'Ver com os próprios olhos que o tamanho de um tipo básico é uma propriedade da plataforma, e ler a mensagem de erro de uma conversão de estreitamento em cada compilador.',
      steps: [
        'Abra o **x64 Native Tools Command Prompt** e crie `sizes.cpp` com o programa da seção “Objetos, bytes e sizeof”. Acrescente à impressão `sizeof(long long)` e `sizeof(void*)` — o tamanho de um endereço de memória.',
        'Compile e execute: `cl /std:c++20 /EHsc /W4 sizes.cpp` e depois `sizes.exe`. Anote a linha impressa.',
        'Cole o mesmo arquivo no Compiler Explorer (godbolt.org), escolha um **x86-64 gcc** recente, use as opções `-std=c++20 -Wall -Wextra` e ative a execução. Anote a linha impressa.',
        'Nos dois compiladores, acrescente dentro de `main` a linha `int f{3.7};` e compile. Leia as duas mensagens de erro.',
        'Troque essa linha por `std::uint8_t a = 250; std::uint8_t b = 10; std::uint8_t r = a + b;` e imprima `static_cast<int>(r)`. Compile nos dois e veja se algum deles avisa sobre a conversão. No GCC, repita com `-Wconversion`.',
      ],
      evidence: [
        'As duas saídas diferem em exatamente um número: `sizeof(long)` é 4 no MSVC e 8 no GCC para Linux.',
        'O MSVC recusou `int f{3.7};` com o erro `C2397`; a mensagem do GCC contém `narrowing conversion`.',
        'O programa imprimiu 4 para `r` nos dois compiladores.',
        'Registrei quais combinações de compilador e opções avisaram sobre `r = a + b` e quais ficaram em silêncio.',
      ],
    },
    {
      id: 't-ue-sizes',
      env: 'unreal',
      title: 'Medir FVector e o seu próprio struct dentro da engine',
      goal: 'Confirmar os tamanhos dos tipos de vetor da Unreal 5 e ver um `static_assert` barrar uma mudança de layout.',
      steps: [
        'No projeto das aulas anteriores, abra `Enemy.h`. Depois dos `#include` e **antes** de `UCLASS()`, cole o `enum class EEnemyTeam` e o `struct FEnemyState` da seção “Na Unreal”, com o `static_assert`.',
        'Em `Enemy.cpp`, dentro de `AEnemy::BeginPlay`, depois de `Super::BeginPlay();`, acrescente as três chamadas de `UE_LOG` do código abaixo.',
        'Compile. No editor, arraste a classe `Enemy` (em **C++ Classes**, no Content Drawer) para o nível, abra **Window → Output Log** e clique em **Play**.',
        'No Output Log, filtre por `sizeof` e anote as três linhas.',
        'Pare o jogo. Em `FEnemyState`, mova a linha de `Team` para o topo do struct e compile de novo. Leia o erro e desfaça a mudança.',
      ],
      code: [
        {
          context: 'unreal',
          title: 'Enemy.cpp (trecho)',
          code: code`
            void AEnemy::BeginPlay()
            {
                Super::BeginPlay();

                UE_LOG(LogTemp, Display, TEXT("FVector: sizeof %d, alignof %d"),
                    static_cast<int32>(sizeof(FVector)), static_cast<int32>(alignof(FVector)));
                UE_LOG(LogTemp, Display, TEXT("FVector3f: sizeof %d, alignof %d"),
                    static_cast<int32>(sizeof(FVector3f)), static_cast<int32>(alignof(FVector3f)));
                UE_LOG(LogTemp, Display, TEXT("FEnemyState: sizeof %d, alignof %d"),
                    static_cast<int32>(sizeof(FEnemyState)), static_cast<int32>(alignof(FEnemyState)));
            }
          `,
          notes: [
            {
              line: 5,
              text: '`UE_LOG(categoria, nível, formato, argumentos…)` escreve no log da engine. `LogTemp` é a categoria genérica para testes; `Display` é o nível da mensagem. `TEXT("…")` cria o literal no tipo de caractere que a engine usa. `%d` é substituído por um inteiro.',
            },
            { line: 6, text: '`sizeof` e `alignof` produzem um `std::size_t`, sem sinal e de 64 bits. `%d` espera um inteiro de 32 bits, por isso a conversão explícita.' },
          ],
        },
      ],
      evidence: [
        'O log mostrou `FVector: sizeof 24, alignof 8`.',
        'O log mostrou `FVector3f: sizeof 12, alignof 4`.',
        'O log mostrou `FEnemyState: sizeof 24, alignof 8`.',
        'Com `Team` no topo do struct, o build falhou com a mensagem que escrevi no `static_assert`.',
      ],
    },
    {
      id: 't-ue-precision',
      env: 'unreal',
      title: 'Perder uma posição ao converter para float',
      goal: 'Reproduzir, com tipos da engine, a perda de precisão que causa tremor longe da origem.',
      steps: [
        'Em `AEnemy::BeginPlay`, abaixo dos logs da tarefa anterior, acrescente o código abaixo.',
        'Compile, clique em **Play** e leia a nova linha no Output Log.',
        'Troque o valor de `WorldX` para `100000.25` (1 km da origem), compile e execute de novo.',
        'Calcule à mão o passo de um `float` em cada uma das duas magnitudes e confira se ele explica os dois resultados.',
      ],
      code: [
        {
          context: 'unreal',
          title: 'Enemy.cpp (trecho)',
          code: code`
            const double WorldX = 10000000.25;
            const float WorldXAsFloat = static_cast<float>(WorldX);

            const FVector Position(WorldX, 0.0, 0.0);
            const FVector3f PositionAsFloat(Position);

            UE_LOG(LogTemp, Display, TEXT("double %.4f | float %.4f | FVector3f %.4f"),
                WorldX, WorldXAsFloat, PositionAsFloat.X);
          `,
          notes: [
            { line: 2, text: 'A conversão de `double` para `float` escolhe o `float` mais próximo. A 100 km da origem, os candidatos estão a 1 cm um do outro.' },
            { line: 5, text: 'Construir um `FVector3f` a partir de um `FVector` converte cada componente para `float`. Escreva a conversão sempre de forma explícita, como aqui. No código-fonte (`Math/Vector.h`) o construtor de conversão entre precisões é `explicit`, de modo que `FVector3f B = A;` não deveria compilar; a documentação não descreve esse detalhe — confira na sua versão.' },
            { line: 7, text: '`%.4f` imprime um valor de ponto flutuante com quatro casas decimais.' },
          ],
        },
      ],
      evidence: [
        'Com 10000000.25, o log mostrou `double 10000000.2500` e, nas outras duas colunas, `10000000.0000`.',
        'Com 100000.25, as três colunas mostraram `100000.2500`.',
        'Sei explicar por que 0,25 sobrevive a 1 km e não a 100 km: o passo do `float` é de cerca de 0,008 em um caso e de 1 no outro.',
      ],
    },
  ],

  challenges: [
    {
      id: 'ch-ub-assembly',
      title: 'Ver o undefined behavior no Assembly',
      text: 'No Compiler Explorer, compile com `-O2` duas funções: `bool a(int x) { return x + 1 < x; }` e `bool b(unsigned x) { return x + 1 < x; }`. Leia o Assembly das duas e explique a diferença com as regras desta aula. Depois escreva uma terceira função que detecte corretamente se `x + 1` passaria do limite de `int`, e confirme no Assembly que a checagem não foi removida. Repita com Clang e MSVC: o código gerado muda? A regra da linguagem muda?',
    },
    {
      id: 'ch-time-drift',
      title: 'Quanto um cronômetro em float atrasa em uma hora',
      text: 'Escreva um programa que acumule `1.0f / 60.0f` em um `float` por 216 000 iterações (uma hora a 60 quadros por segundo) e imprima o resultado. Faça o mesmo com `double`, e com um contador inteiro de frames multiplicado pela duração de um frame no final. Meça a diferença de cada versão para 3600. Explique por que o erro do `float` cresce com o tempo em vez de se cancelar, usando o passo do `float` em cada faixa de valores. Qual das três versões você usaria no cronômetro de um modo speedrun, e qual o custo dela?',
    },
    {
      id: 'ch-pack-32-bits',
      open: true,
      title: 'Problema aberto: 32 bits por inimigo',
      text: 'O servidor envia, 20 vezes por segundo, o estado resumido de até 500 inimigos para cada cliente. Por inimigo: fração de vida (0 a 1), direção em que ele olha (0° a 360°), nível (1 a 60), equipe (0 a 7) e quatro estados (vivo, atordoado, em chamas, congelado). **Projete** uma codificação que caiba em um único `std::uint32_t`: quantos bits para cada campo e por quê. **Implemente** `pack` e `unpack` em C++ padrão — você vai precisar dos operadores de bits `<<`, `>>`, `&` e `|`, que a aula não cobriu: pesquise-os na cppreference. **Teste** os limites de cada campo e prove que nenhum valor válido invade o campo vizinho. **Meça**: o erro máximo de vida e de direção depois de um ciclo `pack`/`unpack`, e os bytes por segundo antes (um struct ingênuo com `float` e `bool`) e depois. **Defenda por escrito**, sem ajuda de IA: onde a perda de precisão seria visível para o jogador, que campo você sacrificaria se precisasse de mais 4 bits, e o que acontece com a sua codificação quando o nível máximo do jogo subir para 100.',
    },
  ],

  mastery: [
    {
      id: 'm-signed-unsigned',
      kind: 'predict',
      skill: 'trace',
      concepts: ['type-conversions'],
      prompt: 'Um jogador com saldo negativo tenta comprar um item. Qual das duas mensagens este trecho imprime?',
      code: {
        context: 'cpp-standard',
        code: code`
          int balance = -1;
          unsigned int price = 100;

          if (balance < price) {
              std::cout << "sem saldo";
          } else {
              std::cout << "bug";
          }
        `,
      },
      accept: ['bug'],
      placeholder: 'texto impresso',
      explanation: 'Na comparação, `balance` é convertido para `unsigned int` e passa a valer 4 294 967 295, que não é menor que 100. O compilador avisa com `-Wall` (`-Wsign-compare`), mas compila.',
    },
    {
      id: 'm-review-quests',
      kind: 'lines',
      skill: 'review',
      concepts: ['type-conversions', 'integer-representation'],
      prompt: 'O jogo tem 300 missões. Marque as linhas que você **alteraria** para corrigir os defeitos deste código.',
      code: {
        context: 'cpp-standard',
        code: code`
          #include <cstdint>

          std::uint8_t questsDone = 0;
          const int questsTotal = 300;

          void completeQuest() {
              ++questsDone;
          }

          int progressPercent() {
              return questsDone / questsTotal * 100;
          }

          float averageXp(int totalXp) {
              return totalXp / questsDone;
          }
        `,
      },
      correctLines: [3, 11, 15],
      explanation:
        'Linha 3: um `std::uint8_t` conta até 255; depois de 300 missões, `questsDone` vale 44. O defeito aparece na linha 7, mas a correção é trocar o tipo. Linha 11: `questsDone / questsTotal` é divisão inteira e vale 0 até o fim; multiplique por 100 antes de dividir. Linha 15: dois defeitos — a divisão é inteira mesmo com retorno `float` (o tipo da expressão vem dos operandos), e com `questsDone` igual a zero é uma divisão inteira por zero, undefined behavior.',
    },
    {
      id: 'm-sizeof-item',
      kind: 'predict',
      skill: 'trace',
      concepts: ['alignment-padding'],
      prompt: 'Em x86-64, qual é o `sizeof(Item)`?',
      code: {
        context: 'cpp-standard',
        code: code`
          struct Item {
              std::uint8_t  rarity;
              double        weight;
              std::uint8_t  slot;
              std::uint16_t count;
              float         durability;
          };
        `,
      },
      accept: ['24'],
      placeholder: 'bytes',
      explanation: 'Offsets: `rarity` 0, `weight` 8 (7 de padding antes), `slot` 16, `count` 18 (1 de padding antes), `durability` 20. Os dados terminam em 24, que já é múltiplo de 8. São 16 bytes de dados e 8 de padding. Com `weight` no topo, os outros quatro membros caberiam nos 8 bytes seguintes e o struct teria 16.',
    },
    {
      id: 'm-which-ub',
      kind: 'choice',
      skill: 'explain',
      concepts: ['integer-representation'],
      prompt: 'Qual destas operações é undefined behavior em C++20?',
      options: [
        { text: '`std::uint32_t x = 0; --x;`', why: 'Aritmética sem sinal é módulo 2^N: `x` passa a valer 4 294 967 295. Definido.' },
        { text: '`std::int8_t y = 127; ++y;`', why: 'A conta é feita em `int` (128 cabe) e convertida de volta para 8 bits: −128. Desde C++20 essa conversão é definida.' },
        { text: '`int z = std::numeric_limits<int>::max(); ++z;`', correct: true, why: 'Não há tipo mais largo envolvido: a soma em `int` passa do limite. Overflow de inteiro com sinal é UB.' },
        { text: '`std::uint8_t w = 300;`', why: 'Conversão para tipo sem sinal: 300 módulo 256 = 44. Definido (e o GCC avisa).' },
      ],
      explanation: 'Só o overflow em aritmética **com sinal**, em `int` ou tipos maiores, é UB. Voltas em tipos sem sinal e conversões para tipos inteiros menores são definidas — e por isso mesmo silenciosas.',
    },
    {
      id: 'm-uninitialized',
      kind: 'choice',
      skill: 'debug',
      concepts: ['object-representation'],
      prompt: 'Na máquina de quem escreveu, esta função sempre devolve o dano correto. Em outra máquina, e na build otimizada, às vezes devolve um número enorme. Qual é a hipótese mais provável?',
      code: {
        context: 'cpp-standard',
        code: code`
          int totalDamage(int base, bool hasBuff) {
              int bonus;
              if (hasBuff) {
                  bonus = 10;
              }
              return base + bonus;
          }
        `,
      },
      options: [
        { text: 'O linker juntou duas definições diferentes de `totalDamage`.', why: 'Isso geraria um erro de linking, não um valor variável.' },
        { text: '`bonus` é lido sem ter recebido valor quando `hasBuff` é falso.', correct: true, why: 'Sem inicializador, `bonus` contém os bits que estavam naquela memória. Em uma máquina eles calham de ser zero; em outra, não.' },
        { text: 'A soma `base + bonus` passa do limite de `int`.', why: 'Com os valores normais do jogo, a soma está longe do limite; o número enorme já vem de `bonus`.' },
        { text: 'O otimizador do compilador tem um defeito.', why: 'Diante de um comportamento que muda com a otimização, a primeira suspeita é undefined behavior no próprio código.' },
      ],
      explanation: 'Ler um valor indeterminado é undefined behavior. A correção é uma linha: `int bonus{};`. “Funciona na minha máquina” e “só quebra em Release” são as assinaturas clássicas desse defeito.',
    },
    {
      id: 'm-design-projectile',
      kind: 'open',
      skill: 'design',
      concepts: ['alignment-padding', 'floating-point', 'integer-representation'],
      prompt:
        'O jogo mantém até 200 000 projéteis ativos. Cada um tem: posição no mundo (três coordenadas, em um mapa de 50 km de lado, unidade em centímetros), velocidade (três componentes, até 30 000 cm/s), dano inteiro de 0 a 5 000, tempo de vida restante de 0 a 30 segundos, equipe de 0 a 7 e duas opções (`bounces`, `piercing`). Proponha os tipos e a ordem dos membros de um struct, calcule o `sizeof` e a memória total, e justifique cada escolha.',
      rubric: [
        'Escolhe `double` para a posição com um argumento numérico (o passo do `float` nas bordas do mapa) — ou escolhe `float` e explicita a imprecisão que está aceitando.',
        'Usa `float` para velocidade e tempo de vida, justificando pela magnitude dos valores.',
        'Escolhe para o dano um tipo inteiro cuja faixa cobre 5 000 e diz qual é essa faixa.',
        'Ordena os membros do maior alinhamento para o menor e calcula offsets, `sizeof` e total corretamente.',
        'Menciona pelo menos um custo ou alternativa: precisão, memória, ou a possibilidade de guardar a posição relativa a um ponto próximo.',
      ],
      modelAnswer:
        'Posição: três `double` (24 bytes). A 25 km da origem (2 500 000 cm) o passo de um `float` é 0,25 cm, e a 50 km é 0,5 cm; um projétil lento ou um efeito preso a ele tremeria. Velocidade: três `float` (12 bytes): até 30 000, o passo é menor que 0,002. Tempo de vida: `float`. Dano: `std::uint16_t` (0 a 65 535), calculado em `int32` e limitado antes de guardar. Equipe: `std::uint8_t`. Opções: um `std::uint8_t` de flags, ou dois `bool`. Ordem: posição (offset 0), velocidade (24), tempo de vida (36), dano (40), equipe (42), flags (43). Dados: 44 bytes; alinhamento 8; `sizeof` 48, com 4 bytes de padding final — onde ainda cabem novos membros pequenos sem custo. Total: 200 000 × 48 = 9,6 MB. Alternativa: guardar a posição em `float`, relativa ao centro de uma célula do mapa, mais o índice da célula em um `std::uint32_t`, reduziria o struct para 36 bytes, ao custo de converter na entrada e na saída e de tratar a troca de célula.',
      explanation: 'A resposta forte não é a menor possível: é a que liga cada tipo a uma faixa de valores e a um número — passo, limite ou bytes.',
    },
    {
      id: 'm-endian-order',
      kind: 'order',
      skill: 'trace',
      concepts: ['object-representation'],
      prompt: 'Um `std::uint32_t` vale `0x0A0B0C0D` em uma máquina x86-64. Ordene os bytes como aparecem na memória, do endereço mais baixo para o mais alto.',
      items: ['`0D`', '`0C`', '`0B`', '`0A`'],
      explanation: 'x86-64 é little-endian: o byte menos significativo fica no endereço mais baixo. É a ordem que você vê na janela de memória do debugger — invertida em relação à forma como o número é escrito.',
    },
    {
      id: 'm-two-point-five',
      kind: 'multi',
      skill: 'read',
      concepts: ['type-conversions'],
      prompt: 'Quais destas expressões valem exatamente 2.5?',
      options: [
        { text: '`5 / 2`', why: 'Dois `int`: divisão inteira, resultado 2.' },
        { text: '`5 / 2.0`', correct: true, why: 'Um operando `double` faz o outro ser convertido: 2.5.' },
        { text: '`static_cast<float>(5) / 2`', correct: true, why: 'A conversão acontece **antes** da divisão: 5.0f / 2 = 2.5f.' },
        { text: '`static_cast<float>(5 / 2)`', why: 'A divisão inteira acontece primeiro; o que é convertido é o 2.' },
        { text: '`5.0f / 2`', correct: true, why: 'O literal `float` faz o `int` ser convertido: 2.5f, que é exato em ponto flutuante.' },
      ],
      explanation: 'O tipo de cada operação é decidido pelos operandos daquela operação. Converter o resultado depois não recupera o que a divisão inteira descartou.',
    },
    {
      id: 'm-max-exact-int',
      kind: 'predict',
      skill: 'explain',
      concepts: ['floating-point'],
      prompt: 'Qual é o maior N tal que **todos** os inteiros de 0 a N podem ser guardados exatamente em um `float` de 32 bits?',
      accept: ['16777216', '16 777 216', '16.777.216', '16,777,216', '2^24'],
      placeholder: 'um número',
      explanation: 'Um `float` tem 24 bits de precisão: todos os inteiros até 2^24 = 16 777 216 são exatos. O seguinte, 16 777 217, precisa de 25 bits e é arredondado. É o motivo de não se usar `float` como contador ou identificador.',
    },
    {
      id: 'm-long-save',
      kind: 'choice',
      skill: 'investigate',
      concepts: ['object-representation'],
      prompt: 'Um arquivo de save é gravado copiando para o disco os bytes de um struct que tem um membro `long`. O cliente Windows lê o próprio save sem problemas. O servidor Linux, que roda em x86-64 e foi compilado do mesmo código, lê lixo a partir desse membro. O que você verifica primeiro?',
      options: [
        { text: 'A ordem dos bytes de cada máquina.', why: 'As duas são x86-64, portanto little-endian. Não é a diferença.' },
        { text: '`sizeof(long)` e o `sizeof` do struct em cada plataforma.', correct: true, why: '`long` tem 4 bytes no Windows de 64 bits e 8 no Linux de 64 bits: tudo o que vem depois dele fica deslocado.' },
        { text: 'O modo de arredondamento de ponto flutuante.', why: 'O defeito começa em um membro inteiro e desloca os seguintes; não é uma questão de arredondamento.' },
        { text: 'A ordem em que o linker juntou os object files.', why: 'A ordem de linking não altera o layout de um struct.' },
      ],
      explanation: 'A correção tem duas partes: tipos de largura fixa (`int32` ou `int64`, conforme a faixa) e gravação campo a campo, em vez dos bytes crus do struct.',
    },
    {
      id: 'm-timer-drift',
      kind: 'open',
      skill: 'investigate',
      concepts: ['floating-point'],
      prompt: 'O cronômetro de uma corrida acumula o tempo com `Elapsed += DeltaTime;`, em que `Elapsed` é `float` e `DeltaTime` vale cerca de 1/60 de segundo. Depois de uma hora, ele mostra quase 3 segundos a menos que um relógio de parede. Explique a causa e proponha duas correções, com o custo de cada uma.',
      rubric: [
        'Identifica que cada soma arredonda o resultado para o `float` mais próximo e que o erro de cada soma se acumula.',
        'Relaciona o tamanho do erro com a magnitude de `Elapsed`: quanto maior o acumulado, maior o passo e maior o erro por soma.',
        'Propõe ao menos duas correções válidas (acumular em `double`; contar frames ou ticks inteiros e multiplicar; guardar o instante inicial e subtrair).',
        'Dá o custo ou a limitação de cada correção.',
      ],
      modelAnswer:
        'Um sessenta avos de segundo não é representável exatamente, e — mais importante — cada soma arredonda o total para o `float` mais próximo. Quando `Elapsed` passa de 2048, o passo do `float` é de cerca de 0,00024: perto de 1,5% do incremento. O erro de arredondamento de cada frame tem sempre o mesmo sinal por longos trechos, porque o incremento é sempre o mesmo, e por isso se acumula em vez de se cancelar. Correção 1: acumular em `double`; custa 4 bytes a mais e resolve na prática (o erro em uma hora cai para a ordem de 10^−8 s). Correção 2: guardar o instante de início e calcular `agora − início` quando precisar, sem acumular nada; exige uma fonte de tempo confiável e cuidado com pausas. Correção 3: contar frames em um inteiro e multiplicar pela duração do frame; só serve com passo de tempo fixo.',
      explanation: 'A acumulação transforma um erro minúsculo por operação em um erro visível. O remédio geral é não acumular: derivar o valor de uma contagem exata sempre que possível.',
    },
  ],

  summary: [
    'Um valor em C++ é um **padrão de bits de tamanho fixo**. O tipo, que só existe em tempo de compilação, decide o tamanho, a leitura e as instruções geradas.',
    'O padrão garante **mínimos**, não tamanhos: `long` tem 4 bytes no Windows e 8 no Linux. Onde o tamanho importa, use tipos de largura fixa (`std::int32_t`; na Unreal, `int32`).',
    'Aritmética **sem sinal** dá a volta (definido). Overflow de inteiro **com sinal** é **undefined behavior**: o compilador supõe que nunca acontece.',
    'Operandos menores que `int` são promovidos: `uint8 + uint8` é uma soma de `int`. O valor se perde ao ser **guardado** de volta, em silêncio.',
    'Um `float` tem 24 bits de precisão: cerca de 7 dígitos, inteiros exatos até 16 777 216, e um passo que **dobra** a cada vez que a magnitude dobra. A 100 km da origem, em centímetros, o passo é 1.',
    'Não compare ponto flutuante com `==`: use tolerância, escolhida para a magnitude dos valores.',
    'O tipo de uma expressão vem dos **operandos**. Divisão entre inteiros é inteira; chaves (`int x{valor};`) recusam conversões com perda; `static_cast` marca a perda intencional.',
    'O `sizeof` de um struct inclui **padding**: cada membro começa em um múltiplo do seu alinhamento, e o total é múltiplo do maior. Declare do maior alinhamento para o menor e vigie com `static_assert`.',
    'Na Unreal: `int32` e `float` por padrão, `double` em posições de mundo (`FVector`), tipos de largura explícita em tudo o que é salvo ou replicado. O Blueprint tem Boolean, Byte, Integer, Integer64 e Float — e mostra as conversões como nós.',
  ],

  flashcards: [
    {
      id: 'f-type-decides',
      front: 'O que o tipo de uma variável decide em C++, e quando?',
      back: 'Em tempo de compilação: quantos bytes o valor ocupa, como os bits são interpretados e que instruções de máquina as operações geram. Na memória não fica nenhuma etiqueta de tipo.',
      concepts: ['object-representation'],
    },
    {
      id: 'f-long',
      front: 'Quanto vale `sizeof(long)` em Windows x64 e em Linux x64? O que usar no lugar?',
      back: '4 no Windows, 8 no Linux. Use tipos de largura fixa: `std::int32_t`/`std::int64_t`, ou `int32`/`int64` na Unreal.',
      concepts: ['object-representation'],
    },
    {
      id: 'f-three-rules',
      front: 'Um inteiro “passa do limite”. Quais são as três regras possíveis?',
      back: 'Aritmética sem sinal: dá a volta, módulo 2^N (definido). Aritmética com sinal: undefined behavior. Conversão para um tipo inteiro menor: módulo 2^N (definido desde C++20).',
      concepts: ['integer-representation'],
    },
    {
      id: 'f-promotion',
      front: 'Por que `std::uint8_t r = a + b;` pode dar um valor errado sem overflow?',
      back: 'Os operandos são promovidos para `int` e a soma é correta (por exemplo, 260). O valor se perde na conversão de volta para 8 bits: 260 módulo 256 = 4.',
      concepts: ['integer-representation', 'type-conversions'],
    },
    {
      id: 'f-twos-complement',
      front: 'Em complemento de dois com 8 bits, quanto vale `1111 1111`? E como `uint8`?',
      back: '−1 com sinal (o bit mais alto pesa −128; os outros somam 127). 255 sem sinal. Mesmos bits, leituras diferentes.',
      concepts: ['integer-representation'],
    },
    {
      id: 'f-float-precision',
      front: 'Quantos bits de precisão tem um `float`, e o que isso significa na prática?',
      back: '24 bits: cerca de 7 dígitos decimais. Inteiros exatos até 16 777 216. O passo entre valores vizinhos dobra a cada vez que a magnitude dobra.',
      concepts: ['floating-point'],
    },
    {
      id: 'f-float-far',
      front: 'Qual é o passo de um `float` em 10 000 000 (100 km em centímetros)? Consequência?',
      back: '1. Incrementos menores que 0,5 não alteram o valor; o que se move anda em degraus de 1 cm. Por isso posições de mundo na Unreal 5 são `double`.',
      concepts: ['floating-point'],
    },
    {
      id: 'f-float-compare',
      front: 'Como comparar dois valores de ponto flutuante?',
      back: 'Com tolerância: `std::abs(a - b) <= tolerance` (na Unreal, `FMath::IsNearlyEqual` com tolerância explícita). A tolerância deve ser maior que o passo do tipo na magnitude dos valores.',
      concepts: ['floating-point'],
    },
    {
      id: 'f-braces',
      front: 'Qual a diferença entre `int x = 3.7;` e `int x{3.7};`?',
      back: 'A primeira compila e `x` vale 3 (conversão silenciosa). A segunda é erro de compilação: a inicialização com chaves proíbe conversões de estreitamento.',
      concepts: ['type-conversions'],
    },
    {
      id: 'f-int-division',
      front: 'Quanto vale `50 * (30 / 100)` com inteiros, e por quê?',
      back: '0. `30 / 100` é divisão inteira e vale 0. O tipo de uma expressão vem dos operandos, não de onde o resultado será guardado.',
      concepts: ['type-conversions'],
    },
    {
      id: 'f-layout-rules',
      front: 'Quais são as regras de layout de um struct simples?',
      back: 'Cada membro vai para o próximo offset múltiplo do seu alinhamento; o alinhamento do struct é o maior entre os membros; o tamanho é arredondado para um múltiplo dele; a ordem é a de declaração.',
      concepts: ['alignment-padding'],
    },
    {
      id: 'f-reduce-padding',
      front: 'Como reduzir o padding de um struct sem remover dados, e como vigiar o resultado?',
      back: 'Declare os membros do maior alinhamento para o menor. Vigie com `static_assert(sizeof(T) == N, "…")`.',
      concepts: ['alignment-padding'],
    },
  ],

  glossary: [
    {
      id: 'byte',
      term: 'Byte',
      definition: 'Unidade endereçável de memória. Em todas as plataformas que nos interessam tem 8 bits; `sizeof` mede tamanhos em bytes.',
      usage: 'This struct is 24 bytes, and three of them are padding.',
    },
    {
      id: 'sizeof',
      term: 'sizeof',
      definition: 'Operador de C++ que informa, em tempo de compilação, quantos bytes um tipo ou objeto ocupa — incluindo o padding, no caso de structs.',
      usage: 'What’s the sizeof this struct on console?',
      see: ['byte', 'padding'],
    },
    {
      id: 'fixed-width-integer',
      term: 'Fixed-width integer',
      pt: 'inteiro de largura fixa',
      definition: 'Tipo inteiro com número exato de bits em qualquer plataforma: `std::int32_t`, `std::uint8_t` e semelhantes em `<cstdint>`; `int32`, `uint8` e semelhantes na Unreal.',
      usage: 'Use fixed-width types for anything that gets serialized.',
    },
    {
      id: 'twos-complement',
      term: 'Two’s complement',
      pt: 'complemento de dois',
      definition: 'Representação de inteiros com sinal em que o bit mais alto tem peso negativo (−2^(N−1)). Exigida pelo padrão desde C++20.',
      usage: 'In two’s complement, minus one is all ones.',
    },
    {
      id: 'integer-overflow',
      term: 'Integer overflow',
      pt: 'overflow de inteiro',
      definition: 'Resultado de uma operação aritmética que não cabe no tipo. Em tipos com sinal é undefined behavior; em tipos sem sinal o resultado dá a volta (*wraparound*) e o padrão não chama isso de overflow.',
      usage: 'That multiplication can overflow — do it in 64 bits.',
      aliases: ['overflow', 'wraparound'],
      see: ['undefined-behavior'],
    },
    {
      id: 'undefined-behavior',
      term: 'Undefined behavior',
      pt: 'comportamento indefinido',
      definition: 'Situação para a qual o padrão C++ não impõe nenhuma exigência ao programa. O compilador pode supor que ela nunca ocorre; o resultado pode mudar com a otimização, a plataforma ou a versão do compilador.',
      usage: 'Reading an uninitialized variable is undefined behavior.',
      aliases: ['UB'],
    },
    {
      id: 'ieee-754',
      term: 'IEEE 754',
      definition: 'Norma que define os formatos de ponto flutuante usados por praticamente todo hardware atual: `float` (32 bits: sinal, 8 de expoente, 23 de mantissa) e `double` (64 bits: sinal, 11, 52).',
      usage: 'NaN never compares equal to anything under IEEE 754.',
      see: ['floating-point-precision'],
    },
    {
      id: 'floating-point-precision',
      term: 'Floating-point precision',
      pt: 'precisão de ponto flutuante',
      definition: 'Quantidade fixa de bits significativos de um tipo de ponto flutuante (24 em `float`, 53 em `double`). Por ser relativa, a distância entre valores representáveis cresce com a magnitude.',
      usage: 'We’re losing precision that far from the origin.',
      see: ['ieee-754'],
    },
    {
      id: 'narrowing-conversion',
      term: 'Narrowing conversion',
      pt: 'conversão de estreitamento',
      definition: 'Conversão para um tipo que não representa todos os valores do tipo de origem: ponto flutuante para inteiro, `double` para `float`, inteiro maior para menor. Proibida na inicialização com chaves.',
      usage: 'That’s a narrowing conversion — make the cast explicit.',
      see: ['implicit-conversion', 'list-initialization'],
    },
    {
      id: 'implicit-conversion',
      term: 'Implicit conversion',
      pt: 'conversão implícita',
      definition: 'Conversão de tipo que o compilador aplica sem ser pedida, como a promoção de tipos pequenos para `int` ou a de `int` para `double` em uma operação mista.',
      usage: 'There’s an implicit conversion from signed to unsigned in that comparison.',
      see: ['narrowing-conversion'],
    },
    {
      id: 'list-initialization',
      term: 'List initialization',
      pt: 'inicialização por lista',
      definition: 'Inicialização com chaves (`int x{3};`). Recusa conversões de estreitamento; com chaves vazias, zera o valor.',
      usage: 'Prefer brace initialization here so narrowing is a compile error.',
      aliases: ['brace initialization', 'uniform initialization'],
      see: ['narrowing-conversion'],
    },
    {
      id: 'alignment',
      term: 'Alignment',
      pt: 'alinhamento',
      definition: 'Requisito de um tipo sobre os endereços em que seus objetos podem ficar: múltiplos de um certo número de bytes, obtido com `alignof`.',
      usage: 'A double has 8-byte alignment on x64.',
      see: ['padding'],
    },
    {
      id: 'padding',
      term: 'Padding',
      definition: 'Bytes que o compilador insere em um struct, entre membros ou no fim, para satisfazer os requisitos de alinhamento. Não guardam dado e têm conteúdo indeterminado.',
      usage: 'Reorder the members to get rid of the padding.',
      see: ['alignment', 'sizeof'],
    },
    {
      id: 'endianness',
      term: 'Endianness',
      pt: 'ordem dos bytes',
      definition: 'Ordem em que os bytes de um valor de vários bytes ficam na memória. Em *little-endian* (x86-64), o byte menos significativo fica no endereço mais baixo.',
      usage: 'Watch out for endianness when you read that file on another platform.',
      aliases: ['little-endian', 'big-endian', 'byte order'],
    },
  ],

  references: [
    { title: 'Fundamental types', url: 'https://en.cppreference.com/w/cpp/language/types', source: 'cppreference', note: 'Os mínimos garantidos e a tabela de tamanhos por modelo de dados (LLP64, LP64).' },
    { title: 'Fixed width integer types', url: 'https://en.cppreference.com/w/cpp/types/integer', source: 'cppreference' },
    { title: 'Implicit conversions', url: 'https://en.cppreference.com/w/cpp/language/implicit_conversion', source: 'cppreference', note: 'Promoções inteiras e as regras completas de conversão.' },
    { title: 'List-initialization', url: 'https://en.cppreference.com/w/cpp/language/list_initialization', source: 'cppreference', note: 'A definição exata de narrowing conversion.' },
    { title: 'Undefined behavior', url: 'https://en.cppreference.com/w/cpp/language/ub', source: 'cppreference', note: 'Inclui exemplos de otimizações feitas a partir da suposição de que o UB não ocorre.' },
    { title: 'Object', url: 'https://en.cppreference.com/w/cpp/language/object', source: 'cppreference', note: 'Objeto, representação, alinhamento.' },
    { title: 'alignof operator', url: 'https://en.cppreference.com/w/cpp/language/alignof', source: 'cppreference' },
    { title: 'ES.46: Avoid lossy (narrowing, truncating) arithmetic conversions', url: 'https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines#res-narrowing', source: 'Core Guidelines' },
    { title: 'ES.100–ES.106: Arithmetic', url: 'https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines#res-mix', source: 'Core Guidelines', note: 'Não misturar aritmética com e sem sinal; usar tipos com sinal para contas.' },
    { title: 'P0907R4: Signed Integers are Two’s Complement', url: 'https://www.open-std.org/jtc1/sc22/wg21/docs/papers/2018/p0907r4.html', source: 'ISO C++', note: 'A proposta que levou o C++20 a exigir complemento de dois — mantendo o overflow como UB.' },
    { title: 'What Every Computer Scientist Should Know About Floating-Point Arithmetic', url: 'https://docs.oracle.com/cd/E19957-01/806-3568/ncg_goldberg.html', source: 'Outro', note: 'David Goldberg, 1991. A referência clássica; densa, para consulta.' },
    { title: 'UndefinedBehaviorSanitizer', url: 'https://clang.llvm.org/docs/UndefinedBehaviorSanitizer.html', source: 'Compilador', note: 'Documentação do Clang; o GCC aceita a mesma opção `-fsanitize=undefined`.' },
    { title: 'Epic C++ Coding Standard', url: epicDocs.codingStandard, source: 'Epic', note: 'Seção sobre código portável: tipos de tamanho explícito e quando `int` é aceitável.' },
    { title: 'Large World Coordinates', url: epicDocs.largeWorldCoordinates, source: 'Epic', note: 'A mudança para precisão dupla nos tipos de posição da Unreal 5.' },
    { title: 'Units of Measurement', url: epicDoc('units-of-measurement-in-unreal-engine'), source: 'Epic', note: 'A unidade padrão de distância da engine é o centímetro.' },
    { title: 'Blueprint Variables', url: epicDoc('blueprint-variables-in-unreal-engine'), source: 'Epic', note: 'Os tipos de variável de Blueprint e suas faixas: Byte, Integer, Integer64, Float.' },
    { title: 'FMath::IsNearlyEqual', url: epicDoc('API/Runtime/Core/FMath/IsNearlyEqual'), source: 'Epic', note: 'Referência da API: as sobrecargas para `float` e `double`, com a tolerância como terceiro parâmetro.' },
    { title: 'Compiler Error C2397', url: 'https://learn.microsoft.com/en-us/cpp/error-messages/compiler-errors-1/compiler-error-c2397', source: 'Compilador', note: 'O erro do MSVC para narrowing em inicialização por lista. Os avisos C4244, C4018 e C4305 têm páginas equivalentes no mesmo site.' },
  ],
};
