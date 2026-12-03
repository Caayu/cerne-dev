import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cpp-copy-move",
  "areaId": "cpp-foundations",
  "title": "Copy e move semantics",
  "subtitle": "Distinguir cópia independente, movimento e estado válido após move. Exemplos pequenos, rastreamento guiado e prática verificável.",
  "tier": "intermediario",
  "layers": [
    "fundamentos",
    "cpp-padrao",
    "custos",
    "tradeoffs"
  ],
  "duration": 75,
  "objectives": [
    "Prever independência de cópia de objetos com membros de valor.",
    "Entender std::move como conversão que permite selecionar operações de movimento.",
    "Escolher composição que mantenha ownership e operações especiais corretas.",
    "Explicar a aplicação e seus limites na Unreal Engine."
  ],
  "prerequisites": [
    {
      "lessonId": "cpp-raii-ownership",
      "text": "Ter praticado a aula anterior ou pré-requisito indicado na trilha."
    }
  ],
  "concepts": [
    "cpp-copy-move-c1",
    "cpp-copy-move-c2",
    "cpp-copy-move-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "O problema de engenharia",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Ao duplicar um inventário, você pode querer uma cópia independente ou transferir a propriedade de seus dados para outro objeto. Copiar um grande buffer pode custar trabalho; transferir seus recursos pode evitar esse custo. Mas std::move não é uma função que transfere bytes por si só."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Objetivo",
          "text": "Distinguir cópia independente, movimento e estado válido após move."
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
          "text": "Um construtor de cópia cria novo objeto a partir de outro; a semântica depende do tipo. Com std::vector de valores, copiar cria uma sequência independente. Alterar um elemento da cópia não altera o original. Um construtor de movimento pode adquirir recursos do objeto de origem em vez de copiá-los, se o tipo foi projetado para isso. Nos exemplos, #include <vector> disponibiliza std::vector<int>, uma sequência de inteiros com tamanho variável. <int> informa o tipo de elemento; as chaves {10,20} inicializam dois elementos e [0] acessa o primeiro. Não precisamos implementar nem conhecer toda a biblioteca de containers nesta aula."
        },
        {
          "type": "table",
          "head": [
            "Termo (inglês)",
            "Significado nesta aula"
          ],
          "rows": [
            [
              "Copy construction",
              "Criação de um objeto a partir de outro por operação de cópia."
            ],
            [
              "Move construction",
              "Criação a partir de origem elegível para transferência ou movimento de recursos."
            ],
            [
              "Move assignment",
              "Atribuição que seleciona uma operação de movimento quando disponível."
            ],
            [
              "Xvalue",
              "Categoria de expressão que permite tratar objeto como origem de recursos reutilizáveis."
            ],
            [
              "Moved-from state",
              "Estado de um objeto após operação de movimento, sujeito ao contrato do tipo."
            ],
            [
              "Copy elision",
              "Construção direta que pode ou deve evitar objetos intermediários em contextos previstos."
            ],
            [
              "Special member function",
              "Operação especial como construtor, destrutor ou atribuição de cópia/movimento."
            ],
            [
              "Value semantics",
              "Semântica em que valores copiados são independentes quando o tipo assim define."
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
          "text": "std::move(x) converte a expressão para uma categoria que permite selecionar operações de movimento (o termo técnico é xvalue). Não executa transferência sozinho. Após mover um objeto da biblioteca padrão, em geral ele fica válido mas com estado não especificado, salvo garantias particulares. É possível atribuir um novo valor ou usar operações cujas pré-condições estejam satisfeitas; não presuma que ficou vazio."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Rastreamento de estados do caso apresentado em Copy e move semantics.",
          "simplified": "Diagrama de estados selecionados para estudo; não representa todo o código de máquina nem a execução interna de um compilador.",
          "wide": true
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Cópia de vector",
          "code": "#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<int> a{10,20};\n    std::vector<int> b=a;\n    b[0]=99;\n    std::cout<<a[0]<<\" \"<<b[0]<<\"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 8,
              "text": "A independência é garantida pelo tipo vector de inteiros."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada do exemplo",
          "code": "10 99"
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
          "labId": "cpp-copy-move-trace"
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
          "text": "Regra de três: se um tipo gerencia recurso manualmente e precisa de destrutor, pode precisar de cópia e atribuição de cópia próprias. Regra de cinco acrescenta operações de movimento. Regra de zero favorece composição de tipos já corretos. Nem todo movimento é barato; a complexidade depende do tipo, allocator e operação. Não use std::move indiscriminadamente em return de uma variável local: pode impedir otimizações de elisão."
        }
      ]
    },
    {
      "id": "operations",
      "title": "As cinco operações e uma alternativa mais segura",
      "kind": "deep",
      "blocks": [
        {
          "type": "p",
          "text": "Regra de cinco: quando um tipo possui recurso manual e precisa de comportamento especial, revise destrutor, construtor de cópia, atribuição de cópia, construtor de movimento e atribuição de movimento. `T(const T&)` constrói novo T por cópia; `T& operator=(const T&)` altera T existente. `T(T&&)` constrói a partir de origem elegível; `T& operator=(T&&)` altera destino existente. O `&&` em um tipo de parâmetro é referência rvalue; a aula de categorias explica por que a expressão nomeada do parâmetro é lvalue."
        },
        {
          "type": "p",
          "text": "A regra de zero evita escrever essas funções quando os membros já implementam semântica correta. Um `struct Inventory{std::vector<int> items;};` normalmente usa cópia e movimento gerados de acordo com membros. Um tipo de posse exclusiva pode explicitamente apagar cópia e definir movimento. Não implemente destrutor só para imprimir logs em tipo de produção: declarar destrutor pode afetar geração implícita das operações de movimento."
        },
        {
          "type": "p",
          "text": "Um movimento manual precisa deixar origem em estado válido segundo seu contrato e tratar atribuição sobre destino já ocupado, inclusive autoatribuição quando relevante. Para ver custo, instrumente construtores em tipo de diagnóstico e compare contadores; otimizações e copy elision mudam eventos. Não deduza custo em bytes do número de `std::move`."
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
          "title": "Transferir conteúdo",
          "code": "#include <iostream>\n#include <vector>\n#include <utility>\n\nint main() {\n    std::vector<int> a{7,8};\n    std::vector<int> b=std::move(a);\n    std::cout<<b[0]<<\" \"<<b[1]<<\"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 8,
              "text": "Observe destino; não dependa do estado não especificado da origem."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "7 8"
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Reutilizar origem",
          "code": "#include <iostream>\n#include <vector>\n#include <utility>\n\nint main() {\n    std::vector<int> a{7};\n    std::vector<int> b=std::move(a);\n    a={9};\n    std::cout<<a[0]<<\" \"<<b[0]<<\"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 9,
              "text": "A origem válida pode receber novo valor."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "9 7"
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Regra de zero em inventário",
          "code": "#include <iostream>\n#include <vector>\n#include <utility>\nstruct Inventory {\n    std::vector<int> items;\n};\nint main() {\n    Inventory a{{2,4}};\n    Inventory b=a;\n    b.items[0]=9;\n    Inventory c=std::move(b);\n    std::cout<<a.items[0]<<\" \"<<c.items[0]<<\"\\n\";\n}\n"
        },
        {
          "type": "p",
          "text": "Saída 2 9. O vector gerencia sua memória; cópia de a é independente, movimento de b não exige implementar cinco operações manualmente. Não consulte conteúdo antigo de b sem restabelecer contrato."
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
          "text": "Em C++ da Unreal, containers e tipos próprios possuem operações de cópia e movimento; MoveTemp é uma ferramenta da engine com contrato próprio, não deve ser tratada como sinônimo universal de transferência. Leia a implementação e documentação da versão antes de substituir std::move em código padrão."
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "Cópia acidental",
      "symptom": "Buffer duplicado desnecessariamente.",
      "cause": "Operação por valor quando se queria transferir.",
      "fix": "Expresse a intenção e meça."
    },
    {
      "title": "Uso pós-move errado",
      "symptom": "Índice não tem validade comprovada.",
      "cause": "Presumiu conteúdo da origem.",
      "fix": "Reatribua ou confira pré-condições."
    },
    {
      "title": "Alias confundido com cópia",
      "symptom": "Original mudou.",
      "cause": "Usou referência.",
      "fix": "Crie valor independente."
    },
    {
      "title": "Destructor e cópia inconsistentes",
      "symptom": "Dupla liberação.",
      "cause": "Ownership manual sem operações corretas.",
      "fix": "Componha tipos RAII."
    }
  ],
  "comprehension": [
    {
      "id": "q1",
      "concepts": [
        "cpp-copy-move-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "O que std::move faz por si só?",
      "explanation": "A operação selecionada é que implementa movimento.",
      "options": [
        {
          "text": "Converte a expressão para permitir seleção de movimento",
          "correct": true,
          "why": "A operação selecionada é que implementa movimento."
        },
        {
          "text": "Transfere obrigatoriamente todos os bytes",
          "why": "Esta alternativa não corresponde à regra demonstrada. A operação selecionada é que implementa movimento."
        },
        {
          "text": "Destrói origem",
          "why": "Esta alternativa não corresponde à regra demonstrada. A operação selecionada é que implementa movimento."
        }
      ]
    },
    {
      "id": "q2",
      "concepts": [
        "cpp-copy-move-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Copiar vector<int> cria sequência independente?",
      "explanation": "O vector possui seus próprios elementos.",
      "options": [
        {
          "text": "Não sempre compartilha elementos",
          "why": "Esta alternativa não corresponde à regra demonstrada. O vector possui seus próprios elementos."
        },
        {
          "text": "Só se vazio",
          "why": "Esta alternativa não corresponde à regra demonstrada. O vector possui seus próprios elementos."
        },
        {
          "text": "Sim",
          "correct": true,
          "why": "O vector possui seus próprios elementos."
        }
      ]
    },
    {
      "id": "q3",
      "concepts": [
        "cpp-copy-move-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Pode presumir origem vazia após mover todo tipo padrão?",
      "explanation": "Estado pós-move depende do contrato.",
      "options": [
        {
          "text": "Somente em Debug",
          "why": "Esta alternativa não corresponde à regra demonstrada. Estado pós-move depende do contrato."
        },
        {
          "text": "Não",
          "correct": true,
          "why": "Estado pós-move depende do contrato."
        },
        {
          "text": "Sim",
          "why": "Esta alternativa não corresponde à regra demonstrada. Estado pós-move depende do contrato."
        }
      ]
    },
    {
      "id": "q4",
      "concepts": [
        "cpp-copy-move-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Qual regra favorece composição de tipos gerenciadores?",
      "explanation": "Composição evita escrever operações especiais desnecessárias.",
      "options": [
        {
          "text": "Regra de zero",
          "correct": true,
          "why": "Composição evita escrever operações especiais desnecessárias."
        },
        {
          "text": "Regra de uma cópia",
          "why": "Esta alternativa não corresponde à regra demonstrada. Composição evita escrever operações especiais desnecessárias."
        },
        {
          "text": "Regra de alocar por frame",
          "why": "Esta alternativa não corresponde à regra demonstrada. Composição evita escrever operações especiais desnecessárias."
        }
      ]
    },
    {
      "id": "q5",
      "concepts": [
        "cpp-copy-move-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Todo move é necessariamente O(1)?",
      "explanation": "Complexidade depende do tipo e operação.",
      "options": [
        {
          "text": "Sim",
          "why": "Esta alternativa não corresponde à regra demonstrada. Complexidade depende do tipo e operação."
        },
        {
          "text": "Só para arrays",
          "why": "Esta alternativa não corresponde à regra demonstrada. Complexidade depende do tipo e operação."
        },
        {
          "text": "Não",
          "correct": true,
          "why": "Complexidade depende do tipo e operação."
        }
      ]
    },
    {
      "id": "q6",
      "concepts": [
        "cpp-copy-move-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Por que evitar std::move em todo return de local?",
      "explanation": "A conversão pode atrapalhar construção direta do retorno.",
      "options": [
        {
          "text": "Impede compilação C++20",
          "why": "Esta alternativa não corresponde à regra demonstrada. A conversão pode atrapalhar construção direta do retorno."
        },
        {
          "text": "Pode impedir elisão aplicável",
          "correct": true,
          "why": "A conversão pode atrapalhar construção direta do retorno."
        },
        {
          "text": "Sempre provoca vazamento",
          "why": "Esta alternativa não corresponde à regra demonstrada. A conversão pode atrapalhar construção direta do retorno."
        }
      ]
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Inventário independente",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-copy-move-c1",
        "cpp-copy-move-c3"
      ],
      "prompt": "Copie vector a para b e altere b[0] para 99; imprima 10 99.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '10 99\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<int> a{10,20};\n    // Esta declaração dá um segundo nome ao mesmo inventário. Faça b possuir os seus\n    // próprios elementos.\n    std::vector<int>& b=a; b[0]=99;\n    std::cout<<a[0]<<\" \"<<b[0]<<\"\\n\";\n    return 0;\n}",
      "expectedStdout": "10 99\n",
      "hints": [
        "Referência cria alias.",
        "Crie b por valor, sem &."
      ],
      "solution": {
        "code": "#include <iostream>\n#include <vector>\n\nint main() {\n    // O vector é dono de um buffer com os dois elementos.\n    std::vector<int> a{10,20};\n    // Inicialização por cópia: b aloca o próprio buffer e copia os valores. O custo\n    // cresce com a quantidade de elementos. A escrita em b[0] não alcança a.\n    std::vector<int> b=a; b[0]=99;\n    // Mostra que os dois estados são independentes.\n    std::cout<<a[0]<<\" \"<<b[0]<<\"\\n\";\n    // Os dois vectors liberam seus buffers automaticamente.\n    return 0;\n}",
        "explanation": "Copiar vector cria seus próprios elementos. A referência do código inicial acessa a mesma sequência, por isso modifica também a origem."
      }
    },
    {
      "id": "ex-2",
      "title": "Reutilizar origem",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cpp-copy-move-c2",
        "cpp-copy-move-c3"
      ],
      "prompt": "Transfira a para b e atribua novo valor 9 a a; imprima 9 7.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '9 7\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n#include <vector>\n#include <utility>\n\nint main() {\n    std::vector<int> a{7};\n    std::vector<int> b=std::move(a);\n    // Depois de ter o conteúdo transferido, a continua válido para receber um novo\n    // valor. Confira se é o valor pedido.\n    a={5};\n    std::cout<<a[0]<<\" \"<<b[0]<<\"\\n\";\n    return 0;\n}",
      "expectedStdout": "9 7\n",
      "hints": [
        "Não leia elemento de origem sem saber estado.",
        "Atribua a={9} antes de ler."
      ],
      "solution": {
        "code": "#include <iostream>\n#include <vector>\n#include <utility>\n\nint main() {\n    // Origem com um elemento.\n    std::vector<int> a{7};\n    // std::move apenas permite escolher o construtor de movimento; é ele que\n    // transfere o buffer para b, sem copiar os elementos.\n    std::vector<int> b=std::move(a);\n    // O estado de a após o movimento é válido, mas não deve ser presumido. Atribuir\n    // um novo conteúdo antes de ler é seguro.\n    a={9};\n    // a tem o valor novo e b conserva o 7 recebido.\n    std::cout<<a[0]<<\" \"<<b[0]<<\"\\n\";\n    // Cada vector destrói o que possui.\n    return 0;\n}",
        "explanation": "Após move, a continua válido para operações permitidas. A atribuição de nova lista estabelece tamanho e conteúdo conhecidos antes de indexar."
      }
    },
    {
      "id": "ex-copy-inventory",
      "title": "Copiar sem compartilhar estado",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-copy-move-c1",
        "cpp-copy-move-c2",
        "cpp-copy-move-c3"
      ],
      "prompt": "Leia dois valores de inventário e um novo valor. Copie a estrutura, altere apenas primeiro elemento da cópia, imprima o primeiro original e o primeiro da cópia. O editor fornece entradas por stdin; use std::cin e imprima apenas o resultado exigido.",
      "requirements": [
        "Use semântica de valor com std::vector.",
        "Não transforme a cópia em referência."
      ],
      "starter": "#include <iostream>\n#include <vector>\nstruct Inventory {\n    std::vector<int> items;\n};\nint main() {\n    int a0{},a1{},v{};\n    if(!(std::cin>>a0>>a1>>v))return 1;\n    Inventory a{{a0,a1}};\n    // A alteração feita em b não pode aparecer em a. Escolha a forma de declarar b\n    // que lhe dá um inventário próprio.\n    Inventory& b=a;\n    b.items[0]=v;\n    std::cout<<a.items[0]<<\" \"<<b.items[0]<<\"\\n\";\n}\n",
      "expectedStdout": "1 9\n",
      "testCases": [
        {
          "label": "Alteração",
          "stdin": "1 2 9\n",
          "expectedStdout": "1 9\n"
        },
        {
          "label": "Negativo",
          "stdin": "-4 2 0\n",
          "expectedStdout": "-4 0\n"
        },
        {
          "label": "Mesmo",
          "stdin": "3 1 3\n",
          "expectedStdout": "3 3\n"
        }
      ],
      "hints": [
        "Atribuição `Inventory b=a` copia os membros.",
        "`Inventory& b=a` seria outro nome para o mesmo objeto."
      ],
      "solution": {
        "code": "#include <iostream>\n#include <vector>\nstruct Inventory {\n    // O membro gerencia sozinho a memória; Inventory não precisa de operações\n    // especiais próprias (regra de zero).\n    std::vector<int> items;\n};\nint main() {\n    int a0{},a1{},v{};\n    // Lê os dois itens e o valor novo, encerrando se a entrada falhar.\n    if(!(std::cin>>a0>>a1>>v))return 1;\n    // Chaves externas inicializam o struct; internas, o vector.\n    Inventory a{{a0,a1}};\n    // A cópia gerada copia cada membro, e a do vector duplica os elementos.\n    Inventory b=a;\n    // Altera só o buffer da cópia.\n    b.items[0]=v;\n    // Original primeiro, cópia depois, para comparar.\n    std::cout<<a.items[0]<<\" \"<<b.items[0]<<\"\\n\";\n}\n",
        "explanation": "A composição permite usar as operações geradas e preservar semântica de valor. O caso de valores iguais isoladamente não detectaria aliasing; os outros casos mostram a diferença."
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
      "goal": "Distinguir cópia independente, movimento e estado válido após move.",
      "steps": [
        "Escolha um container de C++ da Unreal e leia seu contrato de cópia e movimento na documentação da versão.",
        "Em projeto descartável, copie sequência de inteiros e altere o destino.",
        "Registre os valores antes/depois; não leia uma origem movida sem estabelecer pré-condições."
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
      "text": "Projete inventário com value semantics e operação de transferência explícita; documente quais operações copiam e quais movem.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice",
      "concepts": [
        "cpp-copy-move-c1"
      ],
      "skill": "design",
      "kind": "choice",
      "prompt": "Qual interface comunica uma cópia independente do inventário?",
      "explanation": "A semântica precisa garantir independência.",
      "options": [
        {
          "text": "Retornar referência mutável e chamar de clone",
          "why": "Esta alternativa não corresponde à regra demonstrada. A semântica precisa garantir independência."
        },
        {
          "text": "Retornar endereço e assumir cópia",
          "why": "Esta alternativa não corresponde à regra demonstrada. A semântica precisa garantir independência."
        },
        {
          "text": "Retornar um valor com semântica de cópia documentada",
          "correct": true,
          "why": "A semântica precisa garantir independência."
        }
      ]
    },
    {
      "id": "m-predict-1",
      "concepts": [
        "cpp-copy-move-c1"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "a[0]=5 e b=a por cópia de vector; b[0]=7. Qual a[0]?",
      "explanation": "O resultado esperado é 5. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "5"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-2",
      "concepts": [
        "cpp-copy-move-c2"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Após mover vector com primeiro elemento 12 para b, qual b[0]?",
      "explanation": "O resultado esperado é 12. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "12"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-3",
      "concepts": [
        "cpp-copy-move-c3"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Após move, a={3}; qual a[0]?",
      "explanation": "O resultado esperado é 3. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "3"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-order",
      "concepts": [
        "cpp-copy-move-c2"
      ],
      "skill": "explain",
      "kind": "order",
      "prompt": "Organize os passos para aplicar o mecanismo de Copy e move semantics no caso estudado.",
      "explanation": "A sequência respeita as dependências entre as operações: Identificar se o chamador quer copiar ou transferir → Selecionar operação conforme o contrato do tipo → Observar o estado conhecido do destino → Reinicializar a origem antes de depender de conteúdo.",
      "items": [
        "Identificar se o chamador quer copiar ou transferir",
        "Selecionar operação conforme o contrato do tipo",
        "Observar o estado conhecido do destino",
        "Reinicializar a origem antes de depender de conteúdo"
      ]
    },
    {
      "id": "m-lines",
      "concepts": [
        "cpp-copy-move-c3"
      ],
      "skill": "debug",
      "kind": "lines",
      "prompt": "O código lê um elemento sem comprovar que o vector de origem ainda tem aquele elemento. Marque a linha que precisa ser corrigida.",
      "explanation": "A linha indicada é responsável pelo problema. A indexação depende de tamanho da origem que não foi garantido.",
      "code": {
        "context": "cpp-standard",
        "title": "Trecho para revisão (não execute se inválido)",
        "code": "std::vector<int> a{5};\nstd::vector<int> b=std::move(a);\nstd::cout<<a[0];"
      },
      "correctLines": [
        3
      ]
    },
    {
      "id": "m-multi",
      "concepts": [
        "cpp-copy-move-c1"
      ],
      "skill": "review",
      "kind": "multi",
      "prompt": "Selecione todas as afirmações tecnicamente corretas sobre Copy e move semantics.",
      "explanation": "Corretas: std::move não executa transferência sozinho. É possível atribuir novo valor a vector válido após move. As demais não são garantidas pela linguagem ou pelo modelo.",
      "options": [
        {
          "text": "std::move não executa transferência sozinho.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "Qualquer origem movida fica obrigatoriamente vazia.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        },
        {
          "text": "É possível atribuir novo valor a vector válido após move.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "Todo tipo implementa movimento de custo constante.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        }
      ]
    },
    {
      "id": "m-open",
      "concepts": [
        "cpp-copy-move-c3"
      ],
      "skill": "investigate",
      "kind": "open",
      "prompt": "Projete uma rotina que recebe dados de inventário e decide se deve copiá-los ou transferi-los. Justifique testes.",
      "explanation": "Compare a solução com cada critério da rubrica; a intenção é defender a decisão, não memorizar uma frase.",
      "rubric": [
        "Definir se a origem deve manter conteúdo.",
        "Escolher cópia ou movimento conforme contrato.",
        "Testar destino e origem apenas segundo garantias."
      ],
      "modelAnswer": "Se a origem deve permanecer intacta, copie e teste independência. Se a posse pode ser transferida, mova quando o tipo permitir e teste o destino; reatribua à origem antes de depender de seu conteúdo."
    }
  ],
  "summary": [
    "Prever independência de cópia de objetos com membros de valor.",
    "Entender std::move como conversão que permite selecionar operações de movimento.",
    "Escolher composição que mantenha ownership e operações especiais corretas.",
    "A independência é garantida pelo tipo vector de inteiros.",
    "Observe destino; não dependa do estado não especificado da origem.",
    "A origem válida pode receber novo valor."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "O que significa Copy construction neste contexto?",
      "back": "Criação de um objeto a partir de outro por operação de cópia.",
      "concepts": [
        "cpp-copy-move-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "O que significa Move construction neste contexto?",
      "back": "Criação a partir de origem elegível para transferência ou movimento de recursos.",
      "concepts": [
        "cpp-copy-move-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "O que significa Move assignment neste contexto?",
      "back": "Atribuição que seleciona uma operação de movimento quando disponível.",
      "concepts": [
        "cpp-copy-move-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "O que significa Xvalue neste contexto?",
      "back": "Categoria de expressão que permite tratar objeto como origem de recursos reutilizáveis.",
      "concepts": [
        "cpp-copy-move-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "O que significa Moved-from state neste contexto?",
      "back": "Estado de um objeto após operação de movimento, sujeito ao contrato do tipo.",
      "concepts": [
        "cpp-copy-move-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "O que significa Copy elision neste contexto?",
      "back": "Construção direta que pode ou deve evitar objetos intermediários em contextos previstos.",
      "concepts": [
        "cpp-copy-move-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "O que significa Special member function neste contexto?",
      "back": "Operação especial como construtor, destrutor ou atribuição de cópia/movimento.",
      "concepts": [
        "cpp-copy-move-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "O que significa Value semantics neste contexto?",
      "back": "Semântica em que valores copiados são independentes quando o tipo assim define.",
      "concepts": [
        "cpp-copy-move-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cpp-copy-move-term-1",
      "term": "Copy construction",
      "definition": "Criação de um objeto a partir de outro por operação de cópia.",
      "usage": "Copy construction creates a separate vector."
    },
    {
      "id": "cpp-copy-move-term-2",
      "term": "Move construction",
      "definition": "Criação a partir de origem elegível para transferência ou movimento de recursos.",
      "usage": "Move construction may transfer the buffer."
    },
    {
      "id": "cpp-copy-move-term-3",
      "term": "Move assignment",
      "definition": "Atribuição que seleciona uma operação de movimento quando disponível.",
      "usage": "Move assignment replaces the destination state."
    },
    {
      "id": "cpp-copy-move-term-4",
      "term": "Xvalue",
      "definition": "Categoria de expressão que permite tratar objeto como origem de recursos reutilizáveis.",
      "usage": "std::move produces an xvalue."
    },
    {
      "id": "cpp-copy-move-term-5",
      "term": "Moved-from state",
      "definition": "Estado de um objeto após operação de movimento, sujeito ao contrato do tipo.",
      "usage": "Do not assume an empty moved-from state."
    },
    {
      "id": "cpp-copy-move-term-6",
      "term": "Copy elision",
      "definition": "Construção direta que pode ou deve evitar objetos intermediários em contextos previstos.",
      "usage": "Copy elision can avoid an intermediate object."
    },
    {
      "id": "cpp-copy-move-term-7",
      "term": "Special member function",
      "definition": "Operação especial como construtor, destrutor ou atribuição de cópia/movimento.",
      "usage": "Let the compiler generate special member functions when appropriate."
    },
    {
      "id": "cpp-copy-move-term-8",
      "term": "Value semantics",
      "definition": "Semântica em que valores copiados são independentes quando o tipo assim define.",
      "usage": "The inventory uses value semantics."
    }
  ],
  "references": [
    {
      "title": "Copy constructor",
      "url": "https://en.cppreference.com/w/cpp/language/copy_constructor",
      "source": "cppreference"
    },
    {
      "title": "Move constructor",
      "url": "https://en.cppreference.com/w/cpp/language/move_constructor",
      "source": "cppreference"
    },
    {
      "title": "std::move",
      "url": "https://en.cppreference.com/w/cpp/utility/move",
      "source": "cppreference"
    },
    {
      "title": "Copy elision",
      "url": "https://en.cppreference.com/w/cpp/language/copy_elision",
      "source": "cppreference"
    },
    {
      "title": "Rule of zero",
      "url": "https://en.cppreference.com/w/cpp/language/rule_of_three",
      "source": "cppreference"
    },
    {
      "title": "TArray",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/array-containers-in-unreal-engine?application_version=5.8",
      "source": "Epic"
    }
  ]
};
