import type { LabMeta } from '../types';

export const meta: LabMeta = {
  id: 'struct-layout',
  title: 'Layout de struct: alinhamento e padding',
  lessonId: 'cpp-types-memory',
  objective:
    'Prever o sizeof de um struct a partir da ordem dos membros, enxergar onde o compilador insere padding e por quê, e medir quanto a ordem de declaração custa quando existem milhares de instâncias.',
  simplification:
    'Os tamanhos e alinhamentos são os de x86-64 (Windows e Linux de 64 bits) para os tipos listados; em outras plataformas alguns mudam. O cálculo cobre apenas structs simples, com membros de dados: herança, funções virtuais, bitfields, `alignas` e `#pragma pack` alteram o layout e não estão modelados. A conta de memória total é só `sizeof` × quantidade: ignora o custo do contêiner e do alocador. “Instâncias por linha de cache” supõe linhas de 64 bytes e um array contíguo.',
  experiments: [
    {
      do: 'Carregue **char · int · char**. Os dados somam 6 bytes. Antes de olhar o mapa: qual é o `sizeof`?',
      observe:
        '12. O `int` precisa começar em um offset múltiplo de 4, então 3 bytes de padding entram depois do primeiro `char`. E o struct inteiro precisa ter tamanho múltiplo de 4, então mais 3 bytes entram no fim.',
    },
    {
      do: 'No mesmo struct, mova `b` (o `int32`) para o topo com **Alt + ↑**. Para quanto vai o `sizeof`? O padding desaparece por completo?',
      observe:
        'Cai para 8. O padding interno some, mas sobram 2 bytes no fim: o tamanho ainda precisa ser múltiplo do alinhamento (4), para que o próximo elemento de um array comece alinhado.',
    },
    {
      do: 'Carregue **Inimigo — como foi escrito** e coloque 100 000 instâncias. Anote o total. Agora clique em **Ordenar por alinhamento**. Quanto de memória você economizou sem remover nenhum dado?',
      observe:
        'De 40 para 24 bytes por instância: 3,81 MiB viram 2,29 MiB. Os 21 bytes de dados são os mesmos; os 19 bytes de padding viraram 3. Em uma linha de cache de 64 bytes passam a caber 2 instâncias inteiras em vez de 1.',
    },
    {
      do: 'Carregue **Projétil**. O membro `position` tem 24 bytes. Em que offset ele começa: 8 ou 24? Por quê?',
      observe:
        'Em 8. O alinhamento de `double[3]` é o do elemento (8), não o tamanho do conjunto (24). Alinhamento e tamanho são propriedades diferentes: o tamanho de um tipo é múltiplo do alinhamento, mas não o contrário.',
    },
    {
      do: 'Em qualquer struct com padding no fim, adicione um membro `bool`. O `sizeof` aumenta?',
      observe:
        'Enquanto houver padding final, não: o novo `bool` ocupa um byte que já estava reservado. Esse é o melhor lugar para flags pequenas — e a razão de a ordem “maiores primeiro” funcionar.',
    },
  ],
};
