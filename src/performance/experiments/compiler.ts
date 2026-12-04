import { code } from '../../content/helpers.ts';
import { options, type PerformanceExperiment } from './types.ts';

const ASM = 'Menos instruções não significa menos tempo: instruções têm custos diferentes, executam em paralelo e esperam dados.';
const NO_EXECUTION = 'O Assembly mostra o que o compilador emitiu, não quantas vezes cada instrução executou nem o que o processador fez com ela.';

const VALUES = code`
  // Múltiplos de 1/1024 pequenos: a soma é exata em float até 16 384 elementos, em qualquer ordem.
`;

const floatWorld = (extra = ''): string => `${code`
  #pragma once
  #include "bench.hpp"
`}

${VALUES}
struct World {
    std::vector<float> a, b;
    float scalar = 0.0f;
    float result = 0.0f;

    explicit World(const cerne::Params& p) : a(p.n), b(p.n) {
        cerne::Random random(p.seed);
        for (std::size_t i = 0; i < p.n; ++i) {
            a[i] = static_cast<float>(random.below(33)) / 32.0f;
            b[i] = static_cast<float>(random.below(33)) / 32.0f;
        }
    }
    void check(cerne::Check& out) const { out.add(static_cast<double>(result)); }
    static void expect(const cerne::Params& p, int, cerne::Check& out) {
        const World world(p);
        double sum = 0.0;
        for (std::size_t i = p.n; i-- > 0;) sum += static_cast<double>(world.a[i]) * static_cast<double>(world.b[i]);
        out.add(sum);
    }
    std::uint64_t items() const { return a.size(); }
    std::uint64_t bytes() const { return a.size() * 2 * sizeof(float); }
};
${extra}`;

const DOT_SCALAR = code`
  #include "world.hpp"

  void kernel(World& world) {
      const float* a = world.a.data();
      const float* b = world.b.data();
      const std::size_t n = world.a.size();
      float sum = 0.0f;
      for (std::size_t i = 0; i < n; ++i) sum += a[i] * b[i];
      world.result = sum;
  }
`;

const niveis: PerformanceExperiment = {
  id: 'niveis',
  lab: 'compilador',
  title: 'Níveis de otimização: O0 a O3',
  summary: 'O mesmo fonte compilado em cada nível que o compilador oferece.',
  problem: ['Medir em -O0 não diz nada sobre o jogo que será entregue. Veja o quanto, e veja também se -O3 muda algo em relação a -O2 neste código.', 'No MSVC os níveis são outros: /Od, /O1 (tamanho) e /O2. Não há equivalente exato a -O3, e a plataforma não inventa um.'],
  shared: [
    {
      path: 'world.hpp',
      content: code`
        #pragma once
        #include "bench.hpp"

        struct Vec3 {
            float x, y, z;
            Vec3 operator+(const Vec3& o) const { return {x + o.x, y + o.y, z + o.z}; }
            Vec3 operator*(float s) const { return {x * s, y * s, z * s}; }
        };

        struct World {
            std::vector<Vec3> position, velocity;
            float dt = 0.0078125f;

            explicit World(const cerne::Params& p) : position(p.n), velocity(p.n) {
                cerne::Random random(p.seed);
                for (std::size_t i = 0; i < p.n; ++i) {
                    position[i] = {random.quantized(0, 64), random.quantized(0, 64), random.quantized(0, 64)};
                    velocity[i] = {random.quantized(-4, 4), random.quantized(-4, 4), random.quantized(-4, 4)};
                }
            }
            void check(cerne::Check& out) const {
                double s[3] = {0, 0, 0};
                for (std::size_t i = 0; i < position.size(); ++i) {
                    const double w = static_cast<double>(i % 97 + 1);
                    s[0] += static_cast<double>(position[i].x) * w;
                    s[1] += static_cast<double>(position[i].y) * w;
                    s[2] += static_cast<double>(position[i].z) * w;
                }
                for (const double v : s) out.add(v);
            }
            static void expect(const cerne::Params& p, int calls, cerne::Check& out) {
                cerne::Random random(p.seed);
                double s[3] = {0, 0, 0};
                for (std::size_t i = 0; i < p.n; ++i) {
                    double at[3], v[3];
                    for (double& x : at) x = static_cast<double>(random.quantized(0, 64));
                    for (double& x : v) x = static_cast<double>(random.quantized(-4, 4));
                    for (int k = 0; k < 3; ++k) s[k] += (at[k] + v[k] * 0.0078125 * calls) * static_cast<double>(i % 97 + 1);
                }
                for (const double x : s) out.add(x);
            }
            std::uint64_t items() const { return position.size(); }
            std::uint64_t bytes() const { return position.size() * 3 * sizeof(Vec3); }
        };
      `,
    },
  ],
  variants: (['O0', 'O1', 'O2', 'O3'] as const).map((level) => ({
    id: level.toLowerCase(),
    label: level,
    summary: level === 'O0' ? 'Sem otimização: cada variável na memória, cada chamada de verdade.' : level === 'O1' ? 'Otimizações básicas. No MSVC, /O1 otimiza tamanho.' : level === 'O2' ? 'O nível usual de entrega.' : 'Mais agressivo; inexistente no MSVC.',
    build: { optimization: level },
    code: code`
      #include "world.hpp"

      void kernel(World& world) {
          for (std::size_t i = 0; i < world.position.size(); ++i) world.position[i] = world.position[i] + world.velocity[i] * world.dt;
      }
    `,
  })),
  baseline: 'o2',
  tolerance: 1e-6,
  n: { label: 'Partículas', help: '12 bytes de posição e 12 de velocidade cada.', options: options([256, 4096, 65_536]) },
  defaults: { n: 4096 },
  sweeps: ['n'],
  region: 'Uma integração de todas as partículas.',
  limits: [ASM, NO_EXECUTION, 'Os níveis valem para o programa inteiro da variante, inclusive a moldura; o laço medido é o mesmo.'],
  predict: { ask: 'A diferença entre O2 e O3 neste laço será…', options: ['grande a favor do O3', 'pequena a favor do O3', 'nenhuma que se distinga', 'a favor do O2'] },
  task: 'Escreva o laço com três vetores de float em vez de Vec3 e compare o que cada nível faz com ele.',
  analyze: ['Quantas instruções cada nível gerou para kernel? A ordem dos tempos é a ordem das contagens?', 'Em O0, que funções aparecem no Assembly e somem em O2?', 'O relatório do compilador diz o que mudou entre O2 e O3?'],
  explain: 'Por que medir em O0 não serve para decidir entre duas implementações, nem de forma relativa?',
  discussion: ['Em O0, operadores e acessos a vetor são chamadas de função reais, e toda variável passa pela memória: abstrações parecem caras. Com otimização, elas são integradas e desaparecem. Uma comparação em O0 mede o custo de abstrações que não existirão no produto.', 'O3 liga transformações mais agressivas (mais vetorização, desenrolar, duplicar código). Se o laço já estava vetorizado em O2, pode não haver o que ganhar; e código maior pode custar.'],
  models: [{ id: 'instrucoes', why: 'registradores, load e store' }],
};

const inlining: PerformanceExperiment = {
  id: 'inlining',
  lab: 'compilador',
  title: 'Inlining: a chamada que some',
  summary: 'A mesma função pequena chamada de quatro formas.',
  problem: ['Uma função de uma linha chamada um milhão de vezes. O custo não é só a chamada: sem integrar o corpo, o compilador não enxerga através dela e deixa de otimizar o laço.'],
  terms: [{ term: 'inlining', meaning: 'Substituir a chamada pelo corpo da função. A palavra-chave `inline` não obriga nem garante isso.' }],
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
                std::uint64_t sum = 0;
                for (std::size_t i = p.n; i-- > 0;) sum += (world.values[i] >> 3) + 7u;
                out.add(sum);
            }
            std::uint64_t items() const { return values.size(); }
            std::uint64_t bytes() const { return values.size() * sizeof(std::uint32_t); }
        };

        #if defined(_MSC_VER)
        #define CERNE_NOINLINE __declspec(noinline)
        #else
        #define CERNE_NOINLINE __attribute__((noinline))
        #endif
      `,
    },
  ],
  variants: [
    {
      id: 'direta',
      label: 'Função comum',
      summary: 'O compilador decide se integra.',
      code: code`
        #include "world.hpp"

        static std::uint32_t adjust(std::uint32_t v) { return (v >> 3) + 7u; }

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (const std::uint32_t v : world.values) sum += adjust(v);
            world.result = sum;
        }
      `,
    },
    {
      id: 'noinline',
      label: 'Integração proibida',
      summary: 'A mesma função, marcada para nunca ser integrada.',
      code: code`
        #include "world.hpp"

        CERNE_NOINLINE static std::uint32_t adjust(std::uint32_t v) { return (v >> 3) + 7u; }

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (const std::uint32_t v : world.values) sum += adjust(v);
            world.result = sum;
        }
      `,
    },
    {
      id: 'ponteiro',
      label: 'Ponteiro de função',
      summary: 'O alvo é conhecido só em execução.',
      code: code`
        #include "world.hpp"

        static std::uint32_t adjust(std::uint32_t v) { return (v >> 3) + 7u; }
        static std::uint32_t other(std::uint32_t v) { return v * 5u; }

        // Um ponteiro com ligação externa e valor que o compilador não pode supor constante.
        std::uint32_t (*chosen)(std::uint32_t) = adjust;
        void choose(bool first) { chosen = first ? adjust : other; }

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (const std::uint32_t v : world.values) sum += chosen(v);
            world.result = sum;
        }
      `,
    },
    {
      id: 'function',
      label: 'std::function',
      summary: 'Chamada por objeto com tipo apagado.',
      code: code`
        #include "world.hpp"
        #include <functional>

        static std::uint32_t adjust(std::uint32_t v) { return (v >> 3) + 7u; }
        std::function<std::uint32_t(std::uint32_t)> chosen = adjust;

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (const std::uint32_t v : world.values) sum += chosen(v);
            world.result = sum;
        }
      `,
    },
  ],
  baseline: 'direta',
  initial: ['direta', 'noinline'],
  tolerance: 0,
  n: { label: 'Elementos', help: 'Chamadas por execução do kernel.', options: options([256, 4096, 65_536]) },
  defaults: { n: 4096 },
  sweeps: ['n'],
  region: 'A soma de todos os elementos, com uma chamada por elemento.',
  limits: [ASM, NO_EXECUTION, 'A função é mínima: quanto mais trabalho há dentro dela, menos a chamada pesa.'],
  predict: { ask: 'O maior custo da versão não integrada vem de…', options: ['saltar e voltar', 'salvar registradores', 'o laço deixar de ser vetorizado', 'não sei, vou medir'] },
  task: 'Repita a comparação com a vetorização desligada nas duas primeiras variantes. Quanto da diferença era a chamada e quanto era o SIMD perdido?',
  analyze: ['Há instruções vetoriais no kernel de cada variante?', 'O relatório do compilador confirma a integração na primeira?', 'Com a vetorização desligada, a ordem muda?'],
  explain: 'Explique o efeito de inlining como um habilitador de outras otimizações, com evidência das duas medições.',
  discussion: ['Integrada, a função vira duas operações simples dentro do laço, que o compilador pode vetorizar. Não integrada, o laço é uma chamada opaca por elemento. A maior parte da diferença costuma estar no que a integração permite, não no salto.'],
  models: [{ id: 'instrucoes', why: 'o que uma chamada faz com registradores' }],
};

const constantes: PerformanceExperiment = {
  id: 'constantes',
  lab: 'compilador',
  title: 'Constantes: dividir pelo que se sabe',
  summary: 'O mesmo módulo por 12 com o divisor conhecido na compilação, ou só em execução.',
  problem: ['Distribuir eventos em 12 baldes: `id % 12`. Se o 12 está no código, o compilador não precisa dividir. Se veio de um arquivo de configuração, precisa.'],
  terms: [{ term: 'constant folding', meaning: 'Calcular na compilação o que só depende de constantes. Trocar uma divisão por constante por multiplicação e deslocamento é uma transformação relacionada.' }],
  shared: [
    {
      path: 'world.hpp',
      content: code`
        #pragma once
        #include "bench.hpp"

        struct World {
            std::vector<std::uint32_t> ids;
            std::uint32_t buckets = 12;  // lido em execução: o kernel não conhece o valor ao ser compilado
            std::uint64_t result = 0;

            explicit World(const cerne::Params& p) : ids(p.n) {
                cerne::Random random(p.seed);
                for (std::uint32_t& v : ids) v = static_cast<std::uint32_t>(random.next());
            }
            void check(cerne::Check& out) const { out.add(result); }
            static void expect(const cerne::Params& p, int, cerne::Check& out) {
                const World world(p);
                std::uint64_t sum = 0;
                for (const std::uint32_t v : world.ids) sum += v - (v / 12u) * 12u;
                out.add(sum);
            }
            std::uint64_t items() const { return ids.size(); }
            std::uint64_t bytes() const { return ids.size() * sizeof(std::uint32_t); }
        };
      `,
    },
  ],
  variants: [
    {
      id: 'execucao',
      label: 'Divisor lido em execução',
      summary: 'O compilador precisa emitir uma divisão.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const std::uint32_t buckets = world.buckets;
            std::uint64_t sum = 0;
            for (const std::uint32_t id : world.ids) sum += id % buckets;
            world.result = sum;
        }
      `,
    },
    {
      id: 'constante',
      label: 'Divisor constante',
      summary: 'constexpr: o valor participa da compilação.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            constexpr std::uint32_t buckets = 12;
            std::uint64_t sum = 0;
            for (const std::uint32_t id : world.ids) sum += id % buckets;
            world.result = sum;
        }
      `,
    },
    {
      id: 'desvio',
      label: 'Especializada para o valor comum',
      summary: 'Testa uma vez se é 12 e usa o laço com constante.',
      code: code`
        #include "world.hpp"

        template <class Divisor>
        static std::uint64_t total(const std::vector<std::uint32_t>& ids, Divisor buckets) {
            std::uint64_t sum = 0;
            for (const std::uint32_t id : ids) sum += id % buckets;
            return sum;
        }

        void kernel(World& world) {
            // integral_constant converte para o valor em compilação: a instância inteira é gerada para 12.
            if (world.buckets == 12u) world.result = total(world.ids, std::integral_constant<std::uint32_t, 12>{});
            else world.result = total(world.ids, world.buckets);
        }
      `,
    },
  ],
  baseline: 'execucao',
  tolerance: 0,
  n: { label: 'Eventos', help: 'Módulos por execução do kernel.', options: options([256, 4096, 65_536]) },
  defaults: { n: 4096 },
  sweeps: ['n'],
  region: 'A distribuição de todos os eventos.',
  limits: [ASM, NO_EXECUTION, 'O custo da divisão inteira varia muito entre processadores: a diferença no Ryzen não é a do M5.'],
  predict: { ask: 'A variante especializada em execução será…', options: ['igual à do divisor lido em execução', 'igual à constante', 'no meio', 'mais lenta que as duas'] },
  task: 'Troque 12 por 16 baldes só na sua variante e use máscara de bits. O resultado muda? O que a conferência diz?',
  analyze: ['Que instrução de divisão aparece em uma variante e não na outra?', 'A variante constante tem instruções vetoriais?', 'O que a conferência de equivalência diz da sua variante com 16?'],
  explain: 'O que "saber na compilação" permite ao compilador, e quando vale especializar em execução?',
  discussion: ['Com o divisor conhecido, a divisão vira uma multiplicação pela recíproca e deslocamentos, que são baratas e vetorizáveis. Com o divisor desconhecido, resta a instrução de divisão.', 'Mudar de 12 para 16 baldes muda o resultado: a variante fica rápida e errada, e a plataforma a recusa. Só seria uma otimização se o número de baldes pudesse mudar no projeto.'],
};

const eliminacao: PerformanceExperiment = {
  id: 'eliminacao',
  lab: 'compilador',
  title: 'Código morto: o benchmark que mede nada',
  summary: 'Um cálculo caro cujo resultado ninguém usa, com e sem proteção.',
  problem: ['O erro mais comum de um benchmark é medir um laço que o compilador apagou. Aqui, um segundo cálculo é feito e o resultado não vai a lugar nenhum. Ele continua no executável?'],
  terms: [{ term: 'dead-code elimination', meaning: 'Remover cálculos que não mudam o comportamento observável do programa.' }],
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
                std::uint64_t sum = 0;
                for (const std::uint32_t v : world.values) sum += v;
                out.add(sum);
            }
            std::uint64_t items() const { return values.size(); }
            std::uint64_t bytes() const { return values.size() * sizeof(std::uint32_t); }
        };

        // O cálculo caro: sequencial, sem atalho.
        inline std::uint64_t expensive(const std::vector<std::uint32_t>& values) {
            std::uint64_t h = 14695981039346656037ull;
            for (const std::uint32_t v : values) h = (h ^ v) * 1099511628211ull;
            return h;
        }
      `,
    },
  ],
  variants: [
    {
      id: 'sem',
      label: 'Sem o cálculo caro',
      summary: 'Só a soma, que é usada.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (const std::uint32_t v : world.values) sum += v;
            world.result = sum;
        }
      `,
    },
    {
      id: 'descartado',
      label: 'Com o cálculo, resultado descartado',
      summary: 'O hash é calculado e jogado fora.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (const std::uint32_t v : world.values) sum += v;
            [[maybe_unused]] const std::uint64_t h = expensive(world.values);
            world.result = sum;
        }
      `,
    },
    {
      id: 'protegido',
      label: 'Com o cálculo, resultado protegido',
      summary: 'cerne::keep declara que o valor pode ser lido.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (const std::uint32_t v : world.values) sum += v;
            const std::uint64_t h = expensive(world.values);
            // Uma barreira vazia que "usa" o endereço de h: o cálculo precisa existir.
            cerne::keep(h);
            world.result = sum;
        }
      `,
    },
  ],
  baseline: 'sem',
  tolerance: 0,
  n: { label: 'Palavras', help: 'Entrada dos dois cálculos.', options: options([256, 4096, 65_536]) },
  defaults: { n: 4096 },
  sweeps: ['n'],
  region: 'A soma e, quando existe, o hash.',
  limits: ['keep garante que o valor exista, não que o cálculo seja feito como está no fonte: com entradas constantes, o compilador ainda pode calcular tudo antes.', 'Marcar tudo como volatile também impede a eliminação, mas muda o que se mede: cada acesso vira uma leitura ou escrita obrigatória e o laço não pode ser otimizado.', ASM],
  predict: { ask: 'A variante que descarta o resultado vai medir…', options: ['o mesmo que a sem o cálculo', 'o mesmo que a protegida', 'um valor no meio', 'depende do nível de otimização'] },
  task: 'Compile a variante que descarta em O0 e em O2. Depois encontre uma forma de o resultado ser observável sem usar cerne::keep.',
  analyze: ['O laço do hash aparece no Assembly de quais variantes?', 'Em O0, o que muda?', 'Como a moldura garante que o seu kernel não é eliminado, se ela não vê o corpo dele?'],
  explain: 'Que condições um benchmark precisa atender para que o trabalho que você quer medir exista de fato?',
  discussion: ['Um cálculo sem efeito observável pode ser removido, e o tempo medido passa a ser o de outra coisa. A moldura da Cerne compila o kernel em outra unidade de tradução e confere o resultado dele contra uma referência: o que o kernel escreve no mundo precisa existir.', 'Isso protege o que chega ao mundo. Um cálculo que fica dentro do kernel sem chegar lá, como aqui, continua eliminável.'],
};

const desenrolar: PerformanceExperiment = {
  id: 'desenrolar',
  lab: 'compilador',
  title: 'Desenrolar: dependência entre iterações',
  summary: 'Produto escalar com um acumulador, com quatro e deixando ao compilador.',
  problem: ['`sum += a[i] * b[i]` cria uma corrente: cada soma espera a anterior. Com quatro somas independentes, o processador trabalha em quatro correntes. O compilador não faz isso sozinho com float — e tem motivo.'],
  terms: [{ term: 'loop unrolling', meaning: 'Repetir o corpo do laço para fazer mais trabalho por volta.' }],
  shared: [{ path: 'world.hpp', content: floatWorld() }],
  variants: [
    { id: 'um', label: 'Um acumulador', summary: 'A forma direta.', code: DOT_SCALAR },
    {
      id: 'desenrolado',
      label: 'Desenrolado, um acumulador',
      summary: 'Quatro passos por volta, mas a mesma corrente de somas.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const float* a = world.a.data();
            const float* b = world.b.data();
            const std::size_t n = world.a.size();
            float sum = 0.0f;
            std::size_t i = 0;
            for (; i + 4 <= n; i += 4) {
                sum += a[i] * b[i];
                sum += a[i + 1] * b[i + 1];
                sum += a[i + 2] * b[i + 2];
                sum += a[i + 3] * b[i + 3];
            }
            for (; i < n; ++i) sum += a[i] * b[i];
            world.result = sum;
        }
      `,
    },
    {
      id: 'quatro',
      label: 'Quatro acumuladores',
      summary: 'Quatro correntes independentes, somadas no fim.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const float* a = world.a.data();
            const float* b = world.b.data();
            const std::size_t n = world.a.size();
            float s0 = 0.0f, s1 = 0.0f, s2 = 0.0f, s3 = 0.0f;
            std::size_t i = 0;
            for (; i + 4 <= n; i += 4) {
                s0 += a[i] * b[i];
                s1 += a[i + 1] * b[i + 1];
                s2 += a[i + 2] * b[i + 2];
                s3 += a[i + 3] * b[i + 3];
            }
            for (; i < n; ++i) s0 += a[i] * b[i];
            // A ordem das somas mudou: em geral, o resultado em float muda junto. Com estes dados, a soma é exata.
            world.result = (s0 + s1) + (s2 + s3);
        }
      `,
    },
  ],
  baseline: 'um',
  tolerance: 0,
  n: { label: 'Elementos', help: 'Até 16 384, a soma destes dados é exata em float.', options: options([64, 1024, 4096, 16_384]) },
  defaults: { n: 4096 },
  sweeps: ['n'],
  region: 'Um produto escalar.',
  limits: [ASM, 'Os dados foram escolhidos para que a ordem não mude o resultado. Com dados reais, as variantes diferem nos últimos bits, e "equivalente" precisa de uma tolerância declarada.'],
  predict: { ask: 'Desenrolar mantendo um acumulador vai…', options: ['quadruplicar a velocidade', 'ajudar um pouco', 'não mudar nada que se distinga', 'piorar'] },
  task: 'Use oito acumuladores. Encontre o número a partir do qual não há mais ganho nesta máquina.',
  analyze: ['Qual variante removeu a dependência e qual só removeu desvios?', 'O compilador vetorizou alguma delas? Veja o relatório.', 'O ganho dos quatro acumuladores é perto de 4? O que pode limitá-lo?'],
  explain: 'Por que o compilador não faz a transformação de quatro acumuladores por conta própria em float?',
  discussion: ['A soma de ponto flutuante não é associativa: reordenar muda o resultado, e o padrão não permite essa mudança sem autorização (`-ffast-math` e parentes, que a Cerne não usa). Ao escrever quatro acumuladores, você assume a mudança.', 'O ganho vem de somas em andamento ao mesmo tempo, limitadas pela latência e pelo número de unidades. A Cerne não mede unidades de execução: a explicação é um modelo coerente com o tempo.'],
  models: [{ id: 'pipeline', why: 'dependências entre instruções' }],
};

const autovetorizacao: PerformanceExperiment = {
  id: 'autovetorizacao',
  lab: 'compilador',
  title: 'Vetorização automática: o que impede',
  summary: 'O mesmo laço vetorizado, com a vetorização desligada, com aliasing possível e com dependência.',
  problem: ['O compilador vetoriza o que consegue provar seguro. Ponteiros que podem se sobrepor e iterações que dependem da anterior são os dois obstáculos comuns. O relatório do próprio compilador diz o que ele fez.'],
  terms: [{ term: 'aliasing', meaning: 'Duas referências ao mesmo dado. Se a escrita em um ponteiro pode mudar o que outro lê, a ordem importa.' }],
  shared: [
    {
      path: 'world.hpp',
      content: code`
        #pragma once
        #include "bench.hpp"

        struct World {
            std::vector<std::uint32_t> source, target;
            std::uint32_t gain = 3;

            explicit World(const cerne::Params& p) : source(p.n), target(p.n) {
                cerne::Random random(p.seed);
                for (std::uint32_t& v : source) v = static_cast<std::uint32_t>(random.next());
            }
            void reset() { std::fill(target.begin(), target.end(), 1u); }
            void check(cerne::Check& out) const {
                std::uint64_t hash = 14695981039346656037ull;
                for (const std::uint32_t v : target) hash = (hash ^ v) * 1099511628211ull;
                out.add(hash);
            }
            static void expect(const cerne::Params& p, int calls, cerne::Check& out) {
                World world(p);
                for (std::size_t i = p.n; i-- > 0;) world.target[i] = 1u + static_cast<std::uint32_t>(calls) * 3u * world.source[i];
                world.check(out);
            }
            std::uint64_t items() const { return source.size(); }
            std::uint64_t bytes() const { return source.size() * 3 * sizeof(std::uint32_t); }
        };
      `,
    },
  ],
  variants: [
    {
      id: 'auto',
      label: 'Laço direto',
      summary: 'Ponteiros que poderiam se sobrepor: o compilador decide o que fazer.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const std::uint32_t* source = world.source.data();
            std::uint32_t* target = world.target.data();
            const std::uint32_t gain = world.gain;
            for (std::size_t i = 0; i < world.source.size(); ++i) target[i] += gain * source[i];
        }
      `,
    },
    {
      id: 'desligada',
      label: 'Vetorização desligada',
      summary: 'O mesmo fonte, com as flags que desligam o vetorizador.',
      build: { vectorize: false },
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const std::uint32_t* source = world.source.data();
            std::uint32_t* target = world.target.data();
            const std::uint32_t gain = world.gain;
            for (std::size_t i = 0; i < world.source.size(); ++i) target[i] += gain * source[i];
        }
      `,
    },
    {
      id: 'restrict',
      label: 'Com __restrict',
      summary: 'Promete que os ponteiros não se sobrepõem (extensão dos três compiladores).',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const std::uint32_t* __restrict source = world.source.data();
            std::uint32_t* __restrict target = world.target.data();
            const std::uint32_t gain = world.gain;
            const std::size_t n = world.source.size();
            for (std::size_t i = 0; i < n; ++i) target[i] += gain * source[i];
        }
      `,
    },
    {
      id: 'dependente',
      label: 'Com dependência entre voltas',
      summary: 'O mesmo resultado calculado carregando um valor de uma volta para a outra.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const std::uint32_t* source = world.source.data();
            std::uint32_t* target = world.target.data();
            const std::uint32_t gain = world.gain;
            std::uint32_t carried = 0;
            for (std::size_t i = 0; i < world.source.size(); ++i) {
                // Soma em carried e desfaz em seguida, com uma barreira que obriga o valor a passar pela memória.
                carried += gain * source[i];
                cerne::keep(carried);
                target[i] += carried;
                carried = 0;
            }
        }
      `,
    },
  ],
  baseline: 'auto',
  initial: ['auto', 'desligada'],
  tolerance: 0,
  n: { label: 'Elementos', help: '4 bytes cada.', options: options([64, 1024, 4096, 65_536]) },
  defaults: { n: 4096 },
  sweeps: ['n'],
  region: 'Uma passada pelo vetor.',
  limits: [ASM, NO_EXECUTION, 'No MSVC não existe flag que desligue o vetorizador de uma unidade; a variante aparece como não suportada.'],
  predict: { ask: 'Entre o laço direto e o com __restrict, a diferença será…', options: ['grande', 'pequena', 'nenhuma que se distinga', 'nenhuma com n grande, visível com n pequeno'] },
  task: 'Escreva um laço que calcule a mesma coisa e que o compilador não consiga vetorizar por um motivo diferente. Use o relatório para confirmar o motivo.',
  analyze: ['O relatório diz que vetorizou? Com que largura?', 'No laço direto, há um teste de sobreposição antes do laço vetorial?', 'Com 64 elementos, o prólogo e o resto pesam?'],
  explain: 'Que informação o compilador precisou ter, ou verificar em execução, para vetorizar o laço direto?',
  discussion: ['Sem promessa sobre sobreposição, o compilador pode gerar duas versões do laço e um teste na entrada: o custo é fixo por chamada e some em vetores grandes. Com `__restrict` o teste desaparece, e uma promessa falsa vira comportamento indefinido.'],
  models: [{ id: 'simd', why: 'lanes, prólogo e resto' }],
};

const simd: PerformanceExperiment = {
  id: 'simd',
  lab: 'compilador',
  title: 'SIMD explícito: NEON, SSE e AVX2',
  summary: 'O produto escalar em código escalar e com as instruções vetoriais de cada arquitetura.',
  problem: ['Quando o compilador não pode vetorizar, você pode. Com intrinsics, cada arquitetura tem as suas: NEON no ARM64, SSE e AVX2 no x86-64. Uma variante que esta máquina não executa aparece como não suportada — nunca emulada.'],
  terms: [{ term: 'intrinsic', meaning: 'Função que o compilador troca por uma instrução específica do processador.' }],
  shared: [{ path: 'world.hpp', content: floatWorld() }],
  variants: [
    { id: 'escalar', label: 'Escalar', summary: 'Uma multiplicação e uma soma por vez.', code: DOT_SCALAR },
    {
      id: 'neon',
      label: 'NEON (ARM64)',
      summary: '4 floats por registrador, quatro acumuladores.',
      requires: ['neon'],
      code: code`
        #include "world.hpp"
        #include <arm_neon.h>

        void kernel(World& world) {
            const float* a = world.a.data();
            const float* b = world.b.data();
            const std::size_t n = world.a.size();
            float32x4_t s0 = vdupq_n_f32(0.0f), s1 = s0, s2 = s0, s3 = s0;
            std::size_t i = 0;
            for (; i + 16 <= n; i += 16) {
                // vfmaq: multiplica e soma com um só arredondamento.
                s0 = vfmaq_f32(s0, vld1q_f32(a + i), vld1q_f32(b + i));
                s1 = vfmaq_f32(s1, vld1q_f32(a + i + 4), vld1q_f32(b + i + 4));
                s2 = vfmaq_f32(s2, vld1q_f32(a + i + 8), vld1q_f32(b + i + 8));
                s3 = vfmaq_f32(s3, vld1q_f32(a + i + 12), vld1q_f32(b + i + 12));
            }
            float sum = vaddvq_f32(vaddq_f32(vaddq_f32(s0, s1), vaddq_f32(s2, s3)));
            for (; i < n; ++i) sum += a[i] * b[i];
            world.result = sum;
        }
      `,
    },
    {
      id: 'sse',
      label: 'SSE (x86-64)',
      summary: '4 floats por registrador; presente em todo x86-64.',
      requires: ['sse2'],
      code: code`
        #include "world.hpp"
        #include <immintrin.h>

        void kernel(World& world) {
            const float* a = world.a.data();
            const float* b = world.b.data();
            const std::size_t n = world.a.size();
            __m128 s0 = _mm_setzero_ps(), s1 = s0, s2 = s0, s3 = s0;
            std::size_t i = 0;
            for (; i + 16 <= n; i += 16) {
                // O x86-64 básico não tem multiplicar-e-somar: são duas instruções.
                s0 = _mm_add_ps(s0, _mm_mul_ps(_mm_loadu_ps(a + i), _mm_loadu_ps(b + i)));
                s1 = _mm_add_ps(s1, _mm_mul_ps(_mm_loadu_ps(a + i + 4), _mm_loadu_ps(b + i + 4)));
                s2 = _mm_add_ps(s2, _mm_mul_ps(_mm_loadu_ps(a + i + 8), _mm_loadu_ps(b + i + 8)));
                s3 = _mm_add_ps(s3, _mm_mul_ps(_mm_loadu_ps(a + i + 12), _mm_loadu_ps(b + i + 12)));
            }
            alignas(16) float lanes[4];
            _mm_store_ps(lanes, _mm_add_ps(_mm_add_ps(s0, s1), _mm_add_ps(s2, s3)));
            float sum = (lanes[0] + lanes[1]) + (lanes[2] + lanes[3]);
            for (; i < n; ++i) sum += a[i] * b[i];
            world.result = sum;
        }
      `,
    },
    {
      id: 'avx2',
      label: 'AVX2 (x86-64)',
      summary: '8 floats por registrador; só onde processador e sistema oferecem.',
      requires: ['avx2'],
      build: { isa: 'avx2' },
      code: code`
        #include "world.hpp"
        #include <immintrin.h>

        void kernel(World& world) {
            const float* a = world.a.data();
            const float* b = world.b.data();
            const std::size_t n = world.a.size();
            __m256 s0 = _mm256_setzero_ps(), s1 = s0, s2 = s0, s3 = s0;
            std::size_t i = 0;
            for (; i + 32 <= n; i += 32) {
                s0 = _mm256_add_ps(s0, _mm256_mul_ps(_mm256_loadu_ps(a + i), _mm256_loadu_ps(b + i)));
                s1 = _mm256_add_ps(s1, _mm256_mul_ps(_mm256_loadu_ps(a + i + 8), _mm256_loadu_ps(b + i + 8)));
                s2 = _mm256_add_ps(s2, _mm256_mul_ps(_mm256_loadu_ps(a + i + 16), _mm256_loadu_ps(b + i + 16)));
                s3 = _mm256_add_ps(s3, _mm256_mul_ps(_mm256_loadu_ps(a + i + 24), _mm256_loadu_ps(b + i + 24)));
            }
            alignas(32) float lanes[8];
            _mm256_store_ps(lanes, _mm256_add_ps(_mm256_add_ps(s0, s1), _mm256_add_ps(s2, s3)));
            float sum = 0.0f;
            for (const float lane : lanes) sum += lane;
            for (; i < n; ++i) sum += a[i] * b[i];
            world.result = sum;
        }
      `,
    },
  ],
  baseline: 'escalar',
  tolerance: 0,
  n: { label: 'Elementos', help: 'Até 16 384, a soma destes dados é exata em float.', options: options([16, 64, 1024, 4096, 16_384]) },
  defaults: { n: 4096 },
  sweeps: ['n'],
  region: 'Um produto escalar.',
  limits: [ASM, 'Os dados foram escolhidos para que a ordem das somas não mude o resultado; em dados reais ela muda os últimos bits.', 'A largura do registrador não é o speedup: latência, carga da memória e o resto do laço entram na conta.'],
  predict: { ask: 'Com registradores de 4 floats e quatro acumuladores, o speedup sobre o escalar será…', options: ['abaixo de 2', 'perto de 4', 'perto de 16', 'depende de n'] },
  task: 'Escreva a versão vetorial com um só acumulador para a arquitetura desta máquina. Compare com a de quatro: quanto do ganho era largura e quanto era a dependência?',
  analyze: ['Com 16 elementos, o ganho se mantém?', 'O Assembly da versão escalar tem alguma instrução vetorial? O compilador podia vetorizá-la?', 'Quais variantes aparecem como não suportadas aqui, e por quê?'],
  explain: 'Decomponha o ganho medido em largura do registrador e quebra da corrente de somas, com as medições que sustentam cada parcela.',
  discussion: ['A versão vetorial muda duas coisas: processa 4 (ou 8) valores por instrução e mantém vários acumuladores independentes. Por isso o ganho pode passar da largura do registrador. Comparar com a versão de um acumulador separa as parcelas.'],
  models: [{ id: 'simd', why: 'lanes, resto e organização dos dados' }],
};

const abstracoes: PerformanceExperiment = {
  id: 'abstracoes',
  lab: 'compilador',
  title: 'Abstrações que somem (ou não)',
  summary: 'Laço cru, algoritmo, ranges e um tipo com operadores para a mesma soma.',
  problem: ['"Abstração de custo zero" é uma promessa verificável: o Assembly das quatro formas é o mesmo? E se não for, o tempo é?'],
  shared: [
    {
      path: 'world.hpp',
      content: code`
        #pragma once
        #include "bench.hpp"

        struct World {
            std::vector<std::uint32_t> health, armor;
            std::uint64_t result = 0;

            explicit World(const cerne::Params& p) : health(p.n), armor(p.n) {
                cerne::Random random(p.seed);
                for (std::size_t i = 0; i < p.n; ++i) {
                    health[i] = static_cast<std::uint32_t>(random.below(1000));
                    armor[i] = static_cast<std::uint32_t>(random.below(100));
                }
            }
            void check(cerne::Check& out) const { out.add(result); }
            static void expect(const cerne::Params& p, int, cerne::Check& out) {
                const World world(p);
                std::uint64_t sum = 0;
                for (std::size_t i = p.n; i-- > 0;) sum += static_cast<std::uint64_t>(world.health[i]) * (100u + world.armor[i]);
                out.add(sum);
            }
            std::uint64_t items() const { return health.size(); }
            std::uint64_t bytes() const { return health.size() * 2 * sizeof(std::uint32_t); }
        };
      `,
    },
  ],
  variants: [
    {
      id: 'cru',
      label: 'Laço por índice',
      summary: 'Ponteiros e contador.',
      code: code`
        #include "world.hpp"

        void kernel(World& world) {
            const std::uint32_t* health = world.health.data();
            const std::uint32_t* armor = world.armor.data();
            const std::size_t n = world.health.size();
            std::uint64_t sum = 0;
            for (std::size_t i = 0; i < n; ++i) sum += static_cast<std::uint64_t>(health[i]) * (100u + armor[i]);
            world.result = sum;
        }
      `,
    },
    {
      id: 'algoritmo',
      label: 'std::inner_product',
      summary: 'Algoritmo com duas lambdas.',
      code: code`
        #include "world.hpp"
        #include <functional>
        #include <numeric>

        void kernel(World& world) {
            world.result = std::inner_product(world.health.begin(), world.health.end(), world.armor.begin(), std::uint64_t{0}, std::plus<>(),
                                              [](std::uint32_t h, std::uint32_t a) { return static_cast<std::uint64_t>(h) * (100u + a); });
        }
      `,
    },
    {
      id: 'tipo',
      label: 'Tipo com operadores',
      summary: 'Uma classe Points com multiplicação e soma sobrecarregadas.',
      code: code`
        #include "world.hpp"

        namespace {
        class Points {
        public:
            constexpr explicit Points(std::uint64_t value) : value_(value) {}
            constexpr Points operator*(Points o) const { return Points(value_ * o.value_); }
            constexpr Points operator+(Points o) const { return Points(value_ + o.value_); }
            constexpr Points& operator+=(Points o) { return *this = *this + o; }
            constexpr std::uint64_t value() const { return value_; }

        private:
            std::uint64_t value_;
        };
        }  // namespace

        void kernel(World& world) {
            Points sum(0);
            for (std::size_t i = 0; i < world.health.size(); ++i) sum += Points(world.health[i]) * (Points(100) + Points(world.armor[i]));
            world.result = sum.value();
        }
      `,
    },
    {
      id: 'polimorfico',
      label: 'Estratégia polimórfica por elemento',
      summary: 'A fórmula atrás de uma chamada virtual.',
      code: code`
        #include "world.hpp"

        struct Formula {
            virtual ~Formula() = default;
            virtual std::uint64_t apply(std::uint32_t h, std::uint32_t a) const = 0;
        };
        struct Standard : Formula {
            std::uint64_t apply(std::uint32_t h, std::uint32_t a) const override { return static_cast<std::uint64_t>(h) * (100u + a); }
        };
        // Visível para outras unidades: o compilador não pode supor qual fórmula está instalada.
        std::unique_ptr<Formula> installed = std::make_unique<Standard>();

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (std::size_t i = 0; i < world.health.size(); ++i) sum += installed->apply(world.health[i], world.armor[i]);
            world.result = sum;
        }
      `,
    },
  ],
  baseline: 'cru',
  initial: ['cru', 'algoritmo', 'tipo'],
  tolerance: 0,
  n: { label: 'Entidades', help: 'Elementos dos dois vetores.', options: options([256, 4096, 65_536]) },
  defaults: { n: 4096 },
  sweeps: ['n'],
  region: 'Uma redução completa.',
  limits: [ASM, NO_EXECUTION, 'Com O0, nenhuma abstração some: o experimento vale por nível de otimização.'],
  predict: { ask: 'Quais formas geram o mesmo código que o laço cru em -O2?', options: ['nenhuma', 'só o algoritmo', 'algoritmo e tipo com operadores', 'todas'] },
  task: 'Escreva a mesma redução com ranges do C++20 (`std::views::iota` e `std::views::transform`, por exemplo) e compare o Assembly. Se o seu compilador não tiver o recurso, registre isso.',
  analyze: ['A comparação de Assembly mostra funções idênticas? Entre quais variantes?', 'Se o código é idêntico e o tempo difere, o que concluir?', 'O que a chamada virtual impediu além de chamar?'],
  explain: 'Quais abstrações o compilador removeu aqui, e que propriedade delas permitiu isso?',
  discussion: ['O que é resolvido em compilação — lambdas, operadores, templates — pode ser integrado e desaparecer. O que é resolvido em execução, como a chamada virtual por um ponteiro que pode mudar, fica.', 'Se o compilador puder provar o tipo concreto, ele devirtualiza. Aqui o ponteiro é visível a outras unidades, e a prova não existe.'],
};

const funcoesPequenas: PerformanceExperiment = {
  id: 'funcoes-pequenas',
  lab: 'compilador',
  title: 'Organização: função no header ou em outro .cpp',
  summary: 'A mesma função pequena, visível ou não para quem a chama.',
  problem: ['Mover uma função de um header para um .cpp deixa a compilação mais rápida e esconde a implementação. Sem otimização na ligação, também esconde o corpo do otimizador.'],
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
                for (std::uint32_t& v : values) v = static_cast<std::uint32_t>(random.below(4096));
            }
            void check(cerne::Check& out) const { out.add(result); }
            static void expect(const cerne::Params& p, int, cerne::Check& out) {
                const World world(p);
                std::uint64_t sum = 0;
                for (std::size_t i = p.n; i-- > 0;) sum += world.values[i] > 3000u ? 3000u : world.values[i];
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
      id: 'header',
      label: 'Definida no header',
      summary: 'inline em math.hpp: o corpo é visível.',
      files: [
        {
          path: 'math.hpp',
          content: code`
            #pragma once
            #include <cstdint>

            inline std::uint32_t clamp_health(std::uint32_t v) { return v > 3000u ? 3000u : v; }
          `,
        },
      ],
      code: code`
        #include "world.hpp"
        #include "math.hpp"

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (const std::uint32_t v : world.values) sum += clamp_health(v);
            world.result = sum;
        }
      `,
    },
    {
      id: 'unidade',
      label: 'Definida em math.cpp',
      summary: 'Só a declaração é visível; o corpo está em outra unidade.',
      files: [
        {
          path: 'math.hpp',
          content: code`
            #pragma once
            #include <cstdint>

            std::uint32_t clamp_health(std::uint32_t v);
          `,
        },
        {
          path: 'math.cpp',
          content: code`
            #include "math.hpp"

            std::uint32_t clamp_health(std::uint32_t v) { return v > 3000u ? 3000u : v; }
          `,
        },
      ],
      code: code`
        #include "world.hpp"
        #include "math.hpp"

        void kernel(World& world) {
            std::uint64_t sum = 0;
            for (const std::uint32_t v : world.values) sum += clamp_health(v);
            world.result = sum;
        }
      `,
    },
    {
      id: 'lote',
      label: 'Em math.cpp, mas por lote',
      summary: 'A fronteira continua, mas é atravessada uma vez por chamada.',
      files: [
        {
          path: 'math.hpp',
          content: code`
            #pragma once
            #include <cstddef>
            #include <cstdint>

            std::uint64_t clamped_sum(const std::uint32_t* values, std::size_t count);
          `,
        },
        {
          path: 'math.cpp',
          content: code`
            #include "math.hpp"

            std::uint64_t clamped_sum(const std::uint32_t* values, std::size_t count) {
                std::uint64_t sum = 0;
                for (std::size_t i = 0; i < count; ++i) sum += values[i] > 3000u ? 3000u : values[i];
                return sum;
            }
          `,
        },
      ],
      code: code`
        #include "world.hpp"
        #include "math.hpp"

        void kernel(World& world) { world.result = clamped_sum(world.values.data(), world.values.size()); }
      `,
    },
  ],
  baseline: 'header',
  tolerance: 0,
  n: { label: 'Elementos', help: 'Chamadas, na variante por elemento.', options: options([64, 1024, 4096, 65_536]) },
  defaults: { n: 4096 },
  sweeps: ['n'],
  region: 'A soma limitada de todos os elementos.',
  limits: [ASM, 'Com otimização na ligação (LTO), a variante em outra unidade poderia ser integrada. A moldura da Cerne não a usa, porque a separação entre unidades é o que protege o laço medido.'],
  predict: { ask: 'Mover a função para math.cpp, sem mudar mais nada, vai…', options: ['não mudar o tempo', 'custar um pouco', 'custar várias vezes', 'acelerar'] },
  task: 'Mantenha a interface por elemento em math.cpp e acrescente uma por lote ao lado. Documente quando usar cada uma.',
  analyze: ['O kernel da variante em outra unidade contém uma chamada dentro do laço?', 'A variante por lote recupera tudo?', 'Que custo de manutenção cada organização tem?'],
  explain: 'Como o desenho da interface (por elemento ou por lote) muda o que o otimizador consegue fazer?',
  discussion: ['Uma unidade de tradução é o horizonte do otimizador. Interfaces por lote atravessam a fronteira uma vez e deixam o laço inteiro do mesmo lado: é por isso que sistemas de jogo expõem operações sobre coleções.'],
};

export const compilerExperiments: PerformanceExperiment[] = [niveis, inlining, constantes, eliminacao, desenrolar, autovetorizacao, simd, abstracoes, funcoesPequenas];
