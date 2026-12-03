import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cpp-concurrency",
  "areaId": "modern-cpp",
  "title": "Concorrência e modelo de memória",
  "subtitle": "Identificar acessos conflitantes e relação happens-before. Explicar release/acquire e distinguir ordem de execução de segurança de memória.",
  "tier": "profissional",
  "layers": [
    "fundamentos",
    "cpp-padrao",
    "custos",
    "diagnostico",
    "qualidade"
  ],
  "duration": 120,
  "objectives": [
    "Identificar acessos conflitantes e relação happens-before.",
    "Proteger invariantes com mutex e escolher atomics para operações adequadas.",
    "Explicar release/acquire e distinguir ordem de execução de segurança de memória.",
    "Defender uma decisão técnica e verificar o comportamento em exemplos reais."
  ],
  "prerequisites": [
    {
      "lessonId": "cpp-smart-pointers",
      "text": "Concluir cpp-smart-pointers antes desta aula."
    },
    {
      "lessonId": "cpp-lambdas-callables",
      "text": "Concluir cpp-lambdas-callables antes desta aula."
    }
  ],
  "concepts": [
    "cpp-concurrency-c1",
    "cpp-concurrency-c2",
    "cpp-concurrency-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "Problema de gameplay",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Dois workers calculam resultados de IA ao mesmo tempo. Ambos querem incrementar um contador e publicar dados para gameplay. Uma execução parece correta, outra perde atualização. O defeito não se resolve com mais CPU nem com volatile: o modelo de memória exige sincronização."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Competência",
          "text": "Identificar acessos conflitantes e relação happens-before."
        }
      ]
    },
    {
      "id": "intuition",
      "title": "Da intuição à linguagem",
      "kind": "intuition",
      "blocks": [
        {
          "type": "p",
          "text": "Concorrência significa trabalhos que podem progredir independentemente; paralelismo significa execução simultânea. Data race em C++ envolve avaliações conflitantes potencialmente concorrentes sobre uma localização de memória (incluindo início/fim de lifetime), com ao menos uma não atômica e sem ordenação happens-before necessária. O programa tem comportamento indefinido. O exemplo didático read/add/write não é previsão de um programa C++ inválido: é um modelo para visualizar atualização perdida."
        },
        {
          "type": "p",
          "text": "`std::mutex` protege uma seção crítica se todos os acessos relevantes seguem o mesmo protocolo. `std::lock_guard<std::mutex> guard(m);` adquire no construtor e libera no destrutor. Se duas variáveis representam uma invariante (por exemplo itens disponíveis e reservados), proteja a operação composta inteira, não cada campo isoladamente. `std::thread` cria fluxo de execução; join espera conclusão e sincroniza com ela. `std::jthread` em C++20 oferece gerenciamento de join e suporte a stop cooperativo; não torna todas as operações canceláveis."
        }
      ]
    },
    {
      "id": "model",
      "title": "Modelo mental e contratos",
      "kind": "model",
      "blocks": [
        {
          "type": "p",
          "text": "`std::atomic<int>` permite operações atômicas no contador. `fetch_add(1)` é uma operação read-modify-write indivisível no modelo; `load` seguido de `store` não é uma única operação composta, mesmo ambos atômicos. `memory_order_relaxed` pode servir para contagem isolada sem publicar outros dados. Não use relaxed para publicar um payload sem outro protocolo."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Representação dos parâmetros e resultados do modelo de Concorrência e modelo de memória.",
          "simplified": "Simula operações atômicas separadas ou RMW, não executa threads reais nem simula UB; não representa toda ordenação de memória."
        }
      ]
    },
    {
      "id": "lab",
      "title": "Intercalação de duas operações",
      "kind": "lab",
      "blocks": [
        {
          "type": "p",
          "text": "Mostrar diferença entre load/store separados e RMW atômico em contador idealizado."
        },
        {
          "type": "lab",
          "labId": "cpp-concurrency-lab"
        }
      ]
    },
    {
      "id": "deep",
      "title": "Limites, custos e decisões",
      "kind": "deep",
      "blocks": [
        {
          "type": "p",
          "text": "Publicação simples, um produtor e um consumidor: produtor escreve dados comuns e faz ready.store(true, std::memory_order_release); consumidor observa true por ready.load(std::memory_order_acquire) que lê da publicação relevante, então pode ler payload desde que não haja escrita concorrente posterior. A relação sincronizes-with gera happens-before para os acessos anteriores. Não generalize para múltiplos produtores, reset de flag ou reutilização sem protocolo. `seq_cst` é ordem padrão mais forte, não torna invariantes de múltiplos objetos automaticamente atômicas."
        },
        {
          "type": "p",
          "text": "Deadlock pode surgir quando A mantém lock X esperando Y e B mantém Y esperando X. Use ordem global ou `std::scoped_lock` para conjunto de mutexes, com contratos coerentes. Reduza granularidade só depois de medir contenção. ThreadSanitizer pode detectar certas data races em builds suportadas; sucesso não prova ausência. Nunca execute deliberadamente data race para observar um número específico."
        }
      ]
    },
    {
      "id": "cpp",
      "title": "Código C++20: experimente",
      "kind": "cpp",
      "blocks": [
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Contador seguro",
          "code": "#include <iostream>\n#include <atomic>\n#include <thread>\n#include <mutex>\nint main() {\n    std::atomic<int> n{0};\n    std::thread a([&] {\n        for(int i=0;i<100;++i)n.fetch_add(1,std::memory_order_relaxed);\n    });\n    std::thread b([&] {\n        for(int i=0;i<100;++i)n.fetch_add(1,std::memory_order_relaxed);\n    });\n    a.join();\n    b.join();\n    std::cout<<n.load()<<\"\\n\";\n}\n",
          "notes": [
            {
              "line": 15,
              "text": "Inclua <atomic> e <thread>; 200 após ambos joins. Contagem isolada não publica outro payload."
            }
          ]
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Protegendo dois campos",
          "code": "#include <iostream>\n#include <atomic>\n#include <thread>\n#include <mutex>\nint main() {\n    std::mutex m;\n    int available=2,reserved=0;\n    auto reserve=[&] {\n        std::lock_guard<std::mutex> lock(m);\n        if(available>0) {\n            --available;\n            ++reserved;\n        }\n    };\n    std::thread a(reserve),b(reserve);\n    a.join();\n    b.join();\n    std::cout<<available<<\" \"<<reserved<<\"\\n\";\n}\n",
          "notes": [
            {
              "line": 18,
              "text": "Inclua <mutex> e <thread>; a invariante soma=2 é mantida sob mesmo lock. Saída 0 2."
            }
          ]
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Publicação única",
          "code": "#include <iostream>\n#include <atomic>\n#include <thread>\n#include <mutex>\nint main() {\n    int payload=0;\n    std::atomic<bool> ready{false};\n    std::thread producer([&] {\n        payload=42;ready.store(true,std::memory_order_release);\n    });\n    while(!ready.load(std::memory_order_acquire))std::this_thread::yield();\n    std::cout<<payload<<\"\\n\";\n    producer.join();\n}\n",
          "notes": [
            {
              "line": 12,
              "text": "A espera ativa é exemplo pequeno, não estratégia universal de espera. A publicação única sincroniza leitura. Saída 42."
            }
          ]
        },
        {
          "type": "callout",
          "tone": "note",
          "title": "Entrada dos exercícios",
          "text": "std::cin lê valores da entrada padrão. `std::cin >> x` tenta ler x; `if (!(std::cin >> x)) return 1;` encerra com falha se não houver valor válido. A Cerne fornece entradas separadas para cada caso. Não imprima prompts; compare saída e código de retorno."
        }
      ]
    },
    {
      "id": "unreal",
      "title": "Aplicação à Unreal (prática local)",
      "kind": "unreal",
      "blocks": [
        {
          "type": "p",
          "text": "Na Unreal, a política de thread affinity é parte do contrato: não mova mutações de Actors/UObjects arbitrariamente para workers. Trabalhe com snapshots de dados simples e aplique resultados na thread apropriada. Consulte Tasks System e compare dependências de tarefas com join; APIs e comportamento exatos devem ser verificados na instalação."
        }
      ]
    },
    {
      "id": "debug",
      "title": "Diagnóstico e revisão",
      "kind": "debug",
      "blocks": [
        {
          "type": "p",
          "text": "Ferramentas cobrem execuções e classes de falhas, não todos os caminhos."
        },
        {
          "type": "callout",
          "tone": "pitfall",
          "title": "Verifique o contrato",
          "text": "Workers recebem snapshots imutáveis e produzem resultados próprios, publicados por fila sincronizada ou dependência de tarefa. Game Thread valida identidade/geração e aplica. Shutdown cancela cooperativamente ou espera tarefas; não destrói dados ainda acessados. Testo desaparecimento de entidade e término antecipado."
        },
        {
          "type": "table",
          "head": [
            "Termo",
            "Definição"
          ],
          "rows": [
            [
              "Thread",
              "Fluxo de execução que pode progredir concorrentemente a outros."
            ],
            [
              "Data race",
              "Acessos conflitantes potencialmente concorrentes, ao menos um não atômico, sem ordenação exigida."
            ],
            [
              "Happens-before",
              "Relação formal que ordena avaliações e permite visibilidade conforme o modelo de memória."
            ],
            [
              "Mutex",
              "Mecanismo de exclusão mútua usado sob protocolo consistente."
            ],
            [
              "Critical section",
              "Região de código protegida por mecanismo de sincronização."
            ],
            [
              "Atomic operation",
              "Operação com garantias atômicas definidas para o objeto atômico."
            ],
            [
              "Release-acquire",
              "Par de operações que pode sincronizar publicação quando a leitura observa a escrita relevante."
            ],
            [
              "Deadlock",
              "Espera circular ou situação em que trabalhos não podem progredir por dependência de recursos."
            ]
          ]
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "load seguido de store",
      "symptom": "Qual operação atômica preserva incremento individual?",
      "cause": "A interpretação “load seguido de store” não corresponde ao contrato.",
      "fix": "RMW é operação composta atômica."
    },
    {
      "title": "Cria outra thread",
      "symptom": "O que join fornece?",
      "cause": "A interpretação “Cria outra thread” não corresponde ao contrato.",
      "fix": "A conclusão da thread sincroniza com retorno bem-sucedido de join."
    },
    {
      "title": "Melhor localidade garantida",
      "symptom": "Qual risco de lock X depois Y versus Y depois X?",
      "cause": "A interpretação “Melhor localidade garantida” não corresponde ao contrato.",
      "fix": "Espera circular impede progresso."
    },
    {
      "title": "Sim",
      "symptom": "TSan sem relatório prova ausência de data race?",
      "cause": "A interpretação “Sim” não corresponde ao contrato.",
      "fix": "Ferramentas cobrem execuções e classes de falhas, não todos os caminhos."
    }
  ],
  "comprehension": [
    {
      "id": "c-1",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "cpp-concurrency-c1"
      ],
      "prompt": "Qual consequência de data race em C++?",
      "options": [
        {
          "text": "Comportamento indefinido",
          "correct": true,
          "why": "A linguagem não garante resultado de programa com data race."
        },
        {
          "text": "Sempre perde exatamente um incremento"
        },
        {
          "text": "Apenas warning"
        }
      ],
      "explanation": "A linguagem não garante resultado de programa com data race."
    },
    {
      "id": "c-2",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "cpp-concurrency-c2"
      ],
      "prompt": "volatile resolve data race?",
      "options": [
        {
          "text": "Sim em Windows"
        },
        {
          "text": "Sim para inteiros"
        },
        {
          "text": "Não",
          "correct": true,
          "why": "volatile não fornece sincronização entre threads."
        }
      ],
      "explanation": "volatile não fornece sincronização entre threads."
    },
    {
      "id": "c-3",
      "kind": "choice",
      "skill": "trace",
      "concepts": [
        "cpp-concurrency-c3"
      ],
      "prompt": "Qual operação atômica preserva incremento individual?",
      "options": [
        {
          "text": "Duas leituras"
        },
        {
          "text": "fetch_add(1)",
          "correct": true,
          "why": "RMW é operação composta atômica."
        },
        {
          "text": "load seguido de store"
        }
      ],
      "explanation": "RMW é operação composta atômica."
    },
    {
      "id": "c-4",
      "kind": "choice",
      "skill": "design",
      "concepts": [
        "cpp-concurrency-c1"
      ],
      "prompt": "Quando usar relaxed em contador?",
      "options": [
        {
          "text": "Quando contador isolado não publica outros dados",
          "correct": true,
          "why": "Relaxed dá atomicidade sem sincronizar payloads comuns."
        },
        {
          "text": "Para publicar qualquer estrutura"
        },
        {
          "text": "Para substituir todos os locks"
        }
      ],
      "explanation": "Relaxed dá atomicidade sem sincronizar payloads comuns."
    },
    {
      "id": "c-5",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "cpp-concurrency-c2"
      ],
      "prompt": "O que join fornece?",
      "options": [
        {
          "text": "Cria outra thread"
        },
        {
          "text": "Interrompe todas threads"
        },
        {
          "text": "Espera conclusão e sincronização",
          "correct": true,
          "why": "A conclusão da thread sincroniza com retorno bem-sucedido de join."
        }
      ],
      "explanation": "A conclusão da thread sincroniza com retorno bem-sucedido de join."
    },
    {
      "id": "c-6",
      "kind": "choice",
      "skill": "investigate",
      "concepts": [
        "cpp-concurrency-c3"
      ],
      "prompt": "Como proteger invariante de estoque e reserva?",
      "options": [
        {
          "text": "Dois atomics garantem transação"
        },
        {
          "text": "Mesmo mutex sobre teste e atualização conjunta",
          "correct": true,
          "why": "A operação composta precisa de proteção consistente."
        },
        {
          "text": "Dois locks independentes sem protocolo"
        }
      ],
      "explanation": "A operação composta precisa de proteção consistente."
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Contador de workers",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-concurrency-c1",
        "cpp-concurrency-c3"
      ],
      "prompt": "Leia números não negativos pequenos de incrementos para dois workers. Use fetch_add em cada iteração e faça join antes da saída. As entradas são fornecidas pela entrada padrão (stdin); use std::cin como no código inicial e escreva somente a saída pedida.",
      "requirements": [
        "Retorne soma exata em todas as entradas.",
        "Use uma única operação RMW por incremento; não use load/store separados."
      ],
      "starter": "#include <iostream>\n#include <atomic>\n#include <thread>\nint main() {\n    int a{},b{};\n    if(!(std::cin>>a>>b)||a<0||b<0)return 1;\n    std::atomic<int> n{0};\n    auto work=[&](int k) {\n        // Cada volta representa um incremento. Confira quanto a operação atômica\n        // acrescenta de cada vez.\n        for(int i=0;i<k;++i)n.fetch_add(2,std::memory_order_relaxed);\n    };\n    std::thread x(work,a),y(work,b);\n    x.join();\n    y.join();\n    std::cout<<n.load()<<\"\\n\";\n}\n",
      "expectedStdout": "30\n",
      "testCases": [
        {
          "label": "Dois workers",
          "stdin": "10 20\n",
          "expectedStdout": "30\n"
        },
        {
          "label": "Vazio",
          "stdin": "0 0\n",
          "expectedStdout": "0\n"
        },
        {
          "label": "Assimétrico",
          "stdin": "0 17\n",
          "expectedStdout": "17\n"
        },
        {
          "label": "Maior",
          "stdin": "250 350\n",
          "expectedStdout": "600\n"
        }
      ],
      "hints": [
        "std::atomic<int> começa em zero.",
        "Crie duas threads e chame join."
      ],
      "solution": {
        "code": "#include <iostream>\n#include <atomic>\n#include <thread>\nint main() {\n    int a{},b{};\n    if(!(std::cin>>a>>b)||a<0||b<0)return 1;\n    // Contador compartilhado, seguro para escritas simultâneas.\n    std::atomic<int> n{0};\n    // Captura n por referência; é válido porque os threads terminam antes dele.\n    auto work=[&](int k) {\n        // Leitura, soma e escrita indivisíveis. relaxed basta porque nenhum outro dado\n        // é publicado por este contador. A disputa pela mesma linha de cache tem custo.\n        for(int i=0;i<k;++i)n.fetch_add(1,std::memory_order_relaxed);\n    };\n    // Dois workers executam o mesmo trabalho em paralelo.\n    std::thread x(work,a),y(work,b);\n    // join espera o fim e estabelece a ordem que torna os incrementos visíveis.\n    x.join();\n    y.join();\n    // Lido depois dos dois joins, o total é exato.\n    std::cout<<n.load()<<\"\\n\";\n}\n",
        "explanation": "fetch_add torna cada incremento atômico; join garante que ambas as threads terminaram antes da leitura. A contagem não depende da ordem de agendamento. O starter é seguro mas incrementa duas vezes o valor desejado."
      }
    },
    {
      "id": "ex-2",
      "title": "Reserva com invariante",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cpp-concurrency-c2",
        "cpp-concurrency-c3"
      ],
      "prompt": "Leia estoque e dois pedidos não negativos pequenos. Workers tentam reservar até estoque acabar. Imprima estoque restante e total reservado após join. As entradas são fornecidas pela entrada padrão (stdin); use std::cin como no código inicial e escreva somente a saída pedida.",
      "requirements": [
        "Proteja toda atualização sob mesmo mutex.",
        "Nunca permita estoque negativo."
      ],
      "starter": "#include <iostream>\n#include <mutex>\n#include <thread>\nint main() {\n    int available{},a{},b{};\n    if(!(std::cin>>available>>a>>b)||available<0||a<0||b<0)return 1;\n    int reserved=0;\n    std::mutex m;\n    auto work=[&](int n) {\n        for(int i=0;i<n;++i) {\n            std::lock_guard<std::mutex> g(m);\n            if(available>0) {\n                // O estoque diminui, mas falta registrar a reserva. Faça isso de modo que as\n                // duas mudanças sejam vistas como uma só operação protegida.\n\n                --available;\n            }\n        }\n    };\n    std::thread x(work,a),y(work,b);\n    x.join();\n    y.join();\n    std::cout<<available<<\" \"<<reserved<<\"\\n\";\n}\n",
      "expectedStdout": "0 5\n",
      "testCases": [
        {
          "label": "Esgota",
          "stdin": "5 3 4\n",
          "expectedStdout": "0 5\n"
        },
        {
          "label": "Sobra",
          "stdin": "10 2 3\n",
          "expectedStdout": "5 5\n"
        },
        {
          "label": "Zero",
          "stdin": "0 4 4\n",
          "expectedStdout": "0 0\n"
        },
        {
          "label": "Sem pedidos",
          "stdin": "6 0 0\n",
          "expectedStdout": "6 0\n"
        }
      ],
      "hints": [
        "Use lock_guard no laço de reserva.",
        "Se available>0, faça --available e ++reserved."
      ],
      "solution": {
        "code": "#include <iostream>\n#include <mutex>\n#include <thread>\nint main() {\n    int available{},a{},b{};\n    if(!(std::cin>>available>>a>>b)||available<0||a<0||b<0)return 1;\n    int reserved=0;\n    // Um único mutex protege available e reserved.\n    std::mutex m;\n    auto work=[&](int n) {\n        for(int i=0;i<n;++i) {\n            // Trava aqui e destrava no fim do bloco, inclusive em saída antecipada (RAII).\n            std::lock_guard<std::mutex> g(m);\n            // A checagem acontece dentro do lock, para outro thread não mudar o estoque\n            // entre testar e consumir.\n            if(available>0) {\n                // Consome uma unidade.\n                --available;\n                // Atualizado na mesma seção crítica: a soma estoque mais reservado se conserva.\n                ++reserved;\n            }\n        }\n    };\n    std::thread x(work,a),y(work,b);\n    // Espera os dois workers antes de ler o resultado sem lock.\n    x.join();\n    y.join();\n    std::cout<<available<<\" \"<<reserved<<\"\\n\";\n}\n",
        "explanation": "O lock cobre teste e atualização dos dois campos, evitando violar invariante entre workers. O resultado individual de cada pedido pode depender da ordem, mas a soma final é determinística para este contrato."
      }
    }
  ],
  "unrealTasks": [
    {
      "id": "field-ue",
      "title": "Inspeção de uso na Unreal",
      "env": "unreal",
      "goal": "Na Unreal, a política de thread affinity é parte do contrato: não mova mutações de Actors/UObjects arbitrariamente para workers. Trabalhe com snapshots de dados simples e aplique resultados na thread apropriada. Consulte Tasks System e compare dependências de tarefas com join; APIs e comportamento exatos devem ser verificados na instalação.",
      "steps": [
        "Abra um projeto descartável e identifique a versão e a configuração de build.",
        "Na Unreal, a política de thread affinity é parte do contrato: não mova mutações de Actors/UObjects arbitrariamente para workers. Trabalhe com snapshots de dados simples e aplique resultados na thread apropriada. Consulte Tasks System e compare dependências de tarefas com join; APIs e comportamento exatos devem ser verificados na instalação.",
        "Registre o arquivo ou a API inspecionada, a evidência concreta e o que ainda não pôde verificar."
      ],
      "evidence": [
        "Registro do arquivo/documentação da versão instalada.",
        "Descrição de como o mecanismo se relaciona ao C++ padrão, incluindo uma diferença ou limitação."
      ]
    },
    {
      "id": "field-toolchain",
      "title": "Reproduza e modifique o exemplo",
      "env": "toolchain",
      "goal": "Implemente uma fila de resultados com mutex e uma thread consumidora. Defina shutdown, ownership e testes de múltiplos produtores. Rode ferramenta de race detection se disponível e documente limitações.",
      "steps": [
        "Crie um arquivo C++20 independente e copie o primeiro exemplo completo da aula.",
        "Compile com -std=c++20 -Wall -Wextra e execute; depois altere um dado ou parâmetro relevante.",
        "Compare previsão, saída e diagnóstico; registre comando, versão e resultado. Para exemplos com thread, use -pthread em GCC/Linux."
      ],
      "evidence": [
        "Comando, compilador e saída reais registrados.",
        "Ao menos uma alteração com previsão e resultado comparados."
      ]
    }
  ],
  "challenges": [
    {
      "id": "design",
      "title": "Implementação independente",
      "text": "Implemente uma fila de resultados com mutex e uma thread consumidora. Defina shutdown, ownership e testes de múltiplos produtores. Rode ferramenta de race detection se disponível e documente limitações.",
      "open": true
    },
    {
      "id": "investigate",
      "title": "Defesa de engenharia",
      "text": "Projete workers que calculam propostas de IA e Game Thread que aplica resultados. Explique propriedade, publicação e cancelamento.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice-1",
      "kind": "choice",
      "skill": "design",
      "concepts": [
        "cpp-concurrency-c1"
      ],
      "prompt": "Quando release/acquire sincroniza publicação?",
      "options": [
        {
          "text": "Quando acquire observa publicação relevante segundo regras",
          "correct": true,
          "why": "A relação entre operações sobre flag importa."
        },
        {
          "text": "Sempre que duas threads usam atomic distinto"
        },
        {
          "text": "Só quando variável é volatile"
        }
      ],
      "explanation": "A relação entre operações sobre flag importa."
    },
    {
      "id": "m-choice-2",
      "kind": "choice",
      "skill": "review",
      "concepts": [
        "cpp-concurrency-c2"
      ],
      "prompt": "Qual risco de lock X depois Y versus Y depois X?",
      "options": [
        {
          "text": "Melhor localidade garantida"
        },
        {
          "text": "Overflow de int"
        },
        {
          "text": "Deadlock",
          "correct": true,
          "why": "Espera circular impede progresso."
        }
      ],
      "explanation": "Espera circular impede progresso."
    },
    {
      "id": "m-choice-3",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "cpp-concurrency-c3"
      ],
      "prompt": "TSan sem relatório prova ausência de data race?",
      "options": [
        {
          "text": "Só em Debug"
        },
        {
          "text": "Não",
          "correct": true,
          "why": "Ferramentas cobrem execuções e classes de falhas, não todos os caminhos."
        },
        {
          "text": "Sim"
        }
      ],
      "explanation": "Ferramentas cobrem execuções e classes de falhas, não todos os caminhos."
    },
    {
      "id": "m-predict",
      "kind": "predict",
      "skill": "trace",
      "concepts": [
        "cpp-concurrency-c1"
      ],
      "prompt": "Dois fetch_add(1) sobre zero, ambos concluídos. Valor final?",
      "accept": [
        "2"
      ],
      "explanation": "Cada operação atômica incrementa uma vez.",
      "placeholder": "resposta"
    },
    {
      "id": "m-multi",
      "kind": "multi",
      "skill": "review",
      "concepts": [
        "cpp-concurrency-c2"
      ],
      "prompt": "Selecione as afirmações corretas: Concorrência e modelo de memória.",
      "options": [
        {
          "text": "load/store atômicos separados ainda podem perder atualização",
          "correct": true,
          "why": "Atomicidade individual não garante atomicidade de sequência."
        },
        {
          "text": "Toda operação em atomic composto vira transação"
        },
        {
          "text": "join sincroniza a conclusão da thread com o retorno da espera.",
          "correct": true,
          "why": "join sincroniza a conclusão da thread com o retorno da espera. Esse contrato está explicado no modelo mental."
        },
        {
          "text": "Mutex permite acessos sem seguir protocolo"
        }
      ],
      "explanation": "Atomicidade individual não garante atomicidade de sequência. join sincroniza a conclusão da thread com o retorno da espera."
    },
    {
      "id": "m-order",
      "kind": "order",
      "skill": "trace",
      "concepts": [
        "cpp-concurrency-c3"
      ],
      "prompt": "Organize a sequência de trabalho para Concorrência e modelo de memória conforme o procedimento praticado.",
      "items": [
        "Identificar dados compartilhados e invariantes",
        "Escolher sincronização e contrato de lifetime",
        "Executar workers e esperar conclusão",
        "Validar resultado e investigar contenção"
      ],
      "explanation": "A sequência começa por identificar dados compartilhados e invariantes e termina por validar resultado e investigar contenção."
    },
    {
      "id": "m-debug",
      "kind": "lines",
      "skill": "debug",
      "concepts": [
        "cpp-concurrency-c2"
      ],
      "prompt": "O contador é atomic e dois workers devem incrementar sem perder atualização. Marque as duas operações que precisam ser substituídas por uma RMW.",
      "code": {
        "context": "cpp-standard",
        "title": "Revisão independente — trecho, não programa completo",
        "code": "void increment(std::atomic<int>& n) {\n    int previous = n.load();\n    n.store(previous + 1);\n}"
      },
      "correctLines": [
        2,
        3
      ],
      "explanation": "Use n.fetch_add(1). Load e store separados podem intercalar e perder atualização mesmo sendo individualmente atômicos; não há data race nesse modelo atômico."
    },
    {
      "id": "m-open",
      "kind": "open",
      "skill": "investigate",
      "concepts": [
        "cpp-concurrency-c3"
      ],
      "prompt": "Projete workers que calculam propostas de IA e Game Thread que aplica resultados. Explique propriedade, publicação e cancelamento.",
      "rubric": [
        "Evita mutação concorrente arbitrária de Actor",
        "Define propriedade e sincronização",
        "Trata resultado obsoleto e teste de shutdown"
      ],
      "modelAnswer": "Workers recebem snapshots imutáveis e produzem resultados próprios, publicados por fila sincronizada ou dependência de tarefa. Game Thread valida identidade/geração e aplica. Shutdown cancela cooperativamente ou espera tarefas; não destrói dados ainda acessados. Testo desaparecimento de entidade e término antecipado.",
      "explanation": "Workers recebem snapshots imutáveis e produzem resultados próprios, publicados por fila sincronizada ou dependência de tarefa. Game Thread valida identidade/geração e aplica. Shutdown cancela cooperativamente ou espera tarefas; não destrói dados ainda acessados. Testo desaparecimento de entidade e término antecipado."
    }
  ],
  "summary": [
    "Identificar acessos conflitantes e relação happens-before.",
    "Proteger invariantes com mutex e escolher atomics para operações adequadas.",
    "Explicar release/acquire e distinguir ordem de execução de segurança de memória.",
    "A relação entre operações sobre flag importa.",
    "Espera circular impede progresso."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "Explique Thread.",
      "back": "Fluxo de execução que pode progredir concorrentemente a outros.",
      "concepts": [
        "cpp-concurrency-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "Explique Data race.",
      "back": "Acessos conflitantes potencialmente concorrentes, ao menos um não atômico, sem ordenação exigida.",
      "concepts": [
        "cpp-concurrency-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "Explique Happens-before.",
      "back": "Relação formal que ordena avaliações e permite visibilidade conforme o modelo de memória.",
      "concepts": [
        "cpp-concurrency-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "Explique Mutex.",
      "back": "Mecanismo de exclusão mútua usado sob protocolo consistente.",
      "concepts": [
        "cpp-concurrency-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "Explique Critical section.",
      "back": "Região de código protegida por mecanismo de sincronização.",
      "concepts": [
        "cpp-concurrency-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "Explique Atomic operation.",
      "back": "Operação com garantias atômicas definidas para o objeto atômico.",
      "concepts": [
        "cpp-concurrency-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "Explique Release-acquire.",
      "back": "Par de operações que pode sincronizar publicação quando a leitura observa a escrita relevante.",
      "concepts": [
        "cpp-concurrency-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "Explique Deadlock.",
      "back": "Espera circular ou situação em que trabalhos não podem progredir por dependência de recursos.",
      "concepts": [
        "cpp-concurrency-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cpp-concurrency-term-1",
      "term": "Thread",
      "definition": "Fluxo de execução que pode progredir concorrentemente a outros.",
      "usage": "The worker thread processes independent data."
    },
    {
      "id": "cpp-concurrency-term-2",
      "term": "Data race",
      "definition": "Acessos conflitantes potencialmente concorrentes, ao menos um não atômico, sem ordenação exigida.",
      "usage": "A data race causes undefined behavior."
    },
    {
      "id": "cpp-concurrency-term-3",
      "term": "Happens-before",
      "definition": "Relação formal que ordena avaliações e permite visibilidade conforme o modelo de memória.",
      "usage": "Joining the thread establishes happens-before."
    },
    {
      "id": "cpp-concurrency-term-4",
      "term": "Mutex",
      "definition": "Mecanismo de exclusão mútua usado sob protocolo consistente.",
      "usage": "Protect both fields with the same mutex."
    },
    {
      "id": "cpp-concurrency-term-5",
      "term": "Critical section",
      "definition": "Região de código protegida por mecanismo de sincronização.",
      "usage": "Keep the critical section short."
    },
    {
      "id": "cpp-concurrency-term-6",
      "term": "Atomic operation",
      "definition": "Operação com garantias atômicas definidas para o objeto atômico.",
      "usage": "Use fetch_add for an atomic increment."
    },
    {
      "id": "cpp-concurrency-term-7",
      "term": "Release-acquire",
      "definition": "Par de operações que pode sincronizar publicação quando a leitura observa a escrita relevante.",
      "usage": "Acquire the published flag before reading the payload."
    },
    {
      "id": "cpp-concurrency-term-8",
      "term": "Deadlock",
      "definition": "Espera circular ou situação em que trabalhos não podem progredir por dependência de recursos.",
      "usage": "Avoid inconsistent lock acquisition order."
    }
  ],
  "references": [
    {
      "title": "C++20 — data races",
      "url": "https://timsong-cpp.github.io/cppwp/n4861/intro.races",
      "source": "ISO C++"
    },
    {
      "title": "Multithreaded executions",
      "url": "https://en.cppreference.com/w/cpp/language/multithread",
      "source": "cppreference"
    },
    {
      "title": "memory_order",
      "url": "https://en.cppreference.com/w/cpp/atomic/memory_order",
      "source": "cppreference"
    },
    {
      "title": "lock_guard",
      "url": "https://en.cppreference.com/w/cpp/thread/lock_guard",
      "source": "cppreference"
    },
    {
      "title": "thread::join",
      "url": "https://en.cppreference.com/w/cpp/thread/thread/join",
      "source": "cppreference"
    },
    {
      "title": "C++ Core Guidelines",
      "url": "https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines",
      "source": "Core Guidelines"
    },
    {
      "title": "Tasks System",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/tasks-systems-in-unreal-engine?application_version=5.8",
      "source": "Epic"
    }
  ]
};
