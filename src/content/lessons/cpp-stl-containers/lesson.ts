import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cpp-stl-containers",
  "areaId": "cpp-foundations",
  "title": "STL: containers, iteradores e algoritmos",
  "subtitle": "Selecionar containers por acesso, estabilidade, complexidade e localidade. Exemplos pequenos, rastreamento guiado e prática verificável.",
  "tier": "intermediario",
  "layers": [
    "algoritmos",
    "cpp-padrao",
    "custos"
  ],
  "duration": 75,
  "objectives": [
    "Ler vector, tamanho, capacidade e efeitos de realocação.",
    "Distinguir map ordenado de unordered_map baseado em hashing.",
    "Usar intervalo [begin,end) e evitar iteradores invalidados.",
    "Explicar a aplicação e seus limites na Unreal Engine."
  ],
  "prerequisites": [
    {
      "lessonId": "cpp-copy-move",
      "text": "Ter praticado a aula anterior ou pré-requisito indicado na trilha."
    }
  ],
  "concepts": [
    "cpp-stl-containers-c1",
    "cpp-stl-containers-c2",
    "cpp-stl-containers-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "O problema de engenharia",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Um RPG mantém uma lista de entidades visíveis, um inventário e um índice de itens por id. Não existe uma estrutura de dados melhor em todos os cenários: o padrão de acesso determina custo e simplicidade."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Objetivo",
          "text": "Selecionar containers por acesso, estabilidade, complexidade e localidade."
        }
      ]
    },
    {
      "id": "intuition",
      "title": "Leia os conceitos antes do código",
      "kind": "intuition",
      "blocks": [
        {
          "type": "p",
          "text": "std::vector<T> armazena elementos contiguamente e permite acesso por índice em tempo constante. size() é quantidade de elementos; capacity() é espaço disponível antes de precisar crescer por realocação. reserve(n) solicita capacidade de pelo menos n sem alterar size. push_back acrescenta um elemento; crescimento é amortizado constante, mas uma operação que realoca pode mover ou copiar elementos."
        },
        {
          "type": "table",
          "head": [
            "Termo (inglês)",
            "Significado nesta aula"
          ],
          "rows": [
            [
              "Container",
              "Tipo que organiza e possui uma coleção de elementos."
            ],
            [
              "Contiguous storage",
              "Elementos ocupam região consecutiva de armazenamento no caso de vector de int."
            ],
            [
              "Capacity",
              "Número de elementos que vector pode acomodar antes de precisar crescer."
            ],
            [
              "Reallocation",
              "Substituição do armazenamento para acomodar crescimento ou outras operações."
            ],
            [
              "Iterator",
              "Objeto que representa posição e permite percorrer um intervalo conforme seu contrato."
            ],
            [
              "Half-open range",
              "Intervalo que inclui início e exclui fim, como [begin,end)."
            ],
            [
              "Hash table",
              "Estrutura associativa que usa função de hash e tratamento de colisões."
            ],
            [
              "Amortized complexity",
              "Custo médio por operação ao analisar uma sequência de operações, não garantia individual."
            ]
          ]
        }
      ]
    },
    {
      "id": "model",
      "title": "Modelo mental e primeiro exemplo",
      "kind": "model",
      "blocks": [
        {
          "type": "p",
          "text": "std::map<K,V> mantém chaves ordenadas segundo seu comparador e operações típicas de busca/inserção logarítmicas. std::unordered_map usa hashing; busca média constante, pior caso linear. Hashing calcula uma representação usada para escolher região de armazenamento; colisões podem exigir trabalho adicional. Escolha pela necessidade de ordem, lookup, iteração e estabilidade. Não compare apenas Big-O: memória, localidade e alocações contam."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Rastreamento de estados do caso apresentado em STL: containers, iteradores e algoritmos.",
          "simplified": "Diagrama de estados selecionados para estudo; não representa todo o código de máquina nem a execução interna de um compilador.",
          "wide": true
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Vector e capacidade",
          "code": "#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<int> v;\n    v.reserve(5);\n    v.push_back(7);\n    std::cout<<v.size()<<\" \"<<v[0]<<\"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 8,
              "text": "Não acesse índices reservados mas não existentes."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada do exemplo",
          "code": "1 7"
        }
      ]
    },
    {
      "id": "lab",
      "title": "Laboratório: preveja e avance",
      "kind": "lab",
      "blocks": [
        {
          "type": "lab",
          "labId": "cpp-stl-containers-trace"
        }
      ]
    },
    {
      "id": "deep",
      "title": "Aprofundamento e limites",
      "kind": "deep",
      "blocks": [
        {
          "type": "p",
          "text": "Um iterador representa posição em intervalo; begin() aponta para início e end() é sentinela após último elemento. std::sort recebe intervalo semiaberto [begin,end) e reorganiza os elementos. Se vector realoca, referências, ponteiros e iteradores para elementos são invalidados; não use posições antigas. Erase e inserções sem realocação também têm regras específicas. at() verifica limites, [] exige índice válido. Em map/unordered_map, operator[] pode inserir chave ausente; find permite consultar sem inserir."
        }
      ]
    },
    {
      "id": "capacity",
      "title": "Capacidade, realocação e referência inválida",
      "kind": "deep",
      "blocks": [
        {
          "type": "p",
          "text": "vector mantém size (elementos construídos) e capacity (quantos elementos podem caber sem realocação). reserve(n) não cria elementos. resize(n) pode criar ou destruir elementos. A política de crescimento não é garantida pelo padrão; use o debugger e imprima capacity após push_back para observar seu compilador."
        },
        {
          "type": "p",
          "text": "Se uma operação realoca o armazenamento, ponteiros, referências e iteradores para os elementos anteriores ficam inválidos. Não use um ponteiro antigo para testar se ainda parece funcionar. Em vez disso, preserve um índice quando a operação mantém correspondência e obtenha nova referência após a mutação; inserções/remoções podem mudar significado do índice. Verifique regras específicas para cada operação."
        },
        {
          "type": "p",
          "text": "Complexidade amortizada significa que o custo de sequência de operações pode ser limitado por operação em média nessa sequência, apesar de operações individuais mais caras. Não confunda com distribuição probabilística. reserve com tamanho conhecido pode reduzir realocações; chamar reserve(size+1) a cada push pode degradar a estratégia de crescimento."
        }
      ]
    },
    {
      "id": "cpp",
      "title": "Experimentos em C++ padrão",
      "kind": "cpp",
      "blocks": [
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Ordenar intervalo",
          "code": "#include <iostream>\n#include <vector>\n#include <algorithm>\n\nint main() {\n    std::vector<int> v{9,2,4};\n    std::sort(v.begin(),v.end());\n    std::cout<<v[0]<<\" \"<<v[2]<<\"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 8,
              "text": "end não é elemento válido."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "2 9"
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Consulta sem inserção",
          "code": "#include <iostream>\n#include <map>\n\nint main() {\n    std::map<int,int> item{{7,50}};\n    if(item.find(8)==item.end()){std::cout<<\"Missing\\n\";}\n    std::cout<<item.size()<<\"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 7,
              "text": "find evita criar chave ausente."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "Missing\n1"
        }
      ]
    },
    {
      "id": "unreal",
      "title": "Aplicação na Unreal Engine",
      "kind": "unreal",
      "blocks": [
        {
          "type": "p",
          "text": "A Unreal fornece TArray, TMap e TSet com contratos próprios. A analogia TArray/vector e TMap/map associativo ajuda, mas não implica as mesmas garantias de ordenação ou invalidação. Escolha segundo documentação da versão e meça comportamento no workload de gameplay."
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "Acesso inválido",
      "symptom": "Crash ou dados errados após crescimento.",
      "cause": "Iterador antigo invalidado.",
      "fix": "Recupere posição válida depois de modificar."
    },
    {
      "title": "Tamanho errado",
      "symptom": "Acesso após reserve.",
      "cause": "Confundiu capacidade e size.",
      "fix": "Use push_back ou resize conforme intenção."
    },
    {
      "title": "Inserção surpresa",
      "symptom": "Mapa cresce durante leitura.",
      "cause": "operator[] em chave ausente.",
      "fix": "Use find/at conforme contrato."
    },
    {
      "title": "Container lento",
      "symptom": "Benchmark não melhora apesar de Big-O.",
      "cause": "Localidade e alocações ignoradas.",
      "fix": "Meça padrão real de acesso."
    }
  ],
  "comprehension": [
    {
      "id": "q1",
      "concepts": [
        "cpp-stl-containers-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Qual container oferece armazenamento contíguo de int?",
      "explanation": "vector armazena seus elementos de forma contígua no caso estudado.",
      "options": [
        {
          "text": "vector<int>",
          "correct": true,
          "why": "vector armazena seus elementos de forma contígua no caso estudado."
        },
        {
          "text": "map<int,int>",
          "why": "Esta alternativa não corresponde à regra demonstrada. vector armazena seus elementos de forma contígua no caso estudado."
        },
        {
          "text": "Qualquer container",
          "why": "Esta alternativa não corresponde à regra demonstrada. vector armazena seus elementos de forma contígua no caso estudado."
        }
      ]
    },
    {
      "id": "q2",
      "concepts": [
        "cpp-stl-containers-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "reserve(10) em vector vazio cria 10 elementos?",
      "explanation": "reserve altera capacidade, não tamanho.",
      "options": [
        {
          "text": "Sim",
          "why": "Esta alternativa não corresponde à regra demonstrada. reserve altera capacidade, não tamanho."
        },
        {
          "text": "Só em Release",
          "why": "Esta alternativa não corresponde à regra demonstrada. reserve altera capacidade, não tamanho."
        },
        {
          "text": "Não",
          "correct": true,
          "why": "reserve altera capacidade, não tamanho."
        }
      ]
    },
    {
      "id": "q3",
      "concepts": [
        "cpp-stl-containers-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Qual iterator representa posição após último?",
      "explanation": "end é o limite excluído.",
      "options": [
        {
          "text": "size()",
          "why": "Esta alternativa não corresponde à regra demonstrada. end é o limite excluído."
        },
        {
          "text": "end()",
          "correct": true,
          "why": "end é o limite excluído."
        },
        {
          "text": "begin()",
          "why": "Esta alternativa não corresponde à regra demonstrada. end é o limite excluído."
        }
      ]
    },
    {
      "id": "q4",
      "concepts": [
        "cpp-stl-containers-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Qual consulta não insere chave ausente em map?",
      "explanation": "find não insere elemento.",
      "options": [
        {
          "text": "find",
          "correct": true,
          "why": "find não insere elemento."
        },
        {
          "text": "operator[]",
          "why": "Esta alternativa não corresponde à regra demonstrada. find não insere elemento."
        },
        {
          "text": "push_back",
          "why": "Esta alternativa não corresponde à regra demonstrada. find não insere elemento."
        }
      ]
    },
    {
      "id": "q5",
      "concepts": [
        "cpp-stl-containers-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "O que acontece a iteradores de vector se ocorre realocação?",
      "explanation": "O armazenamento anterior deixa de conter os elementos.",
      "options": [
        {
          "text": "Continuam todos válidos",
          "why": "Esta alternativa não corresponde à regra demonstrada. O armazenamento anterior deixa de conter os elementos."
        },
        {
          "text": "Apenas um é inválido",
          "why": "Esta alternativa não corresponde à regra demonstrada. O armazenamento anterior deixa de conter os elementos."
        },
        {
          "text": "São invalidados",
          "correct": true,
          "why": "O armazenamento anterior deixa de conter os elementos."
        }
      ]
    },
    {
      "id": "q6",
      "concepts": [
        "cpp-stl-containers-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Qual complexidade média de lookup de unordered_map no caso usual?",
      "explanation": "O padrão prevê média constante e pior caso linear para busca.",
      "options": [
        {
          "text": "Sempre quadrática",
          "why": "Esta alternativa não corresponde à regra demonstrada. O padrão prevê média constante e pior caso linear para busca."
        },
        {
          "text": "Constante",
          "correct": true,
          "why": "O padrão prevê média constante e pior caso linear para busca."
        },
        {
          "text": "Sempre logarítmica",
          "why": "Esta alternativa não corresponde à regra demonstrada. O padrão prevê média constante e pior caso linear para busca."
        }
      ]
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Ordenar recompensas",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-stl-containers-c1",
        "cpp-stl-containers-c3"
      ],
      "prompt": "Ordene três recompensas e imprima mínimo e máximo, 2 9.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '2 9\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n#include <vector>\n#include <algorithm>\n\nint main() {\n    std::vector<int> v{9,2,4};\n    // Antes de ler as pontas, coloque os valores em ordem usando um algoritmo da\n    // biblioteca sobre o intervalo inteiro.\n\n    std::cout<<v[0]<<\" \"<<v[2]<<\"\\n\";\n    return 0;\n}",
      "expectedStdout": "2 9\n",
      "hints": [
        "Use o algoritmo da biblioteca padrão.",
        "Passe begin() e end() a sort."
      ],
      "solution": {
        "code": "#include <iostream>\n#include <vector>\n#include <algorithm>\n\nint main() {\n    // Elementos contíguos na memória.\n    std::vector<int> v{9,2,4};\n    // Ordena o intervalo [begin, end) no próprio buffer, com custo O(n log n). A\n    // contiguidade favorece o uso de cache.\n    std::sort(v.begin(),v.end());\n    // Depois de ordenar, o primeiro é o mínimo e o último índice válido é o máximo.\n    std::cout<<v[0]<<\" \"<<v[2]<<\"\\n\";\n    // O vector libera sua memória sozinho.\n    return 0;\n}",
        "explanation": "sort reorganiza os elementos no intervalo semiaberto. Como os três elementos existem, os índices zero e dois selecionam mínimo e máximo após ordenação."
      }
    },
    {
      "id": "ex-2",
      "title": "Consultar item ausente",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cpp-stl-containers-c2",
        "cpp-stl-containers-c3"
      ],
      "prompt": "Não insira chave 8; imprima o tamanho 1 após consulta.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '1\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n#include <map>\n\nint main() {\n    std::map<int,int> item{{7,50}};\n    // Esta forma de consulta cria a chave quando ela não existe. Consulte sem\n    // modificar o map e trate a ausência antes de exibir o tamanho.\n    int value=item[8];\n    std::cout<<item.size()<<\"\\n\";\n    // Esta linha só silencia o aviso de variável não usada; reveja se ela ainda faz\n    // sentido depois da sua mudança.\n    (void)value;\n    return 0;\n}",
      "expectedStdout": "1\n",
      "hints": [
        "operator[] pode inserir.",
        "Use find e compare com end."
      ],
      "solution": {
        "code": "#include <iostream>\n#include <map>\n\nint main() {\n    // map ordenado com uma única entrada.\n    std::map<int,int> item{{7,50}};\n    // find apenas procura, em tempo O(log n), e devolve end() se não achar.\n    // operator[] inseriria a chave 8 com valor zero.\n    if(item.find(8)==item.end()){std::cout<<item.size()<<\"\\n\";}\n    // O tamanho continua 1, pois a consulta não alterou o container.\n    return 0;\n}",
        "explanation": "find busca a chave sem inserir um novo valor. A comparação com end identifica ausência e preserva tamanho do mapa."
      }
    },
    {
      "id": "ex-reserve",
      "title": "Tamanho não é capacidade",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-stl-containers-c1",
        "cpp-stl-containers-c2",
        "cpp-stl-containers-c3"
      ],
      "prompt": "Leia capacidade mínima r e quantidade n de valores não negativos pequenos. Use reserve(r), insira n inteiros lidos e imprima size e soma. O editor fornece entradas por stdin; use std::cin e imprima apenas o resultado exigido.",
      "requirements": [
        "Não use indexação antes de inserir.",
        "Soma somente dos elementos construídos."
      ],
      "starter": "#include <iostream>\n#include <vector>\nint main() {\n    int r{},n{},x{};\n    if(!(std::cin>>r>>n)||r<0||n<0)return 1;\n    std::vector<int> v;\n    v.reserve(r);\n    int sum=0;\n    for(int i=0;i<n;++i) {\n        if(!(std::cin>>x))return 1;\n        // Cada valor lido precisa virar um elemento do vector; reservar espaço não cria\n        // elementos.\n\n        sum+=x;\n    }\n    // Some percorrendo apenas os elementos que realmente existem. Faça isso em\n    // um único lugar, para nenhum valor ser contado duas vezes.\n\n    std::cout<<v.size()<<\" \"<<sum<<\"\\n\";\n}\n",
      "expectedStdout": "0 0\n",
      "testCases": [
        {
          "label": "Vazio",
          "stdin": "8 0\n",
          "expectedStdout": "0 0\n"
        },
        {
          "label": "Abaixo da reserva",
          "stdin": "8 3 1 2 3\n",
          "expectedStdout": "3 6\n"
        },
        {
          "label": "Acima da reserva",
          "stdin": "1 4 2 4 6 8\n",
          "expectedStdout": "4 20\n"
        }
      ],
      "hints": [
        "reserve não altera size.",
        "Use push_back e percorra vector."
      ],
      "solution": {
        "code": "#include <iostream>\n#include <vector>\nint main() {\n    int r{},n{},x{};\n    if(!(std::cin>>r>>n)||r<0||n<0)return 1;\n    std::vector<int> v;\n    // Garante capacidade para pelo menos r elementos, reduzindo realocações. O size\n    // continua zero.\n    v.reserve(r);\n    int sum=0;\n    for(int i=0;i<n;++i) {\n        if(!(std::cin>>x))return 1;\n        // Constrói um elemento no fim e aumenta o size. Se a capacidade acabar, o buffer\n        // é realocado e referências antigas se tornam inválidas.\n        v.push_back(x);\n    }\n    // range-for visita somente os elementos construídos, de begin até end.\n    for(int value:v)sum+=value;\n    // Mostra quantidade de elementos (não a capacidade) e a soma.\n    std::cout<<v.size()<<\" \"<<sum<<\"\\n\";\n}\n",
        "explanation": "Reserva inicial é uma decisão de capacidade; inserir elementos é decisão de tamanho. Ao ultrapassar capacidade o vector pode realocar, mas o contrato garante os elementos inseridos. Não se exige capacity exata."
      }
    }
  ],
  "unrealTasks": [
    {
      "id": "field-toolchain",
      "title": "Reproduzir exemplos no toolchain",
      "env": "toolchain",
      "goal": "Confrontar a previsão do rastreamento com execução real de C++20.",
      "steps": [
        "Salve o primeiro exemplo completo em main.cpp.",
        "Compile em um ambiente GCC/Clang C++20 (por exemplo g++ -std=c++20 -Wall -Wextra main.cpp -o demo) e execute o artefato; use o comando correspondente em seu sistema.",
        "Repita com o segundo exemplo. Compare saídas com suas previsões e registre qualquer diferença, inclusive diagnóstico real."
      ],
      "evidence": [
        "Registrei compilador, versão, comando e código usados.",
        "As duas saídas foram comparadas com os resultados esperados."
      ]
    },
    {
      "id": "field-unreal",
      "title": "Transferir o conceito para a Unreal",
      "env": "unreal",
      "goal": "Selecionar containers por acesso, estabilidade, complexidade e localidade.",
      "steps": [
        "Abra documentação TArray e TMap da versão instalada.",
        "Crie sequência de inteiros em projeto descartável e acrescente três elementos.",
        "Registre tamanho e ordem observados; compare garantias documentadas com std::vector e std::map."
      ],
      "evidence": [
        "Registrei o projeto/asset e a versão da engine utilizados.",
        "Registrei o resultado observável dos passos e a relação com o conceito estudado."
      ]
    }
  ],
  "challenges": [
    {
      "id": "challenge-1",
      "title": "Varie entradas e teste fronteiras",
      "text": "Modifique entradas de dois exemplos desta aula. Escreva as saídas esperadas antes de executar; preserve a operação ensinada e explique um caso de fronteira."
    },
    {
      "id": "challenge-open",
      "title": "Problema aberto de engenharia",
      "text": "Modele inventário com lookup por id e listagem ordenada; compare duas estruturas usando dados sintéticos e registre memória e tempo sem inventar métricas.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice",
      "concepts": [
        "cpp-stl-containers-c1"
      ],
      "skill": "design",
      "kind": "choice",
      "prompt": "Para percorrer milhares de posições por índice em ordem, qual candidato inicial é natural?",
      "explanation": "Acesso por índice e armazenamento contíguo favorecem a sequência.",
      "options": [
        {
          "text": "map só porque usa id",
          "why": "Esta alternativa não corresponde à regra demonstrada. Acesso por índice e armazenamento contíguo favorecem a sequência."
        },
        {
          "text": "lista ligada sempre",
          "why": "Esta alternativa não corresponde à regra demonstrada. Acesso por índice e armazenamento contíguo favorecem a sequência."
        },
        {
          "text": "vector de valores",
          "correct": true,
          "why": "Acesso por índice e armazenamento contíguo favorecem a sequência."
        }
      ]
    },
    {
      "id": "m-predict-1",
      "concepts": [
        "cpp-stl-containers-c1"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Vector vazio: reserve(10), push_back(4), push_back(8). Qual size?",
      "explanation": "O resultado esperado é 2. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "2"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-2",
      "concepts": [
        "cpp-stl-containers-c2"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Ordene 7,1,5 em ordem crescente. Qual primeiro?",
      "explanation": "O resultado esperado é 1. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "1"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-3",
      "concepts": [
        "cpp-stl-containers-c3"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Mapa tem chave 1; find(2) não encontra. Qual size?",
      "explanation": "O resultado esperado é 1. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "1"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-order",
      "concepts": [
        "cpp-stl-containers-c2"
      ],
      "skill": "explain",
      "kind": "order",
      "prompt": "Organize os passos para aplicar o mecanismo de STL: containers, iteradores e algoritmos no caso estudado.",
      "explanation": "A sequência respeita as dependências entre as operações: Identificar padrão de acesso e necessidade de ordem → Escolher container e verificar contrato → Executar operações preservando validade → Medir tempo e memória com workload representativo.",
      "items": [
        "Identificar padrão de acesso e necessidade de ordem",
        "Escolher container e verificar contrato",
        "Executar operações preservando validade",
        "Medir tempo e memória com workload representativo"
      ]
    },
    {
      "id": "m-lines",
      "concepts": [
        "cpp-stl-containers-c3"
      ],
      "skill": "debug",
      "kind": "lines",
      "prompt": "O vector deveria receber um elemento sem violar seu tamanho atual. Marque a linha que precisa ser corrigida.",
      "explanation": "A linha indicada é responsável pelo problema. Reserva não cria elemento; indexar tamanho zero viola pré-condição.",
      "code": {
        "context": "cpp-standard",
        "title": "Trecho para revisão (não execute se inválido)",
        "code": "std::vector<int> v;\nv.reserve(10);\nv[0]=7;"
      },
      "correctLines": [
        3
      ]
    },
    {
      "id": "m-multi",
      "concepts": [
        "cpp-stl-containers-c1"
      ],
      "skill": "review",
      "kind": "multi",
      "prompt": "Selecione todas as afirmações tecnicamente corretas sobre STL: containers, iteradores e algoritmos.",
      "explanation": "Corretas: map mantém chaves ordenadas segundo comparador. unordered_map não garante lookup constante no pior caso. As demais não são garantidas pela linguagem ou pelo modelo.",
      "options": [
        {
          "text": "map mantém chaves ordenadas segundo comparador.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "reserve cria elementos até capacity.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        },
        {
          "text": "unordered_map não garante lookup constante no pior caso.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "end() é sempre dereferenciável.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        }
      ]
    },
    {
      "id": "m-open",
      "concepts": [
        "cpp-stl-containers-c3"
      ],
      "skill": "investigate",
      "kind": "open",
      "prompt": "Projete containers para uma lista de entidades renderizáveis e lookup de item por id. Justifique complexidade, iteração e invalidação.",
      "explanation": "Compare a solução com cada critério da rubrica; a intenção é defender a decisão, não memorizar uma frase.",
      "rubric": [
        "Sequência contígua como candidato para iteração.",
        "Estrutura associativa para lookup por id, conforme requisitos de ordem.",
        "Verificar invalidação e medir acesso real."
      ],
      "modelAnswer": "Use vector para iteração densa e map ou unordered_map para lookup conforme ordem e garantias. Não mantenha ponteiros de elementos através de realocações. Compare tempo e memória com distribuição real de ids."
    }
  ],
  "summary": [
    "Ler vector, tamanho, capacidade e efeitos de realocação.",
    "Distinguir map ordenado de unordered_map baseado em hashing.",
    "Usar intervalo [begin,end) e evitar iteradores invalidados.",
    "Não acesse índices reservados mas não existentes.",
    "end não é elemento válido.",
    "find evita criar chave ausente."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "O que significa Container neste contexto?",
      "back": "Tipo que organiza e possui uma coleção de elementos.",
      "concepts": [
        "cpp-stl-containers-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "O que significa Contiguous storage neste contexto?",
      "back": "Elementos ocupam região consecutiva de armazenamento no caso de vector de int.",
      "concepts": [
        "cpp-stl-containers-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "O que significa Capacity neste contexto?",
      "back": "Número de elementos que vector pode acomodar antes de precisar crescer.",
      "concepts": [
        "cpp-stl-containers-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "O que significa Reallocation neste contexto?",
      "back": "Substituição do armazenamento para acomodar crescimento ou outras operações.",
      "concepts": [
        "cpp-stl-containers-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "O que significa Iterator neste contexto?",
      "back": "Objeto que representa posição e permite percorrer um intervalo conforme seu contrato.",
      "concepts": [
        "cpp-stl-containers-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "O que significa Half-open range neste contexto?",
      "back": "Intervalo que inclui início e exclui fim, como [begin,end).",
      "concepts": [
        "cpp-stl-containers-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "O que significa Hash table neste contexto?",
      "back": "Estrutura associativa que usa função de hash e tratamento de colisões.",
      "concepts": [
        "cpp-stl-containers-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "O que significa Amortized complexity neste contexto?",
      "back": "Custo médio por operação ao analisar uma sequência de operações, não garantia individual.",
      "concepts": [
        "cpp-stl-containers-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cpp-stl-containers-term-1",
      "term": "Container",
      "definition": "Tipo que organiza e possui uma coleção de elementos.",
      "usage": "Choose a container based on access patterns."
    },
    {
      "id": "cpp-stl-containers-term-2",
      "term": "Contiguous storage",
      "definition": "Elementos ocupam região consecutiva de armazenamento no caso de vector de int.",
      "usage": "Contiguous storage improves sequential locality."
    },
    {
      "id": "cpp-stl-containers-term-3",
      "term": "Capacity",
      "definition": "Número de elementos que vector pode acomodar antes de precisar crescer.",
      "usage": "Reserve capacity for the expected count."
    },
    {
      "id": "cpp-stl-containers-term-4",
      "term": "Reallocation",
      "definition": "Substituição do armazenamento para acomodar crescimento ou outras operações.",
      "usage": "Reallocation invalidates old iterators."
    },
    {
      "id": "cpp-stl-containers-term-5",
      "term": "Iterator",
      "definition": "Objeto que representa posição e permite percorrer um intervalo conforme seu contrato.",
      "usage": "Do not use an invalidated iterator."
    },
    {
      "id": "cpp-stl-containers-term-6",
      "term": "Half-open range",
      "definition": "Intervalo que inclui início e exclui fim, como [begin,end).",
      "usage": "Sort the half-open range."
    },
    {
      "id": "cpp-stl-containers-term-7",
      "term": "Hash table",
      "definition": "Estrutura associativa que usa função de hash e tratamento de colisões.",
      "usage": "The hash table provides average constant lookup."
    },
    {
      "id": "cpp-stl-containers-term-8",
      "term": "Amortized complexity",
      "definition": "Custo médio por operação ao analisar uma sequência de operações, não garantia individual.",
      "usage": "Vector push_back has amortized constant complexity."
    }
  ],
  "references": [
    {
      "title": "std::vector",
      "url": "https://en.cppreference.com/w/cpp/container/vector",
      "source": "cppreference"
    },
    {
      "title": "std::map",
      "url": "https://en.cppreference.com/w/cpp/container/map",
      "source": "cppreference"
    },
    {
      "title": "std::unordered_map",
      "url": "https://en.cppreference.com/w/cpp/container/unordered_map",
      "source": "cppreference"
    },
    {
      "title": "std::sort",
      "url": "https://en.cppreference.com/w/cpp/algorithm/sort",
      "source": "cppreference"
    },
    {
      "title": "vector::reserve",
      "url": "https://en.cppreference.com/w/cpp/container/vector/reserve",
      "source": "cppreference"
    },
    {
      "title": "TArray",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/array-containers-in-unreal-engine?application_version=5.8",
      "source": "Epic"
    }
  ]
};
