import type { LabMeta } from '../types';

export const meta: LabMeta = {
  id: 'bit-inspector',
  title: 'Inspetor de bits',
  lessonId: 'cpp-types-memory',
  objective:
    'Ver que um valor é um padrão de bits mais um tipo que diz como lê-lo — e prever o que acontece quando o valor não cabe no tipo, ou quando o número não existe em float.',
  simplification:
    'A memória mostrada é a de um x86-64, que é little-endian; outras arquiteturas podem guardar os bytes na ordem inversa. No limite de `int32`, o laboratório mostra o que a CPU faz com os bits (dá a volta); a linguagem C++ **não** garante esse resultado — é undefined behavior, e o painel avisa. O arredondamento de `float` é o padrão do IEEE 754 (para o mais próximo); NaN aparece com um único padrão de bits, embora existam vários. Tipos de 64 bits e `double` ficaram de fora: as regras são as mesmas, com mais bits.',
  experiments: [
    {
      do: 'Em **uint8**, guarde `250` e aperte **+ 1** dez vezes. Antes de apertar: em que valor o contador vai estar no fim?',
      observe:
        'Em 4, não em 260. Ao passar de 255 o padrão `1111 1111` vira `0000 0000`: aritmética sem sinal é módulo 2^8. O padrão define esse comportamento — por isso o compilador não avisa.',
    },
    {
      do: 'Em **int8**, guarde `-1` e conte os bits ligados. Depois troque para **uint8** sem mexer nos bits. Que número aparece?',
      observe:
        'Todos os oito bits estão ligados, e a leitura sem sinal dá 255. O bit mais alto pesa −128 em `int8` e +128 em `uint8`; os outros sete pesam o mesmo. É por isso que `-1` convertido para um tipo sem sinal vira o maior valor do tipo.',
    },
    {
      do: 'Em **int8**, vá ao **máximo** e aperte **+ 1**. Depois faça o mesmo em **int32**. Os dois avisos são iguais?',
      observe:
        'Não. Em `int8` a conta é feita em `int` (128 cabe) e o que dá a volta é a conversão de volta para 8 bits: definido. Em `int32` não existe tipo maior onde a conta caiba: é overflow de inteiro com sinal, undefined behavior.',
    },
    {
      do: 'Em **float**, guarde `0.1` e leia o campo *valor exato armazenado*. Ele é igual a 0.1?',
      observe:
        'É 0.100000001490116119384765625. Um décimo não tem representação finita em base 2, do mesmo jeito que um terço não tem em base 10. O `float` guarda o vizinho representável mais próximo.',
    },
    {
      do: 'Em **float**, guarde `1`, depois `1 000 000`, depois `16 777 216`, olhando *distância ao próximo float* em cada um. Em seguida digite `16777217`.',
      observe:
        'A distância cresce com a magnitude: cerca de 0,00000012 em 1, 0,0625 em um milhão, 2 em 16 777 216. Por isso 16 777 217 não existe em `float`: é guardado como 16 777 216. Os 24 bits de precisão são sempre os mesmos — o que muda é o quanto cada um vale.',
    },
    {
      do: 'Em **uint32**, digite `0xBF800000`. Leia os quatro bytes do painel de memória e depois o painel *Os mesmos bits, lidos como…*.',
      observe:
        'Na memória aparece `00 00 80 BF` — o byte menos significativo no endereço mais baixo (little-endian). Os mesmos 32 bits são 3 212 836 864 como `uint32`, −1 082 130 432 como `int32` e −1 como `float`.',
    },
  ],
};
