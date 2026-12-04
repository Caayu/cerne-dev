import { code } from '../../content/helpers.ts';
import { bytes, options, type PerformanceExperiment } from './types.ts';

const NO_MISSES = 'A Cerne não mede cache misses nem acessos à DRAM. O tempo é compatível com a explicação por cache, e não a prova: a evidência direta seria um contador.';

const percurso: PerformanceExperiment = {
  id: 'percurso',
  lab: 'memoria',
  title: 'Percurso: em ordem, embaralhado e encadeado',
  summary: 'Os mesmos elementos, a mesma soma, três ordens de acesso — e o conjunto de trabalho crescendo.',
  problem: ['Um vetor de índices diz quais componentes visitar. Se ele está em ordem, o percurso é sequencial; se foi embaralhado por inserções e remoções, é aleatório. Uma lista encadeada acrescenta outra coisa: o endereço do próximo só é conhecido depois de ler o atual.'],
  terms: [{ term: 'conjunto de trabalho', meaning: 'Os bytes distintos que um laço usa. Aqui: índices e valores.' }],
  shared: [
    {
      path: 'world.hpp',
      content: code`
        #pragma once
        #include "bench.hpp"

        struct World {
            std::vector<std::uint32_t> in_order, shuffled, next;
            std::vector<std::uint64_t> values;
            std::uint64_t result = 0;

            explicit World(const cerne::Params& p) : in_order(p.n), shuffled(p.n), next(p.n), values(p.n) {
                cerne::Random random(p.seed);
                for (std::size_t i = 0; i < p.n; ++i) in_order[i] = static_cast<std::uint32_t>(i);
                shuffled = in_order;
                cerne::shuffle(shuffled, random);
                // Um ciclo único que visita todos os elementos, na ordem embaralhada.
                for (std::size_t i = 0; i < p.n; ++i) next[shuffled[i]] = shuffled[(i + 1) % p.n];
                for (std::uint64_t& v : values) v = random.next() >> 32;
            }
            void check(cerne::Check& out) const { out.add(result); }
            static void expect(const cerne::Params& p, int, cerne::Check& out) {
                const World world(p);
                std::uint64_t sum = 0;
                for (const std::uint64_t v : world.values) sum += v;
                out.add(sum);
            }
            std::uint64_t items() const { return values.size(); }
            std::uint64_t bytes() const { return values.size() * (sizeof(std::uint64_t) + sizeof(std::uint32_t)); }
        };
      `,
    },
  ],
  variants: [
    {
      id: 'ordem',
      label: 'Índices em ordem',
      summary: 'Indireção por índice, percurso sequencial.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (const std::uint32_t i : world.in_order) sum += world.values[i];
            world.result = sum;
        }
      `,
    },
    {
      id: 'embaralhado',
      label: 'Índices embaralhados',
      summary: 'O mesmo laço, a mesma quantidade de leituras, outra ordem.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (const std::uint32_t i : world.shuffled) sum += world.values[i];
            world.result = sum;
        }
      `,
    },
    {
      id: 'encadeado',
      label: 'Encadeado (cada leitura depende da anterior)',
      summary: 'Segue o próximo: não há como adiantar a leitura seguinte.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::uint64_t sum = 0;
            std::uint32_t at = 0;
            for (std::size_t k = 0; k < world.next.size(); ++k) {
                sum += world.values[at];
                at = world.next[at];
            }
            world.result = sum;
        }
      `,
    },
  ],
  baseline: 'ordem',
  tolerance: 0,
  n: { label: 'Elementos', help: 'Cada elemento usa 12 bytes lógicos: 8 do valor e 4 do índice.', options: options([1024, 4096, 16_384, 65_536, 262_144, 1 << 20, 1 << 22], (v) => `${v.toLocaleString('pt-BR')} (${bytes(v * 12)})`) },
  defaults: { n: 262_144 },
  sweeps: ['n'],
  plan: { rounds: 12 },
  region: 'Um percurso completo. Índices e valores são montados antes.',
  limits: [NO_MISSES, 'A curva junta cache, TLB, prefetch e execução fora de ordem; nenhum deles é isolado aqui.'],
  predict: { ask: 'Com poucos elementos (12 KiB), embaralhar a ordem vai…', options: ['não fazer diferença visível', 'dobrar o tempo', 'multiplicar o tempo por 10 ou mais', 'reduzir o tempo'] },
  task: 'Processe os índices embaralhados em blocos: ordene cada bloco de 256 índices antes de percorrê-lo (pode ordenar uma cópia). A soma não muda. O custo da ordenação está dentro da região: ele se paga?',
  analyze: ['A partir de que tamanho as curvas se separam? Compare com os caches que o sistema declara para esta máquina.', 'A diferença entre embaralhado e encadeado aparece em todos os tamanhos?', 'Que contador você precisaria para afirmar "é cache miss"?'],
  explain: 'Por que o custo por elemento pode crescer com o conjunto de trabalho se o código executado por elemento é o mesmo?',
  discussion: [
    'Enquanto tudo cabe nas caches mais próximas, a ordem pouco importa. Quando deixa de caber, o percurso em ordem continua sendo previsível para o hardware que adianta leituras; o embaralhado não.',
    'No embaralhado, as leituras são independentes: o processador pode ter várias em andamento. No encadeado, cada endereço depende da leitura anterior e elas se enfileiram. A distância entre as duas curvas é uma evidência indireta desse paralelismo entre acessos.',
  ],
  models: [{ id: 'cache', why: 'hits e misses acesso a acesso, em um modelo' }, { id: 'localidade', why: 'a ordem do laço' }],
};

const stride: PerformanceExperiment = {
  id: 'stride',
  lab: 'memoria',
  title: 'Stride: o passo do percurso',
  summary: 'Os mesmos bytes somados, com passos de 1 a 64 elementos.',
  problem: ['Ler um componente de 4 bytes em uma estrutura de 64 é andar com passo 16. Aqui o laço visita **todos** os elementos em todos os casos; só muda o passo, e portanto quantas vezes cada linha é revisitada.'],
  terms: [{ term: 'stride', meaning: 'Distância, em elementos, entre um acesso e o seguinte.' }],
  shared: [
    {
      path: 'world.hpp',
      content: code`
        #pragma once
        #include "bench.hpp"

        struct World {
            std::vector<std::uint32_t> values;
            std::size_t stride = 1;
            std::uint64_t result = 0;

            explicit World(const cerne::Params& p) : values(p.n), stride(static_cast<std::size_t>(p.arg)) {
                cerne::Random random(p.seed);
                for (std::uint32_t& v : values) v = static_cast<std::uint32_t>(random.next());
            }
            void check(cerne::Check& out) const { out.add(result); }
            static void expect(const cerne::Params& p, int, cerne::Check& out) {
                const World world(p);
                std::uint64_t sum = 0;
                for (const std::uint32_t v : world.values) sum += v;
                out.add(sum);
            }
            std::uint64_t items() const { return values.size(); }
            std::uint64_t bytes() const { return values.size() * sizeof(std::uint32_t); }
        };
      `,
    },
  ],
  variants: [
    {
      id: 'sequencial',
      label: 'Sequencial (referência)',
      summary: 'Ignora o passo: o mesmo tempo em todos os pontos.',
      build: { vectorize: false },
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (std::size_t i = 0; i < world.values.size(); ++i) sum += world.values[i];
            world.result = sum;
        }
      `,
    },
    {
      id: 'passo',
      label: 'Com passo',
      summary: 'Percorre i, i+passo, i+2·passo…, para cada início.',
      build: { vectorize: false },
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const std::size_t n = world.values.size();
            const std::size_t stride = world.stride;
            std::uint64_t sum = 0;
            for (std::size_t first = 0; first < stride; ++first)
                for (std::size_t i = first; i < n; i += stride) sum += world.values[i];
            world.result = sum;
        }
      `,
    },
  ],
  baseline: 'sequencial',
  tolerance: 0,
  n: { label: 'Elementos (4 bytes)', help: 'Tamanho do vetor.', options: options([16_384, 262_144, 1 << 21, 1 << 23], (v) => bytes(v * 4)) },
  arg: { label: 'Passo (elementos)', help: 'Distância entre acessos consecutivos.', options: options([1, 2, 4, 8, 16, 32, 64, 128], (v) => `${v} (${v * 4} B)`) },
  defaults: { n: 1 << 21, arg: 16 },
  sweeps: ['arg', 'n'],
  plan: { rounds: 12 },
  region: 'A soma de todos os elementos.',
  limits: [NO_MISSES, 'As duas variantes vêm com vetorização desligada para que a diferença seja o acesso, não o SIMD. O MSVC não tem flag equivalente: nele, as duas começam com a vetorização ligada, e a diferença pode incluir o SIMD.'],
  predict: { ask: 'O tempo por elemento da variante com passo, quando o passo dobra…', options: ['dobra sempre', 'cresce até um certo passo e estabiliza', 'não muda', 'diminui'] },
  task: 'Troque a ordem dos dois laços da variante com passo, sem mudar o conjunto de elementos, e preveja a curva antes de medir.',
  analyze: ['Em que passo a curva muda de inclinação? Compare com a linha de cache declarada pelo sistema.', 'Com o vetor de 64 KiB a curva tem a mesma forma?', 'Com passo grande, o vetor de 8 MiB é diferente do de 32 MiB?'],
  explain: 'O que o passo muda no uso de cada linha de cache, se todos os elementos são lidos de qualquer modo?',
  discussion: ['Com passo menor que a linha, vários acessos seguidos aproveitam a mesma linha; a partir do tamanho dela, cada acesso toca uma linha nova, e cada linha é trazida de novo na volta seguinte se já tiver saído da cache. O tamanho da linha não é universal: 64 bytes na maioria dos x86-64, 128 nos processadores da Apple.'],
  models: [{ id: 'cache', why: 'linhas, conjuntos e substituição' }],
};

const linhasColunas: PerformanceExperiment = {
  id: 'linhas-colunas',
  lab: 'memoria',
  title: 'Linhas × colunas: transpor uma matriz',
  summary: 'O mesmo mapa percorrido por linha, por coluna e em blocos.',
  problem: ['Transpor um mapa de influência de n×n. Uma das matrizes é sempre percorrida contra a ordem da memória; a blocagem limita o estrago a um pedaço que cabe na cache.'],
  shared: [
    {
      path: 'world.hpp',
      content: code`
        #pragma once
        #include "bench.hpp"

        // n é o lado da matriz.
        struct World {
            std::size_t side;
            std::vector<std::uint32_t> input, output;

            explicit World(const cerne::Params& p) : side(p.n), input(p.n * p.n), output(p.n * p.n) {
                cerne::Random random(p.seed);
                for (std::uint32_t& v : input) v = static_cast<std::uint32_t>(random.next());
            }
            void check(cerne::Check& out) const {
                std::uint64_t hash = 14695981039346656037ull;
                for (const std::uint32_t v : output) hash = (hash ^ v) * 1099511628211ull;
                out.add(hash);
            }
            static void expect(const cerne::Params& p, int, cerne::Check& out) {
                World world(p);
                for (std::size_t k = 0; k < world.input.size(); ++k) world.output[(k % p.n) * p.n + k / p.n] = world.input[k];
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
      id: 'le-linhas',
      label: 'Lê por linha, escreve por coluna',
      summary: 'A entrada é sequencial; a saída salta.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const std::size_t side = world.side;
            for (std::size_t row = 0; row < side; ++row)
                for (std::size_t column = 0; column < side; ++column) world.output[column * side + row] = world.input[row * side + column];
        }
      `,
    },
    {
      id: 'escreve-linhas',
      label: 'Escreve por linha, lê por coluna',
      summary: 'O mesmo, com os laços trocados.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const std::size_t side = world.side;
            for (std::size_t column = 0; column < side; ++column)
                for (std::size_t row = 0; row < side; ++row) world.output[column * side + row] = world.input[row * side + column];
        }
      `,
    },
    {
      id: 'blocos',
      label: 'Em blocos de 16×16',
      summary: 'Cada bloco cabe em poucas linhas de cache de cada matriz.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            constexpr std::size_t block = 16;
            const std::size_t side = world.side;
            for (std::size_t r0 = 0; r0 < side; r0 += block)
                for (std::size_t c0 = 0; c0 < side; c0 += block)
                    for (std::size_t row = r0; row < std::min(side, r0 + block); ++row)
                        for (std::size_t column = c0; column < std::min(side, c0 + block); ++column) world.output[column * side + row] = world.input[row * side + column];
        }
      `,
    },
  ],
  baseline: 'le-linhas',
  tolerance: 0,
  n: { label: 'Lado da matriz', help: 'A matriz tem lado × lado elementos de 4 bytes.', options: options([32, 64, 128, 256, 512, 1000, 1024, 2048], (v) => `${v} (${bytes(v * v * 4)})`) },
  defaults: { n: 1024 },
  sweeps: ['n'],
  plan: { rounds: 12 },
  region: 'Uma transposição completa, fora do lugar.',
  limits: [NO_MISSES, 'Lados que são potências de dois podem colidir em conjuntos da cache: compare 1000 com 1024.'],
  predict: { ask: 'Com lado 1024, a versão em blocos será…', options: ['mais rápida que as duas', 'igual à melhor das duas', 'mais lenta: tem quatro laços', 'depende da arquitetura'] },
  task: 'Encontre o tamanho de bloco mais rápido nesta máquina para lado 1024, e verifique se ele continua o melhor para 1000.',
  analyze: ['Ler por linha e escrever por coluna é igual a fazer o contrário? Por que poderia não ser?', 'O lado 1024 é proporcionalmente pior que o 1000? O que explicaria isso?', 'Em matrizes pequenas, a blocagem ajuda ou atrapalha?'],
  explain: 'O que a blocagem muda no número de linhas de cache que precisam estar presentes ao mesmo tempo?',
  discussion: ['Escrever fora de ordem costuma custar mais do que ler fora de ordem: a linha de destino precisa ser obtida antes de ser modificada. Mas o compilador pode vetorizar uma das formas e não a outra, e isso se mistura ao efeito de cache. Compare o Assembly antes de atribuir a causa.', 'Com lado potência de dois, elementos da mesma coluna caem em poucos conjuntos da cache e se expulsam mutuamente. É o mesmo laço, com um lado vizinho, e outra curva.'],
  models: [{ id: 'localidade', why: 'linhas, colunas, transposta e blocagem em um modelo de cache' }, { id: 'cache', why: 'conflitos de conjunto' }],
};

const BODY = {
  aos: code`
    #pragma once
    #include <cstddef>
    #include <vector>

    // Entidade inteira contígua: 64 bytes, dos quais a atualização de posição usa 24.
    struct Entity {
        float px, py, pz, vx, vy, vz;
        float health, armor, stamina, morale;
        int faction, state, target, animation, sound, flags;
    };
    struct Bodies {
        std::vector<Entity> all;
        void resize(std::size_t n) { all.resize(n); }
        void set(std::size_t i, const float (&p)[3], const float (&v)[3]) {
            all[i] = Entity{p[0], p[1], p[2], v[0], v[1], v[2], 100.0f, 1.0f, 50.0f, 0.5f, static_cast<int>(i % 5), 0, -1, 0, 0, 0};
        }
        float x(std::size_t i) const { return all[i].px; }
        float y(std::size_t i) const { return all[i].py; }
        float z(std::size_t i) const { return all[i].pz; }
        float health(std::size_t i) const { return all[i].health; }
    };
  `,
  soa: code`
    #pragma once
    #include <cstddef>
    #include <vector>

    // Um vetor por atributo.
    struct Bodies {
        std::vector<float> px, py, pz, vx, vy, vz, hp, armor, stamina, morale;
        std::vector<int> faction, state, target, animation, sound, flags;
        void resize(std::size_t n) {
            for (auto* f : {&px, &py, &pz, &vx, &vy, &vz, &hp, &armor, &stamina, &morale}) f->resize(n);
            for (auto* i : {&faction, &state, &target, &animation, &sound, &flags}) i->resize(n);
        }
        void set(std::size_t i, const float (&p)[3], const float (&v)[3]) {
            px[i] = p[0]; py[i] = p[1]; pz[i] = p[2];
            vx[i] = v[0]; vy[i] = v[1]; vz[i] = v[2];
            hp[i] = 100.0f; armor[i] = 1.0f; stamina[i] = 50.0f; morale[i] = 0.5f;
            faction[i] = static_cast<int>(i % 5); target[i] = -1;
        }
        float x(std::size_t i) const { return px[i]; }
        float y(std::size_t i) const { return py[i]; }
        float z(std::size_t i) const { return pz[i]; }
        float health(std::size_t i) const { return hp[i]; }
    };
  `,
  hot: code`
    #pragma once
    #include <cstddef>
    #include <vector>

    // Dividida pelo uso: o que se move junto fica junto, o resto sai do caminho.
    struct Motion {
        float px, py, pz, vx, vy, vz;
    };
    struct Rest {
        float health, armor, stamina, morale;
        int faction, state, target, animation, sound, flags;
    };
    struct Bodies {
        std::vector<Motion> motion;
        std::vector<Rest> rest;
        void resize(std::size_t n) { motion.resize(n); rest.resize(n); }
        void set(std::size_t i, const float (&p)[3], const float (&v)[3]) {
            motion[i] = Motion{p[0], p[1], p[2], v[0], v[1], v[2]};
            rest[i] = Rest{100.0f, 1.0f, 50.0f, 0.5f, static_cast<int>(i % 5), 0, -1, 0, 0, 0};
        }
        float x(std::size_t i) const { return motion[i].px; }
        float y(std::size_t i) const { return motion[i].py; }
        float z(std::size_t i) const { return motion[i].pz; }
        float health(std::size_t i) const { return rest[i].health; }
    };
  `,
};

const aosSoa: PerformanceExperiment = {
  id: 'aos-soa',
  lab: 'memoria',
  title: 'AoS × SoA: integrar posições',
  summary: 'p += v·dt com três organizações dos mesmos dados.',
  problem: ['A entidade tem 64 bytes; integrar a posição usa 24. Em AoS, os outros 40 vêm de carona em cada linha de cache. Em SoA, cada atributo é um vetor próprio. Separar "quente" de "frio" fica no meio.'],
  terms: [{ term: 'AoS / SoA', meaning: 'Array of Structures (cada entidade contígua) e Structure of Arrays (cada atributo contíguo).' }],
  shared: [
    {
      path: 'world.hpp',
      content: code`
        #pragma once
        #include "bench.hpp"
        #include "layout.hpp"

        // layout.hpp define Bodies e é próprio de cada variante.
        struct World {
            Bodies bodies;
            std::size_t count;
            float dt = 0.0078125f;  // 1/128: exato em binário

            explicit World(const cerne::Params& p) : count(p.n) {
                bodies.resize(p.n);
                cerne::Random random(p.seed);
                for (std::size_t i = 0; i < p.n; ++i) {
                    const float position[3] = {random.quantized(0, 64), random.quantized(0, 64), random.quantized(0, 64)};
                    const float velocity[3] = {random.quantized(-4, 4), random.quantized(-4, 4), random.quantized(-4, 4)};
                    bodies.set(i, position, velocity);
                }
            }
            void check(cerne::Check& out) const {
                double x = 0, y = 0, z = 0, h = 0;
                for (std::size_t i = 0; i < count; ++i) {
                    x += static_cast<double>(bodies.x(i)) * static_cast<double>(i % 97 + 1);
                    y += static_cast<double>(bodies.y(i)) * static_cast<double>(i % 89 + 1);
                    z += static_cast<double>(bodies.z(i)) * static_cast<double>(i % 83 + 1);
                    h += static_cast<double>(bodies.health(i));
                }
                out.add(x);
                out.add(y);
                out.add(z);
                out.add(h);
            }
            // Sorteia de novo a mesma sequência e integra em double.
            static void expect(const cerne::Params& p, int calls, cerne::Check& out) {
                cerne::Random random(p.seed);
                double sum[3] = {0, 0, 0};
                for (std::size_t i = 0; i < p.n; ++i) {
                    double position[3], velocity[3];
                    for (double& v : position) v = static_cast<double>(random.quantized(0, 64));
                    for (double& v : velocity) v = static_cast<double>(random.quantized(-4, 4));
                    const double weight[3] = {static_cast<double>(i % 97 + 1), static_cast<double>(i % 89 + 1), static_cast<double>(i % 83 + 1)};
                    for (int k = 0; k < 3; ++k) sum[k] += (position[k] + velocity[k] * 0.0078125 * calls) * weight[k];
                }
                for (const double s : sum) out.add(s);
                out.add(100.0 * static_cast<double>(p.n));
            }
            std::uint64_t items() const { return count; }
            // Lógicos: seis floats lidos e três escritos por entidade, em qualquer organização.
            std::uint64_t bytes() const { return count * 9 * sizeof(float); }
        };
      `,
    },
  ],
  variants: [
    {
      id: 'aos',
      label: 'AoS (entidade de 64 bytes)',
      summary: 'Todos os atributos da entidade juntos.',
      files: [{ path: 'layout.hpp', content: BODY.aos }],
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const float dt = world.dt;
            for (Entity& e : world.bodies.all) {
                e.px += e.vx * dt;
                e.py += e.vy * dt;
                e.pz += e.vz * dt;
            }
        }
      `,
    },
    {
      id: 'soa',
      label: 'SoA (um vetor por atributo)',
      summary: 'Só os seis vetores usados são tocados.',
      files: [{ path: 'layout.hpp', content: BODY.soa }],
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const float dt = world.dt;
            const std::size_t n = world.count;
            Bodies& b = world.bodies;
            // Um laço por eixo: cada um lê um vetor e atualiza outro.
            for (std::size_t i = 0; i < n; ++i) b.px[i] += b.vx[i] * dt;
            for (std::size_t i = 0; i < n; ++i) b.py[i] += b.vy[i] * dt;
            for (std::size_t i = 0; i < n; ++i) b.pz[i] += b.vz[i] * dt;
        }
      `,
    },
    {
      id: 'quente-frio',
      label: 'Quente/frio (24 bytes usados juntos)',
      summary: 'AoS só do que a atualização usa; o resto em outro vetor.',
      files: [{ path: 'layout.hpp', content: BODY.hot }],
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const float dt = world.dt;
            for (Motion& m : world.bodies.motion) {
                m.px += m.vx * dt;
                m.py += m.vy * dt;
                m.pz += m.vz * dt;
            }
        }
      `,
    },
  ],
  baseline: 'aos',
  tolerance: 1e-6,
  n: { label: 'Entidades', help: 'Cada uma ocupa 64 bytes no total, em qualquer organização.', options: options([64, 1024, 16_384, 131_072, 524_288], (v) => `${v.toLocaleString('pt-BR')} (${bytes(v * 64)})`) },
  defaults: { n: 131_072 },
  sweeps: ['n'],
  plan: { rounds: 12 },
  region: 'A integração de todas as entidades, uma vez.',
  limits: [NO_MISSES, 'A vetorização automática também muda entre as organizações: SoA é mais fácil de vetorizar. Para separar os dois efeitos, desligue a vetorização nas três.'],
  predict: { ask: 'Com 64 entidades (4 KiB), a SoA será…', options: ['mais rápida', 'igual', 'mais lenta', 'depende da vetorização'] },
  task: 'Implemente uma AoSoA: blocos de 8 entidades, cada atributo um vetor de 8 dentro do bloco. Só o layout.hpp e o kernel da sua variante mudam.',
  starter: {
    files: [{ path: 'layout.hpp', content: BODY.hot }],
    code: code`
      #include "world.hpp"

      void kernel(World& world) {
          const float dt = world.dt;
          // Parte de uma organização quente/fria, já correta. Em layout.hpp, troque Motion por blocos em que cada
          // atributo é um vetor curto, e reescreva este laço em duas camadas: por bloco e dentro do bloco. Quem
          // trata as entidades que sobram quando o total não é múltiplo do tamanho do bloco?
          for (Motion& m : world.bodies.motion) {
              m.px += m.vx * dt;
              m.py += m.vy * dt;
              m.pz += m.vz * dt;
          }
      }
    `,
  },
  analyze: ['A vantagem da SoA cresce com o número de entidades? Em que tamanho?', 'Com a vetorização desligada, quanto da diferença sobra?', 'Quente/frio se aproxima de qual das outras duas?'],
  explain: 'Separe os dois efeitos — bytes trazidos à toa e vetorização — e diga que medição sustenta cada um.',
  discussion: ['Em conjuntos pequenos, tudo cabe na cache mais próxima e o que resta é a qualidade do código gerado. Em conjuntos grandes, a AoS traz 64 bytes por entidade para usar 24, e a diferença passa a ser de tráfego.', 'A SoA não é sempre a melhor: uma lógica que usa muitos atributos da mesma entidade prefere-os juntos. O experimento "Seleção de atributos" mede esse outro lado.'],
  models: [{ id: 'aos-soa', why: 'que bytes cada organização toca' }, { id: 'simd', why: 'lanes e organização' }],
};

const selecao: PerformanceExperiment = {
  id: 'selecao-atributos',
  lab: 'memoria',
  title: 'Seleção de atributos: quantos você usa?',
  summary: 'AoS e SoA lendo de 1 a 16 atributos por entidade, em ordem sorteada.',
  problem: ['A regra "SoA é melhor" vale quando o laço usa poucos atributos em sequência. Um sistema de IA que visita entidades em ordem qualquer e usa muitos atributos de cada uma é o caso oposto.'],
  shared: [
    {
      path: 'world.hpp',
      content: code`
        #pragma once
        #include "bench.hpp"
        #include "layout.hpp"

        // 16 atributos de 4 bytes por entidade. arg: quantos são lidos, de 1 a 16.
        struct World {
            static constexpr std::size_t attributes = 16;
            Table table;
            std::vector<std::uint32_t> visit;  // ordem sorteada de visita
            std::size_t used;
            std::uint64_t result = 0;

            explicit World(const cerne::Params& p) : visit(p.n), used(static_cast<std::size_t>(p.arg)) {
                table.resize(p.n);
                cerne::Random random(p.seed);
                for (std::size_t i = 0; i < p.n; ++i) {
                    visit[i] = static_cast<std::uint32_t>(i);
                    for (std::size_t a = 0; a < attributes; ++a) table.at(i, a) = static_cast<std::uint32_t>(random.next());
                }
                cerne::shuffle(visit, random);
            }
            void check(cerne::Check& out) const { out.add(result); }
            static void expect(const cerne::Params& p, int, cerne::Check& out) {
                cerne::Random random(p.seed);
                std::uint64_t sum = 0;
                for (std::size_t i = 0; i < p.n; ++i)
                    for (std::size_t a = 0; a < attributes; ++a) {
                        const auto v = static_cast<std::uint32_t>(random.next());
                        if (a < static_cast<std::size_t>(p.arg)) sum += v;
                    }
                out.add(sum);
            }
            std::uint64_t items() const { return visit.size(); }
            std::uint64_t bytes() const { return visit.size() * (used * sizeof(std::uint32_t) + sizeof(std::uint32_t)); }
        };
      `,
    },
  ],
  variants: [
    {
      id: 'aos',
      label: 'AoS',
      summary: 'Os 16 atributos da entidade lado a lado.',
      files: [
        {
          path: 'layout.hpp',
          content: code`
            #pragma once
            #include <array>
            #include <cstddef>
            #include <cstdint>
            #include <vector>

            struct Table {
                std::vector<std::array<std::uint32_t, 16>> rows;
                void resize(std::size_t n) { rows.resize(n); }
                std::uint32_t& at(std::size_t entity, std::size_t attribute) { return rows[entity][attribute]; }
                std::uint32_t at(std::size_t entity, std::size_t attribute) const { return rows[entity][attribute]; }
            };
          `,
        },
      ],
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const Table& table = world.table;
            const std::size_t used = world.used;
            std::uint64_t sum = 0;
            for (const std::uint32_t entity : world.visit)
                for (std::size_t a = 0; a < used; ++a) sum += table.at(entity, a);
            world.result = sum;
        }
      `,
    },
    {
      id: 'soa',
      label: 'SoA',
      summary: 'Um vetor por atributo.',
      files: [
        {
          path: 'layout.hpp',
          content: code`
            #pragma once
            #include <array>
            #include <cstddef>
            #include <cstdint>
            #include <vector>

            struct Table {
                std::array<std::vector<std::uint32_t>, 16> columns;
                void resize(std::size_t n) { for (auto& c : columns) c.resize(n); }
                std::uint32_t& at(std::size_t entity, std::size_t attribute) { return columns[attribute][entity]; }
                std::uint32_t at(std::size_t entity, std::size_t attribute) const { return columns[attribute][entity]; }
            };
          `,
        },
      ],
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const Table& table = world.table;
            const std::size_t used = world.used;
            std::uint64_t sum = 0;
            for (const std::uint32_t entity : world.visit)
                for (std::size_t a = 0; a < used; ++a) sum += table.at(entity, a);
            world.result = sum;
        }
      `,
    },
    {
      id: 'soa-colunas',
      label: 'SoA, coluna por coluna',
      summary: 'A mesma soma com os laços trocados: todas as entidades de um atributo por vez.',
      files: [
        {
          path: 'layout.hpp',
          content: code`
            #pragma once
            #include <array>
            #include <cstddef>
            #include <cstdint>
            #include <vector>

            struct Table {
                std::array<std::vector<std::uint32_t>, 16> columns;
                void resize(std::size_t n) { for (auto& c : columns) c.resize(n); }
                std::uint32_t& at(std::size_t entity, std::size_t attribute) { return columns[attribute][entity]; }
                std::uint32_t at(std::size_t entity, std::size_t attribute) const { return columns[attribute][entity]; }
            };
          `,
        },
      ],
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const Table& table = world.table;
            std::uint64_t sum = 0;
            for (std::size_t a = 0; a < world.used; ++a) {
                const std::vector<std::uint32_t>& column = table.columns[a];
                for (const std::uint32_t entity : world.visit) sum += column[entity];
            }
            world.result = sum;
        }
      `,
    },
  ],
  baseline: 'aos',
  initial: ['aos', 'soa'],
  tolerance: 0,
  n: { label: 'Entidades', help: '64 bytes de atributos por entidade.', options: options([1024, 16_384, 131_072], (v) => `${v.toLocaleString('pt-BR')} (${bytes(v * 64)})`) },
  arg: { label: 'Atributos lidos', help: 'De 16 disponíveis.', options: options([1, 2, 4, 8, 12, 16]) },
  defaults: { n: 131_072, arg: 4 },
  sweeps: ['arg', 'n'],
  plan: { rounds: 12 },
  region: 'Uma visita a todas as entidades, na ordem sorteada.',
  limits: [NO_MISSES],
  predict: { ask: 'Lendo os 16 atributos em ordem sorteada, a SoA será…', options: ['mais rápida', 'igual', 'mais lenta', 'depende do tamanho'] },
  task: 'Escreva uma variante híbrida: agrupe em uma mesma linha os 4 atributos mais usados e deixe os outros em colunas.',
  starter: {
    files: [
      {
        path: 'layout.hpp',
        content: code`
          #pragma once
          #include <array>
          #include <cstddef>
          #include <cstdint>
          #include <vector>

          struct Table {
              // Hoje todos os atributos estão em colunas. Decida quais ficam juntos por entidade e quais continuam
              // separados; at() precisa continuar respondendo por qualquer atributo de 0 a 15.
              std::array<std::vector<std::uint32_t>, 16> columns;
              void resize(std::size_t n) { for (auto& c : columns) c.resize(n); }
              std::uint32_t& at(std::size_t entity, std::size_t attribute) { return columns[attribute][entity]; }
              std::uint32_t at(std::size_t entity, std::size_t attribute) const { return columns[attribute][entity]; }
          };
        `,
      },
    ],
    code: code`
      #include "world.hpp"

      void kernel(World& world) {
          const Table& table = world.table;
          std::uint64_t sum = 0;
          // Correto com qualquer organização, porque passa por at(). Com a híbrida, o acesso aos atributos agrupados
          // pode dispensar a escolha feita a cada leitura.
          for (const std::uint32_t entity : world.visit)
              for (std::size_t a = 0; a < world.used; ++a) sum += table.at(entity, a);
          world.result = sum;
      }
    `,
  },
  analyze: ['Com quantos atributos as curvas de AoS e SoA se separam?', 'Trocar a ordem dos laços na SoA mudou o resultado? E o tempo?', 'Que padrão de acesso do seu jogo se parece com cada ponta da curva?'],
  explain: 'Quando o acesso é aleatório, o que decide o custo: quantos bytes você usa, ou quantas linhas distintas você toca?',
  discussion: ['Em ordem sorteada, cada atributo de uma SoA está em uma linha diferente: ler k atributos toca até k linhas. Na AoS de 64 bytes, os 16 atributos cabem em uma ou duas linhas. Com 1 atributo, a SoA carrega menos bytes inúteis; com muitos, a AoS toca menos linhas.'],
  models: [{ id: 'aos-soa', why: 'bytes úteis por linha' }],
};

const padding: PerformanceExperiment = {
  id: 'padding',
  lab: 'memoria',
  title: 'Padding: a ordem dos membros',
  summary: 'Os mesmos membros em outra ordem: o struct encolhe, e o laço?',
  problem: ['Um componente declarado na ordem em que foi pensado pode ter mais preenchimento que dados. Reordenar os membros encolhe o struct sem mudar nenhum algoritmo. Encolher também acelera?'],
  shared: [
    {
      path: 'world.hpp',
      content: code`
        #pragma once
        #include "bench.hpp"
        #include "layout.hpp"

        // layout.hpp define Component, com os membros active, level, team, score, weight e owner.
        struct World {
            std::vector<Component> components;
            std::uint64_t result = 0;

            explicit World(const cerne::Params& p) : components(p.n) {
                cerne::Random random(p.seed);
                for (Component& c : components) {
                    c.active = random.below(2) == 1;
                    c.level = static_cast<std::uint8_t>(random.below(60));
                    c.team = static_cast<std::uint16_t>(random.below(8));
                    c.score = random.next() >> 40;
                    c.weight = static_cast<std::uint32_t>(random.below(1000));
                    c.owner = random.next() >> 32;
                }
            }
            void check(cerne::Check& out) const { out.add(result); }
            static void expect(const cerne::Params& p, int, cerne::Check& out) {
                const World world(p);
                std::uint64_t sum = 0;
                for (auto it = world.components.rbegin(); it != world.components.rend(); ++it) sum += it->score + it->weight * static_cast<std::uint64_t>(it->level) + it->team;
                out.add(sum);
            }
            std::uint64_t items() const { return components.size(); }
            // Lógicos: os membros lidos, sem o preenchimento.
            std::uint64_t bytes() const { return components.size() * (8 + 4 + 1 + 2); }
        };
      `,
    },
  ],
  variants: [
    {
      id: 'declarado',
      label: 'Ordem de declaração original',
      summary: 'Pequenos e grandes alternados: 40 bytes nas ABIs usadas aqui.',
      files: [
        {
          path: 'layout.hpp',
          content: code`
            #pragma once
            #include <cstdint>

            struct Component {
                bool active;
                std::uint64_t score;
                std::uint8_t level;
                std::uint32_t weight;
                std::uint16_t team;
                std::uint64_t owner;
            };
            static_assert(sizeof(Component) == 40);
          `,
        },
      ],
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (const Component& c : world.components) sum += c.score + c.weight * static_cast<std::uint64_t>(c.level) + c.team;
            world.result = sum;
        }
      `,
    },
    {
      id: 'reordenado',
      label: 'Do maior para o menor',
      summary: 'Os mesmos membros em 24 bytes.',
      files: [
        {
          path: 'layout.hpp',
          content: code`
            #pragma once
            #include <cstdint>

            struct Component {
                std::uint64_t score;
                std::uint64_t owner;
                std::uint32_t weight;
                std::uint16_t team;
                std::uint8_t level;
                bool active;
            };
            static_assert(sizeof(Component) == 24);
          `,
        },
      ],
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (const Component& c : world.components) sum += c.score + c.weight * static_cast<std::uint64_t>(c.level) + c.team;
            world.result = sum;
        }
      `,
    },
  ],
  baseline: 'declarado',
  tolerance: 0,
  n: { label: 'Componentes', help: 'O vetor inteiro é percorrido.', options: options([256, 4096, 65_536, 1 << 20], (v) => `${v.toLocaleString('pt-BR')} (${bytes(v * 24)} reordenado)`) },
  defaults: { n: 65_536 },
  sweeps: ['n'],
  plan: { rounds: 12 },
  region: 'Uma passada sequencial somando quatro membros.',
  limits: [NO_MISSES, 'O tamanho do struct vem do static_assert, conferido na compilação; em outra ABI ele falha em vez de mentir.'],
  predict: { ask: 'Com 256 componentes, o struct menor será…', options: ['mais rápido na proporção 40/24', 'um pouco mais rápido', 'igual', 'mais lento'] },
  task: 'Experimente separar `owner` e `active`, que o laço não usa, em outro vetor. Quanto o componente "quente" passa a ter?',
  analyze: ['O ganho aparece em todos os tamanhos? Onde começa?', 'A proporção do ganho chega perto da proporção dos tamanhos?', 'O Assembly do laço mudou além dos deslocamentos?'],
  explain: 'Por que um struct menor pode não acelerar nada quando tudo já cabe na cache?',
  discussion: ['Com o vetor na cache mais próxima, o laço é limitado pelo cálculo, não pela leitura: menos bytes não ajudam. Quando o vetor passa do que cabe, cada linha trazida carrega mais componentes úteis. A curva de tamanho mostra a transição; o número de um único tamanho não.'],
  models: [{ id: 'layout', why: 'alinhamento, padding e offsets por ABI' }],
};

const alocacao: PerformanceExperiment = {
  id: 'alocacao',
  lab: 'memoria',
  title: 'Alocação: uma a uma, em bloco e em arena',
  summary: 'Nascem e morrem n projéteis por chamada. A alocação está dentro da região, de propósito.',
  problem: ['Um tiroteio cria e destrói centenas de projéteis por segundo. Cada um com seu `new` e `delete`? Um vetor por leva? Uma arena que é esvaziada de uma vez?'],
  terms: [{ term: 'arena', meaning: 'Bloco de memória de onde se tira pedaços em sequência e que se libera inteiro de uma vez.' }],
  shared: [
    {
      path: 'world.hpp',
      content: code`
        #pragma once
        #include "bench.hpp"

        struct Projectile {
            std::uint64_t id;
            std::uint32_t damage, ttl;
            float x, y, z, vx, vy, vz;
        };

        struct World {
            std::size_t count;
            std::uint64_t result = 0;
            std::vector<std::byte> arena;          // para a variante em arena: já reservada
            std::vector<Projectile*> live;         // ponteiros vivos, já reservados

            explicit World(const cerne::Params& p) : count(p.n), arena(p.n * sizeof(Projectile) + alignof(Projectile)) { live.reserve(p.n); }
            static Projectile make(std::size_t i) {
                const auto k = static_cast<std::uint32_t>(i);
                return {i, k * 7u + 3u, 100u + k % 50u, 0.0f, 0.0f, 0.0f, 1.0f, 2.0f, 3.0f};
            }
            void check(cerne::Check& out) const { out.add(result); }
            static void expect(const cerne::Params& p, int, cerne::Check& out) {
                std::uint64_t sum = 0;
                for (std::size_t i = 0; i < p.n; ++i) sum += i + (i * 7 + 3) * (100 + i % 50);
                out.add(sum);
            }
            std::uint64_t items() const { return count; }
            std::uint64_t bytes() const { return count * sizeof(Projectile); }
        };
        // O trabalho com cada projétil é o mesmo nas três variantes.
        inline std::uint64_t use(const Projectile& p) { return p.id + static_cast<std::uint64_t>(p.damage) * p.ttl; }
      `,
    },
  ],
  variants: [
    {
      id: 'individual',
      label: 'new e delete por projétil',
      summary: 'Uma alocação e uma liberação por objeto.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            for (std::size_t i = 0; i < world.count; ++i) world.live.push_back(new Projectile(World::make(i)));
            std::uint64_t sum = 0;
            for (const Projectile* p : world.live) sum += use(*p);
            for (const Projectile* p : world.live) delete p;
            world.live.clear();
            world.result = sum;
        }
      `,
    },
    {
      id: 'bloco',
      label: 'Um vetor por leva',
      summary: 'Uma alocação para todos; a destruição é do vetor.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::vector<Projectile> all;
            all.reserve(world.count);
            for (std::size_t i = 0; i < world.count; ++i) all.push_back(World::make(i));
            std::uint64_t sum = 0;
            for (const Projectile& p : all) sum += use(p);
            world.result = sum;
        }
      `,
    },
    {
      id: 'arena',
      label: 'Arena reaproveitada',
      summary: 'Memória já reservada; criar é avançar um ponteiro, destruir é voltar ao começo.',
      code: code`
        #include "world.hpp"
        #include <new>

        void kernel(World& world) {
            void* at = world.arena.data();
            std::size_t space = world.arena.size();
            std::align(alignof(Projectile), world.count * sizeof(Projectile), at, space);
            // Placement new: constrói no endereço dado, sem pedir memória.
            auto* first = static_cast<Projectile*>(at);
            for (std::size_t i = 0; i < world.count; ++i) ::new (static_cast<void*>(first + i)) Projectile(World::make(i));
            std::uint64_t sum = 0;
            for (std::size_t i = 0; i < world.count; ++i) sum += use(first[i]);
            // Projectile é trivialmente destrutível: não há destrutor a chamar.
            world.result = sum;
        }
      `,
    },
  ],
  baseline: 'individual',
  tolerance: 0,
  n: { label: 'Projéteis por chamada', help: '48 bytes cada.', options: options([8, 64, 512, 4096, 32_768]) },
  defaults: { n: 512 },
  sweeps: ['n'],
  region: 'Criar, usar e destruir a leva inteira. Declaradamente inclui a alocação; a arena é reservada antes.',
  limits: ['Um alocador em um processo recém-criado está no melhor caso: sem fragmentação e sem disputa entre threads.', 'A arena troca tempo por memória sempre reservada e por não poder liberar um objeto sozinho.'],
  predict: { ask: 'Com 8 projéteis, a arena será…', options: ['muito mais rápida', 'um pouco mais rápida', 'igual', 'mais lenta'] },
  task: 'Implemente um pool com lista de posições livres: permite destruir um projétil sozinho sem chamar o alocador. Quanto do ganho da arena você mantém?',
  analyze: ['Quanto custa, por projétil, a variante individual em cada tamanho? Ela cresce?', 'A diferença entre bloco e arena é o preço de quantas alocações?', 'Houve page faults nas amostras? Em qual variante?'],
  explain: 'O que foi medido: o custo do alocador, o de tocar memória nova, ou os dois? Como separar?',
  discussion: ['Alocadores modernos guardam blocos recém-liberados por thread: liberar e pedir o mesmo tamanho costuma ser rápido, e o resultado pode surpreender para melhor. Blocos grandes podem ir e voltar do sistema operacional, e aí aparecem page faults.', 'O compilador também pode, legalmente, eliminar pares new/delete que provar desnecessários; o Assembly mostra se as chamadas ainda estão lá.'],
  models: [{ id: 'heap', why: 'políticas de alocação e fragmentação' }],
};

const crescimento: PerformanceExperiment = {
  id: 'vector-crescimento',
  lab: 'memoria',
  title: 'vector: crescer, reservar, reaproveitar',
  summary: 'push_back sem reserve, com reserve e com o vetor guardado entre chamadas.',
  problem: ['Montar a lista de alvos visíveis a cada frame. Sem `reserve`, o vetor cresce realocando e copiando; com `reserve`, aloca uma vez; guardando o vetor, não aloca.'],
  shared: [
    {
      path: 'world.hpp',
      content: code`
        #pragma once
        #include "bench.hpp"

        struct Target {
            std::uint64_t id;
            std::uint32_t distance, threat;
        };

        struct World {
            std::vector<std::uint32_t> seen;   // o que foi visto neste frame
            std::vector<Target> kept;          // para a variante que reaproveita
            std::uint64_t result = 0;

            explicit World(const cerne::Params& p) : seen(p.n) {
                cerne::Random random(p.seed);
                for (std::uint32_t& s : seen) s = static_cast<std::uint32_t>(random.next());
            }
            static Target make(std::uint32_t s) { return {s, s >> 20, s & 1023u}; }
            void check(cerne::Check& out) const { out.add(result); }
            static void expect(const cerne::Params& p, int, cerne::Check& out) {
                const World world(p);
                std::uint64_t sum = 0;
                for (const std::uint32_t s : world.seen) sum += s + static_cast<std::uint64_t>(s >> 20) * (s & 1023u);
                out.add(sum);
            }
            std::uint64_t items() const { return seen.size(); }
            std::uint64_t bytes() const { return seen.size() * (sizeof(std::uint32_t) + sizeof(Target)); }
        };
        inline std::uint64_t score(const std::vector<Target>& targets) {
            std::uint64_t sum = 0;
            for (const Target& t : targets) sum += t.id + static_cast<std::uint64_t>(t.distance) * t.threat;
            return sum;
        }
      `,
    },
  ],
  variants: [
    {
      id: 'cresce',
      label: 'Sem reserve',
      summary: 'O vetor cresce conforme precisa.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::vector<Target> targets;
            for (const std::uint32_t s : world.seen) targets.push_back(World::make(s));
            world.result = score(targets);
        }
      `,
    },
    {
      id: 'reserva',
      label: 'Com reserve',
      summary: 'Uma alocação do tamanho final.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::vector<Target> targets;
            targets.reserve(world.seen.size());
            for (const std::uint32_t s : world.seen) targets.push_back(World::make(s));
            world.result = score(targets);
        }
      `,
    },
    {
      id: 'reaproveita',
      label: 'Vetor guardado (clear)',
      summary: 'A capacidade sobrevive entre chamadas: depois da primeira, não aloca.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            world.kept.clear();
            for (const std::uint32_t s : world.seen) world.kept.push_back(World::make(s));
            world.result = score(world.kept);
        }
      `,
    },
  ],
  baseline: 'cresce',
  tolerance: 0,
  n: { label: 'Alvos', help: '16 bytes cada.', options: options([4, 32, 256, 4096, 65_536, 1 << 20]) },
  defaults: { n: 256 },
  sweeps: ['n'],
  region: 'Montar a lista e percorrê-la uma vez. Inclui a alocação, quando há.',
  limits: ['O fator de crescimento do vetor não é fixado pelo padrão e muda entre bibliotecas: o número de realocações é diferente em libc++, libstdc++ e na STL da Microsoft.'],
  predict: { ask: 'Com 1 milhão de alvos, o custo das cópias do crescimento será…', options: ['a maior parte do tempo', 'cerca de metade', 'pequeno diante do resto', 'impossível de prever sem medir'] },
  task: 'Troque push_back por resize seguido de atribuição por índice, com o vetor guardado. O Assembly do laço de montagem muda? E o tempo?',
  analyze: ['Quantas vezes o vetor realoca, no seu cálculo, para n = 256? Que dado confirmaria?', 'A vantagem do reserve cresce com n?', 'Em que tamanhos reaproveitar e reservar são indistinguíveis?'],
  explain: 'O crescimento amortizado é O(1) por elemento. Por que ele ainda pode aparecer na medição?',
  discussion: ['"Amortizado O(1)" quer dizer que o total de cópias é proporcional a n, não que seja zero: somando todas as realocações, cada elemento é movido uma ou duas vezes a mais. Além disso, push_back testa a capacidade a cada chamada, o que costuma impedir a vetorização do laço.'],
  models: [{ id: 'heap', why: 'o que acontece a cada realocação' }],
};

const banda: PerformanceExperiment = {
  id: 'banda',
  lab: 'memoria',
  title: 'Banda: ler, escrever e copiar',
  summary: 'Bytes lógicos por segundo conforme o bloco cresce, com laço e com a biblioteca.',
  problem: ['Quantos bytes por segundo um laço consegue ler, escrever ou copiar? A resposta muda com o tamanho do bloco e com quem escreveu o laço.'],
  shared: [
    {
      path: 'world.hpp',
      content: code`
        #pragma once
        #include "bench.hpp"

        // arg: 0 ler, 1 escrever, 2 copiar.
        struct World {
            std::int64_t mode;
            std::vector<std::uint64_t> source, target;
            std::uint64_t pattern = 0, result = 0;

            explicit World(const cerne::Params& p) : mode(p.arg), source(p.n), target(p.n) {
                cerne::Random random(p.seed);
                for (std::uint64_t& v : source) v = random.next();
                pattern = random.next();
            }
            void check(cerne::Check& out) const {
                if (mode == 0) return out.add(result);
                std::uint64_t hash = 14695981039346656037ull;
                for (const std::uint64_t v : target) hash = (hash ^ v) * 1099511628211ull;
                out.add(hash);
            }
            static void expect(const cerne::Params& p, int, cerne::Check& out) {
                World world(p);
                for (std::size_t i = p.n; i-- > 0;) {
                    world.result ^= world.source[i];
                    world.target[i] = p.arg == 1 ? world.pattern : world.source[i];
                }
                world.check(out);
            }
            std::uint64_t items() const { return source.size(); }
            std::uint64_t bytes() const { return source.size() * sizeof(std::uint64_t) * (mode == 2 ? 2u : 1u); }
        };
      `,
    },
  ],
  variants: [
    {
      id: 'laco',
      label: 'Laço escrito à mão',
      summary: 'Uma palavra de 8 bytes por passo, como está no fonte.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const std::size_t n = world.source.size();
            const std::uint64_t* source = world.source.data();
            std::uint64_t* target = world.target.data();
            if (world.mode == 0) {
                std::uint64_t acc = 0;
                for (std::size_t i = 0; i < n; ++i) acc ^= source[i];
                world.result = acc;
            } else if (world.mode == 1) {
                const std::uint64_t pattern = world.pattern;
                for (std::size_t i = 0; i < n; ++i) target[i] = pattern;
            } else {
                for (std::size_t i = 0; i < n; ++i) target[i] = source[i];
            }
        }
      `,
    },
    {
      id: 'biblioteca',
      label: 'Biblioteca padrão',
      summary: 'std::accumulate com xor, std::fill e std::memcpy.',
      code: code`
        #include "world.hpp"
        #include <cstring>
        #include <functional>
        #include <numeric>

        void kernel(World& world) {
            if (world.mode == 0) world.result = std::accumulate(world.source.begin(), world.source.end(), std::uint64_t{0}, std::bit_xor<std::uint64_t>());
            else if (world.mode == 1) std::fill(world.target.begin(), world.target.end(), world.pattern);
            else std::memcpy(world.target.data(), world.source.data(), world.source.size() * sizeof(std::uint64_t));
        }
      `,
    },
    {
      id: 'sem-vetor',
      label: 'Laço, sem vetorização',
      summary: 'O mesmo laço com a vetorização automática desligada.',
      build: { vectorize: false },
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const std::size_t n = world.source.size();
            const std::uint64_t* source = world.source.data();
            std::uint64_t* target = world.target.data();
            if (world.mode == 0) {
                std::uint64_t acc = 0;
                for (std::size_t i = 0; i < n; ++i) acc ^= source[i];
                world.result = acc;
            } else if (world.mode == 1) {
                const std::uint64_t pattern = world.pattern;
                for (std::size_t i = 0; i < n; ++i) target[i] = pattern;
            } else {
                for (std::size_t i = 0; i < n; ++i) target[i] = source[i];
            }
        }
      `,
    },
  ],
  baseline: 'laco',
  initial: ['laco', 'biblioteca'],
  tolerance: 0,
  n: { label: 'Bloco (palavras de 8 bytes)', help: 'Copiar usa dois blocos deste tamanho.', options: options([512, 4096, 32_768, 262_144, 1 << 21, 1 << 23], (v) => bytes(v * 8)) },
  arg: { label: 'Operação', help: 'O que o laço faz.', options: [{ value: 0, label: 'ler' }, { value: 1, label: 'escrever' }, { value: 2, label: 'copiar' }] },
  defaults: { n: 32_768, arg: 2 },
  sweeps: ['n'],
  memoryMiB: 768,
  plan: { rounds: 12 },
  region: 'Uma passada pelo bloco.',
  limits: ['Os bytes são **lógicos**. Escrever pode exigir ler a linha antes; o hardware adianta linhas que talvez não sejam usadas. O tráfego físico não é medido.', 'Não é um teste de banda máxima: usa uma thread e nenhuma instrução não temporal.', NO_MISSES],
  predict: { ask: 'Ao passar de 4 KiB para 64 MiB, a taxa de cópia vai…', options: ['ficar igual', 'cair em degraus', 'cair de forma contínua', 'subir'] },
  task: 'Copie em blocos menores que a cache L1, alternando ler e escrever. Dá para ganhar do memcpy? Em que tamanho?',
  analyze: ['Onde a curva muda de patamar? Compare com os caches que o sistema declara.', 'Com o laço, ler é mais rápido que escrever? Em todos os tamanhos?', 'O compilador trocou o laço por uma chamada a memcpy ou memset? Veja o Assembly.'],
  explain: 'Diga o que a taxa medida representa e o que falta para chamá-la de banda da memória.',
  discussion: ['Compiladores reconhecem laços de cópia e preenchimento e os trocam por chamadas à biblioteca: duas variantes diferentes no fonte podem ser a mesma no executável.', 'A taxa em blocos grandes é um limite inferior do que a memória entrega a uma thread com este código. Chamá-la de "banda da memória" exigiria várias threads e contadores do controlador.'],
  models: [{ id: 'cache', why: 'o que acontece quando o bloco deixa de caber' }],
};

export const memoryExperiments: PerformanceExperiment[] = [percurso, stride, linhasColunas, aosSoa, selecao, padding, alocacao, crescimento, banda];
