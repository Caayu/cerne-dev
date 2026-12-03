import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cerne-intro-scope",
  "areaId": "cpp-foundations",
  "title": "Escopo, nomes e biblioteca padrão",
  "subtitle": "Reconhecer onde um nome existe, como qualificá-lo e como evitar conflitos. Exemplos pequenos, rastreamento guiado e prática verificável.",
  "tier": "fundamental",
  "layers": [
    "fundamentos",
    "cpp-padrao",
    "unreal"
  ],
  "duration": 45,
  "objectives": [
    "Identificar região onde um nome declarado pode ser utilizado.",
    "Interpretar nome qualificado com :: e evitar conflitos.",
    "Identificar por que headers disponibilizam nomes de std.",
    "Explicar a aplicação e seus limites na Unreal Engine."
  ],
  "prerequisites": [
    {
      "lessonId": "cerne-intro-functions",
      "text": "Ter praticado a aula anterior ou pré-requisito indicado na trilha."
    }
  ],
  "concepts": [
    "cerne-intro-scope-c1",
    "cerne-intro-scope-c2",
    "cerne-intro-scope-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "O problema de engenharia",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Dois sistemas chamam uma função de update. Um cuida do inventário e outro do combate. Sem separar os nomes, uma chamada pode ficar ambígua ou o programa nem compilar. Precisamos distinguir onde um nome é visível de quanto tempo seu objeto vive."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Objetivo",
          "text": "Reconhecer onde um nome existe, como qualificá-lo e como evitar conflitos."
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
          "text": "Escopo é a região na qual um nome pode ser encontrado. Um bloco delimitado por chaves introduz escopo; uma variável local declarada dentro dele não está disponível pelo mesmo nome fora dele. Escopo e lifetime são conceitos distintos: aqui não faremos suposições sobre a memória física."
        },
        {
          "type": "table",
          "head": [
            "Termo (inglês)",
            "Significado nesta aula"
          ],
          "rows": [
            [
              "Block scope",
              "Região de visibilidade de nomes delimitada por um bloco de código."
            ],
            [
              "Local variable",
              "Variável declarada no escopo de uma função ou bloco."
            ],
            [
              "Shadowing",
              "Um nome interno oculta outro nome encontrado em um escopo externo."
            ],
            [
              "Namespace",
              "Agrupamento nomeado que organiza declarações e evita conflitos."
            ],
            [
              "Qualified name",
              "Nome indicado junto de seu escopo, como combat::damage."
            ],
            [
              "Scope resolution",
              "Operador :: usado para qualificar nomes por escopo."
            ],
            [
              "Standard library",
              "Conjunto de componentes especificados pela linguagem, acessíveis por headers apropriados."
            ],
            [
              "Name lookup",
              "Processo de encontrar declarações correspondentes a um nome no código."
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
          "text": "Um namespace agrupa declarações. namespace combat { int damage(){return 10;} } define um agrupamento chamado combat. combat::damage() solicita a função nesse namespace. std é o namespace da biblioteca padrão; #include <iostream> disponibiliza as declarações necessárias para std::cout."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Rastreamento de estados do caso apresentado em Escopo, nomes e biblioteca padrão.",
          "simplified": "Diagrama de estados selecionados para estudo; não representa todo o código de máquina nem a execução interna de um compilador.",
          "wide": true
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Escopo interno",
          "code": "#include <iostream>\n\nint main() {\n    int hp{100};\n    { int bonus{5}; std::cout << hp+bonus << \"\\n\"; }\n    std::cout << hp << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 6,
              "text": "O escopo interno não altera hp."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada do exemplo",
          "code": "105\n100"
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
          "labId": "cerne-intro-scope-trace"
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
          "text": "Uma variável de um bloco interno pode ocultar outra de mesmo nome (shadowing). Evite repetir nomes quando isso prejudica clareza. using namespace std; introduz nomes na busca e pode gerar conflitos, especialmente em headers compartilhados. Prefira nomes qualificados enquanto aprende. Não presuma que todos os headers declarem todos os nomes da biblioteca."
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
          "title": "Dois sistemas",
          "code": "#include <iostream>\n\nnamespace combat { int points() { return 10; } }\nnamespace quest { int points() { return 30; } }\n\nint main() {\n    std::cout << combat::points() << \"\\n\";\n    std::cout << quest::points() << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 8,
              "text": "O namespace desambigua os nomes."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "10\n30"
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Nome ocultado",
          "code": "#include <iostream>\n\nint main() {\n    int hp{100};\n    { int hp{20}; std::cout << hp << \"\\n\"; }\n    std::cout << hp << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 6,
              "text": "São duas variáveis distintas."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "20\n100"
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
          "text": "No Blueprint, compare variáveis locais de uma função com variáveis da classe. Uma variável local é usada dentro da função; variáveis da classe representam dados de seus objetos. A analogia ajuda na leitura, mas regras de namespace C++ não são as mesmas que categorias visuais do Blueprint."
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "Nome não encontrado",
      "symptom": "Variável desconhecida fora do bloco.",
      "cause": "Declaração local.",
      "fix": "Use o valor dentro do escopo ou retorne-o."
    },
    {
      "title": "Estado inesperado",
      "symptom": "hp externo não muda.",
      "cause": "Shadowing.",
      "fix": "Remova a nova declaração."
    },
    {
      "title": "Ambiguidade",
      "symptom": "Há duas declarações candidatas.",
      "cause": "Busca não qualificada.",
      "fix": "Use namespace explícito."
    },
    {
      "title": "Nome std ausente",
      "symptom": "cout não declarado.",
      "cause": "Header ou qualificação ausentes.",
      "fix": "Inclua iostream e use std::cout."
    }
  ],
  "comprehension": [
    {
      "id": "q1",
      "concepts": [
        "cerne-intro-scope-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "O que o escopo descreve?",
      "explanation": "Escopo é visibilidade de nomes.",
      "options": [
        {
          "text": "Onde um nome pode ser encontrado",
          "correct": true,
          "why": "Escopo é visibilidade de nomes."
        },
        {
          "text": "Quanto de VRAM usa",
          "why": "Esta alternativa não corresponde à regra demonstrada. Escopo é visibilidade de nomes."
        },
        {
          "text": "Qual FPS terá",
          "why": "Esta alternativa não corresponde à regra demonstrada. Escopo é visibilidade de nomes."
        }
      ]
    },
    {
      "id": "q2",
      "concepts": [
        "cerne-intro-scope-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Qual operador qualifica nome de namespace?",
      "explanation": ":: identifica o escopo do nome.",
      "options": [
        {
          "text": ".",
          "why": "Esta alternativa não corresponde à regra demonstrada. :: identifica o escopo do nome."
        },
        {
          "text": "->",
          "why": "Esta alternativa não corresponde à regra demonstrada. :: identifica o escopo do nome."
        },
        {
          "text": "::",
          "correct": true,
          "why": ":: identifica o escopo do nome."
        }
      ]
    },
    {
      "id": "q3",
      "concepts": [
        "cerne-intro-scope-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Qual namespace contém cout?",
      "explanation": "cout pertence à biblioteca padrão em std.",
      "options": [
        {
          "text": "combat",
          "why": "Esta alternativa não corresponde à regra demonstrada. cout pertence à biblioteca padrão em std."
        },
        {
          "text": "std",
          "correct": true,
          "why": "cout pertence à biblioteca padrão em std."
        },
        {
          "text": "main",
          "why": "Esta alternativa não corresponde à regra demonstrada. cout pertence à biblioteca padrão em std."
        }
      ]
    },
    {
      "id": "q4",
      "concepts": [
        "cerne-intro-scope-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "O que ocorre ao declarar hp dentro de um bloco com hp externo?",
      "explanation": "A busca encontra a declaração interna.",
      "options": [
        {
          "text": "O nome interno pode ocultar o externo",
          "correct": true,
          "why": "A busca encontra a declaração interna."
        },
        {
          "text": "Os objetos se fundem",
          "why": "Esta alternativa não corresponde à regra demonstrada. A busca encontra a declaração interna."
        },
        {
          "text": "O externo é destruído imediatamente",
          "why": "Esta alternativa não corresponde à regra demonstrada. A busca encontra a declaração interna."
        }
      ]
    },
    {
      "id": "q5",
      "concepts": [
        "cerne-intro-scope-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Qual prática evita introduzir todos os nomes de std?",
      "explanation": "Qualificação é explícita.",
      "options": [
        {
          "text": "using namespace std em todo header",
          "why": "Esta alternativa não corresponde à regra demonstrada. Qualificação é explícita."
        },
        {
          "text": "Eliminar #include",
          "why": "Esta alternativa não corresponde à regra demonstrada. Qualificação é explícita."
        },
        {
          "text": "Usar std::cout",
          "correct": true,
          "why": "Qualificação é explícita."
        }
      ]
    },
    {
      "id": "q6",
      "concepts": [
        "cerne-intro-scope-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Qual nome está disponível fora de um bloco local?",
      "explanation": "O nome local deixa de ser encontrado fora do seu bloco.",
      "options": [
        {
          "text": "Nenhum nome",
          "why": "Esta alternativa não corresponde à regra demonstrada. O nome local deixa de ser encontrado fora do seu bloco."
        },
        {
          "text": "O declarado no escopo externo",
          "correct": true,
          "why": "O nome local deixa de ser encontrado fora do seu bloco."
        },
        {
          "text": "Toda variável local",
          "why": "Esta alternativa não corresponde à regra demonstrada. O nome local deixa de ser encontrado fora do seu bloco."
        }
      ]
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Escolher namespace",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cerne-intro-scope-c1",
        "cerne-intro-scope-c3"
      ],
      "prompt": "Imprima 30 usando a função points de quest, sem alterar as funções.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '30\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nnamespace combat { int points() { return 10; } }\nnamespace quest { int points() { return 30; } }\n\nint main() {\n    // Existem duas funções chamadas points. O nome qualificado escolhe qual delas\n    // é chamada: confira se é a do assunto pedido.\n    std::cout << combat::points() << \"\\n\";\n    return 0;\n}",
      "expectedStdout": "30\n",
      "hints": [
        "Leia o prefixo antes de ::.",
        "Use quest::points()."
      ],
      "solution": {
        "code": "#include <iostream>\n\n// Cada namespace é uma região de nomes: por isso as duas funções points\n// convivem sem conflito.\nnamespace combat { int points() { return 10; } }\n// Esta é a definição que o enunciado pede.\nnamespace quest { int points() { return 30; } }\n\nint main() {\n    // O operador :: diz em qual região procurar points. quest:: seleciona a função\n    // que devolve 30; nenhuma definição precisou mudar.\n    std::cout << quest::points() << \"\\n\";\n    return 0;\n}",
        "explanation": "A qualificação seleciona a declaração correta mesmo quando existem funções com o mesmo nome em namespaces diferentes."
      }
    },
    {
      "id": "ex-2",
      "title": "Evitar ocultação",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cerne-intro-scope-c2",
        "cerne-intro-scope-c3"
      ],
      "prompt": "Altere a variável hp externa dentro do bloco; imprima 80.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '80\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nint main() {\n    int hp{100};\n    // Dentro deste bloco existe um segundo hp, diferente do de fora. O bloco\n    // deve mudar a variável externa em vez de criar outra com o mesmo nome.\n    { int hp{80}; std::cout << hp << \"\\n\"; }\n    std::cout << hp << \"\\n\";\n    return 0;\n}",
      "expectedStdout": "80\n",
      "hints": [
        "int cria uma nova variável.",
        "Retire a nova declaração e atribua ao nome existente."
      ],
      "solution": {
        "code": "#include <iostream>\n\nint main() {\n    // Variável do escopo de main; vive até o fim da função.\n    int hp{100};\n    // Sem o tipo antes do nome, isto é atribuição, não declaração: o nome hp se\n    // refere à variável externa, visível dentro do bloco. Escrever int de novo\n    // criaria uma segunda variável que ocultaria a primeira e morreria no fecha\n    // chaves.\n    { hp = 80; }\n    // A mudança permanece depois do bloco, porque foi feita na variável externa.\n    std::cout << hp << \"\\n\";\n    return 0;\n}",
        "explanation": "A atribuição sem int encontra hp do escopo externo. Declarar outra variável com mesmo nome ocultaria o objeto original em vez de atualizá-lo."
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
      "goal": "Reconhecer onde um nome existe, como qualificá-lo e como evitar conflitos.",
      "steps": [
        "Em uma função Blueprint, crie variável local Temporary.",
        "Crie variável da classe Health e use ambas na função.",
        "Abra outra função e compare quais nomes estão disponíveis. Registre a diferença."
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
      "text": "Separe funções de um pequeno RPG em namespaces combat e quest; demonstre chamadas distintas e um caso de ocultação corrigido.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice",
      "concepts": [
        "cerne-intro-scope-c1"
      ],
      "skill": "design",
      "kind": "choice",
      "prompt": "Como distinguir ui::update e combat::update?",
      "explanation": "A qualificação comunica qual subsistema está sendo chamado.",
      "options": [
        {
          "text": "Mudar só retorno",
          "why": "Esta alternativa não corresponde à regra demonstrada. A qualificação comunica qual subsistema está sendo chamado."
        },
        {
          "text": "Usar um global update",
          "why": "Esta alternativa não corresponde à regra demonstrada. A qualificação comunica qual subsistema está sendo chamado."
        },
        {
          "text": "Qualificar cada chamada com namespace",
          "correct": true,
          "why": "A qualificação comunica qual subsistema está sendo chamado."
        }
      ]
    },
    {
      "id": "m-predict-1",
      "concepts": [
        "cerne-intro-scope-c1"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Qual valor externo se int x=7; {int x=2;} e imprimimos x depois?",
      "explanation": "O resultado esperado é 7. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "7"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-2",
      "concepts": [
        "cerne-intro-scope-c2"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Qual valor se int x=7; {x=2;} e imprimimos x depois?",
      "explanation": "O resultado esperado é 2. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "2"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-3",
      "concepts": [
        "cerne-intro-scope-c3"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Qual valor de namespace a {int f(){return 9;}} ao chamar a::f()?",
      "explanation": "O resultado esperado é 9. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "9"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-order",
      "concepts": [
        "cerne-intro-scope-c2"
      ],
      "skill": "explain",
      "kind": "order",
      "prompt": "Organize os passos para aplicar o mecanismo de Escopo, nomes e biblioteca padrão no caso estudado.",
      "explanation": "A sequência respeita as dependências entre as operações: Identificar o local de declaração → Verificar o escopo da chamada → Qualificar o nome quando necessário.",
      "items": [
        "Identificar o local de declaração",
        "Verificar o escopo da chamada",
        "Qualificar o nome quando necessário"
      ]
    },
    {
      "id": "m-lines",
      "concepts": [
        "cerne-intro-scope-c3"
      ],
      "skill": "debug",
      "kind": "lines",
      "prompt": "O objetivo é alterar a variável externa hp para 20, não criar uma variável nova. Marque a linha que precisa ser corrigida.",
      "explanation": "A linha indicada é responsável pelo problema. A nova declaração oculta hp em vez de atualizar a variável externa.",
      "code": {
        "context": "cpp-standard",
        "title": "Trecho para revisão (não execute se inválido)",
        "code": "int hp{100};\n{ int hp{20}; }\nstd::cout << hp;"
      },
      "correctLines": [
        2
      ]
    },
    {
      "id": "m-multi",
      "concepts": [
        "cerne-intro-scope-c1"
      ],
      "skill": "review",
      "kind": "multi",
      "prompt": "Selecione todas as afirmações tecnicamente corretas sobre Escopo, nomes e biblioteca padrão.",
      "explanation": "Corretas: std é um namespace. Um bloco interno pode ocultar nomes externos. As demais não são garantidas pela linguagem ou pelo modelo.",
      "options": [
        {
          "text": "std é um namespace.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "Escopo é sinônimo de endereço de memória.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        },
        {
          "text": "Um bloco interno pode ocultar nomes externos.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "using namespace std deve estar em todo header.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        }
      ]
    },
    {
      "id": "m-open",
      "concepts": [
        "cerne-intro-scope-c3"
      ],
      "skill": "investigate",
      "kind": "open",
      "prompt": "Dois subsistemas possuem função score. Proponha uma organização que permita chamar ambas sem ambiguidade.",
      "explanation": "Compare a solução com cada critério da rubrica; a intenção é defender a decisão, não memorizar uma frase.",
      "rubric": [
        "Separar em namespaces nomeados.",
        "Qualificar chamadas com ::.",
        "Explicar por que nomes genéricos podem conflitar."
      ],
      "modelAnswer": "Defina quest::score e combat::score; cada chamador seleciona explicitamente o namespace. Evite diretivas using abrangentes em headers."
    }
  ],
  "summary": [
    "Identificar região onde um nome declarado pode ser utilizado.",
    "Interpretar nome qualificado com :: e evitar conflitos.",
    "Identificar por que headers disponibilizam nomes de std.",
    "O escopo interno não altera hp.",
    "O namespace desambigua os nomes.",
    "São duas variáveis distintas."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "O que significa Block scope neste contexto?",
      "back": "Região de visibilidade de nomes delimitada por um bloco de código.",
      "concepts": [
        "cerne-intro-scope-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "O que significa Local variable neste contexto?",
      "back": "Variável declarada no escopo de uma função ou bloco.",
      "concepts": [
        "cerne-intro-scope-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "O que significa Shadowing neste contexto?",
      "back": "Um nome interno oculta outro nome encontrado em um escopo externo.",
      "concepts": [
        "cerne-intro-scope-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "O que significa Namespace neste contexto?",
      "back": "Agrupamento nomeado que organiza declarações e evita conflitos.",
      "concepts": [
        "cerne-intro-scope-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "O que significa Qualified name neste contexto?",
      "back": "Nome indicado junto de seu escopo, como combat::damage.",
      "concepts": [
        "cerne-intro-scope-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "O que significa Scope resolution neste contexto?",
      "back": "Operador :: usado para qualificar nomes por escopo.",
      "concepts": [
        "cerne-intro-scope-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "O que significa Standard library neste contexto?",
      "back": "Conjunto de componentes especificados pela linguagem, acessíveis por headers apropriados.",
      "concepts": [
        "cerne-intro-scope-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "O que significa Name lookup neste contexto?",
      "back": "Processo de encontrar declarações correspondentes a um nome no código.",
      "concepts": [
        "cerne-intro-scope-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cerne-intro-scope-term-1",
      "term": "Block scope",
      "definition": "Região de visibilidade de nomes delimitada por um bloco de código.",
      "usage": "The local name has block scope."
    },
    {
      "id": "cerne-intro-scope-term-2",
      "term": "Local variable",
      "definition": "Variável declarada no escopo de uma função ou bloco.",
      "usage": "Use a local variable for the intermediate result."
    },
    {
      "id": "cerne-intro-scope-term-3",
      "term": "Shadowing",
      "definition": "Um nome interno oculta outro nome encontrado em um escopo externo.",
      "usage": "Avoid shadowing the health variable."
    },
    {
      "id": "cerne-intro-scope-term-4",
      "term": "Namespace",
      "definition": "Agrupamento nomeado que organiza declarações e evita conflitos.",
      "usage": "Place the utility in a namespace."
    },
    {
      "id": "cerne-intro-scope-term-5",
      "term": "Qualified name",
      "definition": "Nome indicado junto de seu escopo, como combat::damage.",
      "usage": "Use a qualified name to disambiguate."
    },
    {
      "id": "cerne-intro-scope-term-6",
      "term": "Scope resolution",
      "definition": "Operador :: usado para qualificar nomes por escopo.",
      "usage": "The scope resolution operator selects the namespace."
    },
    {
      "id": "cerne-intro-scope-term-7",
      "term": "Standard library",
      "definition": "Conjunto de componentes especificados pela linguagem, acessíveis por headers apropriados.",
      "usage": "Use the standard library for common tasks."
    },
    {
      "id": "cerne-intro-scope-term-8",
      "term": "Name lookup",
      "definition": "Processo de encontrar declarações correspondentes a um nome no código.",
      "usage": "Name lookup finds the inner declaration."
    }
  ],
  "references": [
    {
      "title": "Scope",
      "url": "https://en.cppreference.com/w/cpp/language/scope",
      "source": "cppreference"
    },
    {
      "title": "Namespaces",
      "url": "https://en.cppreference.com/w/cpp/language/namespace",
      "source": "cppreference"
    },
    {
      "title": "Qualified name lookup",
      "url": "https://en.cppreference.com/w/cpp/language/qualified_lookup",
      "source": "cppreference"
    },
    {
      "title": "iostream",
      "url": "https://en.cppreference.com/w/cpp/header/iostream",
      "source": "cppreference"
    },
    {
      "title": "Blueprint Best Practices",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/blueprint-best-practices-in-unreal-engine?application_version=5.8",
      "source": "Epic"
    }
  ]
};
