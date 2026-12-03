/**
 * Modelo de um projeto Unreal C++ típico, para o laboratório "Explorador de projeto".
 *
 * Lógica pura (sem React): a árvore de arquivos com a procedência de cada item,
 * a navegação por teclado, a correção do exercício de controle de versão e a
 * correção dos cenários "E se…?".
 *
 * Fontes das afirmações: páginas "Unreal Engine Directory Structure",
 * "Unreal Engine Modules", "Build Configurations Reference" e "Using Live
 * Coding" da documentação da Epic (5.8). O que vem de prática consolidada, e
 * não da documentação, está dito no texto de cada item.
 */

/** source: escrito por pessoas, é a verdade do projeto. derived: produzido por ferramenta a partir da fonte. local: estado da sua máquina/sessão. */
export type Nature = 'source' | 'derived' | 'local';

export interface ProjectNode {
  /** Caminho relativo à raiz do projeto; único. */
  id: string;
  name: string;
  kind: 'dir' | 'file';
  nature: Nature;
  /** O que é. */
  role: string;
  /** Quem cria ou modifica. */
  writtenBy: string;
  /** Quem consome. */
  readBy: string;
  /** Vai para o controle de versão? */
  versioned: boolean;
  /** Ressalva sobre a regra de versionamento, quando existe. */
  vcsNote?: string;
  /** Pode ser apagado sem perder trabalho? */
  deletable: boolean;
  /** O que acontece se for apagado — e o que o recria. */
  ifDeleted: string;
  children?: ProjectNode[];
}

type Seed = Omit<ProjectNode, 'id' | 'children' | 'nature' | 'versioned' | 'deletable' | 'kind'> &
  Partial<Pick<ProjectNode, 'nature' | 'versioned' | 'deletable'>> & { children?: Seed[] };

/** Filhos herdam natureza, versionamento e "pode apagar" do pai quando não declaram os seus. */
function build(seeds: Seed[], parent?: ProjectNode): ProjectNode[] {
  return seeds.map((seed) => {
    const isDir = seed.name.endsWith('/');
    const node: ProjectNode = {
      id: `${parent ? parent.id : ''}${seed.name}`,
      name: seed.name,
      kind: isDir ? 'dir' : 'file',
      nature: seed.nature ?? parent?.nature ?? 'source',
      role: seed.role,
      writtenBy: seed.writtenBy,
      readBy: seed.readBy,
      versioned: seed.versioned ?? parent?.versioned ?? true,
      vcsNote: seed.vcsNote,
      deletable: seed.deletable ?? parent?.deletable ?? false,
      ifDeleted: seed.ifDeleted,
    };
    if (seed.children) node.children = build(seed.children, node);
    return node;
  });
}

const LOST = 'Trabalho perdido: só o controle de versão (ou um backup) o recupera.';

export const project: ProjectNode[] = build([
  {
    name: 'MyGame.uproject',
    role: 'Descritor do projeto, em JSON: versão da engine associada, módulos C++ do projeto e plugins habilitados. É o arquivo que o editor e o UBT abrem primeiro.',
    writtenBy: 'Você e o editor (ao habilitar plugins ou criar módulos).',
    readBy: 'Editor, Unreal Build Tool e o launcher.',
    ifDeleted: `O projeto deixa de existir para a engine. ${LOST}`,
  },
  {
    name: 'Source/',
    role: 'Todo o código C++ do projeto: um arquivo .Target.cs por target e um diretório por módulo.',
    writtenBy: 'Você.',
    readBy: 'UBT, UHT e o compilador.',
    ifDeleted: LOST,
    children: [
      {
        name: 'MyGame.Target.cs',
        role: 'Regras do target Game (o jogo executável, que precisa de conteúdo cooked). Arquivo C#: uma classe derivada de TargetRules.',
        writtenBy: 'O template do projeto; você, raramente.',
        readBy: 'UBT.',
        ifDeleted: `O target Game deixa de existir. ${LOST}`,
      },
      {
        name: 'MyGameEditor.Target.cs',
        role: 'Regras do target Editor: o seu código compilado como extensão do Unreal Editor. É o que você compila no dia a dia.',
        writtenBy: 'O template do projeto; você, raramente.',
        readBy: 'UBT.',
        ifDeleted: `O projeto não pode mais ser compilado para o editor. ${LOST}`,
      },
      {
        name: 'MyGame/',
        role: 'O módulo MyGame: a unidade de compilação e linking. Tudo aqui dentro vira uma biblioteca.',
        writtenBy: 'Você.',
        readBy: 'UBT, UHT e o compilador.',
        ifDeleted: LOST,
        children: [
          {
            name: 'MyGame.Build.cs',
            role: 'Regras do módulo, em C#: de quais outros módulos ele depende (e se a dependência é pública ou privada).',
            writtenBy: 'Você, sempre que o módulo passa a usar outro módulo.',
            readBy: 'UBT — decide diretórios de include e o que entregar ao linker.',
            ifDeleted: `O diretório deixa de ser um módulo. ${LOST}`,
          },
          {
            name: 'Public/',
            role: 'Headers que OUTROS módulos podem incluir. É a interface do módulo.',
            writtenBy: 'Você.',
            readBy: 'O compilador, ao compilar este módulo e os que dependem dele.',
            ifDeleted: LOST,
            children: [
              {
                name: 'Enemy.h',
                role: 'Header público de uma classe do jogo. Por conter macros de reflexão, também é lido pelo UHT.',
                writtenBy: 'Você.',
                readBy: 'UHT (gera Enemy.generated.h), pré-processador e compilador.',
                ifDeleted: LOST,
              },
            ],
          },
          {
            name: 'Private/',
            role: 'Arquivos .cpp e headers internos. Nada aqui é visível para outros módulos.',
            writtenBy: 'Você.',
            readBy: 'O compilador, apenas ao compilar este módulo.',
            ifDeleted: LOST,
            children: [
              {
                name: 'Enemy.cpp',
                role: 'Definições das funções declaradas em Enemy.h. Uma translation unit.',
                writtenBy: 'Você.',
                readBy: 'Pré-processador e compilador.',
                ifDeleted: LOST,
              },
              {
                name: 'MyGameModule.cpp',
                role: 'Implementação do módulo: contém a macro que registra o módulo na engine. Sem ela, a biblioteca não é reconhecida como módulo.',
                writtenBy: 'O template do projeto.',
                readBy: 'Compilador; a engine usa o registro ao carregar o módulo.',
                ifDeleted: `O módulo deixa de ser carregável. ${LOST}`,
              },
            ],
          },
        ],
      },
    ],
  },
  {
    name: 'Config/',
    role: 'Configurações padrão do projeto, em arquivos .ini. Sobrepõem os valores de Engine/Config.',
    writtenBy: 'Você e o editor (janela Project Settings).',
    readBy: 'A engine, em tempo de execução.',
    ifDeleted: `O projeto volta às configurações padrão da engine. ${LOST}`,
    children: [
      {
        name: 'DefaultEngine.ini',
        role: 'Configurações de engine do projeto: mapa inicial, renderer, física, e assim por diante.',
        writtenBy: 'Editor (Project Settings) e você.',
        readBy: 'A engine, ao iniciar.',
        ifDeleted: LOST,
      },
      {
        name: 'DefaultGame.ini',
        role: 'Configurações do jogo: nome do projeto, opções de empacotamento e valores dos seus próprios sistemas.',
        writtenBy: 'Editor (Project Settings) e você.',
        readBy: 'A engine, ao iniciar.',
        ifDeleted: LOST,
      },
    ],
  },
  {
    name: 'Content/',
    role: 'Assets do jogo: mapas, Blueprints, materiais, meshes, sons. Arquivos binários produzidos pelo editor.',
    writtenBy: 'O editor — designers, artistas e você.',
    readBy: 'O editor e o jogo.',
    vcsNote: 'São binários grandes que não fazem merge: times usam trava de arquivo (Perforce) ou Git LFS.',
    ifDeleted: LOST,
    children: [
      {
        name: 'Maps/Arena.umap',
        role: 'Um Level: os Actors colocados no mundo e suas propriedades.',
        writtenBy: 'Editor.',
        readBy: 'Editor e jogo.',
        ifDeleted: LOST,
      },
      {
        name: 'Blueprints/BP_Enemy.uasset',
        role: 'Um Blueprint derivado da classe C++ AEnemy. Guarda o grafo, o bytecode compilado e os valores configurados.',
        writtenBy: 'Editor.',
        readBy: 'Editor e jogo. Referencia a classe C++ pelo nome registrado na reflexão.',
        ifDeleted: LOST,
      },
    ],
  },
  {
    name: 'Plugins/',
    role: 'Plugins do projeto: cada um é um mini-projeto com descritor .uplugin e seus próprios Source/, Content/ e Config/.',
    writtenBy: 'Você ou terceiros.',
    readBy: 'UBT e editor.',
    vcsNote: 'O código-fonte do plugin é versionado; as pastas Binaries/ e Intermediate/ de dentro dele seguem a mesma regra das do projeto.',
    ifDeleted: LOST,
    children: [
      {
        name: 'MyInventory/',
        role: 'Um plugin com um módulo C++ reutilizável.',
        writtenBy: 'Você.',
        readBy: 'UBT e editor.',
        ifDeleted: LOST,
        children: [
          {
            name: 'MyInventory.uplugin',
            role: 'Descritor do plugin (JSON): os módulos que ele contém e de que plugins depende.',
            writtenBy: 'Você.',
            readBy: 'UBT e editor.',
            ifDeleted: `O plugin deixa de ser reconhecido. ${LOST}`,
          },
          {
            name: 'Source/MyInventory/MyInventory.Build.cs',
            role: 'Regras do módulo MyInventory. Para MyGame usar este módulo, o nome dele precisa aparecer no MyGame.Build.cs.',
            writtenBy: 'Você.',
            readBy: 'UBT.',
            ifDeleted: LOST,
          },
        ],
      },
    ],
  },
  {
    name: 'Binaries/',
    nature: 'derived',
    versioned: false,
    deletable: true,
    role: 'Executáveis e bibliotecas produzidos pela compilação.',
    writtenBy: 'O linker, chamado pelo UBT.',
    readBy: 'O editor, que carrega as DLLs dos seus módulos; e o sistema operacional.',
    vcsNote: 'Alguns estúdios distribuem binários pré-compilados do editor a quem não compila (artistas, designers), mas por um canal próprio — não como parte do código-fonte.',
    ifDeleted: 'Ao abrir o projeto, o editor avisa que os módulos estão ausentes e oferece recompilá-los. Custa um build; nada se perde.',
    children: [
      {
        name: 'Win64/UnrealEditor-MyGame.dll',
        role: 'O módulo MyGame compilado e linkado como biblioteca dinâmica, para ser carregado pelo editor.',
        writtenBy: 'Linker.',
        readBy: 'Unreal Editor.',
        ifDeleted: 'Recriado pelo próximo build do target Editor.',
      },
      {
        name: 'Win64/UnrealEditor-MyGame.pdb',
        role: 'Símbolos de depuração da DLL: o mapa entre código de máquina e linhas do seu código. É o que o debugger usa.',
        writtenBy: 'Linker.',
        readBy: 'Debugger e ferramentas de diagnóstico de crashes.',
        ifDeleted: 'Recriado pelo próximo build. Sem ele, o debugger não mostra linhas nem variáveis.',
      },
    ],
  },
  {
    name: 'Intermediate/',
    nature: 'derived',
    versioned: false,
    deletable: true,
    role: 'Arquivos temporários gerados durante o build. A documentação é direta: podem ser apagados e reconstruídos.',
    writtenBy: 'UBT, UHT e o compilador.',
    readBy: 'As mesmas ferramentas, no build seguinte, e a IDE.',
    ifDeleted: 'O próximo build é completo: o UHT regenera o código, todas as translation units são recompiladas e os arquivos de projeto da IDE precisam ser gerados de novo.',
    children: [
      {
        name: 'Build/…/Enemy.generated.h',
        role: 'Código C++ gerado pelo UHT a partir das macros de reflexão de Enemy.h. É o arquivo que Enemy.h inclui por último.',
        writtenBy: 'Unreal Header Tool.',
        readBy: 'Pré-processador, ao expandir Enemy.h.',
        ifDeleted: 'Regenerado pelo UHT no próximo build. (A estrutura interna de Intermediate/Build varia entre versões da engine.)',
      },
      {
        name: 'Build/…/Enemy.cpp.obj',
        role: 'Object file de uma translation unit: código de máquina e tabela de símbolos.',
        writtenBy: 'Compilador.',
        readBy: 'Linker.',
        ifDeleted: 'A translation unit é recompilada no próximo build.',
      },
      {
        name: 'ProjectFiles/MyGame.vcxproj',
        role: 'Arquivo de projeto do Visual Studio, gerado pelo UBT a partir dos .Build.cs e .Target.cs. Serve à IDE, não ao build.',
        writtenBy: 'UBT, ao gerar os arquivos de projeto.',
        readBy: 'Visual Studio (navegação, IntelliSense, botão de build).',
        ifDeleted: 'Gere os arquivos de projeto de novo. O build em si não depende deles.',
      },
    ],
  },
  {
    name: 'DerivedDataCache/',
    nature: 'derived',
    versioned: false,
    deletable: true,
    role: 'Cache de dados derivados dos assets: versões já processadas para a sua plataforma (shaders compilados, texturas comprimidas…).',
    writtenBy: 'O editor, ao carregar conteúdo.',
    readBy: 'O editor.',
    vcsNote: 'Times costumam compartilhar um cache de dados derivados em rede, configurado à parte — nunca pelo repositório de código.',
    ifDeleted: 'Nada se perde, mas o editor reprocessa os assets ao carregá-los: a documentação avisa que a falta do cache aumenta muito os tempos de carga.',
  },
  {
    name: 'Saved/',
    nature: 'local',
    versioned: false,
    deletable: true,
    role: 'Estado da sua máquina: autosaves, logs e as configurações .ini locais que o editor grava. A documentação diz que pode ser apagada e reconstruída.',
    writtenBy: 'O editor e o jogo, enquanto rodam.',
    readBy: 'O editor; e você, quando investiga um problema.',
    ifDeleted: 'Você perde logs, autosaves e preferências locais do editor para este projeto. O projeto em si fica intacto.',
    children: [
      {
        name: 'Logs/MyGame.log',
        role: 'O log da última sessão do editor. Primeira parada ao investigar um crash ou um comportamento estranho.',
        writtenBy: 'Editor.',
        readBy: 'Você.',
        ifDeleted: 'Recriado na próxima execução.',
      },
      {
        name: 'Config/',
        role: 'Configurações locais geradas: a camada mais específica da hierarquia de .ini, que vale só para a sua máquina.',
        writtenBy: 'Editor.',
        readBy: 'Editor.',
        ifDeleted: 'Recriada. Preferências locais voltam ao padrão.',
      },
      {
        name: 'Autosaves/',
        role: 'Cópias automáticas dos assets que você estava editando.',
        writtenBy: 'Editor.',
        readBy: 'Editor, para recuperação após um crash.',
        ifDeleted: 'Você perde a rede de segurança de trabalho não salvo.',
      },
    ],
  },
  {
    name: 'MyGame.sln',
    nature: 'derived',
    versioned: false,
    deletable: true,
    role: 'Arquivo de solução do Visual Studio. Gerado pelo UBT: é uma VISÃO do projeto para a IDE, não a definição dele.',
    writtenBy: 'UBT, ao gerar os arquivos de projeto.',
    readBy: 'Visual Studio.',
    ifDeleted: 'Gere os arquivos de projeto de novo (menu de contexto do .uproject ou pela própria engine).',
  },
  {
    name: '.vs/',
    nature: 'local',
    versioned: false,
    deletable: true,
    role: 'Cache e estado local do Visual Studio (banco do IntelliSense, janelas abertas).',
    writtenBy: 'Visual Studio.',
    readBy: 'Visual Studio.',
    ifDeleted: 'A IDE reconstrói o índice ao abrir a solução.',
  },
  {
    name: '.gitignore',
    role: 'A lista do que NÃO entra no repositório. Em um projeto Unreal, é ela que codifica a distinção entre fonte e derivado.',
    writtenBy: 'Você.',
    readBy: 'Git.',
    ifDeleted: 'O próximo commit descuidado leva gigabytes de arquivos derivados para o repositório.',
  },
]);

export function flatten(nodes: ProjectNode[] = project): ProjectNode[] {
  return nodes.flatMap((n) => [n, ...flatten(n.children ?? [])]);
}

const byId = new Map(flatten().map((n) => [n.id, n]));

export function findNode(id: string): ProjectNode | undefined {
  return byId.get(id);
}

/* ------------------------------------------------------------------ */
/* Navegação da árvore por teclado                                     */
/* ------------------------------------------------------------------ */

export interface Row {
  node: ProjectNode;
  depth: number;
  parentId?: string;
}

/** Linhas visíveis, em ordem, dado o conjunto de diretórios expandidos. */
export function visibleRows(expanded: ReadonlySet<string>, nodes: ProjectNode[] = project, depth = 0, parentId?: string): Row[] {
  return nodes.flatMap((node) => {
    const row: Row = { node, depth, parentId };
    if (node.children && expanded.has(node.id)) return [row, ...visibleRows(expanded, node.children, depth + 1, node.id)];
    return [row];
  });
}

/** Diretórios que precisam estar expandidos para um item ficar visível, do mais externo ao mais interno. */
export function ancestorsOf(id: string): string[] {
  const rows = visibleRows(new Set(flatten().map((n) => n.id)));
  const parent = new Map(rows.map((r) => [r.node.id, r.parentId]));
  const chain: string[] = [];
  for (let p = parent.get(id); p; p = parent.get(p)) chain.unshift(p);
  return chain;
}

export type NavKey = 'ArrowDown' | 'ArrowUp' | 'ArrowRight' | 'ArrowLeft' | 'Home' | 'End';

/** Semântica padrão de um tree view (WAI-ARIA): setas verticais movem, horizontais expandem/recolhem ou sobem/descem um nível. */
export function navigate(expanded: ReadonlySet<string>, focusId: string, key: NavKey): { focusId: string; expanded: Set<string> } {
  const next = new Set(expanded);
  const rows = visibleRows(expanded);
  const index = rows.findIndex((r) => r.node.id === focusId);
  if (index === -1) return { focusId: rows[0]?.node.id ?? focusId, expanded: next };
  const row = rows[index];
  const hasChildren = Boolean(row.node.children?.length);
  switch (key) {
    case 'ArrowDown':
      return { focusId: rows[Math.min(rows.length - 1, index + 1)].node.id, expanded: next };
    case 'ArrowUp':
      return { focusId: rows[Math.max(0, index - 1)].node.id, expanded: next };
    case 'Home':
      return { focusId: rows[0].node.id, expanded: next };
    case 'End':
      return { focusId: rows[rows.length - 1].node.id, expanded: next };
    case 'ArrowRight':
      if (!hasChildren) return { focusId, expanded: next };
      if (!expanded.has(focusId)) {
        next.add(focusId);
        return { focusId, expanded: next };
      }
      return { focusId: row.node.children![0].id, expanded: next };
    case 'ArrowLeft':
      if (hasChildren && expanded.has(focusId)) {
        next.delete(focusId);
        return { focusId, expanded: next };
      }
      return { focusId: row.parentId ?? focusId, expanded: next };
  }
}

/* ------------------------------------------------------------------ */
/* Modo "O que versionar?"                                             */
/* ------------------------------------------------------------------ */

/** Itens de primeiro nível que o aluno classifica. */
export const vcsItems: string[] = [
  'MyGame.uproject',
  'Source/',
  'Config/',
  'Content/',
  'Plugins/',
  'Binaries/',
  'Intermediate/',
  'DerivedDataCache/',
  'Saved/',
  'MyGame.sln',
  '.vs/',
  '.gitignore',
];

export interface VcsFeedback {
  id: string;
  correct: boolean;
  expected: boolean;
  reason: string;
}

function vcsReason(node: ProjectNode): string {
  if (node.versioned) {
    return `Fonte: ${node.writtenBy.replace(/\.$/, '')} — nenhuma ferramenta consegue recriá-lo.${node.vcsNote ? ` ${node.vcsNote}` : ''}`;
  }
  const why = node.nature === 'local' ? 'Estado local da sua máquina' : 'Derivado: é reconstruído a partir da fonte';
  return `${why}. ${node.ifDeleted}${node.vcsNote ? ` ${node.vcsNote}` : ''}`;
}

/** `answers[id] === true` significa "versionar". Itens sem resposta contam como erro. */
export function gradeVcs(answers: Readonly<Record<string, boolean | undefined>>): { feedback: VcsFeedback[]; score: number; total: number } {
  const feedback = vcsItems.map((id) => {
    const node = findNode(id)!;
    return { id, correct: answers[id] === node.versioned, expected: node.versioned, reason: vcsReason(node) };
  });
  return { feedback, score: feedback.filter((f) => f.correct).length, total: feedback.length };
}

/* ------------------------------------------------------------------ */
/* Modo "E se…?"                                                       */
/* ------------------------------------------------------------------ */

export type Stage = 'projectfiles' | 'uht' | 'compile' | 'link' | 'restart';

export const stageLabels: Record<Stage, string> = {
  projectfiles: 'Gerar de novo os arquivos de projeto da IDE',
  uht: 'UHT regenera código (.generated.h / .gen.cpp)',
  compile: 'Compilador processa translation units',
  link: 'Linker é executado',
  restart: 'Reiniciar o editor para a mudança valer',
};

export const stageOrder: Stage[] = ['projectfiles', 'uht', 'compile', 'link', 'restart'];

export interface Scenario {
  id: string;
  title: string;
  /** A situação, em uma ou duas frases. */
  situation: string;
  /** Etapas que necessariamente acontecem. */
  stages: Stage[];
  /** Etapas que podem ou não acontecer conforme o fluxo de trabalho — não contam como erro. */
  optional?: Stage[];
  outcomes: string[];
  correctOutcome: number;
  /** Itens da árvore afetados (reescritos, ausentes ou envolvidos). */
  touches: string[];
  explanation: string;
}

export const scenarios: Scenario[] = [
  {
    id: 'delete-derived',
    title: 'Apaguei Binaries/ e Intermediate/',
    situation: 'Para “limpar” o projeto, você apagou as duas pastas e deu dois cliques em MyGame.uproject.',
    stages: ['uht', 'compile', 'link'],
    optional: ['projectfiles'],
    outcomes: [
      'O projeto está corrompido: é preciso restaurar as pastas de um backup.',
      'O editor avisa que os módulos estão ausentes e oferece recompilar; depois de um build completo, tudo volta.',
      'O editor abre normalmente, porque as DLLs também ficam guardadas em Saved/.',
    ],
    correctOutcome: 1,
    touches: ['Binaries/', 'Intermediate/'],
    explanation:
      'As duas pastas são derivadas de Source/. Sem as DLLs em Binaries/, o editor não tem como carregar seus módulos e propõe o build; sem Intermediate/, não há código gerado nem object files, então o UHT roda de novo e todas as translation units são recompiladas. Os arquivos de projeto da IDE também moravam em Intermediate/ProjectFiles: se você for abrir a solução, precisa gerá-los de novo.',
  },
  {
    id: 'remove-dependency',
    title: 'Removi um módulo do .Build.cs',
    situation: 'Você tirou "MyInventory" das dependências de MyGame.Build.cs. Enemy.cpp ainda tem #include "InventoryComponent.h", e nenhum outro módulo expõe esse header.',
    stages: ['compile'],
    outcomes: [
      'Erro de include (C1083): o diretório Public de MyInventory deixou de estar entre os caminhos de busca.',
      'Erro de linker (LNK2019): o header é encontrado, mas a biblioteca não é entregue ao linker.',
      'Compila normalmente: o .uproject ainda lista o plugin como habilitado.',
    ],
    correctOutcome: 0,
    touches: ['Source/MyGame/MyGame.Build.cs', 'Source/MyGame/Private/Enemy.cpp', 'Plugins/MyInventory/Source/MyInventory/MyInventory.Build.cs'],
    explanation:
      'É o .Build.cs que faz o UBT acrescentar o diretório Public de outro módulo aos caminhos de include de MyGame. Sem a dependência, o pré-processador não acha o arquivo e a compilação para ali — o linker nem chega a rodar. Habilitar o plugin no .uproject o torna disponível; não o torna dependência de ninguém.',
  },
  {
    id: 'transitive-header',
    title: 'O header chega, a biblioteca não',
    situation: 'Mesmo cenário, mas agora MyGame depende de um terceiro módulo que expõe publicamente os headers de MyInventory. O #include funciona. MyGame.Build.cs continua sem "MyInventory".',
    stages: ['compile', 'link'],
    outcomes: [
      'Erro de include (C1083), como antes.',
      'Compila; o linker falha com LNK2019 para as funções de MyInventory que Enemy.cpp chama.',
      'Compila e linka: se o header é visível, a dependência está satisfeita.',
    ],
    correctOutcome: 1,
    touches: ['Source/MyGame/MyGame.Build.cs', 'Source/MyGame/Private/Enemy.cpp', 'Intermediate/Build/…/Enemy.cpp.obj'],
    explanation:
      'Ver a declaração basta para compilar: Enemy.cpp.obj é gerado com referências indefinidas às funções de MyInventory. Mas MyGame não declarou a dependência, então a biblioteca de MyInventory não é entregue ao linker ao montar a DLL de MyGame. É exatamente o par declaração/definição da aula anterior, na escala de módulos.',
  },
  {
    id: 'edit-body',
    title: 'Mudei só o corpo de uma função',
    situation: 'Com o editor aberto, você alterou algumas linhas dentro de AEnemy::ApplyDamage, em Enemy.cpp, e pressionou Ctrl+Alt+F11.',
    stages: ['compile', 'link'],
    outcomes: [
      'O módulo inteiro é recompilado e o editor precisa ser reiniciado.',
      'Só a translation unit de Enemy.cpp é recompilada; o Live Coding aplica o novo código ao editor em execução.',
      'Nada é compilado: o editor interpreta o .cpp alterado.',
    ],
    correctOutcome: 1,
    touches: ['Source/MyGame/Private/Enemy.cpp', 'Intermediate/Build/…/Enemy.cpp.obj'],
    explanation:
      'Nenhum header mudou: o UHT não tem o que regenerar e as outras translation units continuam válidas. O Live Coding recompila o que mudou, linka um patch e o carrega no processo do editor. Continua sendo compilação e linking — apenas o resultado é aplicado sem reiniciar.',
  },
  {
    id: 'add-member',
    title: 'Acrescentei um membro a uma classe refletida',
    situation: 'Em Enemy.h, você acrescentou uma variável marcada com UPROPERTY à classe AEnemy. Dois outros .cpp do módulo incluem Enemy.h.',
    stages: ['uht', 'compile', 'link'],
    optional: ['restart'],
    outcomes: [
      'Só Enemy.cpp é recompilado, pois é o arquivo “dono” da classe.',
      'O UHT regenera Enemy.generated.h, e toda translation unit que inclui Enemy.h é recompilada.',
      'Nada precisa ser recompilado: propriedades refletidas são lidas pelo editor diretamente do header.',
    ],
    correctOutcome: 1,
    touches: ['Source/MyGame/Public/Enemy.h', 'Intermediate/Build/…/Enemy.generated.h', 'Intermediate/Build/…/Enemy.cpp.obj', 'Binaries/Win64/UnrealEditor-MyGame.dll'],
    explanation:
      'O header mudou, e com ele o tamanho e o layout da classe: o texto de três translation units é outro. Como a mudança envolve reflexão, o UHT roda antes. O Live Coding consegue aplicar esse tipo de mudança recriando os objetos (Object Reinstancing, habilitado por padrão), mas muitos times preferem, para mudanças estruturais, fechar o editor e compilar pela IDE — por isso “reiniciar” não é cobrado aqui.',
  },
  {
    id: 'shipping',
    title: 'Troquei Development por Shipping',
    situation: 'Na IDE, você trocou a configuração de “Development Editor” para “Shipping” e mandou compilar.',
    stages: ['compile', 'link'],
    optional: ['uht'],
    outcomes: [
      'É recompilado apenas o que mudou desde o último build de Development Editor.',
      'É um build completo e separado, do target Game: outras flags, outras macros, outros binários. O editor continua usando os de Development Editor.',
      'O editor passa a rodar otimizado, sem console nem estatísticas.',
    ],
    correctOutcome: 1,
    touches: ['Source/MyGame.Target.cs', 'Intermediate/', 'Binaries/'],
    explanation:
      '“Shipping” sozinho é a configuração Shipping do target Game: não existe Shipping Editor. Cada combinação de target e configuração tem seus próprios object files e binários, porque o código é compilado com outras opções e com macros diferentes (UE_BUILD_SHIPPING vale 1, WITH_EDITOR vale 0). Nada do que o editor usa é substituído.',
  },
  {
    id: 'edit-ini',
    title: 'Editei um .ini à mão',
    situation: 'Com o editor fechado, você alterou um valor em Config/DefaultGame.ini usando um editor de texto.',
    stages: ['restart'],
    outcomes: [
      'É preciso recompilar o módulo, porque as configurações são embutidas no binário.',
      'Nenhuma compilação: arquivos .ini são lidos em tempo de execução, quando a engine inicia.',
      'É preciso apagar Saved/ para o valor ser relido.',
    ],
    correctOutcome: 1,
    touches: ['Config/DefaultGame.ini'],
    explanation:
      'Arquivos de configuração são dados, não código: nenhuma etapa do build os lê. A engine os carrega ao iniciar, combinando as camadas (engine, projeto, local). É por isso que valores de balanceamento e opções de projeto moram em .ini e em assets, e não em constantes C++.',
  },
];

export interface ScenarioGrade {
  stagesCorrect: boolean;
  /** Etapas obrigatórias que o aluno não marcou. */
  missing: Stage[];
  /** Etapas marcadas que não acontecem. */
  extra: Stage[];
  outcomeCorrect: boolean;
}

export function gradeScenario(id: string, picked: readonly Stage[], outcome: number | null): ScenarioGrade {
  const scenario = scenarios.find((s) => s.id === id);
  if (!scenario) throw new Error(`Cenário desconhecido: ${id}`);
  const optional = new Set(scenario.optional ?? []);
  const missing = scenario.stages.filter((s) => !picked.includes(s));
  const extra = picked.filter((s) => !scenario.stages.includes(s) && !optional.has(s));
  return {
    stagesCorrect: missing.length === 0 && extra.length === 0,
    missing,
    extra,
    outcomeCorrect: outcome === scenario.correctOutcome,
  };
}

export const natureLabel: Record<Nature, string> = {
  source: 'Fonte',
  derived: 'Derivado',
  local: 'Estado local',
};
