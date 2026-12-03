import type { LabMeta } from '../types';

export const meta: LabMeta = {
  id: 'reflection-bridge',
  title: 'Painel de exposição: do header ao editor',
  lessonId: 'ue-blueprint-cpp-bridge',
  objective:
    'Prever, para cada specifier escrito no header, o que muda para cada consumidor dos metadados — painel Details, grafo do Blueprint, serialização e garbage collector — e usar isso para projetar a menor interface que ainda atende o designer.',
  simplification:
    'Isto é um modelo de regras, não o Unreal Header Tool: cobre três propriedades e quatro funções de uma classe fixa. As regras de visibilidade vêm da referência de specifiers da 5.8; os erros marcados como “observado” (`BlueprintReadWrite` em membro `private`, `BlueprintPure` sem saída) e a apresentação de eventos com retorno como função sobrescrevível são comportamentos observados no UHT e no editor — os textos das mensagens reais são outros. Avisos marcados como “projeto” são critérios de engenharia, que a engine não verifica. Ficaram de fora `Transient`, `SaveGame`, replicação, `EditCondition`, structs, delegates, interfaces e o fato de valores iguais ao padrão não serem gravados no asset. Os nós desenhados são esquemas, não capturas do editor.',
  experiments: [
    {
      do: 'Comece em **Nada exposto** e, em `OpenAngle`, ligue apenas **UPROPERTY** (sem nenhum specifier). Antes de olhar: a propriedade aparece no Details? É salva com o asset?',
      observe:
        'Não aparece em painel nenhum e não gera nós — mas passa a ser serializada. Reflexão e exposição são coisas diferentes: `UPROPERTY()` registra o membro; os specifiers decidem quem o vê.',
    },
    {
      do: 'Em `LastOpener`, alterne **UPROPERTY** ligado e desligado e observe a linha “garbage collector”. O que muda no tipo escrito no header?',
      observe:
        'Sem a macro, o ponteiro cru é invisível para a engine: ela não o anula quando o Actor apontado é destruído. Com `UPROPERTY()`, a referência passa a ser conhecida — e continua sem aparecer no editor. É o efeito de `UPROPERTY` que não tem nada a ver com interface.',
    },
    {
      do: 'Em `OpenAngle`, escolha **Edit** e alterne o escopo entre *Anywhere*, *DefaultsOnly* e *InstanceOnly*. Em qual dos dois painéis a propriedade some em cada caso?',
      observe:
        '`DefaultsOnly` mantém o valor igual para todas as portas daquele Blueprint; `InstanceOnly` só permite ajuste porta a porta no level. Os nós do grafo não mudam: o eixo do editor e o eixo do Blueprint são independentes.',
    },
    {
      do: 'Selecione `IsOpen()`, marque-a como **BlueprintCallable** e alterne **const**. Preveja: o nó terá pinos de execução?',
      observe:
        'Com `const`, o nó perde os pinos de execução e vira pure — mesmo sem você escrever `BlueprintPure`. Depois escolha `BlueprintPure` em `Open()`: o modelo recusa, porque um nó pure sem saída não teria como ser conectado.',
    },
    {
      do: 'Carregue **Tudo exposto** e leia os avisos. Depois carregue **Fronteira projetada** e compare o contador de superfície. O que o designer perdeu? O que ele ganhou?',
      observe:
        'Perdeu três nós `Set` que permitiam quebrar o estado da porta; ganhou dois pontos de extensão (`OnOpened` e `CanOpen`) que antes exigiriam pedir código novo. Expor menos não é esconder: é escolher onde o Blueprint entra.',
    },
    {
      do: 'Na fronteira projetada, selecione `CanOpen` e alterne **Blueprint implementa**. Siga o caminho da chamada: onde está o corpo de `ADoor::CanOpen`?',
      observe:
        'Você nunca escreve `ADoor::CanOpen`: o UHT escreve. O que é seu é `CanOpen_Implementation`, usado quando nenhum Blueprint sobrescreve. Troque para `BlueprintImplementableEvent` e veja o padrão em C++ desaparecer.',
    },
  ],
};
