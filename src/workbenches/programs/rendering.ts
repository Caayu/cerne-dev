import { code } from '@/content/helpers';
import { dot, normalize } from '../rendering/math';
import { ndcDepth, quantize, type Bits } from '../rendering/depth/model';
import * as light from '../rendering/lighting/model';
import * as raster from '../rendering/raster/model';
import { bytes, levelBytes, type Format } from '../rendering/textures/model';
import * as tf from '../rendering/transforms/model';
import { base as transformBase } from '../rendering/transforms/experiment';
import { single, type LabProgram } from './types';

/** Literal de double: sempre com ponto. */
const d = (x: number): string => (Number.isInteger(x) ? `${x}.0` : String(x));
const list = (v: readonly number[]): string => v.map(d).join(', ');
const TOLERANCE = 0.0006;

export function depthParam(param: string): { near: number; far: number; bits: Bits } | null {
  const m = /^(\d{1,2}(?:\.\d{1,3})?),(\d{2,5}),(8|16|24)$/.exec(param);
  if (!m) return null;
  const near = Number(m[1]);
  const far = Number(m[2]);
  return near > 0 && far > near ? { near, far, bits: Number(m[3]) as Bits } : null;
}
export function mipParam(param: string): { size: number; format: Format } | null {
  const m = /^(16|32|64|128|256|512|1024),(rgba8|bc1|bc7)$/.exec(param);
  return m ? { size: Number(m[1]), format: m[2] as Format } : null;
}

export const renderingPrograms: LabProgram[] = [
  {
    id: 'mvp',
    experiment: 'transformacoes',
    title: 'Cadeia M, V, P em C++',
    objective: 'Multiplicar as três matrizes por um vértice e conferir clip, w e pixel com o modelo.',
    defaultParam: tf.encode(transformBase),
    build: (param) => {
      const c = tf.decode(param);
      if (!c) return null;
      const s = tf.transform(c);
      const model = c.order === 'TRS' ? 'translation * (rotation * scaling)' : c.order === 'RTS' ? 'rotation * (translation * scaling)' : 'translation * (scaling * rotation)';
      const expected = [
        ...['x', 'y', 'z'].map((axis, i) => ({ key: `world ${axis}`, label: `World ${axis}`, value: s.world[i], tolerance: TOLERANCE })),
        ...['x', 'y', 'z', 'w'].map((axis, i) => ({ key: `clip ${axis}`, label: `Clip ${axis}`, value: s.clip[i], tolerance: TOLERANCE })),
        { key: 'dentro', label: 'Dentro do frustum', value: s.inside ? 'sim' : 'nao' },
        ...(s.pixel ? [{ key: 'pixel x', label: 'Pixel x', value: s.pixel.x, tolerance: 0.01 }, { key: 'pixel y', label: 'Pixel y', value: s.pixel.y, tolerance: 0.01 }] : []),
      ];
      return {
        files: single(code`
          #include <array>
          #include <cmath>
          #include <cstddef>
          #include <iostream>

          using Vec4 = std::array<double, 4>;

          // Guardada por linhas: value[linha][coluna].
          struct Mat4 {
              std::array<Vec4, 4> value{};
          };

          Mat4 operator*(const Mat4& a, const Mat4& b) {
              Mat4 result;
              for (std::size_t r = 0; r < 4; ++r) {
                  for (std::size_t c = 0; c < 4; ++c) {
                      for (std::size_t k = 0; k < 4; ++k) {
                          result.value[r][c] += a.value[r][k] * b.value[k][c];
                      }
                  }
              }
              return result;
          }

          Vec4 operator*(const Mat4& m, const Vec4& v) {
              Vec4 result{};
              for (std::size_t r = 0; r < 4; ++r) {
                  for (std::size_t c = 0; c < 4; ++c) {
                      result[r] += m.value[r][c] * v[c];
                  }
              }
              return result;
          }

          double radians(double degrees) {
              return degrees * 3.14159265358979323846 / 180.0;
          }

          Mat4 translate(double x, double y, double z) {
              Mat4 m;
              m.value = {Vec4{1, 0, 0, x}, Vec4{0, 1, 0, y}, Vec4{0, 0, 1, z}, Vec4{0, 0, 0, 1}};
              return m;
          }

          Mat4 scale(double x, double y, double z) {
              Mat4 m;
              m.value = {Vec4{x, 0, 0, 0}, Vec4{0, y, 0, 0}, Vec4{0, 0, z, 0}, Vec4{0, 0, 0, 1}};
              return m;
          }

          Mat4 rotateY(double degrees) {
              const double c = std::cos(radians(degrees));
              const double s = std::sin(radians(degrees));
              Mat4 m;
              m.value = {Vec4{c, 0, s, 0}, Vec4{0, 1, 0, 0}, Vec4{-s, 0, c, 0}, Vec4{0, 0, 0, 1}};
              return m;
          }

          Mat4 rotateX(double degrees) {
              const double c = std::cos(radians(degrees));
              const double s = std::sin(radians(degrees));
              Mat4 m;
              m.value = {Vec4{1, 0, 0, 0}, Vec4{0, c, -s, 0}, Vec4{0, s, c, 0}, Vec4{0, 0, 0, 1}};
              return m;
          }

          // Profundidade de NDC em [0, 1], câmera olhando para -Z.
          Mat4 perspective(double fovY, double aspect, double nearPlane, double farPlane) {
              const double f = 1.0 / std::tan(radians(fovY) / 2.0);
              Mat4 m;
              m.value = {Vec4{f / aspect, 0, 0, 0}, Vec4{0, f, 0, 0},
                         Vec4{0, 0, farPlane / (nearPlane - farPlane), nearPlane * farPlane / (nearPlane - farPlane)},
                         Vec4{0, 0, -1, 0}};
              return m;
          }

          int main() {
              const Mat4 translation = translate(${list(c.position)});
              const Mat4 rotation = rotateY(${d(c.turn)});
              const Mat4 scaling = scale(${list(c.size)});
              const Mat4 model = ${model};
              const Mat4 view = rotateX(${d(-c.pitch || 0)}) * rotateY(${d(-c.yaw || 0)}) * translate(${list(c.camera.map((x) => -x || 0))});
              const Mat4 projection = perspective(${d(c.fov)}, ${d(tf.WIDTH)} / ${d(tf.HEIGHT)}, ${d(c.near)}, ${d(c.far)});

              const Vec4 local{${list(c.vertex)}, 1.0};
              const Vec4 world = model * local;
              const Vec4 clip = projection * (view * world);
              std::cout << "world x = " << world[0] << "\nworld y = " << world[1] << "\nworld z = " << world[2] << '\n';
              std::cout << "clip x = " << clip[0] << "\nclip y = " << clip[1] << "\nclip z = " << clip[2] << "\nclip w = " << clip[3] << '\n';

              // O recorte é decidido antes da divisão.
              const double w = clip[3];
              const bool inside = w > 0 && std::abs(clip[0]) <= w && std::abs(clip[1]) <= w && clip[2] >= 0 && clip[2] <= w;
              std::cout << "dentro = " << (inside ? "sim" : "nao") << '\n';
              if (w > 0) {
                  std::cout << "pixel x = " << (clip[0] / w + 1.0) / 2.0 * ${d(tf.WIDTH)} << '\n';
                  std::cout << "pixel y = " << (1.0 - clip[1] / w) / 2.0 * ${d(tf.HEIGHT)} << '\n';
              }
              return 0;
          }
        `),
        breakpoints: [
          { file: 'main.cpp', at: 'const Vec4 world = model * local;', why: 'As três matrizes estão prontas: expanda `model` e compare com o laboratório.' },
          { file: 'main.cpp', at: 'const double w = clip[3];', why: 'Clip calculado, antes da divisão.' },
        ],
        expected,
      };
    },
    observe: ['A última linha da projeção é (0, 0, −1, 0): é dela que vem o `w`.', 'Entre com Step Into em `operator*` e veja a ordem das multiplicações.'],
    questions: ['Por que `projection * (view * world)` faz menos contas que `(projection * view) * world`?', 'Que matriz mudaria ao trocar [0, 1] por [−1, 1] na profundidade?', 'O que aconteceria com `pixel x` sem o teste de `w`?'],
  },
  {
    id: 'cobertura',
    experiment: 'rasterizacao',
    title: 'Edge functions em inteiros',
    objective: 'Contar os pixels cobertos por um triângulo, com a regra top-left, e conferir com o modelo.',
    defaultParam: raster.encode(raster.preset('triangulo')),
    build: (param) => {
      const n = raster.decode(param);
      if (!n) return null;
      const at = (i: number) => ({ x: n[i * 2] / raster.SUB, y: n[i * 2 + 1] / raster.SUB, w: 1, attr: 0 });
      const result = raster.rasterize([at(0), at(1), at(2)], { rule: 'top-left', cull: 'none' });
      return {
        files: single(code`
          #include <iostream>
          #include <utility>

          // Coordenadas em 1/16 de pixel: as contas são exatas.
          constexpr int Sub = ${raster.SUB};
          constexpr int Width = ${raster.WIDTH};
          constexpr int Height = ${raster.HEIGHT};

          struct Point {
              int x;
              int y;
          };

          int edge(Point a, Point b, Point p) {
              return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
          }

          bool isTopLeft(Point a, Point b) {
              return (a.y == b.y && b.x > a.x) || b.y < a.y;
          }

          // Dentro, ou sobre uma aresta que pertence a este triângulo.
          bool accepts(Point a, Point b, Point p) {
              const int value = edge(a, b, p);
              return value > 0 || (value == 0 && isTopLeft(a, b));
          }

          int main() {
              Point a{${n[0]}, ${n[1]}};
              Point b{${n[2]}, ${n[3]}};
              Point c{${n[4]}, ${n[5]}};
              const int area = edge(a, b, c);
              std::cout << "area dobrada = " << area << '\n';
              if (area < 0) {
                  // De costas: troca dois vértices para manter o lado de dentro positivo.
                  std::swap(b, c);
              }

              int covered = 0;
              for (int y = 0; y < Height && area != 0; ++y) {
                  for (int x = 0; x < Width; ++x) {
                      const Point center{x * Sub + Sub / 2, y * Sub + Sub / 2};
                      if (accepts(b, c, center) && accepts(c, a, center) && accepts(a, b, center)) {
                          ++covered;
                      }
                  }
              }
              std::cout << "pixels cobertos = " << covered << '\n';
              return 0;
          }
        `),
        breakpoints: [
          { file: 'main.cpp', at: 'int covered = 0;', why: 'Vértices prontos: confira a área e o sentido.' },
          { file: 'main.cpp', at: '++covered;', why: 'O primeiro pixel coberto: veja `x`, `y` e entre em `accepts`.' },
        ],
        expected: [
          { key: 'area dobrada', label: 'Área dobrada (subpixels²)', value: result.area2 },
          { key: 'pixels cobertos', label: 'Pixels cobertos (top-left)', value: result.fragments.length },
        ],
      };
    },
    observe: ['A área dobrada é a mesma edge function aplicada ao terceiro vértice.', 'Tudo é inteiro: não há erro de arredondamento na decisão de borda.'],
    questions: ['Que valor de `edge` um ponto exatamente sobre a aresta tem?', 'Como obter os três pesos baricêntricos a partir das chamadas que já existem?', 'O que mudaria ao avaliar `edge` de forma incremental de um pixel para o vizinho?'],
  },
  {
    id: 'profundidade',
    experiment: 'profundidade',
    title: 'Profundidade quantizada',
    objective: 'Calcular a profundidade de algumas distâncias e o inteiro que o formato guarda.',
    defaultParam: '0.5,1000,24',
    build: (param) => {
      const p = depthParam(param);
      if (!p) return null;
      const distances = [8, 19.9, 20, 40];
      const q = (z: number) => quantize(ndcDepth(p.near, p.far, z), p.bits);
      const key = (z: number) => String(z).replace('.', ' virgula ');
      return {
        files: single(code`
          #include <cmath>
          #include <cstdint>
          #include <iostream>

          constexpr double Near = ${d(p.near)};
          constexpr double Far = ${d(p.far)};
          constexpr int Bits = ${p.bits};

          // Profundidade de NDC em [0, 1]: proporcional a 1/z, e não a z.
          double depthOf(double distance) {
              return Far * (distance - Near) / (distance * (Far - Near));
          }

          std::int64_t store(double depth) {
              const double steps = std::pow(2.0, Bits) - 1.0;
              return std::llround(depth * steps);
          }

          int main() {
              ${distances.map((z) => `std::cout << "guardado em ${key(z)} = " << store(depthOf(${d(z)})) << '\\n';`).join('\n              ')}
              const bool distinct = store(depthOf(19.9)) != store(depthOf(20.0));
              std::cout << "distingue 19 virgula 9 de 20 = " << (distinct ? "sim" : "nao") << '\n';
              return 0;
          }
        `),
        breakpoints: [
          { file: 'main.cpp', at: 'return std::llround(depth * steps);', why: 'O valor antes de arredondar: quanto se perde?' },
          { file: 'main.cpp', at: 'const bool distinct', why: 'Duas superfícies a 0,1 uma da outra.' },
        ],
        expected: [...distances.map((z) => ({ key: `guardado em ${key(z)}`, label: `Inteiro guardado em ${z.toLocaleString('pt-BR')}`, value: q(z) })), { key: 'distingue 19 virgula 9 de 20', label: 'Distingue 19,9 de 20', value: q(19.9) !== q(20) ? 'sim' : 'nao' }],
      };
    },
    observe: ['Os inteiros se concentram perto do máximo: quase toda a faixa já foi gasta nas distâncias pequenas.', 'A diferença entre dois inteiros vizinhos corresponde a distâncias muito diferentes conforme z.'],
    questions: ['Em que distância um passo do formato passa de 0,1 unidade?', 'O que muda ao trocar `Near` por dez vezes o valor?', 'Por que reversed-Z com `float` melhora isso? Que propriedade do `float` ele usa?'],
  },
  {
    id: 'mips',
    experiment: 'texturas',
    title: 'Memória da cadeia de mips',
    objective: 'Somar nível por nível os bytes de uma textura e conferir com o modelo.',
    defaultParam: '256,rgba8',
    build: (param) => {
      const p = mipParam(param);
      if (!p) return null;
      const block = p.format === 'bc1' ? 8 : 16;
      const body = p.format === 'rgba8' ? 'return side * side * 4;' : `const std::uint64_t blocks = (side + 3) / 4;\n    return blocks * blocks * ${block};`;
      const content = [
        '#include <cstdint>',
        '#include <iostream>',
        '',
        `// Formato: ${p.format === 'rgba8' ? '4 bytes por texel' : `blocos de 4 x 4 texels em ${block} bytes`}.`,
        'std::uint64_t levelBytes(std::uint64_t side) {',
        `    ${body}`,
        '}',
        '',
        'int main() {',
        `    const std::uint64_t size = ${p.size};`,
        '    std::uint64_t total = 0;',
        '    int levels = 0;',
        '    for (std::uint64_t side = size; side >= 1; side /= 2) {',
        '        total += levelBytes(side);',
        '        ++levels;',
        '    }',
        '    std::cout << "nivel 0 = " << levelBytes(size) << \'\\n\';',
        '    std::cout << "niveis = " << levels << \'\\n\';',
        '    std::cout << "com mips = " << total << \'\\n\';',
        '    return 0;',
        '}',
        '',
      ].join('\n');
      return {
        files: single(content),
        breakpoints: [
          { file: 'main.cpp', at: 'total += levelBytes(side);', why: 'Um nível por parada: acompanhe `side` e `total`.' },
          { file: 'main.cpp', at: '"nivel 0 = "', why: 'A cadeia foi somada.' },
        ],
        expected: [
          { key: 'nivel 0', label: 'Nível 0 (bytes)', value: levelBytes(p.size, p.format) },
          { key: 'niveis', label: 'Níveis', value: Math.log2(p.size) + 1 },
          { key: 'com mips', label: 'Cadeia completa (bytes)', value: bytes(p.size, p.format, true) },
        ],
      };
    },
    observe: ['Cada nível tem um quarto do anterior, até o bloco mínimo nos formatos comprimidos.', 'O total passa do nível 0 em cerca de um terço.'],
    questions: ['Por que os últimos níveis de BC1 e BC7 ocupam o mesmo?', 'Quantos bytes se economizam ao não carregar o nível 0?', 'O que este número não inclui em uma GPU real?'],
  },
  {
    id: 'brilho',
    experiment: 'iluminacao',
    title: 'Lambert, Phong e Blinn-Phong',
    objective: 'Calcular os três termos de um ponto e conferir com o modelo.',
    defaultParam: '0,0,1,0.5,0,0.866,16',
    build: (param) => {
      const p = light.decode(param);
      if (!p) return null;
      const l = normalize(p.l);
      const base: light.Config = { model: 'phong', azimuth: 0, elevation: 0, intensity: 1, diffuse: 1, specular: 1, shininess: p.shininess, ambient: 0, normalized: false, stretch: 1, normalMatrix: true, px: 0, py: 0 };
      return {
        files: single(code`
          #include <algorithm>
          #include <cmath>
          #include <iostream>

          struct Vec3 {
              double x;
              double y;
              double z;
          };

          double dot(Vec3 a, Vec3 b) {
              return a.x * b.x + a.y * b.y + a.z * b.z;
          }

          Vec3 normalize(Vec3 v) {
              const double size = std::sqrt(dot(v, v));
              return {v.x / size, v.y / size, v.z / size};
          }

          int main() {
              const Vec3 normal = normalize({${list(p.n)}});
              const Vec3 toLight = normalize({${list(p.l)}});
              const Vec3 toViewer{0.0, 0.0, 1.0};
              const double exponent = ${d(p.shininess)};

              const double cosine = dot(normal, toLight);
              double phong = 0.0;
              double blinn = 0.0;
              if (cosine > 0.0) {
                  // Reflexo da luz em torno da normal.
                  const Vec3 reflected{2.0 * cosine * normal.x - toLight.x, 2.0 * cosine * normal.y - toLight.y, 2.0 * cosine * normal.z - toLight.z};
                  phong = std::pow(std::max(0.0, dot(reflected, toViewer)), exponent);

                  // Meio caminho entre a luz e o observador.
                  const Vec3 half = normalize({toLight.x + toViewer.x, toLight.y + toViewer.y, toLight.z + toViewer.z});
                  blinn = std::pow(std::max(0.0, dot(normal, half)), exponent);
              }
              std::cout << "n.l = " << cosine << '\n';
              std::cout << "difusa = " << std::max(0.0, cosine) << '\n';
              std::cout << "phong = " << phong << '\n';
              std::cout << "blinn = " << blinn << '\n';
              return 0;
          }
        `),
        breakpoints: [
          { file: 'main.cpp', at: 'const double cosine = dot(normal, toLight);', why: 'Os vetores já têm comprimento 1: confira.' },
          { file: 'main.cpp', at: '"n.l = "', why: 'Todos os termos prontos.' },
        ],
        expected: [
          { key: 'n.l', label: 'n · l', value: dot(normalize(p.n), l), tolerance: TOLERANCE },
          { key: 'difusa', label: 'Difusa (kd = 1)', value: light.shade(base, p.n, l).diffuse, tolerance: TOLERANCE },
          { key: 'phong', label: 'Phong (ks = 1)', value: light.shade(base, p.n, l).specular, tolerance: TOLERANCE },
          { key: 'blinn', label: 'Blinn-Phong (ks = 1)', value: light.shade({ ...base, model: 'blinn' }, p.n, l).specular, tolerance: TOLERANCE },
        ],
      };
    },
    observe: ['Com o mesmo expoente, `blinn` cai mais devagar que `phong`.', 'O `if` evita reflexo em superfícies de costas para a luz.'],
    questions: ['O que muda se a normal não estiver normalizada?', 'Que expoente de Blinn-Phong se aproxima deste Phong? Experimente editar.', 'Por que as normais interpoladas em um triângulo precisam ser normalizadas de novo?'],
  },
];
