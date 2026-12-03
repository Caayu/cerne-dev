import type { LabMeta } from '../types';

export const meta: LabMeta = {
  id: 'actor-lifecycle',
  title: 'Ciclo de vida de um Actor',
  lessonId: 'ue-actors-components',
  objective:
    'Percorrer, passo a passo, as chamadas que a engine faz em um Actor — do construtor do CDO à liberação da memória — e, em cada uma, responder: o que já existe, o que é seguro fazer aqui e qual é o erro típico deste ponto.',
  simplification:
    'A ordem das chamadas segue a página Actor Lifecycle da documentação da Unreal Engine 5.8, mas o laboratório mostra só os ganchos que importam para gameplay. Ficam de fora o registro dos componentes no World (criação do estado de renderização e de física), replicação de rede, o caminho exato do Play in Editor (`PostDuplicate`) e várias chamadas internas. Os oito "fatos" do painel de estado são um resumo didático, não campos reais de `AActor`. O garbage collector aparece como dois passos; na engine ele roda em ciclos, em momentos que você não controla, e os detalhes mudam entre versões.',
  experiments: [
    {
      do: 'Em **Colocado no nível**, antes de avançar: quantas vezes o construtor `ATorch::ATorch()` roda até o primeiro `Tick`, e para quais objetos?',
      observe:
        'Duas: uma para o CDO, quando o módulo é carregado, e uma para a instância do nível. No primeiro passo o painel mostra que não existe instância nem jogo — é por isso que código de gameplay no construtor quebra antes mesmo de você apertar Play.',
    },
    {
      do: 'Ainda em **Colocado no nível**: em qual passo um valor que você editou no painel Details da instância passa a estar disponível? Avance observando o fato "Valores por instância aplicados".',
      observe:
        'Só depois do construtor, em `PostLoad`. No construtor, a propriedade ainda tem o default da classe. Ler valores finais é seguro a partir de `PostInitializeComponents` e, para gameplay, em `BeginPlay`.',
    },
    {
      do: 'Em **SpawnActor em runtime**, preveja: quando `SpawnActor` retorna para o seu código, o `BeginPlay` do novo Actor já rodou?',
      observe:
        'Já. Todos os passos entre a chamada e o `BeginPlay` acontecem dentro de `SpawnActor`. Se você atribuir uma propriedade ao Actor na linha seguinte, `BeginPlay` não a verá — para isso existe `SpawnActorDeferred` seguido de `FinishSpawning`.',
    },
    {
      do: 'Em **Destroy() em jogo**, pare no passo `IsValid(Torch) == false`. A memória foi liberada? Um `if (Torch)` em outro objeto passaria?',
      observe:
        'A memória ainda está alocada e o ponteiro não é nulo, então `if (Torch)` passa — e o código segue usando um Actor que já saiu do jogo. O teste correto é `IsValid(Torch)`. A liberação só acontece em `FinishDestroy`, em um ciclo posterior do garbage collector.',
    },
    {
      do: 'Compare **Destroy() em jogo** com **Fim do jogo**: qual chamada aparece nos dois cenários, e o que muda nela?',
      observe:
        '`EndPlay`. É o único ponto comum a todos os caminhos de saída; só o `EEndPlayReason` muda. Por isso a limpeza de gameplay mora em `EndPlay`, e não em uma função de morte nem no destrutor.',
    },
  ],
};
