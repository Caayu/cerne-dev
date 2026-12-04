// O que o roteiro de navegador faz em cada experimento, pelos nomes que o aluno vê.
//   contexts  estados em que um controle passa a valer (além do inicial)
//   after     controle que só age na próxima ação → o botão dessa ação
//   recipe    uma investigação percorrida do começo ao fim, só pela interface
export const EXPERIMENTS = {
  pilha: { contexts: [[['Ir ao fim']], [['Programa', 'recursion']]], recipe: { title: 'Quanto a pilha cresce', index: 0, until: 'Próximo passo (→)', answer: '1' } },
  ponteiros: { contexts: [[['copy = hp;']], [['{ int temp = 7;']]], recipe: { index: 0, do: [['copy = hp;'], ['p = &hp;'], ['*p = 55;']] } },
  heap: { contexts: [[['Modo: Carga com seed']], [['Modo: Carga com seed'], ['Ir ao fim']], [['Alocar 24 B'], ['Alocar 24 B'], ['Alocar 24 B']]], recipe: { index: 0, do: Array.from({ length: 8 }, () => ['Alocar 24 B']) } },
  ownership: { contexts: [[['s1 = std::make_shared<Npc>();']], [['raw = new Weapon;']]], recipe: { index: 0, do: [['s1 = std::make_shared<Npc>();'], ['s2 = s1;'], ['s3 = std::move(s2);']] } },
  layout: { contexts: [[['Descer a']], [['Subir c']]], recipe: { index: 2, do: [['ABI do cálculo', 'llp64']] } },
  'aos-soa': { contexts: [[['Layout: Blocos (AoSoA)']], [['Padrão de acesso: Uma entidade']]], recipe: { index: 0, do: [['Layout: SoA']] } },
  cache: { contexts: [[['Traço', 'stride']], [['Traço', 'rows']], [['Traço', 'repeat']], [['Traço', 'conflict']], [['Traço', 'shuffled'], ['Ways', 4]], [['Ir ao fim']]], recipe: { index: 0, do: [['Traço', 'stride'], ['Passo', 16]] } },
  localidade: { contexts: [], recipe: { index: 0, do: [['N', 1]] } },
  instrucoes: { contexts: [[['Ir ao fim']]], recipe: { index: 0, do: [['Programa', 'memoria']] } },
  pipeline: { contexts: [[['Programa', 'registrador']], [['Ir ao fim']]], recipe: { index: 0, do: [['Forwarding']] } },
  simd: { contexts: [[['Elementos', 19]], [['Elementos', 19], ['Resto', 'past']], [['Layout: AoS']], [['Ir ao fim']], [['Extensão: SSE · x86-64']]], recipe: { index: 0, do: [['Elementos', 19]] } },
  escalonamento: { contexts: [[['Ir ao fim']]], recipe: { index: 0, do: [['Quantum', 2]] } },
  interleaving: { contexts: [[['Passo da thread 1']], [['Cenário: Compra com ouro']]], after: { Seed: 'Completar com a seed' }, recipe: { index: 0, do: [0, 1, 1, 1, 0, 0, 1, 0, 0, 0, 1, 1].map((t) => [`Passo da thread ${t + 1}`]) } },
  deadlock: { contexts: [[['Passo de jogador 1']], [['Cena: Mesa circular']]], after: { Seed: 'Completar com a seed' }, recipe: { index: 0, do: [['Passo de jogador 1'], ['Passo de jogador 2']] } },
  'memory-order': { contexts: [[['Ordem', 'relaxed']], [['r1 = 0 r2 = (não leu)']]], recipe: { index: 0, do: [['Ordem', 'relaxed'], ['Dado publicado', 'relaxed']] } },
  jobs: { contexts: [[['Ir ao fim']], [['Fila: LIFO']], [['Grafo', 'sorteado']]], recipe: { index: 0, do: [['Workers', 3]] } },
  transformacoes: { contexts: [[['Escala x', 2]], [['Posição x', 2]], [['-1, -1, -1']]], recipe: { index: 0, do: [['Ordem das matrizes do objeto: R · T · S']] } },
  rasterizacao: { contexts: [[['Carregar', 'piso']], [['Carregar', 'quad']], [['Inverter o sentido de A, B, C']], [['Regra das arestas: Bordas dos dois']], [['Interpolação mostrada: Afim'], ['w de A', 4]]], recipe: { index: 0, do: [['Regra das arestas: Bordas dos dois']] } },
  profundidade: { contexts: [[['Cena', 'cartaz']], [['Cena', 'cartaz'], ['Formato', 8]], [['Desenhar Parede depois']], [['Desenhar Personagem antes']], [['Comparação: always']]], recipe: { index: 2, do: [['Near', 5]] } },
  texturas: { contexts: [[['Mipmaps: Entre dois mips']], [['Filtro: Bilinear']]], recipe: { index: 0, do: [['Textura', 1024], ['Mipmaps: Entre dois mips']] } },
  iluminacao: { contexts: [[['Modelo: Phong'], ['Azimute da luz', 30]], [['Modelo: Blinn-Phong'], ['Azimute da luz', 30]], [['Escala em X', 2], ['Ponto x', 1], ['Azimute da luz', 40]]], recipe: { index: 0, do: [['Azimute da luz', 60]] } },
  'frame-budget': { contexts: [[['Vsync']], [['Fração paralela', 50], ['Estágios sobrepostos']], [['Estágios sobrepostos']]], recipe: { index: 0, do: [['Game', 4]] } },
};
