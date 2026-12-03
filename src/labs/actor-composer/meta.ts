import type { LabMeta } from '../types';

export const meta: LabMeta = {
  id: 'actor-composer',
  title: 'Compositor de Actor',
  lessonId: 'ue-actors-components',
  objective:
    'Montar um Actor a partir de componentes e ver três coisas ao mesmo tempo: a árvore de attachment, o transform de mundo que resulta de cada transform relativo, e o construtor C++ que cria exatamente essa estrutura.',
  simplification:
    'A vista é 2D, de cima: só localização em X/Y, rotação em yaw e escala uniforme. Na engine o transform é 3D (`FTransform`: translação, rotação como quaternion e escala por eixo), mas a regra de composição é a mesma. Os componentes são desenhados como símbolos — não há mesh, luz nem colisão reais. O código gerado usa apenas chamadas reais da API (`CreateDefaultSubobject`, `SetRootComponent`, `SetupAttachment`, `SetRelativeLocation`…), mas omite o que um Actor real ainda precisaria: atribuir um asset de mesh, configurar colisão e o resto da classe. `UHealthComponent` representa um componente de lógica escrito por você; não existe na engine.',
  experiments: [
    {
      do: 'Na **Tocha**, selecione `Root` e mude o yaw para 90°. Antes: o que acontece com o transform **relativo** de `Flame`? E com o de **mundo**?',
      observe:
        'O relativo de `Flame` não muda — continua `(50, 0)` em relação a `Arm`. O de mundo muda: a posição gira em torno da raiz e o yaw de mundo soma 90°. Você alterou um número e a engine recalculou a subárvore inteira.',
    },
    {
      do: 'No **Baú**, selecione `Health` e tente anexá-lo a `Body`. Depois olhe o construtor gerado: que linha os outros componentes têm e `Health` não?',
      observe:
        '`Health` deriva de `UActorComponent`: não tem transform, então não participa da hierarquia. No código ele é criado com `CreateDefaultSubobject` e mais nada — sem `SetupAttachment`. Ele pertence ao Actor, mas não está “em lugar nenhum”.',
    },
    {
      do: 'Na **Sentinela**, selecione `Root` e mude a escala para 2. Preveja a distância de mundo entre `Turret` e `Muzzle`, cujo deslocamento relativo é de 55 unidades.',
      observe:
        'A distância de mundo dobra: a escala do pai multiplica o deslocamento relativo dos filhos antes da rotação. A escala de mundo de todos os descendentes também dobra — inclusive a esfera de detecção, o que em um jogo mudaria o alcance do inimigo.',
    },
    {
      do: 'Na **Tocha**, reanexe `Flame` de `Arm` para `Root` com **manter relativo**. Desfaça (reinicie) e repita com **manter posição de mundo**. O que muda no código gerado em cada caso?',
      observe:
        'Mantendo o relativo, `Flame` salta: os mesmos números `(50, 0)` agora são interpretados no espaço de `Root`. Mantendo o mundo, o laboratório recalcula um novo relativo para que nada se mova — e é esse novo valor que aparece em `SetRelativeLocation`. São as duas regras de attachment da engine.',
    },
    {
      do: 'Na **Sentinela**, torne `Turret` a raiz. O que acontece com a ordem das linhas do construtor — e por quê?',
      observe:
        '`Turret` passa a ser criado primeiro e recebe `SetRootComponent`; `Root` vira filho dele. O construtor sempre cria um pai antes de anexar filhos a ele. Repare também no efeito de design: agora girar a torre gira a base e a esfera de detecção — provavelmente não é o que você quer.',
    },
  ],
};
