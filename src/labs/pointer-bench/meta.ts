import type { LabMeta } from '../types';

export const meta: LabMeta = {
  id: 'pointer-bench',
  title: 'Bancada de ponteiros e referências',
  lessonId: 'cpp-pointers-references',
  objective:
    'Separar, operação por operação, o que muda o ponteiro do que muda o objeto apontado; ver que uma referência nunca troca de alvo; e observar o que cada forma de passar um argumento copia para o frame da função.',
  simplification:
    'Os endereços são fictícios e pequenos; em um processo real eles têm 64 bits, mudam a cada execução e o compilador pode manter variáveis em registradores, sem endereço algum, enquanto ninguém o pede. A referência aparece como um segundo nome na célula de `a` porque é assim que a linguagem a define; quando precisa de armazenamento, os compiladores a implementam como um endereço escondido. Operações com comportamento indefinido são apenas reportadas: o laboratório não tenta adivinhar o que um programa real faria. No modo de chamada, a convenção de chamada real de x86-64 pode passar structs pequenos e endereços em registradores em vez de copiá-los para a memória do frame — o que muda é onde os bytes ficam, não quantos objetos existem. A mensagem de erro de compilação é modelada na do GCC e a de execução na do depurador do Visual Studio.',
  experiments: [
    {
      do: 'Na **Bancada**, aplique `p = &a;` e depois `p = &b;`. Antes de olhar: quantas variáveis `int` mudaram de valor?',
      observe:
        'Nenhuma. Reapontar altera apenas os 8 bytes do próprio `p`, que passam de `0x1000` para `0x1004`. Só `*p = 42;` escreve em um `int` — e escreve em quem `p` aponta naquele momento.',
    },
    {
      do: 'Reinicie. Aplique `r = b;` e depois `b += 1;`. Preveja os valores finais de `a` e de `b`.',
      observe:
        '`a` vale 20 e `b` vale 21. `r = b` não fez `r` “apontar para b”: copiou o valor de `b` para `a`, de quem `r` é outro nome. Não existe sintaxe para trocar o alvo de uma referência.',
    },
    {
      do: 'Abra o bloco, aplique `p = &temp;` e feche o bloco. O que mudou em `p`? Agora tente `*p = 42;`.',
      observe:
        'Nada mudou em `p`: ele guarda o mesmo endereço de antes, mas o objeto morreu. O estado é indistinguível de um ponteiro válido para qualquer teste que o código possa fazer. Usá-lo é comportamento indefinido.',
    },
    {
      do: 'Continuando do experimento anterior, reabra o bloco **sem** reapontar `p`. O status de `p` volta a ser válido?',
      observe:
        'Não. O novo `temp` ocupa o mesmo endereço, então o programa provavelmente “funcionaria” — lendo e escrevendo um objeto que não é o que `p` conheceu. É por isso que dangling pointers passam em testes e falham em produção.',
    },
    {
      do: 'No modo **Chamada de função**, percorra os quatro modos de passagem. Para cada um, preveja antes: quantos bytes são copiados para o frame, e quanto vale `hero.health` depois?',
      observe:
        'Valor: 16 bytes, 100 (a função alterou a cópia). Referência: 8 bytes, 90. Ponteiro: 8 bytes, 90 — e, com `nullptr`, compila e falha na primeira desreferência. Const referência: a escrita nem compila.',
    },
  ],
};
