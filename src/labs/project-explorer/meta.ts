import type { LabMeta } from '../types';

export const meta: LabMeta = {
  id: 'project-explorer',
  title: 'Explorador de projeto',
  lessonId: 'ue-project-anatomy',
  objective:
    'Separar, em um projeto Unreal, o que é fonte do que é derivado — e prever quais etapas do build cada tipo de mudança aciona, e em qual delas um erro apareceria.',
  simplification:
    'A árvore é um projeto C++ mínimo: um projeto real tem centenas de arquivos, e o conteúdo de `Intermediate/Build` (representado por `…`) varia conforme plataforma, configuração e versão da engine. O módulo segue o layout `Public/` e `Private/` da documentação de módulos; o template de projeto da sua versão pode criar os primeiros arquivos em outra disposição. Nada aqui é executado: os desfechos dos cenários são o comportamento esperado, descrito a partir da documentação e do modelo de build da aula anterior — o texto exato das mensagens e dos diálogos do editor varia. O que versionar segue a prática mais comum; estúdios têm políticas próprias para binários e para o cache de dados derivados.',
  experiments: [
    {
      do: 'Em **Explorar**, percorra só o primeiro nível (setas para cima e para baixo). Antes de abrir o painel de cada item, responda: *se eu apagar isto, perco trabalho?* Quantos dos doze itens você pode apagar sem perder nada?',
      observe:
        'Seis: `Binaries/`, `Intermediate/`, `DerivedDataCache/`, `Saved/`, `MyGame.sln` e `.vs/`. Todos são reconstruídos por alguma ferramenta a partir dos outros seis. Repare no custo de cada um: apagar `Intermediate/` custa um build completo; apagar `DerivedDataCache/` custa tempo de carga; apagar `Saved/` custa seus logs e autosaves.',
    },
    {
      do: 'Abra `Intermediate/` e `Source/MyGame/Public/`. `Enemy.h` e `Enemy.generated.h` são ambos headers C++. Qual é a diferença entre eles que decide onde cada um mora?',
      observe:
        'Quem escreve. `Enemy.h` é escrito por você; `Enemy.generated.h` é escrito pelo UHT *a partir de* `Enemy.h`, a cada build. Editar o gerado à mão é inútil: a próxima execução do UHT o sobrescreve.',
    },
    {
      do: 'Em **O que versionar?**, classifique os doze itens e confira. Antes: `MyGame.sln` parece o arquivo principal do projeto para quem vem do Visual Studio. Ele vai para o repositório?',
      observe:
        'Não. A solução é gerada pelo UBT a partir dos `.Build.cs` e `.Target.cs`: é uma visão do projeto para a IDE. A definição do projeto é o `.uproject`, e o build nem sequer consulta a solução.',
    },
    {
      do: 'Em **E se…?**, resolva *Removi um módulo do .Build.cs* e, em seguida, *O header chega, a biblioteca não*. A dependência que falta é a mesma nos dois. Por que o erro muda de etapa?',
      observe:
        'No primeiro, o diretório `Public` do outro módulo sai dos caminhos de include: o pré-processador não acha o arquivo (`C1083`) e o linker nem roda. No segundo, o header chega por outro caminho, a compilação passa e sobra uma referência que ninguém resolve (`LNK2019`). O `.Build.cs` controla as duas coisas: o que o compilador enxerga e o que o linker recebe.',
    },
    {
      do: 'Compare *Mudei só o corpo de uma função* com *Acrescentei um membro a uma classe refletida*. Antes de marcar as etapas: em qual dos dois o UHT tem trabalho, e por quê?',
      observe:
        'Só no segundo. O UHT lê headers; uma mudança dentro de um `.cpp` não altera nada que ele produza. Mudar o header, além disso, invalida todas as translation units que o incluem — a mesma regra da aula anterior, agora com uma etapa a mais na frente.',
    },
    {
      do: 'Resolva *Troquei Development por Shipping* e depois *Editei um .ini à mão*. Qual das duas mudanças não passa por nenhuma etapa de build?',
      observe:
        'A do `.ini`. Configuração é dado lido em tempo de execução. Já trocar de configuração de build é o oposto: mesmo sem tocar em uma linha de código, tudo é compilado de novo com outras opções e outras macros, para outra pasta de intermediários.',
    },
  ],
};
