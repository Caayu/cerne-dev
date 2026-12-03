import { code } from '@/content/helpers';
import { GOLD, PRICE } from '../concurrency/interleaving/model';
import { PRESETS } from '../concurrency/jobs/model';
import { fixed, intParam, single, type LabProgram } from './types';

/** "TxN": de 2 a 4 threads, de 1 a 9999 incrementos. */
export function counterParam(param: string): { threads: number; times: number } | null {
  const m = /^([2-4])x(\d{1,4})$/.exec(param);
  return m && Number(m[2]) > 0 ? { threads: Number(m[1]), times: Number(m[2]) } : null;
}

export const concurrencyPrograms: LabProgram[] = [
  {
    id: 'contador-atomico',
    experiment: 'interleaving',
    title: 'Contador com fetch_add e com mutex',
    objective: 'Ver threads reais incrementarem o mesmo contador de duas formas corretas, com total garantido.',
    defaultParam: '2x1000',
    build: (param) => {
      const p = counterParam(param);
      if (!p) return null;
      return {
        files: single(code`
          #include <atomic>
          #include <iostream>
          #include <mutex>
          #include <thread>
          #include <vector>

          constexpr int Threads = ${p.threads};
          constexpr int Times = ${p.times};

          std::atomic<int> atomicKills{0};
          std::mutex killsMutex;
          int guardedKills = 0;

          void fight() {
              for (int i = 0; i < Times; ++i) {
                  atomicKills.fetch_add(1);
                  const std::scoped_lock lock(killsMutex);
                  ++guardedKills;
              }
          }

          int main() {
              std::vector<std::thread> party;
              for (int i = 0; i < Threads; ++i) {
                  party.emplace_back(fight);
              }
              // Só depois do join o main pode ler guardedKills sem o mutex.
              for (std::thread& member : party) {
                  member.join();
              }
              std::cout << "com fetch_add = " << atomicKills.load() << '\n';
              std::cout << "com mutex = " << guardedKills << '\n';
              std::cout << "esperado = " << Threads * Times << '\n';
              return 0;
          }
        `),
        breakpoints: [
          { file: 'main.cpp', at: 'member.join();', why: 'As threads já existem: pause e veja em que linha cada uma está.' },
          { file: 'main.cpp', at: '"com fetch_add = "', why: 'Todas terminaram: compare os dois contadores.' },
        ],
        expected: [
          { key: 'com fetch_add', label: 'fetch_add', value: p.threads * p.times },
          { key: 'com mutex', label: 'mutex', value: p.threads * p.times },
          { key: 'esperado', label: 'Threads × incrementos', value: p.threads * p.times },
        ],
      };
    },
    observe: ['Os dois totais são iguais em toda execução: nenhum depende da ordem.', 'Um breakpoint em `fight` é atingido por threads diferentes; o Debugger mostra a da parada.', 'O `join` é o que autoriza a leitura final sem o mutex.'],
    questions: ['O que aconteceria, pela linguagem, se `guardedKills` fosse lido antes dos `join`?', 'Por que não há uma versão sem proteção neste programa?', 'Que dado do experimento este programa não consegue confirmar?'],
  },
  {
    id: 'compra',
    experiment: 'interleaving',
    title: 'Compra com compare_exchange',
    objective: 'Conferir que, em qualquer ordem real, só um item é vendido e o saldo nunca fica negativo.',
    defaultParam: '2',
    build: (param) => {
      const n = intParam(param, 2, 8);
      if (n === null) return null;
      return {
        files: single(code`
          #include <atomic>
          #include <iostream>
          #include <thread>
          #include <vector>

          constexpr int Buyers = ${n};
          constexpr int Price = ${PRICE};

          std::atomic<int> gold{${GOLD}};
          std::atomic<int> sold{0};

          bool tryBuy() {
              int seen = gold.load();
              while (seen >= Price) {
                  // Se o saldo mudou desde a leitura, seen recebe o valor atual e o teste se repete.
                  if (gold.compare_exchange_weak(seen, seen - Price)) {
                      sold.fetch_add(1);
                      return true;
                  }
              }
              return false;
          }

          int main() {
              std::vector<std::thread> shoppers;
              for (int i = 0; i < Buyers; ++i) {
                  shoppers.emplace_back([] { tryBuy(); });
              }
              for (std::thread& shopper : shoppers) {
                  shopper.join();
              }
              std::cout << "itens vendidos = " << sold.load() << '\n';
              std::cout << "saldo = " << gold.load() << '\n';
              return 0;
          }
        `),
        breakpoints: [
          { file: 'main.cpp', at: 'while (seen >= Price) {', why: 'Cada comprador chega com a sua leitura: compare `seen` com `gold`.' },
          { file: 'main.cpp', at: '"itens vendidos = "', why: 'Todos terminaram.' },
        ],
        expected: [
          { key: 'itens vendidos', label: 'Itens vendidos', value: Math.floor(GOLD / PRICE) },
          { key: 'saldo', label: 'Saldo', value: GOLD % PRICE },
        ],
      };
    },
    observe: ['Parar uma thread no breakpoint deixa as outras paradas também: o debugger muda a ordem, e o resultado não muda.', 'Quem perde a disputa volta ao `while` com o saldo novo.'],
    questions: ['Por que `compare_exchange_weak` fica dentro de um laço?', 'Com `fetch_sub` depois do `if`, que linha deixaria de estar protegida?', 'Quem comprou? O programa garante isso?'],
  },
  {
    id: 'mensagem',
    experiment: 'memory-order',
    title: 'Publicação com release e acquire',
    objective: 'Executar muitas vezes uma publicação garantida pela linguagem e contar leituras erradas.',
    defaultParam: '',
    build: fixed(() => ({
      files: single(code`
        #include <atomic>
        #include <iostream>
        #include <thread>

        struct Mailbox {
            int damage = 0;
            std::atomic<bool> ready{false};
        };

        void publish(Mailbox& box, int damage) {
            box.damage = damage;
            box.ready.store(true, std::memory_order_release);
        }

        int receive(Mailbox& box) {
            while (!box.ready.load(std::memory_order_acquire)) {
                std::this_thread::yield();
            }
            return box.damage;
        }

        int main() {
            constexpr int Rounds = 40;
            int wrong = 0;
            for (int round = 1; round <= Rounds; ++round) {
                Mailbox box;
                int received = 0;
                std::thread reader([&] { received = receive(box); });
                publish(box, round);
                // O join também sincroniza: received pode ser lido aqui.
                reader.join();
                if (received != round) {
                    ++wrong;
                }
            }
            std::cout << "rodadas = " << Rounds << '\n';
            std::cout << "leituras erradas = " << wrong << '\n';
            return 0;
        }
      `),
      breakpoints: [
        { file: 'main.cpp', at: 'box.ready.store(true, std::memory_order_release);', why: 'O dado já foi gravado; a bandeira, ainda não. Há uma parada por rodada: desligue-o para terminar.' },
        { file: 'main.cpp', at: 'return box.damage;', why: 'O leitor viu a bandeira: `damage` já é o publicado.' },
      ],
      expected: [
        { key: 'rodadas', label: 'Rodadas', value: 40 },
        { key: 'leituras erradas', label: 'Leituras erradas', value: 0 },
      ],
    })),
    observe: ['`damage` é um `int` comum: não há corrida, porque a leitura só acontece depois da sincronização.', 'Na aba Assembly do AArch64, procure as instruções de load-acquire e store-release (`ldar`/`ldapr`, `stlr`).'],
    questions: ['O zero de erros prova que release/acquire é necessário? O que ele prova?', 'Que resultado mudaria, pela linguagem, com `relaxed` nos dois lados?', 'Por que `received` pode ser lido no `main` sem ser atômico?'],
  },
  {
    id: 'dois-locks',
    experiment: 'deadlock',
    title: 'Troca com scoped_lock',
    objective: 'Executar duas threads que adquirem os mesmos mutexes em ordens opostas, sem deadlock.',
    defaultParam: '',
    build: fixed(() => ({
      files: single(code`
        #include <iostream>
        #include <mutex>
        #include <thread>

        struct Backpack {
            std::mutex mutex;
            int potions = 100;
        };

        void give(Backpack& from, Backpack& to) {
            // Adquire os dois com um algoritmo que evita deadlock, em qualquer ordem de argumentos.
            const std::scoped_lock lock(from.mutex, to.mutex);
            --from.potions;
            ++to.potions;
        }

        int main() {
            Backpack knight;
            Backpack mage;
            std::thread first([&] {
                for (int i = 0; i < 40; ++i) {
                    give(knight, mage);
                }
            });
            std::thread second([&] {
                for (int i = 0; i < 30; ++i) {
                    give(mage, knight);
                }
            });
            first.join();
            second.join();
            std::cout << "cavaleiro = " << knight.potions << '\n';
            std::cout << "maga = " << mage.potions << '\n';
            std::cout << "total = " << knight.potions + mage.potions << '\n';
            return 0;
        }
      `),
      breakpoints: [
        { file: 'main.cpp', at: '--from.potions;', why: 'A thread da parada segura os dois mutexes: ninguém mais está entre estas linhas. Desligue-o para deixar o programa terminar.' },
        { file: 'main.cpp', at: '"cavaleiro = "', why: 'As duas terminaram.' },
      ],
      expected: [
        { key: 'cavaleiro', label: 'Poções do cavaleiro', value: 100 - 40 + 30 },
        { key: 'maga', label: 'Poções da maga', value: 100 + 40 - 30 },
        { key: 'total', label: 'Total preservado', value: 200 },
      ],
    })),
    observe: ['As duas threads passam os mutexes em ordens opostas, e o programa termina.', 'Na região protegida, `from` e `to` mudam juntos: nenhuma outra thread vê o item fora das duas mochilas.'],
    questions: ['Que garantia do `scoped_lock` dispensa a ordem global?', 'Como escrever a mesma função com dois `std::unique_lock` e uma ordem por endereço? (Dica: comparar ponteiros de objetos distintos pede `std::less`.)', 'O que o grafo de espera mostraria com dois `lock_guard` separados?'],
  },
  {
    id: 'jobs',
    experiment: 'jobs',
    title: 'Grafo de jobs com contadores de dependência',
    objective: 'Executar o grafo do frame com threads reais e verificar que nenhuma dependência é violada.',
    defaultParam: '1',
    build: (param) => {
      const workers = intParam(param, 1, 8);
      if (workers === null) return null;
      const graph = PRESETS[0].jobs;
      const ascii = (s: string) => s.normalize('NFD').replace(/[^A-Za-z]/g, '');
      const rows = graph.map((j, i) => `    {"${ascii(j.name)}", ${j.duration}, {${j.deps.join(', ')}}}${i < graph.length - 1 ? ',' : ''}`);
      const content = [
        '#include <atomic>',
        '#include <condition_variable>',
        '#include <cstddef>',
        '#include <deque>',
        '#include <iostream>',
        '#include <mutex>',
        '#include <string>',
        '#include <thread>',
        '#include <vector>',
        '',
        'struct Job {',
        '    std::string name;',
        '    int units;',
        '    std::vector<std::size_t> dependencies;',
        '};',
        '',
        'const std::vector<Job> graph = {',
        ...rows,
        '};',
        '',
        `constexpr int Workers = ${workers};`,
        '',
        'std::mutex queueMutex;',
        'std::condition_variable queueChanged;',
        'std::deque<std::size_t> ready;',
        'std::vector<int> pending;',
        'std::vector<bool> finished;',
        'std::size_t doneCount = 0;',
        'bool respected = true;',
        'std::atomic<int> unitsDone{0};',
        '',
        'void work() {',
        '    std::unique_lock lock(queueMutex);',
        '    while (true) {',
        '        // Dorme até haver job pronto ou nada mais a fazer.',
        '        queueChanged.wait(lock, [] { return !ready.empty() || doneCount == graph.size(); });',
        '        if (ready.empty()) {',
        '            return;',
        '        }',
        '        const std::size_t index = ready.front();',
        '        ready.pop_front();',
        '        for (const std::size_t dependency : graph[index].dependencies) {',
        '            respected = respected && finished[dependency];',
        '        }',
        '        lock.unlock();',
        '',
        '        // O trabalho do job acontece sem o mutex.',
        '        unitsDone.fetch_add(graph[index].units);',
        '',
        '        lock.lock();',
        '        finished[index] = true;',
        '        ++doneCount;',
        '        for (std::size_t next = 0; next < graph.size(); ++next) {',
        '            for (const std::size_t dependency : graph[next].dependencies) {',
        '                if (dependency == index && --pending[next] == 0) {',
        '                    ready.push_back(next);',
        '                }',
        '            }',
        '        }',
        '        queueChanged.notify_all();',
        '    }',
        '}',
        '',
        'int main() {',
        '    finished.assign(graph.size(), false);',
        '    for (std::size_t i = 0; i < graph.size(); ++i) {',
        '        pending.push_back(static_cast<int>(graph[i].dependencies.size()));',
        '        if (pending[i] == 0) {',
        '            ready.push_back(i);',
        '        }',
        '    }',
        '    std::vector<std::thread> workers;',
        '    for (int i = 0; i < Workers; ++i) {',
        '        workers.emplace_back(work);',
        '    }',
        '    for (std::thread& worker : workers) {',
        '        worker.join();',
        '    }',
        '    std::cout << "jobs executados = " << doneCount << \'\\n\';',
        '    std::cout << "unidades = " << unitsDone.load() << \'\\n\';',
        '    std::cout << "dependencias respeitadas = " << (respected ? "sim" : "nao") << \'\\n\';',
        '    return 0;',
        '}',
        '',
      ];
      return {
        files: single(content.join('\n')),
        breakpoints: [
          { file: 'main.cpp', at: 'const std::size_t index = ready.front();', why: 'Um job vai começar: compare `pending` e `ready`.' },
          { file: 'main.cpp', at: 'finished[index] = true;', why: 'Um job acabou: quais dependentes ele libera?' },
        ],
        expected: [
          { key: 'jobs executados', label: 'Jobs executados', value: graph.length },
          { key: 'unidades', label: 'Trabalho total (T₁)', value: graph.reduce((s, j) => s + j.duration, 0) },
          { key: 'dependencias respeitadas', label: 'Dependências respeitadas', value: 'sim' },
        ],
      };
    },
    observe: ['O contador `pending` de um job chega a zero quando a última dependência termina.', 'Todo acesso a `ready`, `pending` e `finished` acontece com o mutex; o trabalho em si, sem ele.', 'A ordem entre jobs independentes muda de uma execução para outra.'],
    questions: ['Por que `notify_all` e não `notify_one`?', 'Que invariante garante que `--pending[next]` chega a zero uma só vez?', 'O que aconteceria com um ciclo no grafo?'],
  },
];
