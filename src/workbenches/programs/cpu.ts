import { code } from '@/content/helpers';
import { damageOf, hpOf, lanes } from '../cpu/simd/model';
import { fixed, intParam, single, type LabProgram } from './types';

/** "RxC", cada um de 2 a 64. */
export function matrixParam(param: string): { rows: number; cols: number } | null {
  const m = /^(\d{1,2})x(\d{1,2})$/.exec(param);
  if (!m) return null;
  const rows = Number(m[1]);
  const cols = Number(m[2]);
  return rows >= 2 && rows <= 64 && cols >= 2 && cols <= 64 ? { rows, cols } : null;
}

export const cpuPrograms: LabProgram[] = [
  {
    id: 'matriz',
    experiment: 'localidade',
    title: 'Distâncias em uma matriz row-major',
    objective: 'Confirmar, com endereços reais, o passo entre vizinhos da mesma linha e da mesma coluna.',
    defaultParam: '16x16',
    build: (param) => {
      const p = matrixParam(param);
      if (!p) return null;
      const { rows, cols } = p;
      let total = 0;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) total += r * cols + c;
      return {
        files: single(code`
          #include <cstddef>
          #include <cstdint>
          #include <iostream>

          constexpr std::size_t Rows = ${rows};
          constexpr std::size_t Cols = ${cols};

          // Bytes entre dois elementos da mesma matriz.
          std::ptrdiff_t bytes(const std::int32_t& from, const std::int32_t& to) {
              return reinterpret_cast<const std::byte*>(&to) - reinterpret_cast<const std::byte*>(&from);
          }

          int main() {
              static std::int32_t tiles[Rows][Cols];
              for (std::size_t r = 0; r < Rows; ++r) {
                  for (std::size_t c = 0; c < Cols; ++c) {
                      tiles[r][c] = static_cast<std::int32_t>(r * Cols + c);
                  }
              }
              std::cout << "vizinho na linha = " << bytes(tiles[0][0], tiles[0][1]) << '\n';
              std::cout << "vizinho na coluna = " << bytes(tiles[0][0], tiles[1][0]) << '\n';

              // A mesma soma em duas ordens: o resultado é igual, os endereços visitados não seguem a mesma ordem.
              std::int64_t byRows = 0;
              for (std::size_t r = 0; r < Rows; ++r) {
                  for (std::size_t c = 0; c < Cols; ++c) {
                      byRows += tiles[r][c];
                  }
              }
              std::int64_t byColumns = 0;
              for (std::size_t c = 0; c < Cols; ++c) {
                  for (std::size_t r = 0; r < Rows; ++r) {
                      byColumns += tiles[r][c];
                  }
              }
              std::cout << "soma por linhas = " << byRows << '\n';
              std::cout << "soma por colunas = " << byColumns << '\n';
              return 0;
          }
        `),
        breakpoints: [
          { file: 'main.cpp', at: 'bytes(tiles[0][0], tiles[0][1]) <<', why: 'A matriz está preenchida: abra a memória de `tiles` e ache onde começa a segunda linha.' },
          { file: 'main.cpp', at: 'byColumns += tiles[r][c];', why: 'Pare duas vezes e compare o endereço visitado.' },
        ],
        expected: [
          { key: 'vizinho na linha', label: 'Passo entre colunas vizinhas', value: 4 },
          { key: 'vizinho na coluna', label: 'Passo entre linhas vizinhas', value: cols * 4 },
          { key: 'soma por linhas', label: 'Soma por linhas', value: total },
          { key: 'soma por colunas', label: 'Soma por colunas', value: total },
        ],
      };
    },
    observe: ['O passo na coluna é a largura da matriz vezes 4 bytes.', 'Na memória de `tiles`, os valores sobem de um em um: é a ordem das linhas.', 'As duas somas são iguais: trocar a ordem aqui não muda o programa, só o acesso.'],
    questions: ['Quantas linhas de 64 bytes a primeira coluna ocupa?', 'Por que a soma inteira pode trocar de ordem e uma soma de `float` nem sempre?', 'O que este programa não consegue dizer sobre faltas de cache?'],
  },
  {
    id: 'acumulador',
    experiment: 'instrucoes',
    title: 'Total em variável local e por ponteiro',
    objective: 'Comparar, no Assembly real, quantas vezes o total é lido e escrito na memória.',
    defaultParam: '',
    build: fixed(() => ({
      files: single(code`
        #include <cstddef>
        #include <cstdint>
        #include <iostream>

        // O total vive em uma variável local e só é devolvido no fim.
        std::int32_t sumLocal(const std::int32_t* damage, std::size_t count) {
            std::int32_t total = 0;
            for (std::size_t i = 0; i < count; ++i) {
                total += damage[i];
            }
            return total;
        }

        // O total vive onde o ponteiro disser: pode até ser um elemento de damage.
        void sumThrough(const std::int32_t* damage, std::size_t count, std::int32_t* total) {
            *total = 0;
            for (std::size_t i = 0; i < count; ++i) {
                *total += damage[i];
            }
        }

        int main() {
            std::int32_t damage[8] = {12, 7, 30, 5, 18, 9, 4, 15};
            std::cout << "total local = " << sumLocal(damage, 8) << '\n';
            std::int32_t total = 0;
            sumThrough(damage, 8, &total);
            std::cout << "total por ponteiro = " << total << '\n';

            // Aliasing: o destino é o último elemento, zerado antes da soma e relido na última volta.
            sumThrough(damage, 8, &damage[7]);
            std::cout << "total com aliasing = " << damage[7] << '\n';
            return 0;
        }
      `),
      breakpoints: [
        { file: 'main.cpp', at: '*total += damage[i];', why: 'Abra a aba Assembly: onde o total é lido e onde é escrito? Compare com a linha correspondente de `sumLocal`.' },
        { file: 'main.cpp', at: '*total = 0;', why: 'Na terceira chamada, `total` aponta para dentro de `damage`: confira os endereços.' },
      ],
      expected: [
        { key: 'total local', label: 'Total local', value: 100 },
        { key: 'total por ponteiro', label: 'Total por ponteiro', value: 100 },
        { key: 'total com aliasing', label: 'Total com aliasing', value: 170 },
      ],
    })),
    observe: ['Em `-O0` as duas versões passam pela memória: variáveis locais também moram na pilha.', 'Com otimização, a versão local pode manter o total em um registrador; a outra depende de o compilador provar que não há aliasing.', 'A terceira chamada dá outro resultado: prova de que as duas funções não são intercambiáveis.'],
    questions: ['Por que o resultado com aliasing é 170? Refaça a última volta à mão.', 'Compile com `-O2` e compare os laços na aba Assembly.', 'Como a assinatura poderia dizer ao leitor que não há aliasing?'],
  },
  {
    id: 'simd',
    experiment: 'simd',
    title: 'Dano vetorial com resto escalar',
    objective: 'Executar o laço com intrinsics da arquitetura e conferir que dá o mesmo que a versão escalar.',
    defaultParam: '19',
    build: (param) => {
      const n = intParam(param, 1, 64);
      if (n === null) return null;
      const w = lanes('neon');
      let total = 0;
      for (let i = 0; i < n; i++) total += hpOf(i) - damageOf(i);
      return {
        files: single(code`
          #include <cstddef>
          #include <iostream>

          #if defined(__aarch64__)
          #include <arm_neon.h>
          #elif defined(__SSE__)
          #include <xmmintrin.h>
          #endif

          constexpr std::size_t Count = ${n};
          constexpr std::size_t Lanes = 4;

          // Um registrador de 128 bits por volta; devolve quantos elementos processou.
          std::size_t applyVector(float* hp, const float* damage, std::size_t count) {
              std::size_t i = 0;
              for (; i + Lanes <= count; i += Lanes) {
          #if defined(__aarch64__)
                  const float32x4_t current = vld1q_f32(hp + i);
                  const float32x4_t lost = vld1q_f32(damage + i);
                  vst1q_f32(hp + i, vsubq_f32(current, lost));
          #elif defined(__SSE__)
                  const __m128 current = _mm_loadu_ps(hp + i);
                  const __m128 lost = _mm_loadu_ps(damage + i);
                  _mm_storeu_ps(hp + i, _mm_sub_ps(current, lost));
          #else
                  // Sem extensão conhecida, o bloco é feito elemento a elemento.
                  for (std::size_t lane = 0; lane < Lanes; ++lane) {
                      hp[i + lane] -= damage[i + lane];
                  }
          #endif
              }
              return i;
          }

          int main() {
              float scalar[Count];
              float vector[Count];
              float damage[Count];
              for (std::size_t i = 0; i < Count; ++i) {
                  scalar[i] = vector[i] = static_cast<float>(100 + i);
                  damage[i] = static_cast<float>(1 + i % 7);
              }
              for (std::size_t i = 0; i < Count; ++i) {
                  scalar[i] -= damage[i];
              }

              const std::size_t done = applyVector(vector, damage, Count);
              // O resto não enche um vetor: termina um a um.
              for (std::size_t i = done; i < Count; ++i) {
                  vector[i] -= damage[i];
              }

              bool equal = true;
              float total = 0.0f;
              for (std::size_t i = 0; i < Count; ++i) {
                  equal = equal && scalar[i] == vector[i];
                  total += vector[i];
              }
              std::cout << "vetores = " << done / Lanes << '\n';
              std::cout << "resto escalar = " << Count - done << '\n';
              std::cout << "iguais = " << (equal ? "sim" : "nao") << '\n';
              std::cout << "hp total = " << total << '\n';
              return 0;
          }
        `),
        breakpoints: [
          { file: 'main.cpp', at: 'for (; i + Lanes <= count; i += Lanes) {', why: 'Antes do primeiro vetor: abra a aba Assembly e procure a subtração vetorial.' },
          { file: 'main.cpp', at: 'const std::size_t done = applyVector', why: 'Antes da chamada: entre com Step Into e compare os registradores.' },
          { file: 'main.cpp', at: 'bool equal = true;', why: 'Depois do resto: compare `scalar` e `vector` elemento a elemento.' },
        ],
        expected: [
          { key: 'vetores', label: 'Subtrações vetoriais', value: Math.floor(n / w) },
          { key: 'resto escalar', label: 'Subtrações escalares', value: n % w },
          { key: 'iguais', label: 'Igual à versão escalar', value: 'sim' },
          { key: 'hp total', label: 'hp somado', value: total },
        ],
      };
    },
    observe: ['No AArch64 a instrução é `fsub` com registradores `v`; no x86-64, `subps` com `xmm`.', 'Em `-O0` cada intrinsic pode virar uma chamada de função inline com várias cópias: a contagem de instruções é bem maior que a do modelo.', 'Os valores são exatos porque são inteiros pequenos guardados em `float`.'],
    questions: ['Que instrução subtrai quatro valores de uma vez?', 'O que muda na aba Assembly com `-O2`?', 'Que medida seria necessária para afirmar que a versão vetorial é mais rápida?'],
  },
];
