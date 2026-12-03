import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cpp-allocators",
  "areaId": "modern-cpp",
  "title": "Allocators",
  "subtitle": "Calcular alocação monotônica alinhada, tratar esgotamento e reset em fronteira segura. Separar storage e lifetime, medir custos e definir limites de alocador.",
  "tier": "profissional",
  "layers": [
    "fundamentos",
    "algoritmos",
    "cpp-padrao",
    "custos",
    "tradeoffs"
  ],
  "duration": 120,
  "objectives": [
    "Calcular alocação monotônica alinhada, tratar esgotamento e reset em fronteira segura.",
    "Distinguir reutilização por slots fixos de liberação em ordem inversa.",
    "Separar storage e lifetime, medir custos e definir limites de alocador.",
    "Defender uma decisão técnica e verificar o comportamento em exemplos reais."
  ],
  "prerequisites": [
    {
      "lessonId": "cpp-memory-layout",
      "text": "Concluir cpp-memory-layout antes desta aula."
    }
  ],
  "concepts": [
    "cpp-allocators-c1",
    "cpp-allocators-c2",
    "cpp-allocators-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "Problema de gameplay",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Milhares de pequenas alocações temporárias por frame aumentam pressão no allocator geral. Se todos os dados temporários morrem juntos depois da simulação, talvez uma região reutilizável seja melhor. Se objetos morrem em momentos diferentes, reset coletivo pode destruir dados válidos."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Competência",
          "text": "Calcular alocação monotônica alinhada, tratar esgotamento e reset em fronteira segura."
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
          "text": "Um allocator fornece armazenamento; construção inicia lifetime do objeto conforme regras de C++. `new T` combina aquisição e construção, enquanto reservar bytes não cria um T arbitrário. A arena de offsets desta aula usa números, não ponteiros reais. Guarde cursor, capacidade e alinhamento. Em cada pedido, arredonde cursor para múltiplo de align; verifique espaço restante antes de avançar. Se não couber, devolva erro sem modificar cursor."
        },
        {
          "type": "p",
          "text": "Arena monotônica libera em bloco; não recupera buracos individuais. Um stack allocator pode guardar marcador e voltar ao anterior quando libera tudo que veio depois. Um pool de slots fixos mantém lista de livres: alocar remove um slot; liberar devolve o slot; nunca libere duas vezes. Slots exigem tamanho e alinhamento adequados. Pool pode desperdiçar bytes dentro de slots maiores que objetos; allocator geral pode enfrentar fragmentação externa."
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
          "text": "Em C++20, `std::pmr::monotonic_buffer_resource` oferece recurso monotônico; `std::pmr::vector<int>` recebe resource. O resource precisa viver mais que os containers que usam sua memória. Não invoque release enquanto containers/objetos dependem dela. Se usar buffer fixo e `std::pmr::null_memory_resource()` como upstream, falhas podem lançar bad_alloc; sem isso, resource pode solicitar mais armazenamento."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Representação dos parâmetros e resultados do modelo de Allocators.",
          "simplified": "Base alinhada, bytes abstratos e um pedido; não constrói objetos, não implementa concorrência nem allocator real."
        }
      ]
    },
    {
      "id": "lab",
      "title": "Arena de offsets",
      "kind": "lab",
      "blocks": [
        {
          "type": "p",
          "text": "Manipular capacidade, cursor e alinhamento e observar padding, sucesso e falha sem mudar estado."
        },
        {
          "type": "lab",
          "labId": "cpp-allocators-lab"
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
          "text": "Um allocator real precisa considerar alinhamento da base, aritmética sem overflow, construção/destruição de tipos não triviais, exceções, concorrência e política de falha. Para aprender com segurança, os exercícios usam offsets e slots, não reinterpret_cast. Para construir objeto em armazenamento adequado, consulte `std::construct_at` e `std::destroy_at` e não use o ponteiro depois de reset sem reconstrução apropriada."
        },
        {
          "type": "p",
          "text": "Não conclua que uma arena é sempre mais rápida. Compare N pedidos de tamanhos e lifetimes representativos, com inicialização e destruição equivalentes; registre bytes reservados, pico, falhas e tempo. O modelo monotônico de O(1) não implica latência constante em hardware. Controle custos de fallback e inicialização."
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
          "title": "Bump alinhado",
          "code": "#include <iostream>\n#include <memory_resource>\n#include <vector>\n#include <cstddef>\nint main() {\n    int cursor=5,alignment=8;\n    int start=(cursor+alignment-1)/alignment*alignment;\n    std::cout<<start<<\" \"<<start+4<<\"\\n\";\n}\n",
          "notes": [
            {
              "line": 8,
              "text": "Saída 8 12: 3 bytes de padding antes de 4 bytes úteis."
            }
          ]
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Pool de slots",
          "code": "#include <iostream>\n#include <memory_resource>\n#include <vector>\n#include <cstddef>\nint main() {\n    bool used[3]{};\n    used[0]=true;\n    used[2]=true;\n    for(int i=0;i<3;++i)if(!used[i]) {\n        std::cout<<i<<\"\\n\";\n        break;\n    }\n}\n",
          "notes": [
            {
              "line": 10,
              "text": "Saída 1. Lista real de livres pode evitar varredura."
            }
          ]
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Recurso monotônico",
          "code": "#include <iostream>\n#include <memory_resource>\n#include <vector>\n#include <cstddef>\nint main() {\n    alignas(std::max_align_t) std::byte buffer[256];\n    std::pmr::monotonic_buffer_resource r(buffer,sizeof buffer,std::pmr::null_memory_resource());\n    {\n        std::pmr::vector<int> v(&r);\n        v.push_back(7);\n        std::cout<<v[0]<<\"\\n\";\n    }\n    r.release();\n}\n",
          "notes": [
            {
              "line": 11,
              "text": "Inclua <cstddef>, <memory_resource> e <vector>. O vector é destruído antes de release. Saída 7."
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
          "text": "Procure os allocators de containers e ferramentas de rastreio de alocação no projeto Unreal. Use um helper independente em C++ padrão para offsets e teste no módulo apenas após validar contratos. Não substitua allocator global nem use uma arena para UObjects sem entender o sistema da engine."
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
          "text": "O container depende do resource e do armazenamento."
        },
        {
          "type": "callout",
          "tone": "pitfall",
          "title": "Verifique o contrato",
          "text": "A arena armazena dados temporários e reseta somente após tarefas dependentes acabarem. O pool recupera slots individualmente, impede double free, destrói objetos antes da reutilização e verifica capacidade. Instrumento pico e falhas; não assumo que allocator geral é pior."
        },
        {
          "type": "table",
          "head": [
            "Termo",
            "Definição"
          ],
          "rows": [
            [
              "Allocator",
              "Componente que fornece e recupera armazenamento segundo um contrato."
            ],
            [
              "Arena",
              "Região de armazenamento administrada em conjunto, frequentemente de forma monotônica."
            ],
            [
              "Bump pointer",
              "Posição que avança quando novas regiões são reservadas."
            ],
            [
              "Pool",
              "Conjunto de slots reutilizáveis, muitas vezes de tamanho fixo."
            ],
            [
              "Free list",
              "Estrutura que identifica slots livres para reutilização."
            ],
            [
              "Fragmentation",
              "Perda de aproveitamento por blocos livres dispersos ou desperdício interno."
            ],
            [
              "Marker",
              "Posição salva para permitir rollback LIFO quando válido."
            ],
            [
              "Memory resource",
              "Interface de fornecimento de memória em std::pmr."
            ]
          ]
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "Sim",
      "symptom": "Reservar bytes cria objeto não trivial automaticamente?",
      "cause": "A interpretação “Sim” não corresponde ao contrato.",
      "fix": "Construção e armazenamento são distintos."
    },
    {
      "title": "Quando CPU está rápida",
      "symptom": "Quando reset é seguro?",
      "cause": "A interpretação “Quando CPU está rápida” não corresponde ao contrato.",
      "fix": "Não deixe objetos vivos apontando para memória reutilizada."
    },
    {
      "title": "Eliminam padding",
      "symptom": "Qual desvantagem de slots grandes?",
      "cause": "A interpretação “Eliminam padding” não corresponde ao contrato.",
      "fix": "Espaço inutilizado dentro do slot é fragmentação interna."
    },
    {
      "title": "Release antes de destruir vector",
      "symptom": "Qual ordem para resource e vector?",
      "cause": "A interpretação “Release antes de destruir vector” não corresponde ao contrato.",
      "fix": "O container depende do resource e do armazenamento."
    }
  ],
  "comprehension": [
    {
      "id": "c-1",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "cpp-allocators-c1"
      ],
      "prompt": "Qual propriedade da arena monotônica?",
      "options": [
        {
          "text": "Todos os objetos vivem para sempre"
        },
        {
          "text": "Cursor avança e memória é recuperada em bloco",
          "correct": true,
          "why": "Reset coletivo é útil quando lifetimes coincidem."
        },
        {
          "text": "Cada delete recupera qualquer buraco"
        }
      ],
      "explanation": "Reset coletivo é útil quando lifetimes coincidem."
    },
    {
      "id": "c-2",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "cpp-allocators-c2"
      ],
      "prompt": "Qual requisito precede reservar objeto?",
      "options": [
        {
          "text": "Armazenamento com tamanho e alinhamento suficientes",
          "correct": true,
          "why": "O endereço precisa satisfazer alinhamento."
        },
        {
          "text": "Apenas memória livre total"
        },
        {
          "text": "Um nome de variável"
        }
      ],
      "explanation": "O endereço precisa satisfazer alinhamento."
    },
    {
      "id": "c-3",
      "kind": "choice",
      "skill": "trace",
      "concepts": [
        "cpp-allocators-c3"
      ],
      "prompt": "Reservar bytes cria objeto não trivial automaticamente?",
      "options": [
        {
          "text": "Sim"
        },
        {
          "text": "Apenas em pool"
        },
        {
          "text": "Não",
          "correct": true,
          "why": "Construção e armazenamento são distintos."
        }
      ],
      "explanation": "Construção e armazenamento são distintos."
    },
    {
      "id": "c-4",
      "kind": "choice",
      "skill": "design",
      "concepts": [
        "cpp-allocators-c1"
      ],
      "prompt": "Pool de slots fixos favorece?",
      "options": [
        {
          "text": "Somente arrays gigantes"
        },
        {
          "text": "Objetos de tamanho compatível com reutilização",
          "correct": true,
          "why": "Slots iguais simplificam gestão de livres."
        },
        {
          "text": "Qualquer tamanho sem desperdício"
        }
      ],
      "explanation": "Slots iguais simplificam gestão de livres."
    },
    {
      "id": "c-5",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "cpp-allocators-c2"
      ],
      "prompt": "Quando reset é seguro?",
      "options": [
        {
          "text": "Após nenhum consumidor depender do armazenamento",
          "correct": true,
          "why": "Não deixe objetos vivos apontando para memória reutilizada."
        },
        {
          "text": "Quando CPU está rápida"
        },
        {
          "text": "Antes de destruir containers"
        }
      ],
      "explanation": "Não deixe objetos vivos apontando para memória reutilizada."
    },
    {
      "id": "c-6",
      "kind": "choice",
      "skill": "investigate",
      "concepts": [
        "cpp-allocators-c3"
      ],
      "prompt": "O que medir ao comparar allocators?",
      "options": [
        {
          "text": "Apenas O(1)"
        },
        {
          "text": "Quantidade de arquivos"
        },
        {
          "text": "Tempo, pico, falhas e workload",
          "correct": true,
          "why": "Custos reais dependem do padrão de uso."
        }
      ],
      "explanation": "Custos reais dependem do padrão de uso."
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Arena sem overflow de capacidade",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-allocators-c1",
        "cpp-allocators-c3"
      ],
      "prompt": "Leia capacidade, cursor, tamanho e alinhamento. Valores pequenos não negativos, alinhamento positivo. Imprima início e novo cursor ou FAIL e cursor original. As entradas são fornecidas pela entrada padrão (stdin); use std::cin como no código inicial e escreva somente a saída pedida.",
      "requirements": [
        "Alinhe o início.",
        "Não mude cursor se não couber."
      ],
      "starter": "#include <iostream>\nint main() {\n    int cap{},cur{},n{},a{};\n    if(!(std::cin>>cap>>cur>>n>>a)||a<=0||cur<0||cur>cap||n<0)return 1;\n    // Calcule quanto avançar para que o início respeite o alinhamento.\n\n    // Decida se o preenchimento e o bloco cabem no espaço que resta, escrevendo a\n    // conta de forma que ela não possa estourar.\n\n    // Em caso de sucesso, informe o início alinhado e o novo cursor; em falha, o\n    // cursor não muda. Adapte as duas saídas abaixo.\n    if(n<=cap-cur)std::cout<<cur<<\" \"<<cur+n<<\"\\n\";\n    else std::cout<<\"FAIL \"<<cur<<\"\\n\";\n}\n",
      "expectedStdout": "8 12\n",
      "testCases": [
        {
          "label": "Padding",
          "stdin": "32 5 4 8\n",
          "expectedStdout": "8 12\n"
        },
        {
          "label": "Esgotado",
          "stdin": "10 5 4 8\n",
          "expectedStdout": "FAIL 5\n"
        },
        {
          "label": "Cabe exato",
          "stdin": "16 8 8 8\n",
          "expectedStdout": "8 16\n"
        },
        {
          "label": "Zero",
          "stdin": "16 0 0 4\n",
          "expectedStdout": "0 0\n"
        }
      ],
      "hints": [
        "Use resto para calcular padding.",
        "Compare tamanho com capacidade - início somente após validar início."
      ],
      "solution": {
        "code": "#include <iostream>\nint main() {\n    int cap{},cur{},n{},a{};\n    if(!(std::cin>>cap>>cur>>n>>a)||a<=0||cur<0||cur>cap||n<0)return 1;\n    // Bytes até o próximo múltiplo; o segundo % faz o resultado ser zero quando já\n    // está alinhado.\n    int pad=(a-cur%a)%a;\n    // Compara com o espaço restante usando subtrações já protegidas, sem somar cur,\n    // pad e n, o que poderia estourar.\n    if(pad>cap-cur||n>cap-cur-pad) {\n        // Falha sem efeito colateral: o cursor permanece.\n        std::cout<<\"FAIL \"<<cur<<\"\\n\";\n    }else {\n        // Início do bloco alinhado.\n        int start=cur+pad;\n        // O novo cursor é o fim do bloco. A arena aloca só avançando um número, e libera\n        // tudo de uma vez no reset.\n        std::cout<<start<<\" \"<<start+n<<\"\\n\";\n    }\n}\n",
        "explanation": "O teste de padding precede a subtração adicional, e a falha conserva estado. O exemplo usa offsets pequenos e base já alinhada; alocador de armazenamento real exige validar requisitos de alinhamento e lifetime."
      }
    },
    {
      "id": "ex-2",
      "title": "Pool reutilizável",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cpp-allocators-c2",
        "cpp-allocators-c3"
      ],
      "prompt": "Leia três indicadores 0/1 de slots usados e um índice de liberação (-1 significa nenhuma). Libere índice válido ocupado, depois imprima menor slot livre ou -1. As entradas são fornecidas pela entrada padrão (stdin); use std::cin como no código inicial e escreva somente a saída pedida.",
      "requirements": [
        "Não acesse índice negativo ou maior que 2.",
        "Respeite estado ocupado."
      ],
      "starter": "#include <iostream>\nint main() {\n    int a{},b{},c{},release{};\n    if(!(std::cin>>a>>b>>c>>release))return 1;\n    bool used[3]{a!=0,b!=0,c!=0};\n    // Antes da busca, aplique o pedido de liberação, apenas quando ele apontar para\n    // um slot existente e ocupado.\n\n    for(int i=0;i<3;++i)if(!used[i]) {\n        std::cout<<i<<\"\\n\";\n        return 0;\n    }\n    std::cout<<-1<<\"\\n\";\n}\n",
      "expectedStdout": "1\n",
      "testCases": [
        {
          "label": "Reutilizar",
          "stdin": "1 1 1 1\n",
          "expectedStdout": "1\n"
        },
        {
          "label": "Cheio",
          "stdin": "1 1 1 -1\n",
          "expectedStdout": "-1\n"
        },
        {
          "label": "Livre anterior",
          "stdin": "0 1 1 2\n",
          "expectedStdout": "0\n"
        },
        {
          "label": "Inválido",
          "stdin": "1 1 1 9\n",
          "expectedStdout": "-1\n"
        }
      ],
      "hints": [
        "Use array bool de três slots.",
        "Varra apenas índices 0..2."
      ],
      "solution": {
        "code": "#include <iostream>\nint main() {\n    int a{},b{},c{},release{};\n    if(!(std::cin>>a>>b>>c>>release))return 1;\n    // Estado dos três slots de tamanho fixo.\n    bool used[3]{a!=0,b!=0,c!=0};\n    // A faixa é conferida antes do acesso; o curto-circuito protege used[release].\n    // Liberar muda só o estado, sem devolver memória ao sistema.\n    if(release>=0&&release<3&&used[release])used[release]=false;\n    // Busca linear pelo menor slot livre; é O(n), enquanto pools reais costumam\n    // guardar uma lista dos slots livres (free list).\n    for(int i=0;i<3;++i)if(!used[i]) {\n        std::cout<<i<<\"\\n\";\n        return 0;\n    }\n    // Pool esgotado.\n    std::cout<<-1<<\"\\n\";\n}\n",
        "explanation": "A checagem impede acesso fora do array e permite recuperar um slot. Um pool de produção manteria uma free list, verificaria double free e gerenciaria construção e destruição dos objetos."
      }
    }
  ],
  "unrealTasks": [
    {
      "id": "field-ue",
      "title": "Inspeção de uso na Unreal",
      "env": "unreal",
      "goal": "Procure os allocators de containers e ferramentas de rastreio de alocação no projeto Unreal. Use um helper independente em C++ padrão para offsets e teste no módulo apenas após validar contratos. Não substitua allocator global nem use uma arena para UObjects sem entender o sistema da engine.",
      "steps": [
        "Abra um projeto descartável e identifique a versão e a configuração de build.",
        "Procure os allocators de containers e ferramentas de rastreio de alocação no projeto Unreal. Use um helper independente em C++ padrão para offsets e teste no módulo apenas após validar contratos. Não substitua allocator global nem use uma arena para UObjects sem entender o sistema da engine.",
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
      "goal": "Implemente uma arena de offsets com reset e marcador LIFO; depois um pool com free list. Teste alinhamento, falha, double free e reutilização. Não manipule objetos não triviais até definir contrato de lifetime.",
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
      "text": "Implemente uma arena de offsets com reset e marcador LIFO; depois um pool com free list. Teste alinhamento, falha, double free e reutilização. Não manipule objetos não triviais até definir contrato de lifetime.",
      "open": true
    },
    {
      "id": "investigate",
      "title": "Defesa de engenharia",
      "text": "Projete arena por frame para comandos temporários e pool para projéteis. Explique reset, esgotamento e destruição.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice-1",
      "kind": "choice",
      "skill": "design",
      "concepts": [
        "cpp-allocators-c1"
      ],
      "prompt": "Capacidade 12, cursor 7, align 4, tamanho 5. O que ocorre?",
      "options": [
        {
          "text": "Início 8, cursor 13 válido"
        },
        {
          "text": "Falha sem avançar",
          "correct": true,
          "why": "Início alinhado 8 deixa quatro bytes."
        },
        {
          "text": "Início 7, cursor 12"
        }
      ],
      "explanation": "Início alinhado 8 deixa quatro bytes."
    },
    {
      "id": "m-choice-2",
      "kind": "choice",
      "skill": "review",
      "concepts": [
        "cpp-allocators-c2"
      ],
      "prompt": "Qual desvantagem de slots grandes?",
      "options": [
        {
          "text": "Desperdício interno",
          "correct": true,
          "why": "Espaço inutilizado dentro do slot é fragmentação interna."
        },
        {
          "text": "Eliminam padding"
        },
        {
          "text": "Removem todo custo"
        }
      ],
      "explanation": "Espaço inutilizado dentro do slot é fragmentação interna."
    },
    {
      "id": "m-choice-3",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "cpp-allocators-c3"
      ],
      "prompt": "Qual ordem para resource e vector?",
      "options": [
        {
          "text": "Release antes de destruir vector"
        },
        {
          "text": "Destruir resource primeiro"
        },
        {
          "text": "Destruir vector antes de release",
          "correct": true,
          "why": "O container depende do resource e do armazenamento."
        }
      ],
      "explanation": "O container depende do resource e do armazenamento."
    },
    {
      "id": "m-predict",
      "kind": "predict",
      "skill": "trace",
      "concepts": [
        "cpp-allocators-c1"
      ],
      "prompt": "Qual início alinhado para cursor 13 e alinhamento 8?",
      "accept": [
        "16"
      ],
      "explanation": "Próximo múltiplo é 16.",
      "placeholder": "resposta"
    },
    {
      "id": "m-multi",
      "kind": "multi",
      "skill": "review",
      "concepts": [
        "cpp-allocators-c2"
      ],
      "prompt": "Selecione as afirmações corretas: Allocators.",
      "options": [
        {
          "text": "Arena não garante menor latência em qualquer workload",
          "correct": true,
          "why": "É preciso medir e observar lifetimes."
        },
        {
          "text": "Arena sempre vence malloc"
        },
        {
          "text": "A arena deve ser resetada somente quando seus consumidores terminaram.",
          "correct": true,
          "why": "A arena deve ser resetada somente quando seus consumidores terminaram. Esse contrato está explicado no modelo mental."
        },
        {
          "text": "Pool elimina todo custo de memória"
        }
      ],
      "explanation": "É preciso medir e observar lifetimes. A arena deve ser resetada somente quando seus consumidores terminaram."
    },
    {
      "id": "m-order",
      "kind": "order",
      "skill": "trace",
      "concepts": [
        "cpp-allocators-c3"
      ],
      "prompt": "Organize a sequência de trabalho para Allocators conforme o procedimento praticado.",
      "items": [
        "Definir lifetime e padrão de pedidos",
        "Escolher política e alinhamento",
        "Verificar capacidade antes de alterar estado",
        "Liberar ou resetar quando consumidores terminarem"
      ],
      "explanation": "A sequência começa por definir lifetime e padrão de pedidos e termina por liberar ou resetar quando consumidores terminarem."
    },
    {
      "id": "m-debug",
      "kind": "lines",
      "skill": "debug",
      "concepts": [
        "cpp-allocators-c2"
      ],
      "prompt": "A arena tem capacidade fixa e deve preservar cursor quando não cabe. Marque a linha que atualiza cursor antes da validação.",
      "code": {
        "context": "cpp-standard",
        "title": "Revisão independente — trecho, não programa completo",
        "code": "bool allocate(int& cursor, int capacity, int bytes) {\n    int old = cursor;\n    cursor += bytes;\n    if (bytes > capacity - old) return false;\n    return true;\n}"
      },
      "correctLines": [
        3
      ],
      "explanation": "Verifique bytes <= capacity - cursor antes de alterar cursor; em falha preserve o estado. Este trecho assume entradas pequenas não negativas e alinhamento de 1."
    },
    {
      "id": "m-open",
      "kind": "open",
      "skill": "investigate",
      "concepts": [
        "cpp-allocators-c3"
      ],
      "prompt": "Projete arena por frame para comandos temporários e pool para projéteis. Explique reset, esgotamento e destruição.",
      "rubric": [
        "Distingue lifetimes",
        "Trata falha e alinhamento",
        "Descreve construção e destruição de objetos"
      ],
      "modelAnswer": "A arena armazena dados temporários e reseta somente após tarefas dependentes acabarem. O pool recupera slots individualmente, impede double free, destrói objetos antes da reutilização e verifica capacidade. Instrumento pico e falhas; não assumo que allocator geral é pior.",
      "explanation": "A arena armazena dados temporários e reseta somente após tarefas dependentes acabarem. O pool recupera slots individualmente, impede double free, destrói objetos antes da reutilização e verifica capacidade. Instrumento pico e falhas; não assumo que allocator geral é pior."
    }
  ],
  "summary": [
    "Calcular alocação monotônica alinhada, tratar esgotamento e reset em fronteira segura.",
    "Distinguir reutilização por slots fixos de liberação em ordem inversa.",
    "Separar storage e lifetime, medir custos e definir limites de alocador.",
    "Início alinhado 8 deixa quatro bytes.",
    "Espaço inutilizado dentro do slot é fragmentação interna."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "Explique Allocator.",
      "back": "Componente que fornece e recupera armazenamento segundo um contrato.",
      "concepts": [
        "cpp-allocators-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "Explique Arena.",
      "back": "Região de armazenamento administrada em conjunto, frequentemente de forma monotônica.",
      "concepts": [
        "cpp-allocators-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "Explique Bump pointer.",
      "back": "Posição que avança quando novas regiões são reservadas.",
      "concepts": [
        "cpp-allocators-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "Explique Pool.",
      "back": "Conjunto de slots reutilizáveis, muitas vezes de tamanho fixo.",
      "concepts": [
        "cpp-allocators-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "Explique Free list.",
      "back": "Estrutura que identifica slots livres para reutilização.",
      "concepts": [
        "cpp-allocators-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "Explique Fragmentation.",
      "back": "Perda de aproveitamento por blocos livres dispersos ou desperdício interno.",
      "concepts": [
        "cpp-allocators-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "Explique Marker.",
      "back": "Posição salva para permitir rollback LIFO quando válido.",
      "concepts": [
        "cpp-allocators-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "Explique Memory resource.",
      "back": "Interface de fornecimento de memória em std::pmr.",
      "concepts": [
        "cpp-allocators-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cpp-allocators-term-1",
      "term": "Allocator",
      "definition": "Componente que fornece e recupera armazenamento segundo um contrato.",
      "usage": "The allocator provides aligned storage."
    },
    {
      "id": "cpp-allocators-term-2",
      "term": "Arena",
      "definition": "Região de armazenamento administrada em conjunto, frequentemente de forma monotônica.",
      "usage": "Reset the arena only after all consumers finish."
    },
    {
      "id": "cpp-allocators-term-3",
      "term": "Bump pointer",
      "definition": "Posição que avança quando novas regiões são reservadas.",
      "usage": "Advance the bump pointer after a successful allocation."
    },
    {
      "id": "cpp-allocators-term-4",
      "term": "Pool",
      "definition": "Conjunto de slots reutilizáveis, muitas vezes de tamanho fixo.",
      "usage": "The pool recycles fixed-size slots."
    },
    {
      "id": "cpp-allocators-term-5",
      "term": "Free list",
      "definition": "Estrutura que identifica slots livres para reutilização.",
      "usage": "Return the released slot to the free list."
    },
    {
      "id": "cpp-allocators-term-6",
      "term": "Fragmentation",
      "definition": "Perda de aproveitamento por blocos livres dispersos ou desperdício interno.",
      "usage": "Measure fragmentation under realistic lifetimes."
    },
    {
      "id": "cpp-allocators-term-7",
      "term": "Marker",
      "definition": "Posição salva para permitir rollback LIFO quando válido.",
      "usage": "Rewind the arena to a saved marker."
    },
    {
      "id": "cpp-allocators-term-8",
      "term": "Memory resource",
      "definition": "Interface de fornecimento de memória em std::pmr.",
      "usage": "Use a monotonic buffer resource for transient allocations."
    }
  ],
  "references": [
    {
      "title": "monotonic_buffer_resource",
      "url": "https://en.cppreference.com/w/cpp/memory/monotonic_buffer_resource",
      "source": "cppreference"
    },
    {
      "title": "polymorphic_allocator",
      "url": "https://en.cppreference.com/w/cpp/memory/polymorphic_allocator",
      "source": "cppreference"
    },
    {
      "title": "construct_at",
      "url": "https://en.cppreference.com/w/cpp/memory/construct_at",
      "source": "cppreference"
    },
    {
      "title": "destroy_at",
      "url": "https://en.cppreference.com/w/cpp/memory/destroy_at",
      "source": "cppreference"
    },
    {
      "title": "Object lifetime",
      "url": "https://en.cppreference.com/w/cpp/language/lifetime",
      "source": "cppreference"
    },
    {
      "title": "C++ Core Guidelines",
      "url": "https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines",
      "source": "Core Guidelines"
    },
    {
      "title": "Epic C++ Coding Standard",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/epic-cplusplus-coding-standard-for-unreal-engine?application_version=5.8",
      "source": "Epic"
    }
  ]
};
