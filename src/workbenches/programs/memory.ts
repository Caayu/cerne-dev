import { code } from '@/content/helpers';
import * as aos from '../memory/aos-soa/model';
import { run } from '../memory/call-stack/model';
import { arrayStats, declaration, decode, encode, layout, PRESETS } from '../memory/layout/model';
import { replay as replayOwnership, type Op as OwnershipOp } from '../memory/ownership/model';
import { replay as replayPointers } from '../memory/pointers/model';
import { dataModelOf, fixed, intParam, single, type LabProgram } from './types';

const cycle: OwnershipOp[] = [{ t: 's-make', to: 's1' }, { t: 's-make', to: 's2' }, { t: 'link', from: 's1', to: 's2', strong: true }];

export const memoryPrograms: LabProgram[] = [
  {
    id: 'pilha',
    experiment: 'pilha',
    title: 'Recursão com contagem de chamadas',
    objective: 'Comparar o resultado e o número de chamadas com o modelo, e ver os frames reais na pilha do processo.',
    defaultParam: '6',
    build: (param) => {
      const n = intParam(param, 0, 12);
      if (n === null) return null;
      const t = run('recursion', n, 1e9);
      return {
        files: single(code`
          #include <iostream>

          // calls é uma referência: todas as chamadas somam no mesmo contador, que vive em main.
          int countNodes(int depth, int& calls) {
              calls = calls + 1;
              if (depth == 0) {
                  return 1;
              }
              int below = countNodes(depth - 1, calls);
              return below + 1;
          }

          int main() {
              int calls = 0;
              int nodes = countNodes(${n}, calls);
              std::cout << "resultado = " << nodes << '\n';
              std::cout << "chamadas = " << calls << '\n';
              return 0;
          }
        `),
        breakpoints: [
          { file: 'main.cpp', at: 'return 1;', why: 'O caso base: é o instante de pilha mais funda. Conte os frames de `countNodes`.' },
          { file: 'main.cpp', at: 'return below + 1;', why: 'Cada volta: um frame a menos, e `below` recém-iniciado.' },
        ],
        expected: [
          { key: 'resultado', label: 'Valor devolvido', value: t.result! },
          { key: 'chamadas', label: 'Frames de countNodes criados', value: t.framesCreated - 1 },
        ],
      };
    },
    observe: [
      'No caso base, a call stack tem um frame de `countNodes` para cada `depth`, mais o de `main`.',
      'Selecione dois frames vizinhos e compare o endereço de `depth`: a distância é o tamanho real do frame nesta compilação, e não o do modelo.',
      'Compile com `-O2` e repita: o compilador pode trocar a recursão por um laço, e os frames desaparecem.',
    ],
    questions: ['Quantos bytes separam o `depth` de dois frames vizinhos? Por que o número difere do modelo?', 'O endereço cresce ou diminui a cada chamada?', 'Com `-O2`, quantos frames de `countNodes` restam no caso base?'],
  },
  {
    id: 'aliasing',
    experiment: 'ponteiros',
    title: 'Cópia, referência e ponteiro',
    objective: 'Executar as sequências das investigações e conferir o valor final de cada variável.',
    defaultParam: '',
    build: fixed(() => {
      const a = replayPointers([{ t: 'copy-hp' }, { t: 'point', p: 'p', to: 'hp' }, { t: 'write', p: 'p', v: 55 }]);
      const b = replayPointers([{ t: 'ref-assign' }, { t: 'ref-write', v: 1 }]);
      return {
        files: single(code`
          #include <iostream>

          int main() {
              // Sequência 1: copiar o valor, depois escrever pelo endereço.
              int hp = 100;
              int copy = hp;
              int* p = &hp;
              *p = 55;
              std::cout << "hp = " << hp << '\n';
              std::cout << "copy = " << copy << '\n';

              // Sequência 2: a referência já nasceu ligada a life; atribuir a ela escreve em life.
              int life = 100;
              int shield = 40;
              int& ref = life;
              ref = shield;
              ref = 1;
              std::cout << "life = " << life << '\n';
              std::cout << "shield = " << shield << '\n';
              return 0;
          }
        `),
        breakpoints: [
          { file: 'main.cpp', at: '*p = 55;', why: 'Antes da escrita por indireção: compare `p` com o endereço de `hp`.' },
          { file: 'main.cpp', at: 'ref = shield;', why: 'Antes da atribuição pela referência: o endereço de `ref` é o de `life`.' },
        ],
        expected: [
          { key: 'hp', label: 'hp após *p = 55', value: a.objects.hp.value },
          { key: 'copy', label: 'copy após *p = 55', value: a.objects.copy.value },
          { key: 'life', label: 'life (hp no modelo)', value: b.objects.hp.value },
          { key: 'shield', label: 'shield', value: b.objects.shield.value },
        ],
      };
    }),
    observe: ['`p` e `&hp` são o mesmo número; `copy` tem outro endereço.', 'O Workbench mostra `ref` com o endereço de `life`: na linguagem, a referência não é um objeto à parte.', 'Depois de `ref = shield`, o endereço de `ref` não mudou; o valor de `life`, sim.'],
    questions: ['Que endereço `ref` tem antes e depois de `ref = shield`?', 'Que bytes mudam em `*p = 55`, e onde estão?', 'Onde `p` mora, e quantos bytes ocupa?'],
  },
  {
    id: 'alocador',
    experiment: 'heap',
    title: 'Distância entre alocações reais',
    objective: 'Medir onde o alocador do sistema põe blocos de 24 bytes pedidos em sequência, e o que ele faz com um bloco recém-liberado.',
    defaultParam: '',
    build: fixed(() => ({
      files: single(code`
        #include <cstddef>
        #include <cstdint>
        #include <iostream>

        int main() {
            // Três blocos de 24 bytes: o tamanho de um projétil do modelo.
            std::byte* first = new std::byte[24];
            std::byte* second = new std::byte[24];
            std::byte* third = new std::byte[24];

            // Endereços como inteiros, só para subtrair: não são usados para acessar memória.
            auto a = reinterpret_cast<std::uintptr_t>(first);
            auto b = reinterpret_cast<std::uintptr_t>(second);
            auto c = reinterpret_cast<std::uintptr_t>(third);
            std::cout << "distancia 1 a 2 = " << static_cast<std::intptr_t>(b - a) << '\n';
            std::cout << "distancia 2 a 3 = " << static_cast<std::intptr_t>(c - b) << '\n';

            // Libera o do meio e pede outro do mesmo tamanho.
            delete[] second;
            std::byte* again = new std::byte[24];
            auto d = reinterpret_cast<std::uintptr_t>(again);
            std::cout << "reaproveitou o bloco 2 = " << (d == b ? "sim" : "nao") << '\n';

            delete[] again;
            delete[] third;
            delete[] first;
            return 0;
        }
      `),
      breakpoints: [
        { file: 'main.cpp', at: 'delete[] second;', why: 'Os três blocos vivos: abra a memória de `first` e procure os bytes entre um bloco e o outro.' },
        { file: 'main.cpp', at: 'delete[] again;', why: 'Depois do reaproveitamento: compare os endereços.' },
      ],
      expected: [],
    })),
    observe: ['O modelo prevê 48 bytes entre vizinhos. O alocador real tem outro cabeçalho e outras regras: o que você lê aqui é dele.', 'O endereço liberado pode voltar na alocação seguinte do mesmo tamanho. Isso não é promessa da linguagem.', 'Cada execução mostra endereços diferentes (ASLR); as distâncias costumam se repetir.'],
    questions: ['Qual é a distância entre blocos de 24 bytes neste alocador? Quantos bytes por bloco não foram pedidos?', 'Se o endereço voltou, um ponteiro antigo para o bloco 2 seria válido?', 'Troque 24 por 25 e por 200 nas três linhas. Quando a distância muda?'],
  },
  {
    id: 'ciclo-de-posse',
    experiment: 'ownership',
    title: 'Dois NPCs, com e sem ciclo de donos',
    objective: 'Contar destrutores e donos em um ciclo de `shared_ptr` e no mesmo par com `weak_ptr`.',
    defaultParam: '',
    build: fixed(() => {
      const strong = replayOwnership([...cycle, { t: 'link', from: 's2', to: 's1', strong: true }]);
      const ended = replayOwnership([...cycle, { t: 'link', from: 's2', to: 's1', strong: true }, { t: 'scope-end' }]);
      const weak = replayOwnership([...cycle, { t: 'link', from: 's2', to: 's1', strong: false }, { t: 'scope-end' }]);
      return {
        files: single(code`
          #include <iostream>
          #include <memory>

          struct Npc {
              // Dono: mantém o outro vivo. Observador: só sabe perguntar se ele ainda existe.
              std::shared_ptr<Npc> partner;
              std::weak_ptr<Npc> rival;
              int& destroyed;

              explicit Npc(int& counter) : destroyed(counter) {}
              ~Npc() { destroyed = destroyed + 1; }
          };

          int main() {
              int destroyedCycle = 0;
              // Guarda um observador fora do escopo, para poder desfazer o ciclo no fim.
              std::weak_ptr<Npc> rescue;
              {
                  auto s1 = std::make_shared<Npc>(destroyedCycle);
                  auto s2 = std::make_shared<Npc>(destroyedCycle);
                  s1->partner = s2;
                  s2->partner = s1;
                  rescue = s1;
                  std::cout << "donos no ciclo = " << s1.use_count() << '\n';
              }
              std::cout << "destruidos com ciclo = " << destroyedCycle << '\n';

              int destroyedWeak = 0;
              {
                  auto s1 = std::make_shared<Npc>(destroyedWeak);
                  auto s2 = std::make_shared<Npc>(destroyedWeak);
                  s1->partner = s2;
                  s2->rival = s1;
              }
              std::cout << "destruidos com weak_ptr = " << destroyedWeak << '\n';

              // Quebrar uma aresta do ciclo libera os dois: este programa termina sem vazar.
              if (auto npc = rescue.lock()) {
                  npc->partner.reset();
              }
              std::cout << "destruidos depois de quebrar = " << destroyedCycle << '\n';
              return 0;
          }
        `),
        breakpoints: [
          { file: 'main.cpp', at: 'rescue = s1;', why: 'O ciclo está fechado: expanda `s1` e olhe o contador.' },
          { file: 'main.cpp', at: '~Npc() { destroyed = destroyed + 1; }', why: 'Suba a call stack: quem soltou o último dono?' },
          { file: 'main.cpp', at: 'npc->partner.reset();', why: 'O instante em que o ciclo é quebrado à mão.' },
        ],
        expected: [
          { key: 'donos no ciclo', label: 'strong do 1º Npc com o ciclo', value: strong.objects[0].strong },
          { key: 'destruidos com ciclo', label: 'Destrutores no fim do escopo, com ciclo', value: ended.destroyed },
          { key: 'destruidos com weak_ptr', label: 'Destrutores no fim do escopo, com weak_ptr', value: weak.destroyed },
          { key: 'destruidos depois de quebrar', label: 'Destrutores depois de quebrar o ciclo', value: 2 },
        ],
      };
    }),
    observe: ['O breakpoint do destrutor **não** dispara ao fim do primeiro bloco.', 'No segundo bloco dispara duas vezes, em cadeia: o primeiro NPC, ao morrer, solta o segundo.', 'Os frames de `std::` na call stack são a contagem de referências trabalhando.'],
    questions: ['Por que `use_count` é 2, e não 1, dentro do primeiro bloco?', 'Que frame chama o destrutor do segundo NPC quando não há ciclo?', 'Onde estariam os dois NPCs do ciclo se `rescue` não existisse?'],
  },
  {
    id: 'layout',
    experiment: 'layout',
    title: 'sizeof, alignof e offsets reais',
    objective: 'Obter do compilador o tamanho, o alinhamento e os offsets do struct que está no experimento.',
    defaultParam: encode(PRESETS[0].fields),
    build: (param) => {
      const fields = decode(param);
      if (!fields) return null;
      // A previsão depende do modelo de dados do alvo: `long` tem 8 bytes em LP64 (Linux, macOS) e 4 em LLP64 (Windows x64).
      const expectedFor = (target: string) => {
        const l = layout(fields, dataModelOf(target));
        return [
          { key: 'sizeof', label: 'sizeof', value: l.size },
          { key: 'alignof', label: 'alignof', value: l.align },
          ...fields.map((f, i) => ({ key: `offset ${f.name}`, label: `offset de ${f.name}`, value: l.offsets[i] })),
          { key: 'bytes do array', label: 'array de 2', value: arrayStats(l, 2, 64).bytes },
        ];
      };
      const lines = [
        '#include <cstddef>',
        '#include <cstdint>',
        '#include <iostream>',
        '',
        '// O struct do experimento, com os membros na mesma ordem.',
        'struct Sample {',
        ...fields.map((f) => `    ${declaration(f)}`),
        '};',
        '',
        'int main() {',
        '    // Dois elementos vizinhos: a distância entre eles é o sizeof.',
        '    Sample samples[2]{};',
        '    std::cout << "sizeof = " << sizeof(samples[0]) << \'\\n\';',
        '    std::cout << "alignof = " << alignof(Sample) << \'\\n\';',
        ...fields.map((f) => `    std::cout << "offset ${f.name} = " << offsetof(Sample, ${f.name}) << '\\n';`),
        '    std::cout << "bytes do array = " << sizeof(samples) << \'\\n\';',
        '    return 0;',
        '}',
        '',
      ];
      return {
        files: single(lines.join('\n')),
        breakpoints: [
          { file: 'main.cpp', at: 'sizeof(samples[0])', why: 'O array já existe: abra a memória de `samples` e ache o começo do segundo elemento.' },
          { file: 'main.cpp', at: 'sizeof(samples) <<', why: 'Depois dos offsets impressos: confira-os contra os endereços dos membros.' },
        ],
        expected: expectedFor('lp64'),
        expectedFor,
      };
    },
    observe: ['Os offsets impressos vêm do compilador, por `offsetof`; o modelo não participa deles.', 'Expanda `samples` e subtraia os endereços de `samples[1]` e `samples[0]`.', 'Grave um valor reconhecível em um membro e procure-o nos bytes: o padding em volta não muda.'],
    questions: ['Algum offset difere do calculado? Se sim, qual regra da ABI explica?', 'Quantos bytes de padding o segundo elemento repete?', 'O que muda ao trocar GCC por Clang? E por quê?'],
  },
  {
    id: 'aos-soa',
    experiment: 'aos-soa',
    title: 'Strides de AoS e SoA',
    objective: 'Medir a distância entre o mesmo campo de entidades vizinhas em cada organização.',
    defaultParam: '64',
    build: (param) => {
      const n = intParam(param, 2, 256);
      if (n === null) return null;
      const at = (layoutKind: aos.LayoutKind, entity: number) => aos.address({ layout: layoutKind, count: n, used: ['hp'], pattern: 'all', line: 64, block: 8, entity: 0 }, entity, 'hp');
      return {
        files: single(code`
          #include <cstddef>
          #include <cstdint>
          #include <iostream>

          constexpr std::size_t Count = ${n};

          // Uma entidade inteira por elemento.
          struct Npc {
              float position[3];
              float velocity[3];
              std::int32_t hp;
              std::int32_t faction;
              alignas(8) char name[32];
          };

          // Um array por campo; a entidade i é o índice i de todos.
          struct Npcs {
              float position[Count][3];
              float velocity[Count][3];
              std::int32_t hp[Count];
              std::int32_t faction[Count];
              char name[Count][32];
          };

          // Distância em bytes entre dois objetos do mesmo array.
          std::ptrdiff_t distance(const void* from, const void* to) {
              return static_cast<const std::byte*>(to) - static_cast<const std::byte*>(from);
          }

          int main() {
              static Npc aos[Count];
              static Npcs soa;
              std::cout << "sizeof da entidade AoS = " << sizeof(Npc) << '\n';
              std::cout << "stride do hp em AoS = " << distance(&aos[0].hp, &aos[1].hp) << '\n';
              std::cout << "stride do hp em SoA = " << distance(&soa.hp[0], &soa.hp[1]) << '\n';
              std::cout << "ultimo hp em AoS = " << distance(&aos[0].hp, &aos[Count - 1].hp) << '\n';
              std::cout << "ultimo hp em SoA = " << distance(&soa.hp[0], &soa.hp[Count - 1]) << '\n';
              return 0;
          }
        `),
        breakpoints: [
          { file: 'main.cpp', at: 'sizeof(Npc) <<', why: 'Os dois arrays existem: abra a memória de `soa.hp`.' },
          { file: 'main.cpp', at: 'return static_cast<const std::byte*>(to)', why: 'Compare `from` e `to` para cada organização.' },
        ],
        expected: [
          { key: 'sizeof da entidade AoS', label: 'sizeof da entidade', value: aos.AOS_STRIDE },
          { key: 'stride do hp em AoS', label: 'stride em AoS', value: at('aos', 1) - at('aos', 0) },
          { key: 'stride do hp em SoA', label: 'stride em SoA', value: at('soa', 1) - at('soa', 0) },
          { key: 'ultimo hp em AoS', label: 'do primeiro ao último hp, AoS', value: at('aos', n - 1) - at('aos', 0) },
          { key: 'ultimo hp em SoA', label: 'do primeiro ao último hp, SoA', value: at('soa', n - 1) - at('soa', 0) },
        ],
      };
    },
    observe: ['Em AoS, o `hp` seguinte está a um struct de distância; em SoA, a 4 bytes.', 'Abra a memória em `&soa.hp[0]`: só há `hp` ali.', 'As duas variáveis são `static` para não pesar na pilha: veja em que região do processo elas estão.'],
    questions: ['Quantos `hp` cabem em 64 bytes em cada organização?', 'Que instruções calculam o endereço de `aos[i].hp` e de `soa.hp[i]`? Compare na aba Assembly.', 'O que este programa não consegue dizer sobre velocidade?'],
  },
];
