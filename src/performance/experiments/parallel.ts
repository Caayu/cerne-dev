import { code } from '../../content/helpers.ts';
import { options, type PerformanceExperiment } from './types.ts';

const TEAM = 'As threads já existem antes da medição: `cerne::Team` é um grupo persistente que acorda por chamada, executa e espera todos. Criá-las e encerrá-las fica fora da região.';
const CORES = 'Os núcleos podem não ser iguais e nenhuma thread é fixada em um núcleo: quem escolhe é o sistema operacional.';

const MIX = code`
  // Trabalho puramente de cálculo, cujo resultado depende de cada passo: não há como pular nem vetorizar.
  inline std::uint64_t work(std::uint64_t x, unsigned steps) {
      for (unsigned s = 0; s < steps; ++s) x = (x ^ (x >> 29)) * 0xBF58476D1CE4E5B9ull + 0x9E3779B97F4A7C15ull;
      return x;
  }
`;

const escala: PerformanceExperiment = {
  id: 'escala',
  lab: 'paralelo',
  title: 'Escala: serial × paralelo',
  summary: 'A mesma soma dividida por 1, 2, 4… threads, em entradas pequenas e grandes.',
  problem: ['Atualizar a simulação de n partículas independentes é o caso ideal para paralelizar: nenhuma depende de outra. Ainda assim, dividir tem um custo fixo por chamada, e a entrada precisa pagá-lo.', 'Comece com uma entrada **pequena**.'],
  terms: [
    { term: 'speedup', meaning: 'Tempo da linha de base dividido pelo tempo da variante.' },
    { term: 'eficiência paralela', meaning: 'Speedup dividido pelo número de threads: quanto de cada thread virou ganho.' },
  ],
  shared: [
    {
      path: 'world.hpp',
      content: `${code`
        #pragma once
        #include "bench.hpp"

      `}\n${MIX}\n${code`
        // arg: passos de cálculo por item.
        struct World {
            cerne::Team team;
            std::vector<std::uint64_t> input;
            unsigned steps;
            std::uint64_t result = 0;

            explicit World(const cerne::Params& p) : team(p.threads), input(p.n), steps(static_cast<unsigned>(p.arg)) {
                cerne::Random random(p.seed);
                for (std::uint64_t& v : input) v = random.next();
            }
            void check(cerne::Check& out) const { out.add(result); }
            static void expect(const cerne::Params& p, int, cerne::Check& out) {
                cerne::Random random(p.seed);
                std::uint64_t sum = 0;
                for (std::size_t i = 0; i < p.n; ++i) sum += work(random.next(), static_cast<unsigned>(p.arg));
                out.add(sum);
            }
            std::uint64_t items() const { return input.size(); }
            std::uint64_t bytes() const { return input.size() * sizeof(std::uint64_t); }
        };
      `}`,
    },
  ],
  variants: [
    {
      id: 'serial',
      label: 'Serial',
      summary: 'Um laço, uma thread, nenhuma sincronização.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (const std::uint64_t x : world.input) sum += work(x, world.steps);
            world.result = sum;
        }
      `,
    },
    {
      id: 'fatias',
      label: 'Uma fatia por thread',
      summary: 'Cada thread soma a sua parte em uma variável local e só publica no fim.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::atomic<std::uint64_t> total{0};
            world.team.run([&](unsigned id) {
                const auto [begin, end] = world.team.slice(world.input.size(), id);
                std::uint64_t sum = 0;
                for (std::size_t i = begin; i < end; ++i) sum += work(world.input[i], world.steps);
                // Uma operação atômica por thread, não por item.
                total.fetch_add(sum, std::memory_order_relaxed);
            });
            world.result = total.load(std::memory_order_relaxed);
        }
      `,
    },
  ],
  baseline: 'serial',
  tolerance: 0,
  n: { label: 'Itens', help: 'Quantos itens por chamada.', options: options([16, 128, 1024, 8192, 65_536, 524_288]) },
  arg: { label: 'Passos por item', help: 'Trabalho de cálculo em cada item.', options: options([1, 16, 128]) },
  threads: { help: 'Executores, contando a thread que chama.' },
  defaults: { n: 8192, arg: 16, threads: 2 },
  sweeps: ['threads', 'n'],
  region: `Acordar o grupo, dividir, calcular e esperar todos. ${TEAM}`,
  limits: [CORES, 'A fração serial aparente (Karp–Flatt) resume tudo o que impediu o ideal; ela não diz qual foi a causa.'],
  predict: { ask: 'Com 128 itens leves, quatro threads serão…', options: ['quase 4 vezes mais rápidas', 'um pouco mais rápidas', 'iguais', 'mais lentas que a serial'] },
  task: 'Faça a sua variante escolher: serial abaixo de um certo número de itens, paralela acima. Encontre o limiar nesta máquina com a varredura por n e justifique-o.',
  analyze: ['Em que n a versão paralela passa a ganhar?', 'A eficiência com todos os núcleos é a mesma que com 2 threads? O que muda de núcleo para núcleo?', 'O que a anatomia mostra entre o despacho e o começo da última thread?'],
  explain: 'Separe na sua explicação: o modelo (Amdahl), o que foi observado, e a causa que você supõe para a distância entre os dois.',
  discussion: [
    'Para entradas pequenas, acordar threads e esperá-las custa mais do que o cálculo: a versão paralela perde. Não é falha da implementação, é o custo fixo aparecendo.',
    'A lei de Amdahl supõe executores equivalentes e um trabalho que não muda. Em processadores com núcleos de tipos diferentes, as threads além dos núcleos rápidos rendem menos, e uma divisão em fatias iguais faz todos esperarem o mais lento.',
  ],
  models: [{ id: 'escalonamento', why: 'tarefas, núcleos e custo de troca' }, { id: 'jobs', why: 'caminho crítico' }],
};

const balanceamento: PerformanceExperiment = {
  id: 'balanceamento',
  lab: 'paralelo',
  title: 'Balanceamento: trabalho desigual',
  summary: 'Itens cujo custo cresce ao longo da lista, divididos em fatias fixas ou sob demanda.',
  problem: ['Pathfinding: alguns pedidos custam 100 vezes mais que outros. Fatias iguais em quantidade são desiguais em trabalho, e o frame espera a última thread.'],
  shared: [
    {
      path: 'world.hpp',
      content: `${code`
        #pragma once
        #include "bench.hpp"

      `}\n${MIX}\n${code`
        // arg: desequilíbrio. 0 = custos iguais; maior = os últimos itens custam mais, com o total quase constante.
        struct World {
            cerne::Team team;
            std::vector<std::uint64_t> input;
            std::vector<unsigned> cost;
            std::uint64_t result = 0;

            explicit World(const cerne::Params& p) : team(p.threads), input(p.n), cost(p.n) {
                cerne::Random random(p.seed);
                for (std::uint64_t& v : input) v = random.next();
                for (std::size_t i = 0; i < p.n; ++i) cost[i] = cost_of(p, i);
            }
            static unsigned cost_of(const cerne::Params& p, std::size_t i) {
                const double t = p.n > 1 ? static_cast<double>(i) / static_cast<double>(p.n - 1) : 0.5;
                double weight = 1.0, scale = 1.0;
                for (std::int64_t k = 0; k < p.arg; ++k) {
                    weight *= t;
                    scale += 1.0;
                }
                return 1u + static_cast<unsigned>(256.0 * weight * scale);
            }
            void check(cerne::Check& out) const { out.add(result); }
            static void expect(const cerne::Params& p, int, cerne::Check& out) {
                cerne::Random random(p.seed);
                std::uint64_t sum = 0;
                for (std::size_t i = 0; i < p.n; ++i) sum += work(random.next(), cost_of(p, i));
                out.add(sum);
            }
            std::uint64_t items() const { return input.size(); }
            std::uint64_t bytes() const { return input.size() * sizeof(std::uint64_t); }
        };
      `}`,
    },
  ],
  variants: [
    {
      id: 'fixas',
      label: 'Fatias fixas',
      summary: 'A mesma quantidade de itens por thread.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::atomic<std::uint64_t> total{0};
            world.team.run([&](unsigned id) {
                const auto [begin, end] = world.team.slice(world.input.size(), id);
                std::uint64_t sum = 0;
                for (std::size_t i = begin; i < end; ++i) sum += work(world.input[i], world.cost[i]);
                total.fetch_add(sum, std::memory_order_relaxed);
            });
            world.result = total.load(std::memory_order_relaxed);
        }
      `,
    },
    {
      id: 'demanda',
      label: 'Sob demanda (blocos de 16)',
      summary: 'Quem termina pega o próximo bloco de um contador atômico.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::atomic<std::uint64_t> total{0};
            std::atomic<std::size_t> next{0};
            world.team.run([&](unsigned) {
                constexpr std::size_t block = 16;
                std::uint64_t sum = 0;
                for (std::size_t begin = next.fetch_add(block, std::memory_order_relaxed); begin < world.input.size(); begin = next.fetch_add(block, std::memory_order_relaxed)) {
                    const std::size_t end = std::min(begin + block, world.input.size());
                    for (std::size_t i = begin; i < end; ++i) sum += work(world.input[i], world.cost[i]);
                }
                total.fetch_add(sum, std::memory_order_relaxed);
            });
            world.result = total.load(std::memory_order_relaxed);
        }
      `,
    },
    {
      id: 'intercalado',
      label: 'Intercalado (1 em cada p)',
      summary: 'Cada thread pega os itens id, id+p, id+2p…',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::atomic<std::uint64_t> total{0};
            world.team.run([&](unsigned id) {
                std::uint64_t sum = 0;
                for (std::size_t i = id; i < world.input.size(); i += world.team.size()) sum += work(world.input[i], world.cost[i]);
                total.fetch_add(sum, std::memory_order_relaxed);
            });
            world.result = total.load(std::memory_order_relaxed);
        }
      `,
    },
  ],
  baseline: 'fixas',
  initial: ['fixas', 'demanda'],
  tolerance: 0,
  n: { label: 'Itens', help: 'Cerca de 256 passos por item, em média.', options: options([256, 1024, 8192]) },
  arg: { label: 'Desequilíbrio', help: '0: custos iguais. 4: os últimos itens concentram o trabalho.', options: options([0, 1, 2, 4]) },
  threads: { help: 'Executores, contando a thread que chama.' },
  defaults: { n: 1024, arg: 2, threads: 4 },
  sweeps: ['arg', 'threads', 'n'],
  region: `Uma passada paralela completa. ${TEAM}`,
  limits: [CORES, 'O custo por item é conhecido e determinístico; em um jogo ele raramente é.'],
  predict: { ask: 'Com custos **iguais**, a divisão sob demanda será…', options: ['mais rápida', 'igual', 'um pouco mais lenta', 'muito mais lenta'] },
  task: 'Implemente fatias fixas em quantidade de **trabalho** (some os custos e divida pelo total acumulado). Quando ela ganha da divisão sob demanda?',
  analyze: ['Na anatomia das fatias fixas, qual é a diferença entre a primeira e a última thread a terminar?', 'O ganho da demanda cresce com o desequilíbrio?', 'Nesta máquina, com custos iguais, as fatias fixas terminam juntas? Os núcleos são iguais?'],
  explain: 'O que limita o tempo paralelo quando o trabalho é desigual, e como a anatomia mostra isso?',
  discussion: ['O tempo do lote é o da última thread. Com fatias iguais em quantidade e custos desiguais, as outras esperam. A divisão sob demanda troca esse desperdício por operações atômicas por bloco.', 'Com núcleos de velocidades diferentes, mesmo custos iguais ficam desequilibrados: a divisão sob demanda pode ganhar onde o modelo de executores iguais diria que não há o que ganhar.'],
  models: [{ id: 'jobs', why: 'filas, workers e caminho crítico' }],
};

const contencao: PerformanceExperiment = {
  id: 'contencao',
  lab: 'paralelo',
  title: 'Contenção: mutex, atômico e acumulador local',
  summary: 'Somar dano de muitas threads em um total comum, de três formas corretas.',
  problem: ['Cada thread processa golpes e soma o dano no total do grupo. As três formas são corretas e livres de data race. O que muda é quanto elas brigam pela mesma memória.'],
  shared: [
    {
      path: 'world.hpp',
      content: `${code`
        #pragma once
        #include "bench.hpp"

      `}\n${MIX}\n${code`
        // n golpes; arg: passos de cálculo por golpe, fora da parte compartilhada.
        struct World {
            cerne::Team team;
            std::size_t hits;
            unsigned steps;
            std::uint64_t result = 0;

            explicit World(const cerne::Params& p) : team(p.threads), hits(p.n), steps(static_cast<unsigned>(p.arg)) {}
            static std::uint64_t damage(std::size_t i, unsigned steps) { return work(static_cast<std::uint64_t>(i) + 1u, steps) & 255u; }
            void check(cerne::Check& out) const { out.add(result); }
            static void expect(const cerne::Params& p, int, cerne::Check& out) {
                std::uint64_t sum = 0;
                for (std::size_t i = 0; i < p.n; ++i) sum += damage(i, static_cast<unsigned>(p.arg));
                out.add(sum);
            }
            std::uint64_t items() const { return hits; }
            std::uint64_t bytes() const { return 0; }
        };
      `}`,
    },
  ],
  variants: [
    {
      id: 'mutex',
      label: 'Mutex por golpe',
      summary: 'Seção crítica curta, disputada por todas as threads.',
      code: code`
        #include "world.hpp"
        #include <mutex>

        void kernel(World& world) {
            std::mutex guard;
            std::uint64_t total = 0;
            world.team.run([&](unsigned id) {
                const auto [begin, end] = world.team.slice(world.hits, id);
                for (std::size_t i = begin; i < end; ++i) {
                    const std::uint64_t d = World::damage(i, world.steps);  // fora da seção crítica
                    const std::lock_guard lock(guard);
                    total += d;
                }
            });
            world.result = total;
        }
      `,
    },
    {
      id: 'atomico',
      label: 'Atômico por golpe',
      summary: 'fetch_add relaxed em uma variável compartilhada.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::atomic<std::uint64_t> total{0};
            world.team.run([&](unsigned id) {
                const auto [begin, end] = world.team.slice(world.hits, id);
                // relaxed basta: só a soma importa, e run() já ordena o fim das threads com a leitura abaixo.
                for (std::size_t i = begin; i < end; ++i) total.fetch_add(World::damage(i, world.steps), std::memory_order_relaxed);
            });
            world.result = total.load(std::memory_order_relaxed);
        }
      `,
    },
    {
      id: 'local',
      label: 'Acumulador local',
      summary: 'Cada thread soma em uma variável própria e publica uma vez.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::atomic<std::uint64_t> total{0};
            world.team.run([&](unsigned id) {
                const auto [begin, end] = world.team.slice(world.hits, id);
                std::uint64_t mine = 0;
                for (std::size_t i = begin; i < end; ++i) mine += World::damage(i, world.steps);
                total.fetch_add(mine, std::memory_order_relaxed);
            });
            world.result = total.load(std::memory_order_relaxed);
        }
      `,
    },
  ],
  baseline: 'mutex',
  tolerance: 0,
  n: { label: 'Golpes', help: 'Operações por chamada, somando todas as threads.', options: options([1024, 8192, 32_768]) },
  arg: { label: 'Passos por golpe', help: 'Trabalho independente entre uma atualização e a seguinte.', options: options([0, 8, 64, 512]) },
  threads: { help: 'Executores, contando a thread que chama.' },
  defaults: { n: 8192, arg: 8, threads: 4 },
  sweeps: ['threads', 'arg'],
  region: `Todos os golpes, de todas as threads. ${TEAM}`,
  limits: [CORES, 'A implementação do mutex é do sistema: tempo de espera ativa e política de justiça diferem entre macOS, Windows e Linux.'],
  predict: { ask: 'Com o mutex, passar de 1 para 4 threads vai…', options: ['reduzir o tempo', 'manter o tempo', 'aumentar o tempo', 'depende do trabalho fora da seção crítica'] },
  task: 'Mantenha o mutex, mas acumule localmente e trave uma vez a cada 64 golpes. Onde fica entre as três?',
  analyze: ['Com 1 thread, sem disputa, quanto custa cada forma por golpe?', 'Aumentar o trabalho por golpe muda a ordem das variantes? Por quê?', 'As trocas de contexto involuntárias e o tempo de CPU contam a mesma história que o tempo de parede?'],
  explain: 'Por que um programa correto e paralelo pode ficar mais lento a cada thread acrescentada?',
  discussion: ['Uma variável escrita por várias threads obriga a linha de cache dela a viajar de núcleo em núcleo, com atômico ou com mutex: as escritas se serializam. O mutex soma a isso a possibilidade de a thread dormir e ser acordada.', 'A melhor sincronização é a que não acontece: acumular em separado e combinar uma vez. Quando o trabalho independente entre atualizações é grande, as três formas convergem.'],
  models: [{ id: 'interleaving', why: 'por que a soma sem proteção perde atualizações' }, { id: 'memory-order', why: 'o que relaxed garante' }],
};

const falseSharing: PerformanceExperiment = {
  id: 'false-sharing',
  lab: 'paralelo',
  title: 'False sharing: contadores vizinhos',
  summary: 'Cada thread escreve só no seu contador. Os contadores dividem a mesma linha, ou não.',
  problem: ['Não há data race: cada thread tem o próprio contador. Mas contadores vizinhos moram na mesma linha de cache, e a coerência trabalha por linha, não por variável.'],
  terms: [{ term: 'false sharing', meaning: 'Threads que escrevem em variáveis diferentes, mas na mesma linha de cache, e por isso disputam a linha.' }],
  shared: [
    {
      path: 'world.hpp',
      content: code`
        #pragma once
        #include "bench.hpp"
        #if defined(_MSC_VER)
        #pragma warning(disable : 4324)  // o preenchimento por alinhamento é o assunto
        #endif

        // n: incrementos por thread.
        struct World {
            struct alignas(256) Padded {
                std::atomic<std::uint64_t> value{0};
            };
            cerne::Team team;
            std::size_t increments;
            alignas(256) std::atomic<std::uint64_t> packed[64] = {};
            Padded padded[64];
            std::uint64_t result = 0;

            explicit World(const cerne::Params& p) : team(p.threads), increments(p.n) {}
            void reset() {
                for (auto& c : packed) c.store(0, std::memory_order_relaxed);
                for (auto& c : padded) c.value.store(0, std::memory_order_relaxed);
            }
            void check(cerne::Check& out) const { out.add(result); }
            // Cada chamada acrescenta n por thread ao total.
            static void expect(const cerne::Params& p, int calls, cerne::Check& out) { out.add(static_cast<std::uint64_t>(p.n) * p.threads * static_cast<std::uint64_t>(calls)); }
            std::uint64_t items() const { return static_cast<std::uint64_t>(increments) * team.size(); }
            std::uint64_t bytes() const { return 0; }
        };
        // Leitura e escrita separadas: a variável é de uma thread só, então não é preciso fetch_add.
        inline void bump(std::atomic<std::uint64_t>& counter) { counter.store(counter.load(std::memory_order_relaxed) + 1, std::memory_order_relaxed); }
      `,
    },
  ],
  variants: [
    {
      id: 'vizinhos',
      label: 'Contadores vizinhos',
      summary: '8 bytes por thread, lado a lado.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            world.team.run([&](unsigned id) {
                for (std::size_t i = 0; i < world.increments; ++i) bump(world.packed[id]);
            });
            std::uint64_t sum = 0;
            for (const auto& c : world.packed) sum += c.load(std::memory_order_relaxed);
            world.result = sum;
        }
      `,
    },
    {
      id: 'separados',
      label: 'Um por bloco de 256 bytes',
      summary: 'Cada contador em linhas que ninguém mais escreve.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            world.team.run([&](unsigned id) {
                for (std::size_t i = 0; i < world.increments; ++i) bump(world.padded[id].value);
            });
            std::uint64_t sum = 0;
            for (const auto& c : world.padded) sum += c.value.load(std::memory_order_relaxed);
            world.result = sum;
        }
      `,
    },
    {
      id: 'local',
      label: 'Contador local, publicado no fim',
      summary: 'A linha compartilhada é escrita uma vez por thread.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            world.team.run([&](unsigned id) {
                std::uint64_t mine = world.packed[id].load(std::memory_order_relaxed);
                for (std::size_t i = 0; i < world.increments; ++i) {
                    ++mine;
                    cerne::keep(mine);  // sem isto, o laço inteiro vira uma soma
                }
                world.packed[id].store(mine, std::memory_order_relaxed);
            });
            std::uint64_t sum = 0;
            for (const auto& c : world.packed) sum += c.load(std::memory_order_relaxed);
            world.result = sum;
        }
      `,
    },
  ],
  baseline: 'vizinhos',
  tolerance: 0,
  n: { label: 'Incrementos por thread', help: 'O trabalho total cresce com as threads.', options: options([1024, 16_384, 131_072]) },
  threads: { help: 'O trabalho é por thread: o ideal é tempo constante, não tempo dividido.' },
  defaults: { n: 16_384, threads: 4 },
  sweeps: ['threads', 'n'],
  region: `Os incrementos de todas as threads e a soma final. ${TEAM}`,
  limits: [CORES, 'O tamanho da linha não é universal: 64 bytes na maioria dos x86-64, 128 nos processadores da Apple. O espaçamento de 256 cobre os dois.', 'Sem contadores de coerência, a disputa pela linha é inferida pela comparação com a versão separada.'],
  predict: { ask: 'Com 1 thread, contadores vizinhos e separados serão…', options: ['iguais', 'vizinhos mais rápidos', 'separados mais rápidos', 'impossível dizer'] },
  task: 'Encontre o menor espaçamento que elimina o efeito nesta máquina (8, 16, 32, 64, 128 bytes) e compare com a linha de cache declarada pelo sistema.',
  analyze: ['O tempo por incremento da versão vizinha cresce com as threads?', 'Por que a comparação com 1 thread é o controle deste experimento?', 'O que distingue false sharing de contenção verdadeira?'],
  explain: 'Se cada thread só escreve na própria variável, por que elas se atrapalham?',
  discussion: ['Antes de escrever, um núcleo precisa da linha inteira em estado exclusivo. Com variáveis de threads diferentes na mesma linha, cada escrita tira a linha dos outros. Não há erro no programa, e nenhum sanitizer reclama: é um custo, não um defeito.', 'Os incrementos são por thread: se não houvesse disputa nenhuma, o tempo ficaria constante ao acrescentar threads (até o número de núcleos iguais).'],
  models: [{ id: 'cache', why: 'a linha como unidade' }],
};

const granularidade: PerformanceExperiment = {
  id: 'granularidade',
  lab: 'paralelo',
  title: 'Granularidade: o tamanho da tarefa',
  summary: 'A mesma carga repartida em tarefas de 1 a 4096 itens.',
  problem: ['Tarefas pequenas equilibram melhor e custam mais para distribuir; tarefas grandes, o contrário. O tamanho certo depende do custo do item, e ele muda a cada máquina.'],
  shared: [
    {
      path: 'world.hpp',
      content: `${code`
        #pragma once
        #include "bench.hpp"

      `}\n${MIX}\n${code`
        // arg: itens por tarefa.
        struct World {
            cerne::Team team;
            std::vector<std::uint64_t> input;
            std::size_t task;
            std::uint64_t result = 0;
            static constexpr unsigned steps = 8;

            explicit World(const cerne::Params& p) : team(p.threads), input(p.n), task(static_cast<std::size_t>(p.arg)) {
                cerne::Random random(p.seed);
                for (std::uint64_t& v : input) v = random.next();
            }
            void check(cerne::Check& out) const { out.add(result); }
            static void expect(const cerne::Params& p, int, cerne::Check& out) {
                cerne::Random random(p.seed);
                std::uint64_t sum = 0;
                for (std::size_t i = 0; i < p.n; ++i) sum += work(random.next(), steps);
                out.add(sum);
            }
            std::uint64_t items() const { return input.size(); }
            std::uint64_t bytes() const { return input.size() * sizeof(std::uint64_t); }
        };
      `}`,
    },
  ],
  variants: [
    {
      id: 'serial',
      label: 'Serial',
      summary: 'Sem tarefas: a referência.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (const std::uint64_t x : world.input) sum += work(x, World::steps);
            world.result = sum;
        }
      `,
    },
    {
      id: 'atomico',
      label: 'Fila por contador atômico',
      summary: 'A próxima tarefa sai de um fetch_add.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::atomic<std::uint64_t> total{0};
            std::atomic<std::size_t> next{0};
            world.team.run([&](unsigned) {
                std::uint64_t sum = 0;
                for (std::size_t begin = next.fetch_add(world.task, std::memory_order_relaxed); begin < world.input.size(); begin = next.fetch_add(world.task, std::memory_order_relaxed)) {
                    const std::size_t end = std::min(begin + world.task, world.input.size());
                    for (std::size_t i = begin; i < end; ++i) sum += work(world.input[i], World::steps);
                }
                total.fetch_add(sum, std::memory_order_relaxed);
            });
            world.result = total.load(std::memory_order_relaxed);
        }
      `,
    },
    {
      id: 'mutex',
      label: 'Fila protegida por mutex',
      summary: 'A próxima tarefa sai de uma seção crítica.',
      code: code`
        #include "world.hpp"
        #include <mutex>

        void kernel(World& world) {
            std::atomic<std::uint64_t> total{0};
            std::mutex guard;
            std::size_t next = 0;
            world.team.run([&](unsigned) {
                std::uint64_t sum = 0;
                for (;;) {
                    std::size_t begin = 0;
                    {
                        const std::lock_guard lock(guard);
                        begin = next;
                        next += world.task;
                    }
                    if (begin >= world.input.size()) break;
                    const std::size_t end = std::min(begin + world.task, world.input.size());
                    for (std::size_t i = begin; i < end; ++i) sum += work(world.input[i], World::steps);
                }
                total.fetch_add(sum, std::memory_order_relaxed);
            });
            world.result = total.load(std::memory_order_relaxed);
        }
      `,
    },
  ],
  baseline: 'serial',
  tolerance: 0,
  n: { label: 'Itens', help: '8 passos de cálculo por item.', options: options([4096, 16_384, 65_536]) },
  arg: { label: 'Itens por tarefa', help: 'Quantos itens cada retirada da fila leva.', options: options([1, 4, 16, 64, 256, 1024, 4096]) },
  threads: { help: 'Executores, contando a thread que chama.' },
  defaults: { n: 16_384, arg: 64, threads: 4 },
  sweeps: ['arg', 'threads'],
  region: `Distribuir e executar todas as tarefas. ${TEAM}`,
  limits: [CORES],
  predict: { ask: 'Com 1 item por tarefa, a fila atômica com 4 threads será…', options: ['mais rápida que a serial', 'igual à serial', 'mais lenta que a serial', 'depende da máquina'] },
  task: 'Implemente um tamanho de tarefa que diminui ao longo da fila (grande no começo, pequeno no fim) e compare com o melhor tamanho fixo.',
  analyze: ['Qual é a faixa de tamanhos em que o tempo quase não muda?', 'O que limita em cada ponta da curva?', 'A fila com mutex tem o mesmo mínimo que a atômica?'],
  explain: 'Como você escolheria o tamanho de tarefa para um sistema novo, sem conhecer a máquina do jogador?',
  discussion: ['Na ponta das tarefas pequenas, cada item paga uma operação sobre uma linha disputada. Na ponta das grandes, sobra tempo ocioso no fim. Entre as duas costuma haver um platô largo: escolher o meio dele é mais robusto do que perseguir o mínimo.'],
  models: [{ id: 'jobs', why: 'filas e workers' }],
};

const despacho: PerformanceExperiment = {
  id: 'despacho',
  lab: 'paralelo',
  title: 'Despacho: quanto custa pedir ajuda',
  summary: 'Criar threads por chamada, acordar um grupo pronto, ou não paralelizar.',
  problem: ['Um job de 5 microssegundos não pode pagar 50 para ser despachado. Meça o preço do pedido antes de projetar o job system.'],
  shared: [
    {
      path: 'world.hpp',
      content: `${code`
        #pragma once
        #include "bench.hpp"

      `}\n${MIX}\n${code`
        // n: passos de cálculo no total, divididos entre os executores.
        struct World {
            cerne::Team team;
            unsigned workers;
            std::size_t steps;
            std::uint64_t result = 0;

            explicit World(const cerne::Params& p) : team(p.threads), workers(p.threads), steps(p.n) {}
            // Um executor faz a sua parte dos passos.
            static std::uint64_t part(unsigned id, unsigned workers, std::size_t steps) {
                const std::size_t mine = steps * (id + std::size_t{1}) / workers - steps * id / workers;
                return work(id + 1u, static_cast<unsigned>(mine));
            }
            void check(cerne::Check& out) const { out.add(result); }
            static void expect(const cerne::Params& p, int, cerne::Check& out) {
                std::uint64_t sum = 0;
                for (unsigned id = 0; id < p.threads; ++id) sum += part(id, p.threads, p.n);
                out.add(sum);
            }
            std::uint64_t items() const { return steps; }
            std::uint64_t bytes() const { return 0; }
        };
      `}`,
    },
  ],
  variants: [
    {
      id: 'serial',
      label: 'Sem despacho',
      summary: 'A mesma thread faz todas as partes.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (unsigned id = 0; id < world.workers; ++id) sum += World::part(id, world.workers, world.steps);
            world.result = sum;
        }
      `,
    },
    {
      id: 'threads',
      label: 'std::thread por chamada',
      summary: 'Cria, executa e junta threads novas toda vez.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::atomic<std::uint64_t> total{0};
            std::vector<std::thread> threads;
            threads.reserve(world.workers);
            for (unsigned id = 1; id < world.workers; ++id)
                threads.emplace_back([&world, &total, id] { total.fetch_add(World::part(id, world.workers, world.steps), std::memory_order_relaxed); });
            total.fetch_add(World::part(0, world.workers, world.steps), std::memory_order_relaxed);
            for (std::thread& t : threads) t.join();
            world.result = total.load(std::memory_order_relaxed);
        }
      `,
    },
    {
      id: 'grupo',
      label: 'Grupo persistente',
      summary: 'As threads já existem e esperam em um atômico.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::atomic<std::uint64_t> total{0};
            world.team.run([&](unsigned id) { total.fetch_add(World::part(id, world.workers, world.steps), std::memory_order_relaxed); });
            world.result = total.load(std::memory_order_relaxed);
        }
      `,
    },
  ],
  baseline: 'serial',
  tolerance: 0,
  n: { label: 'Passos no total', help: 'Trabalho dividido entre os executores.', options: options([64, 1024, 16_384, 262_144, 2_097_152]) },
  threads: { help: 'Executores, contando a thread que chama.' },
  defaults: { n: 16_384, threads: 4 },
  sweeps: ['n', 'threads'],
  plan: { minRegionMs: 5 },
  region: 'Pedir, executar e esperar. Na variante std::thread, criar e juntar está dentro da região, de propósito.',
  limits: [CORES, 'O grupo espera com std::atomic::wait: quanto tempo ele gira antes de dormir é decisão da biblioteca, e muda entre plataformas.'],
  predict: { ask: 'Criar 3 threads e juntá-las custa, por chamada, algo como…', options: ['dezenas de nanossegundos', 'microssegundos', 'dezenas ou centenas de microssegundos', 'milissegundos'] },
  task: 'Faça o grupo trabalhar só com os executores necessários: abaixo de um limiar de passos, use menos threads. Registre o limiar que escolheu e por quê.',
  analyze: ['A partir de quantos passos cada forma paralela ganha da serial?', 'Na anatomia, quanto custou criar o grupo? E acordá-lo?', 'Por que um despacho medido logo após o outro pode ser mais barato que o primeiro?'],
  explain: 'Que custo de despacho você usaria no orçamento de um job, e em que condição ele vale?',
  discussion: ['Criar uma thread pede uma pilha ao sistema, registra-a no escalonador e espera que ele a execute. Acordar uma que existe só paga a notificação e a volta ao núcleo. Se a thread ainda estava girando, nem isso.', 'Em um laço apertado de medição, as threads quase não chegam a dormir. Em um jogo, entre um despacho e outro passam milissegundos: o custo real pode ser maior que o medido aqui.'],
  models: [{ id: 'escalonamento', why: 'o que o escalonador faz com uma thread nova' }],
};

const particionamento: PerformanceExperiment = {
  id: 'particionamento',
  lab: 'paralelo',
  title: 'Particionamento: blocos × intercalado',
  summary: 'A mesma escrita paralela com cada thread em um trecho próprio, ou alternando elementos.',
  problem: ['Duas divisões com a mesma quantidade de trabalho por thread: trechos contíguos, ou um elemento para cada uma. O trabalho é igual. A memória não concorda.'],
  shared: [
    {
      path: 'world.hpp',
      content: code`
        #pragma once
        #include "bench.hpp"

        struct World {
            cerne::Team team;
            std::vector<std::uint32_t> input, output;
            std::uint32_t tick = 0;

            explicit World(const cerne::Params& p) : team(p.threads), input(p.n), output(p.n) {
                cerne::Random random(p.seed);
                for (std::uint32_t& v : input) v = static_cast<std::uint32_t>(random.next());
            }
            static std::uint32_t update(std::uint32_t x, std::uint32_t tick) { return (x ^ (x >> 15)) * 2246822519u + tick; }
            void check(cerne::Check& out) const {
                std::uint64_t hash = 14695981039346656037ull;
                for (const std::uint32_t v : output) hash = (hash ^ v) * 1099511628211ull;
                out.add(hash);
            }
            static void expect(const cerne::Params& p, int calls, cerne::Check& out) {
                World world(p);
                for (std::size_t i = p.n; i-- > 0;) world.output[i] = update(world.input[i], static_cast<std::uint32_t>(calls));
                world.check(out);
            }
            std::uint64_t items() const { return input.size(); }
            std::uint64_t bytes() const { return input.size() * 2 * sizeof(std::uint32_t); }
        };
      `,
    },
  ],
  variants: [
    {
      id: 'blocos',
      label: 'Trechos contíguos',
      summary: 'Cada thread escreve em um pedaço que ninguém mais toca, salvo nas bordas.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const std::uint32_t tick = ++world.tick;
            world.team.run([&](unsigned id) {
                const auto [begin, end] = world.team.slice(world.input.size(), id);
                for (std::size_t i = begin; i < end; ++i) world.output[i] = World::update(world.input[i], tick);
            });
        }
      `,
    },
    {
      id: 'intercalado',
      label: 'Intercalado',
      summary: 'A thread id escreve id, id+p, id+2p…',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const std::uint32_t tick = ++world.tick;
            const std::size_t workers = world.team.size();
            world.team.run([&](unsigned id) {
                for (std::size_t i = id; i < world.input.size(); i += workers) world.output[i] = World::update(world.input[i], tick);
            });
        }
      `,
    },
    {
      id: 'blocos-intercalados',
      label: 'Blocos de 64 elementos, intercalados',
      summary: 'Alterna, mas em pedaços de 256 bytes.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const std::uint32_t tick = ++world.tick;
            constexpr std::size_t block = 64;
            const std::size_t workers = world.team.size();
            world.team.run([&](unsigned id) {
                for (std::size_t first = id * block; first < world.input.size(); first += workers * block) {
                    const std::size_t end = std::min(first + block, world.input.size());
                    for (std::size_t i = first; i < end; ++i) world.output[i] = World::update(world.input[i], tick);
                }
            });
        }
      `,
    },
  ],
  baseline: 'blocos',
  tolerance: 0,
  n: { label: 'Elementos', help: '4 bytes lidos e 4 escritos por elemento.', options: options([1024, 16_384, 262_144, 1 << 21]) },
  threads: { help: 'Executores, contando a thread que chama.' },
  defaults: { n: 262_144, threads: 4 },
  sweeps: ['threads', 'n'],
  region: `Uma atualização completa do vetor de saída. ${TEAM}`,
  limits: [CORES, 'O compilador pode vetorizar o trecho contíguo e não o intercalado: parte da diferença pode existir até com 1 thread. Use o ponto de 1 thread como controle.'],
  predict: { ask: 'Com 1 thread, a variante intercalada será…', options: ['igual à contígua', 'mais lenta', 'mais rápida', 'depende do compilador'] },
  task: 'Alinhe as bordas dos trechos contíguos ao tamanho da linha de cache, para que duas threads nunca escrevam na mesma linha. A diferença aparece?',
  analyze: ['Quanto da diferença já existe com 1 thread?', 'A diferença cresce com o número de threads?', 'Blocos de 64 elementos bastam para se aproximar da contígua?'],
  explain: 'Separe os efeitos: vetorização, uso das linhas de cache e disputa entre threads. Que ponto da medição isola cada um?',
  discussion: ['Intercalar por elemento faz todas as threads escreverem em todas as linhas: é false sharing em escala. E cada thread aproveita só uma fração de cada linha que traz.', 'Com 1 thread não há disputa: a diferença que já aparece ali é do código gerado ou do passo do acesso. Subtrair esse ponto é o controle que transforma a suspeita em argumento.'],
  models: [{ id: 'localidade', why: 'linhas e ordem de acesso' }],
};

export const parallelExperiments: PerformanceExperiment[] = [escala, balanceamento, contencao, falseSharing, granularidade, despacho, particionamento];
