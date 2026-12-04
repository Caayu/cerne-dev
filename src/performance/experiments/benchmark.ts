import { code } from '../../content/helpers.ts';
import { options, type PerformanceExperiment } from './types.ts';

/* ------------------------------------------------------------------ */

const livre: PerformanceExperiment = {
  id: 'livre',
  lab: 'benchmark',
  title: 'Bancada livre: duas variantes do mesmo cálculo',
  summary: 'Um laço sobre um vetor, com tudo aberto: edite, configure, meça, compare.',
  problem: [
    'Um sistema de física simples aplica a mesma transformação linear a milhares de alturas por frame. Há mais de um jeito de escrever o laço, e a pergunta do dia a dia é sempre a mesma: *esta versão é mais rápida, e como eu sei?*',
    'Use esta bancada para aprender a ferramenta antes de usá-la nos outros laboratórios: escolha duas variantes, rode, olhe as amostras, mude um parâmetro e rode de novo.',
  ],
  shared: [
    {
      path: 'world.hpp',
      content: code`
        #pragma once
        #include "bench.hpp"

        // Alturas de entrada e de saída. O cálculo pedido: saida[i] = escala * entrada[i] + deslocamento.
        struct World {
            std::vector<float> input, output;
            float scale = 0.5f;
            float offset = 2.0f;

            explicit World(const cerne::Params& p) : input(p.n), output(p.n) {
                cerne::Random random(p.seed);
                for (float& x : input) x = random.quantized(-64.0f, 64.0f);
            }

            void check(cerne::Check& out) const {
                double sum = 0.0;
                for (const float y : output) sum += static_cast<double>(y);
                out.add(sum);
                for (std::size_t i = 0; i < output.size(); i += output.size() / 16 + 1) out.add(static_cast<double>(output[i]));
            }
            // A referência é calculada em double, elemento a elemento, sem usar o código das variantes.
            static void expect(const cerne::Params& p, int, cerne::Check& out) {
                World world(p);
                for (std::size_t i = 0; i < p.n; ++i) world.output[i] = static_cast<float>(0.5 * static_cast<double>(world.input[i]) + 2.0);
                world.check(out);
            }
            std::uint64_t items() const { return input.size(); }
            std::uint64_t bytes() const { return input.size() * 2 * sizeof(float); }
        };
      `,
    },
  ],
  variants: [
    {
      id: 'indices',
      label: 'Laço por índice',
      summary: 'Lê os membros do mundo a cada elemento.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            // world.scale e world.offset são lidos por referência: para o compilador, escrever em output poderia mudá-los.
            for (std::size_t i = 0; i < world.input.size(); ++i) world.output[i] = world.scale * world.input[i] + world.offset;
        }
      `,
    },
    {
      id: 'locais',
      label: 'Cópias locais e ponteiros',
      summary: 'Os valores que não mudam viram variáveis locais antes do laço.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const float* in = world.input.data();
            float* out = world.output.data();
            const std::size_t count = world.input.size();
            const float scale = world.scale;
            const float offset = world.offset;
            for (std::size_t i = 0; i < count; ++i) out[i] = scale * in[i] + offset;
        }
      `,
    },
    {
      id: 'algoritmo',
      label: 'std::transform',
      summary: 'O laço é da biblioteca padrão; o corpo é uma lambda.',
      code: code`
        #include "world.hpp"
        #include <algorithm>

        void kernel(World& world) {
            std::transform(world.input.begin(), world.input.end(), world.output.begin(), [scale = world.scale, offset = world.offset](float x) { return scale * x + offset; });
        }
      `,
    },
  ],
  baseline: 'indices',
  initial: ['indices', 'locais'],
  tolerance: 1e-6,
  n: { label: 'Elementos', help: 'Tamanho do vetor.', options: options([256, 4096, 65_536, 1 << 20]) },
  defaults: { n: 4096 },
  sweeps: ['n'],
  region: 'Só a transformação do vetor inteiro. Alocação e sorteio da entrada acontecem antes.',
  limits: ['Um laço isolado tem caches e previsores só para ele; dentro de um frame, divide-os com o resto do jogo.'],
  predict: { ask: 'Com -O2, a variante com cópias locais será…', options: ['mais rápida que a por índice', 'igual, dentro da variação', 'mais lenta', 'depende do tamanho do vetor'] },
  task: 'Escreva uma terceira forma do mesmo cálculo (por exemplo, com `std::span` ou processando de trás para a frente) e verifique se ela continua correta e se a diferença sobrevive à variação.',
  analyze: ['O intervalo do speedup inclui 1? O que isso permite afirmar?', 'A diferença entre as variantes é maior que a diferença entre duas execuções da mesma variante?', 'O Assembly das duas variantes é diferente? Onde?'],
  explain: 'Explique o que a medição permite afirmar sobre as duas variantes, e o que ela não permite.',
  discussion: [
    'Com otimização, o compilador frequentemente prova que os valores não mudam e gera o mesmo laço para as duas formas; quando não consegue provar, acrescenta um teste de sobreposição antes do laço ou relê a memória. O Assembly diz qual dos casos aconteceu aqui.',
    'Se o código gerado é igual, uma diferença medida só pode vir de alinhamento, posição na memória ou ruído. É por isso que a plataforma não declara vencedor abaixo de 3%.',
  ],
};

const aa: PerformanceExperiment = {
  id: 'controle-aa',
  lab: 'benchmark',
  title: 'Controle A/A: medir a mesma coisa duas vezes',
  summary: 'O que "nenhuma diferença" parece nesta máquina, com e sem aquecimento.',
  problem: [
    'Antes de confiar em uma comparação, meça algo cuja resposta você já sabe: a mesma função contra uma cópia dela. Todo speedup que aparecer é **erro de medição**, e o tamanho dele é o limite do que a bancada consegue distinguir.',
    'Depois piore a medição de propósito — sem aquecimento, região curta, poucas rodadas — e veja o erro crescer.',
  ],
  shared: [
    {
      path: 'world.hpp',
      content: code`
        #pragma once
        #include "bench.hpp"

        struct World {
            std::vector<std::uint32_t> values;
            std::uint64_t result = 0;

            explicit World(const cerne::Params& p) : values(p.n) {
                cerne::Random random(p.seed);
                for (std::uint32_t& v : values) v = static_cast<std::uint32_t>(random.next());
            }
            void check(cerne::Check& out) const { out.add(result); }
            static void expect(const cerne::Params& p, int, cerne::Check& out) {
                const World world(p);
                std::uint64_t hash = 14695981039346656037ull;
                for (const std::uint32_t v : world.values) hash = (hash ^ v) * 1099511628211ull;
                out.add(hash);
            }
            std::uint64_t items() const { return values.size(); }
            std::uint64_t bytes() const { return values.size() * sizeof(std::uint32_t); }
        };
      `,
    },
  ],
  variants: [
    {
      id: 'a',
      label: 'A',
      summary: 'Hash FNV-1a por palavra: cada passo depende do anterior.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::uint64_t hash = 14695981039346656037ull;
            for (const std::uint32_t v : world.values) hash = (hash ^ v) * 1099511628211ull;
            world.result = hash;
        }
      `,
    },
    {
      id: 'a-copia',
      label: 'A (cópia idêntica)',
      summary: 'O mesmo código, em outro executável.',
      control: true,
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::uint64_t hash = 14695981039346656037ull;
            for (const std::uint32_t v : world.values) hash = (hash ^ v) * 1099511628211ull;
            world.result = hash;
        }
      `,
    },
  ],
  baseline: 'a',
  tolerance: 0,
  n: { label: 'Palavras', help: 'Entrada do hash.', options: options([256, 4096, 65_536]) },
  defaults: { n: 4096 },
  sweeps: ['n'],
  region: 'Só o hash do vetor.',
  limits: ['O controle mede o ruído desta execução, não de todas: feche um programa pesado e ele muda.'],
  predict: { ask: 'Entre A e a cópia de A, o speedup medido será…', options: ['exatamente 1', 'perto de 1, com o intervalo contendo 1', 'diferente de 1 de forma consistente', 'imprevisível'] },
  task: 'Deixe a sua variante igual à A e mude só o plano: aquecimento 0, região mínima de 0,05 ms e 6 rodadas. Depois volte ao padrão. Compare as duas execuções no histórico.',
  analyze: ['Qual foi a maior diferença entre A e a cópia? Ela cabe no intervalo?', 'Olhe os lotes de aquecimento do primeiro processo: em que ponto eles se estabilizam?', 'Em Apple Silicon, a parcela de ciclos em núcleos de desempenho foi 100%? O que muda quando não é?'],
  explain: 'Que tamanho de diferença esta bancada consegue distinguir nesta máquina, e por que aquecer e repetir em processos novos muda isso?',
  discussion: [
    'Um processo novo começa com o núcleo em frequência baixa, caches frias e, em processadores heterogêneos, possivelmente no núcleo errado. Os primeiros lotes medem isso. O aquecimento por tempo, e não por número de iterações, dá ao sistema o mesmo prazo para reagir em todas as variantes.',
    'Amostras do mesmo processo são parecidas entre si por compartilharem posição de memória e momento; por isso a unidade independente da análise é o processo (a rodada), e o intervalo reamostra rodadas inteiras, mantendo o par A/B da mesma rodada.',
  ],
};

const colisoes: PerformanceExperiment = {
  id: 'colisoes',
  lab: 'benchmark',
  title: 'Colisões: todos contra todos × grade espacial',
  summary: 'Broadphase: contar pares de esferas que se tocam, com três algoritmos.',
  problem: [
    'Cada frame, o jogo precisa saber quais entidades se tocam. Testar todos os pares cresce com n²; dividir o mundo em células testa só vizinhos, mas custa montar a grade.',
    'Complexidade assintótica diz quem ganha para n **grande**. Ela não diz onde é o cruzamento, e em uma sala com 40 inimigos você pode estar do lado errado dele.',
  ],
  terms: [{ term: 'broadphase', meaning: 'Etapa que descarta, de forma barata, pares que certamente não colidem; o teste exato só roda no que sobra.' }],
  shared: [
    {
      path: 'world.hpp',
      content: code`
        #pragma once
        #include "bench.hpp"

        struct Sphere {
            float x, y, z, radius;
        };

        inline bool touching(const Sphere& a, const Sphere& b) {
            const float dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z, r = a.radius + b.radius;
            return dx * dx + dy * dy + dz * dz <= r * r;
        }

        // O lado do mundo cresce com a raiz cúbica de n: a densidade, e portanto os vizinhos por esfera, não muda.
        struct World {
            static constexpr float cell = 2.0f;  // diâmetro máximo: vizinhos estão na mesma célula ou nas adjacentes
            std::vector<Sphere> spheres;
            int side = 1;  // células por eixo
            std::uint64_t pairs = 0;
            // Memória de trabalho das variantes, alocada antes da medição.
            std::vector<std::uint32_t> cell_start, cell_item, cell_of, order;

            explicit World(const cerne::Params& p) : spheres(p.n) {
                while (static_cast<std::size_t>(side) * static_cast<std::size_t>(side) * static_cast<std::size_t>(side) < p.n / 2 + 1) ++side;
                cerne::Random random(p.seed);
                const float extent = static_cast<float>(side) * cell;
                for (Sphere& s : spheres) s = {random.uniform(0.0f, extent), random.uniform(0.0f, extent), random.uniform(0.0f, extent), random.uniform(0.3f, 1.0f)};
                const std::size_t cells = static_cast<std::size_t>(side) * static_cast<std::size_t>(side) * static_cast<std::size_t>(side);
                cell_start.resize(cells + 1);
                cell_item.resize(p.n);
                cell_of.resize(p.n);
                order.resize(p.n);
            }
            int axis_cell(float v) const { return std::min(side - 1, std::max(0, static_cast<int>(v / cell))); }
            std::size_t index(int cx, int cy, int cz) const { return (static_cast<std::size_t>(cz) * static_cast<std::size_t>(side) + static_cast<std::size_t>(cy)) * static_cast<std::size_t>(side) + static_cast<std::size_t>(cx); }

            void check(cerne::Check& out) const { out.add(pairs); }
            static void expect(const cerne::Params& p, int, cerne::Check& out) {
                const World world(p);
                std::uint64_t pairs = 0;
                for (std::size_t i = 0; i < p.n; ++i)
                    for (std::size_t j = 0; j < i; ++j) pairs += touching(world.spheres[j], world.spheres[i]) ? 1u : 0u;
                out.add(pairs);
            }
            std::uint64_t items() const { return spheres.size(); }
            std::uint64_t bytes() const { return spheres.size() * sizeof(Sphere); }
        };
      `,
    },
  ],
  variants: [
    {
      id: 'pares',
      label: 'Todos contra todos',
      summary: 'n·(n−1)/2 testes, nenhum preparo.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const std::size_t n = world.spheres.size();
            std::uint64_t pairs = 0;
            for (std::size_t i = 0; i < n; ++i)
                for (std::size_t j = i + 1; j < n; ++j) pairs += touching(world.spheres[i], world.spheres[j]) ? 1u : 0u;
            world.pairs = pairs;
        }
      `,
    },
    {
      id: 'grade',
      label: 'Grade uniforme',
      summary: 'Conta por célula, acumula, distribui e compara só com as células vizinhas.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const std::size_t n = world.spheres.size();
            // Ordenação por contagem: quantas esferas por célula, onde cada célula começa, e quem está nela.
            std::fill(world.cell_start.begin(), world.cell_start.end(), 0u);
            for (std::size_t i = 0; i < n; ++i) {
                const Sphere& s = world.spheres[i];
                const std::size_t c = world.index(world.axis_cell(s.x), world.axis_cell(s.y), world.axis_cell(s.z));
                world.cell_of[i] = static_cast<std::uint32_t>(c);
                ++world.cell_start[c + 1];
            }
            for (std::size_t c = 1; c < world.cell_start.size(); ++c) world.cell_start[c] += world.cell_start[c - 1];
            for (std::size_t i = n; i-- > 0;) {
                // Do fim para o começo da célula: ao terminar, cell_start volta a ser o início deslocado de um.
                const std::uint32_t c = world.cell_of[i];
                world.cell_item[--world.cell_start[c + 1]] = static_cast<std::uint32_t>(i);
            }

            std::uint64_t pairs = 0;
            const std::size_t cells = world.cell_start.size() - 1;
            auto begin_of = [&](std::size_t c) { return static_cast<std::size_t>(world.cell_start[c + 1]); };
            auto end_of = [&](std::size_t c) { return c + 1 < cells ? static_cast<std::size_t>(world.cell_start[c + 2]) : n; };
            for (std::size_t i = 0; i < n; ++i) {
                const Sphere& a = world.spheres[i];
                const int cx = world.axis_cell(a.x), cy = world.axis_cell(a.y), cz = world.axis_cell(a.z);
                for (int z = std::max(0, cz - 1); z <= std::min(world.side - 1, cz + 1); ++z)
                    for (int y = std::max(0, cy - 1); y <= std::min(world.side - 1, cy + 1); ++y)
                        for (int x = std::max(0, cx - 1); x <= std::min(world.side - 1, cx + 1); ++x) {
                            const std::size_t c = world.index(x, y, z);
                            for (std::size_t k = begin_of(c); k < end_of(c); ++k) {
                                const std::size_t j = world.cell_item[k];
                                // Cada par uma vez só.
                                if (j > i && touching(a, world.spheres[j])) ++pairs;
                            }
                        }
            }
            world.pairs = pairs;
        }
      `,
    },
    {
      id: 'varredura',
      label: 'Ordenar e varrer (sweep and prune)',
      summary: 'Ordena por x e compara só enquanto os intervalos em x se sobrepõem.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const std::size_t n = world.spheres.size();
            for (std::size_t i = 0; i < n; ++i) world.order[i] = static_cast<std::uint32_t>(i);
            std::sort(world.order.begin(), world.order.end(), [&](std::uint32_t a, std::uint32_t b) {
                return world.spheres[a].x - world.spheres[a].radius < world.spheres[b].x - world.spheres[b].radius;
            });
            std::uint64_t pairs = 0;
            for (std::size_t i = 0; i < n; ++i) {
                const Sphere& a = world.spheres[world.order[i]];
                const float end = a.x + a.radius;
                for (std::size_t j = i + 1; j < n; ++j) {
                    const Sphere& b = world.spheres[world.order[j]];
                    if (b.x - b.radius > end) break;
                    pairs += touching(a, b) ? 1u : 0u;
                }
            }
            world.pairs = pairs;
        }
      `,
    },
  ],
  baseline: 'pares',
  tolerance: 0,
  n: { label: 'Esferas', help: 'A densidade é constante: o mundo cresce com n.', options: options([16, 32, 64, 128, 256, 512, 1024, 2048, 4096]) },
  defaults: { n: 512 },
  sweeps: ['n'],
  region: 'A fase inteira de detecção, incluindo montar a grade ou ordenar. A memória de trabalho já está alocada.',
  limits: ['As esferas não se movem entre as chamadas: um jogo aproveita a ordenação quase pronta do frame anterior.', 'Densidade uniforme: aglomerados mudam o custo da grade.'],
  predict: { ask: 'Qual algoritmo será o mais rápido com 32 esferas?', options: ['todos contra todos', 'grade', 'ordenar e varrer', 'não dá para separar'] },
  task: 'Melhore uma das variantes sem mudar o resultado (por exemplo, guarde as posições já ordenadas em vez de índices, ou teste meia vizinhança na grade). Meça em n = 64 e em n = 4096.',
  analyze: ['Onde as curvas se cruzam nesta máquina?', 'O ganho da grade cresce com n? Como n² ou como n?', 'A resposta continua a mesma com outra seed?'],
  explain: 'Em que condições você usaria cada algoritmo, e o que na medição sustenta isso?',
  discussion: [
    'Para n pequeno, o laço de todos contra todos é curto, previsível e lê memória contígua; montar uma estrutura custa mais do que os testes que ela evita. Para n grande, n² vence qualquer constante.',
    'A varredura em um eixo fica no meio: evita pares distantes em x, mas com muitos objetos por fatia volta a crescer de forma quadrática. O cruzamento muda com densidade, tamanho das esferas e máquina; por isso se mede.',
  ],
  models: [{ id: 'localidade', why: 'a ordem em que os dados são percorridos' }],
};

const npcs: PerformanceExperiment = {
  id: 'npcs',
  lab: 'benchmark',
  title: 'Atualização de NPCs: virtual, ordenado e por tipo',
  summary: 'O mesmo comportamento com três formas de escolher a função.',
  problem: [
    'Um RPG atualiza centenas de NPCs por frame, de vários tipos. A forma orientada a objetos guarda ponteiros para a classe base e chama uma função virtual em cada um, na ordem em que foram criados.',
    'Agrupar por tipo é uma otimização comum. Quanto ela vale depende do que cada chamada faz e de quão misturados estão os tipos.',
  ],
  shared: [
    {
      path: 'world.hpp',
      content: code`
        #pragma once
        #include "bench.hpp"

        // Três comportamentos pequenos, em inteiros para que a ordem não mude o resultado.
        struct Npc {
            virtual ~Npc() = default;
            virtual void update(std::uint32_t tick) = 0;
            std::uint32_t health = 100, stamina = 50, mood = 0;
        };
        struct Guard final : Npc {
            void update(std::uint32_t tick) override { stamina += (tick & 1u) + 1u; health = health * 33u + stamina; }
        };
        struct Merchant final : Npc {
            void update(std::uint32_t tick) override { mood = mood * 17u + (health ^ tick); stamina ^= mood >> 3; }
        };
        struct Beast final : Npc {
            void update(std::uint32_t tick) override { health += stamina * 5u; mood += health >> 7; stamina = stamina * 9u + tick; }
        };

        struct World {
            std::vector<std::unique_ptr<Npc>> mixed;      // na ordem de criação
            std::vector<Npc*> by_type;                    // os mesmos objetos, agrupados por tipo
            std::vector<Guard> guards;                    // cópias por valor, para a variante por tipo
            std::vector<Merchant> merchants;
            std::vector<Beast> beasts;
            std::vector<std::pair<int, std::uint32_t>> origin;  // (tipo, posição no vetor do tipo), na ordem de criação
            std::uint32_t tick = 0;
            bool by_value = false;

            explicit World(const cerne::Params& p) {
                cerne::Random random(p.seed);
                for (std::size_t i = 0; i < p.n; ++i) {
                    const int kind = static_cast<int>(random.below(3));
                    if (kind == 0) { origin.emplace_back(kind, static_cast<std::uint32_t>(guards.size())); guards.emplace_back(); mixed.push_back(std::make_unique<Guard>()); }
                    else if (kind == 1) { origin.emplace_back(kind, static_cast<std::uint32_t>(merchants.size())); merchants.emplace_back(); mixed.push_back(std::make_unique<Merchant>()); }
                    else { origin.emplace_back(kind, static_cast<std::uint32_t>(beasts.size())); beasts.emplace_back(); mixed.push_back(std::make_unique<Beast>()); }
                }
                for (int kind = 0; kind < 3; ++kind)
                    for (std::size_t i = 0; i < p.n; ++i)
                        if (origin[i].first == kind) by_type.push_back(mixed[i].get());
            }
            static std::uint64_t fold(std::uint64_t sum, const Npc& n, std::size_t i) { return sum * 1099511628211ull + n.health + (static_cast<std::uint64_t>(n.stamina) << 20) + n.mood + i; }
            void check(cerne::Check& out) const {
                std::uint64_t sum = 0;
                for (std::size_t i = 0; i < mixed.size(); ++i) {
                    const auto [kind, at] = origin[i];
                    const Npc& n = !by_value ? *mixed[i] : kind == 0 ? static_cast<const Npc&>(guards[at]) : kind == 1 ? static_cast<const Npc&>(merchants[at]) : static_cast<const Npc&>(beasts[at]);
                    sum = fold(sum, n, i);
                }
                out.add(sum);
            }
            static void expect(const cerne::Params& p, int calls, cerne::Check& out) {
                World world(p);
                for (int c = 1; c <= calls; ++c)
                    for (auto& n : world.mixed) n->update(static_cast<std::uint32_t>(c));
                world.check(out);
            }
            std::uint64_t items() const { return mixed.size(); }
            std::uint64_t bytes() const { return mixed.size() * sizeof(Guard); }
        };
      `,
    },
  ],
  variants: [
    {
      id: 'virtual',
      label: 'Virtual, ordem de criação',
      summary: 'Tipos misturados: o alvo da chamada muda o tempo todo.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const std::uint32_t tick = ++world.tick;
            for (const auto& npc : world.mixed) npc->update(tick);
        }
      `,
    },
    {
      id: 'ordenado',
      label: 'Virtual, agrupado por tipo',
      summary: 'Os mesmos objetos e a mesma chamada; só a ordem muda.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const std::uint32_t tick = ++world.tick;
            for (Npc* npc : world.by_type) npc->update(tick);
        }
      `,
    },
    {
      id: 'valores',
      label: 'Um vetor por tipo, sem virtual',
      summary: 'Objetos por valor, contíguos; o tipo é conhecido na compilação.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const std::uint32_t tick = ++world.tick;
            world.by_value = true;
            // As classes são final: o compilador chama a função certa diretamente e pode integrá-la ao laço.
            for (Guard& npc : world.guards) npc.update(tick);
            for (Merchant& npc : world.merchants) npc.update(tick);
            for (Beast& npc : world.beasts) npc.update(tick);
        }
      `,
    },
  ],
  baseline: 'virtual',
  tolerance: 0,
  n: { label: 'NPCs', help: 'Um terço de cada tipo, em média, sorteados pela seed.', options: options([64, 512, 4096, 32_768]) },
  defaults: { n: 4096 },
  sweeps: ['n'],
  region: 'Uma atualização de todos os NPCs. Criação e agrupamento acontecem antes.',
  limits: ['Agrupar tem custo quando entidades nascem e morrem; aqui o agrupamento já está pronto.', 'A variante por valor muda duas coisas ao mesmo tempo: a chamada e a posição na memória. Ela sozinha não separa as causas.'],
  predict: { ask: 'Só reordenar os mesmos ponteiros por tipo vai…', options: ['não mudar nada', 'reduzir um pouco o tempo', 'reduzir muito o tempo', 'aumentar o tempo'] },
  task: 'Isole uma causa: mantenha a chamada virtual, mas com os objetos contíguos na memória (por exemplo, percorrendo `&guards[i]` pelo ponteiro da base). O que sobra da diferença?',
  analyze: ['Reordenar mudou o tempo sem mudar nenhuma instrução da função. O que isso sugere, e que evidência direta falta?', 'A diferença é a mesma com 64 e com 32 768 NPCs?', 'Quantas vezes a terceira variante muda de código em relação à segunda?'],
  explain: 'Separe o que você observou (tempo) do que você supõe (causa). Que experimento distinguiria previsão de desvio de localidade de dados?',
  discussion: [
    'A chamada virtual é um desvio indireto: o processador prevê o alvo pelo histórico. Com tipos alternados ao acaso, a previsão tende a falhar; agrupados, o alvo se repete. É uma hipótese coerente com uma melhora só por reordenação, mas a Cerne não mede erros de previsão: sem contador, continua hipótese.',
    'A variante por tipo ainda remove a chamada, permite integrar o corpo ao laço e percorre memória contígua. Mudar três coisas de uma vez dá um número maior e uma explicação pior.',
  ],
  models: [{ id: 'pipeline', why: 'o custo de um desvio mal previsto' }],
};

const busca: PerformanceExperiment = {
  id: 'busca-entidade',
  lab: 'benchmark',
  title: 'Achar a entidade: linear, binária e hash',
  summary: 'O(n), O(log n) e O(1) — e o tamanho em que cada um ganha.',
  problem: ['Dado um identificador, encontrar o componente da entidade. A resposta de livro é a tabela hash. Em um sistema com 12 efeitos ativos por personagem, a resposta de livro pode não ser a mais rápida.'],
  shared: [
    {
      path: 'world.hpp',
      content: code`
        #pragma once
        #include "bench.hpp"
        #include <unordered_map>

        struct World {
            std::vector<std::uint32_t> ids, sorted_ids;              // ids na ordem de criação e ordenados
            std::vector<std::uint32_t> values, sorted_values;        // valor de cada id, na mesma ordem
            std::unordered_map<std::uint32_t, std::uint32_t> table;
            std::vector<std::uint32_t> queries;
            std::uint64_t result = 0;

            explicit World(const cerne::Params& p) {
                cerne::Random random(p.seed);
                std::uint32_t id = 1000;
                for (std::size_t i = 0; i < p.n; ++i) ids.push_back(id += 1u + static_cast<std::uint32_t>(random.below(50)));
                cerne::shuffle(ids, random);
                for (const std::uint32_t k : ids) values.push_back(k * 2654435761u >> 8);
                sorted_ids = ids;
                std::sort(sorted_ids.begin(), sorted_ids.end());
                for (const std::uint32_t k : sorted_ids) sorted_values.push_back(k * 2654435761u >> 8);
                table.reserve(p.n);
                for (std::size_t i = 0; i < p.n; ++i) table.emplace(ids[i], values[i]);
                // Todas as consultas existem: o custo de não encontrar é outro experimento.
                for (int i = 0; i < 256; ++i) queries.push_back(ids[static_cast<std::size_t>(random.below(p.n))]);
            }
            void check(cerne::Check& out) const { out.add(result); }
            static void expect(const cerne::Params& p, int, cerne::Check& out) {
                const World world(p);
                std::uint64_t sum = 0;
                for (const std::uint32_t q : world.queries) sum += q * 2654435761u >> 8;
                out.add(sum);
            }
            std::uint64_t items() const { return queries.size(); }
            std::uint64_t bytes() const { return queries.size() * sizeof(std::uint32_t); }
        };
      `,
    },
  ],
  variants: [
    {
      id: 'linear',
      label: 'Busca linear em vetor',
      summary: 'Compara um a um até achar.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (const std::uint32_t query : world.queries) {
                std::size_t i = 0;
                while (world.ids[i] != query) ++i;
                sum += world.values[i];
            }
            world.result = sum;
        }
      `,
    },
    {
      id: 'binaria',
      label: 'Busca binária em vetor ordenado',
      summary: 'std::lower_bound sobre ids contíguos.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (const std::uint32_t query : world.queries) {
                const auto at = std::lower_bound(world.sorted_ids.begin(), world.sorted_ids.end(), query);
                sum += world.sorted_values[static_cast<std::size_t>(at - world.sorted_ids.begin())];
            }
            world.result = sum;
        }
      `,
    },
    {
      id: 'hash',
      label: 'std::unordered_map',
      summary: 'Tabela hash da biblioteca padrão, com nós encadeados.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (const std::uint32_t query : world.queries) sum += world.table.find(query)->second;
            world.result = sum;
        }
      `,
    },
  ],
  baseline: 'linear',
  tolerance: 0,
  n: { label: 'Entidades', help: 'Tamanho da coleção em que se procura.', options: options([4, 8, 16, 32, 64, 256, 1024, 16_384]) },
  defaults: { n: 32 },
  sweeps: ['n'],
  region: '256 consultas, todas com resultado. As estruturas já estão prontas.',
  limits: ['A implementação de unordered_map muda entre bibliotecas padrão: o cruzamento no Windows não é o do macOS.', 'As mesmas consultas se repetem a cada chamada: os previsores aprendem a sequência, sobretudo com n pequeno.'],
  predict: { ask: 'Com 16 entidades, a mais rápida será…', options: ['busca linear', 'busca binária', 'tabela hash', 'não dá para separar'] },
  task: 'Implemente uma alternativa (por exemplo, endereçamento aberto com potência de dois em um vetor) montada dentro de um `static` preenchido na primeira chamada. Diga o que isso faz com a medição da primeira chamada.',
  analyze: ['Em que n a busca linear deixa de ser a melhor?', 'O que "O(1)" não conta?', 'O cruzamento muda com a seed?'],
  explain: 'Por que a notação assintótica sozinha não escolheria a estrutura certa para 16 elementos?',
  discussion: ['A notação descreve o crescimento e descarta constantes. Uma busca linear curta lê uma ou duas linhas de memória contígua; a tabela hash calcula o hash, indexa um bucket e segue um ponteiro até o nó. Com poucos elementos, a constante decide.', 'O ponto de cruzamento é um fato de uma máquina, uma biblioteca e uma distribuição de consultas. A regra que generaliza é medir com os dados reais.'],
};

const desvios: PerformanceExperiment = {
  id: 'desvios',
  lab: 'benchmark',
  title: 'Filtrar vivos: com desvio e sem desvio',
  summary: 'A fração de entidades vivas muda o tempo do mesmo laço.',
  problem: ['Somar o dano pendente só das entidades vivas. O `if` dentro do laço parece de graça. O custo depende de o processador acertar o caminho, e isso depende dos **dados**.'],
  shared: [
    {
      path: 'world.hpp',
      content: code`
        #pragma once
        #include "bench.hpp"

        struct World {
            std::vector<std::uint8_t> alive;
            std::vector<std::uint32_t> damage;
            std::vector<std::uint32_t> survivors;  // espaço para compactar
            std::uint64_t result = 0;

            // arg: porcentagem de vivos.
            explicit World(const cerne::Params& p) : alive(p.n), damage(p.n), survivors(p.n) {
                cerne::Random random(p.seed);
                for (std::size_t i = 0; i < p.n; ++i) {
                    alive[i] = random.below(100) < static_cast<std::uint64_t>(p.arg) ? 1 : 0;
                    damage[i] = static_cast<std::uint32_t>(random.below(1000));
                }
            }
            void check(cerne::Check& out) const { out.add(result); }
            static void expect(const cerne::Params& p, int, cerne::Check& out) {
                const World world(p);
                std::uint64_t h = 0;
                for (std::size_t i = p.n; i-- > 0;)
                    if (world.alive[i] != 0) h += world.damage[i] * static_cast<std::uint64_t>(world.damage[i] % 7 + 1);
                out.add(h);
            }
            std::uint64_t items() const { return alive.size(); }
            std::uint64_t bytes() const { return alive.size() * (sizeof(std::uint8_t) + sizeof(std::uint32_t)); }
        };

        // Trabalho por entidade viva: o resto impede que o compilador reduza tudo a uma máscara trivial.
        inline std::uint64_t weight(std::uint32_t d) { return d * static_cast<std::uint64_t>(d % 7 + 1); }
      `,
    },
  ],
  variants: [
    {
      id: 'desvio',
      label: 'if dentro do laço',
      summary: 'Só calcula para quem está vivo.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (std::size_t i = 0; i < world.alive.size(); ++i)
                if (world.alive[i] != 0) sum += weight(world.damage[i]);
            world.result = sum;
        }
      `,
    },
    {
      id: 'mascara',
      label: 'Sem desvio (multiplica pela máscara)',
      summary: 'Calcula para todos e zera os mortos.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (std::size_t i = 0; i < world.alive.size(); ++i) sum += weight(world.damage[i]) * world.alive[i];
            world.result = sum;
        }
      `,
    },
    {
      id: 'compacta',
      label: 'Compactar e depois somar',
      summary: 'Duas passadas: junta os vivos sem desvio e soma só eles.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::size_t count = 0;
            for (std::size_t i = 0; i < world.alive.size(); ++i) {
                world.survivors[count] = world.damage[i];
                count += world.alive[i];
            }
            std::uint64_t sum = 0;
            for (std::size_t i = 0; i < count; ++i) sum += weight(world.survivors[i]);
            world.result = sum;
        }
      `,
    },
  ],
  baseline: 'desvio',
  tolerance: 0,
  n: { label: 'Entidades', help: 'Quantas entidades são examinadas.', options: options([1024, 16_384, 131_072]) },
  arg: { label: 'Vivas (%)', help: 'Fração sorteada de entidades vivas.', options: options([0, 10, 25, 50, 75, 90, 100], (v) => `${v}%`) },
  defaults: { n: 16_384, arg: 50 },
  sweeps: ['arg', 'n'],
  region: 'Uma passada por todas as entidades.',
  limits: ['O compilador pode transformar o `if` em seleção condicional ou vetorizar: confira no Assembly se a variante "com desvio" ainda tem desvio.', 'O padrão se repete a cada chamada; com n pequeno, o previsor pode decorá-lo.'],
  predict: { ask: 'Com a variante de desvio, o pior caso será com…', options: ['0% vivas', '50% vivas', '100% vivas', 'tanto faz'] },
  task: 'Escreva uma variante que funcione bem nos extremos e no meio, ou justifique por que escolher uma das três.',
  analyze: ['O tempo da variante com desvio é simétrico em torno de 50%? O que muda nos extremos?', 'O tempo da máscara varia com a porcentagem? Por quê?', 'O Assembly da variante com desvio contém um desvio condicional no laço?'],
  explain: 'Por que o mesmo laço, com as mesmas instruções, pode ter tempos tão diferentes só por causa dos dados?',
  discussion: ['Quando o desvio existe no código gerado, um padrão sorteado a 50% é o mais difícil de prever, e a curva costuma ter um pico no meio. Se a curva é plana, é provável que o compilador tenha eliminado o desvio: o Assembly decide, não a intuição.', 'A máscara faz sempre o mesmo trabalho; compensa quando o custo de prever errado passa do custo de calcular à toa.'],
  models: [{ id: 'pipeline', why: 'o que acontece com as instruções depois de um desvio mal previsto' }],
};

export const benchmarkExperiments: PerformanceExperiment[] = [livre, aa, colisoes, npcs, busca, desvios];
