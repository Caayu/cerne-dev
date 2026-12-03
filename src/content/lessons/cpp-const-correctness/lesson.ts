import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cpp-const-correctness",
  "areaId": "cpp-foundations",
  "title": "Const correctness",
  "subtitle": "Definir interfaces que expressem leitura e mutação e usem const de modo verificável. Exemplos pequenos, rastreamento guiado e prática verificável.",
  "tier": "intermediario",
  "layers": [
    "cpp-padrao",
    "tradeoffs",
    "qualidade"
  ],
  "duration": 75,
  "objectives": [
    "Distinguir objeto const de acesso const por referência.",
    "Ler qualificador const de função-membro e suas limitações.",
    "Escolher parâmetros e resultados que comuniquem intenção.",
    "Explicar a aplicação e seus limites na Unreal Engine."
  ],
  "prerequisites": [
    {
      "lessonId": "cpp-classes-objects",
      "text": "Ter praticado a aula anterior ou pré-requisito indicado na trilha."
    }
  ],
  "concepts": [
    "cpp-const-correctness-c1",
    "cpp-const-correctness-c2",
    "cpp-const-correctness-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "O problema de engenharia",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Um inventário é consultado pela interface e modificado pelo sistema de coleta. Se toda consulta recebe acesso mutável, qualquer função pode alterar o estado acidentalmente. const permite que parte do contrato seja verificada pelo compilador."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Objetivo",
          "text": "Definir interfaces que expressem leitura e mutação e usem const de modo verificável."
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
          "text": "const int hp=100; impede atribuir outro valor a esse objeto por acesso normal. const int& read=hp permite leitura pelo alias; se hp original não for const, pode mudar por outro caminho. const não significa congelar todos os dados do programa ou garantir thread safety."
        },
        {
          "type": "table",
          "head": [
            "Termo (inglês)",
            "Significado nesta aula"
          ],
          "rows": [
            [
              "Const object",
              "Objeto cujo tipo é const e não deve ser modificado pelas operações usuais."
            ],
            [
              "Const reference",
              "Acesso por referência que não permite mutar o alvo por esse caminho."
            ],
            [
              "Const member function",
              "Método com qualificador const aplicado ao acesso ao objeto."
            ],
            [
              "Mutation",
              "Alteração do estado de um objeto."
            ],
            [
              "Read-only access",
              "Forma de acesso que restringe mudanças por esse caminho."
            ],
            [
              "Mutable member",
              "Membro declarado mutable, que pode ser modificado em contexto const conforme regras da linguagem."
            ],
            [
              "Const correctness",
              "Prática de expressar e respeitar contratos de leitura e mutação com const."
            ],
            [
              "Const cast",
              "Conversão que pode remover qualificação const, sem tornar toda mutação válida."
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
          "text": "Em int read() const, o const depois dos parênteses qualifica a função-membro para acesso const ao objeto. Ela pode ser chamada em objeto const e não pode modificar membros não mutable por esse acesso. Um método não const não pode ser chamado normalmente em objeto const. O compilador verifica o contrato no ponto de uso."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Rastreamento de estados do caso apresentado em Const correctness.",
          "simplified": "Diagrama de estados selecionados para estudo; não representa todo o código de máquina nem a execução interna de um compilador.",
          "wide": true
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Consulta const",
          "code": "#include <iostream>\n\nstruct Stats { int hp{100}; int read() const { return hp; } };\n\nint main() {\n    const Stats hero;\n    std::cout << hero.read() << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 7,
              "text": "O qualificador depois de () permite consulta em objeto const."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada do exemplo",
          "code": "100"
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
          "labId": "cpp-const-correctness-trace"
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
          "text": "const T& evita cópia de T na chamada e proíbe alterações ao objeto por esse acesso normal. Para int pequenos, passagem por valor costuma ser clara. Um const aplicado a um ponteiro ou ao objeto apontado expressa restrições diferentes. Não use const_cast para contornar contrato; modificar objeto originalmente const dessa forma é comportamento indefinido. Const é uma ferramenta de design, não uma garantia profunda sobre todos os objetos alcançados."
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
          "title": "Alias const",
          "code": "#include <iostream>\n\nint main() {\n    int hp{100};\n    const int& view = hp;\n    hp = 80;\n    std::cout << view << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 7,
              "text": "Const no alias não congela o original."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "80"
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Consulta por referência",
          "code": "#include <iostream>\n\nstruct Stats { int hp{100}; };\nint inspect(const Stats& s) { return s.hp; }\n\nint main() {\n    Stats hero;\n    std::cout << inspect(hero) << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 8,
              "text": "A função comunica intenção de leitura."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "100"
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
          "text": "No código C++ da Unreal, identifique funções de consulta e funções que modificam estado. Uma função-membro de consulta pode receber const quando apropriado. Não confunda const C++ com BlueprintPure: ausência de pinos de execução e regras de reflexão são conceitos diferentes; confira a documentação da versão."
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "Getter inacessível",
      "symptom": "Compilador rejeita chamada em objeto const.",
      "cause": "Método sem qualificador.",
      "fix": "Marque const se realmente consulta."
    },
    {
      "title": "Mutação inesperada",
      "symptom": "Objeto muda por alias não const.",
      "cause": "Const no outro alias não congela o objeto.",
      "fix": "Revise todos os caminhos de acesso."
    },
    {
      "title": "Cópia custosa",
      "symptom": "Consulta copia objeto grande.",
      "cause": "Parâmetro por valor sem necessidade.",
      "fix": "Considere const referência."
    },
    {
      "title": "Const contornado",
      "symptom": "Contrato não confiável.",
      "cause": "Cast remove restrição sem justificativa.",
      "fix": "Corrija a interface em vez de remover const."
    }
  ],
  "comprehension": [
    {
      "id": "q1",
      "concepts": [
        "cpp-const-correctness-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Qual declaração impede atribuir diretamente novo valor a hp?",
      "explanation": "O objeto está qualificado const.",
      "options": [
        {
          "text": "const int hp=100;",
          "correct": true,
          "why": "O objeto está qualificado const."
        },
        {
          "text": "int hp=100;",
          "why": "Esta alternativa não corresponde à regra demonstrada. O objeto está qualificado const."
        },
        {
          "text": "int& hp=other;",
          "why": "Esta alternativa não corresponde à regra demonstrada. O objeto está qualificado const."
        }
      ]
    },
    {
      "id": "q2",
      "concepts": [
        "cpp-const-correctness-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Pode hp mutável mudar por outro nome quando há const int& view=hp?",
      "explanation": "A restrição vale para o acesso const.",
      "options": [
        {
          "text": "Não nunca",
          "why": "Esta alternativa não corresponde à regra demonstrada. A restrição vale para o acesso const."
        },
        {
          "text": "Só em Release",
          "why": "Esta alternativa não corresponde à regra demonstrada. A restrição vale para o acesso const."
        },
        {
          "text": "Sim",
          "correct": true,
          "why": "A restrição vale para o acesso const."
        }
      ]
    },
    {
      "id": "q3",
      "concepts": [
        "cpp-const-correctness-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Onde fica o const de método de leitura?",
      "explanation": "int read() const expressa o qualificador de método.",
      "options": [
        {
          "text": "Depois de return",
          "why": "Esta alternativa não corresponde à regra demonstrada. int read() const expressa o qualificador de método."
        },
        {
          "text": "Depois dos parênteses",
          "correct": true,
          "why": "int read() const expressa o qualificador de método."
        },
        {
          "text": "Antes do nome apenas",
          "why": "Esta alternativa não corresponde à regra demonstrada. int read() const expressa o qualificador de método."
        }
      ]
    },
    {
      "id": "q4",
      "concepts": [
        "cpp-const-correctness-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Qual parâmetro comunica leitura de Stats existente?",
      "explanation": "A referência const restringe alteração por esse caminho.",
      "options": [
        {
          "text": "const Stats& s",
          "correct": true,
          "why": "A referência const restringe alteração por esse caminho."
        },
        {
          "text": "Stats& s",
          "why": "Esta alternativa não corresponde à regra demonstrada. A referência const restringe alteração por esse caminho."
        },
        {
          "text": "Stats* s sem const",
          "why": "Esta alternativa não corresponde à regra demonstrada. A referência const restringe alteração por esse caminho."
        }
      ]
    },
    {
      "id": "q5",
      "concepts": [
        "cpp-const-correctness-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "const implica thread safety?",
      "explanation": "Sincronização e acessos compartilhados precisam de análise própria.",
      "options": [
        {
          "text": "Sim",
          "why": "Esta alternativa não corresponde à regra demonstrada. Sincronização e acessos compartilhados precisam de análise própria."
        },
        {
          "text": "Só para objetos grandes",
          "why": "Esta alternativa não corresponde à regra demonstrada. Sincronização e acessos compartilhados precisam de análise própria."
        },
        {
          "text": "Não",
          "correct": true,
          "why": "Sincronização e acessos compartilhados precisam de análise própria."
        }
      ]
    },
    {
      "id": "q6",
      "concepts": [
        "cpp-const-correctness-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Qual a melhor ação diante de um getter não const que não altera estado?",
      "explanation": "Expresse a intenção de consulta na interface.",
      "options": [
        {
          "text": "Usar const_cast",
          "why": "Esta alternativa não corresponde à regra demonstrada. Expresse a intenção de consulta na interface."
        },
        {
          "text": "Qualificar const se o contrato permite",
          "correct": true,
          "why": "Expresse a intenção de consulta na interface."
        },
        {
          "text": "Remover const do chamador automaticamente",
          "why": "Esta alternativa não corresponde à regra demonstrada. Expresse a intenção de consulta na interface."
        }
      ]
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Getter correto",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-const-correctness-c1",
        "cpp-const-correctness-c3"
      ],
      "prompt": "Faça read utilizável com Stats const; imprima 100.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '100\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\n// read apenas consulta. O que a declaração dela precisa prometer para poder ser\n// chamada em um objeto que não pode mudar?\nstruct Stats { int hp{100}; int read() { return hp; } };\n\nint main() {\n    // O enunciado fala de um Stats que não pode ser modificado. Declare-o assim.\n    Stats hero;\n    // Confira se a saída altera o valor lido sem necessidade.\n    std::cout << hero.read()-1 << \"\\n\";\n    return 0;\n}",
      "expectedStdout": "100\n",
      "hints": [
        "Observe o qualificador do método.",
        "Use int read() const."
      ],
      "solution": {
        "code": "#include <iostream>\n\n// O const depois dos parênteses declara que read não modifica o objeto; sem ele,\n// a chamada em um Stats const não compila.\nstruct Stats { int hp{100}; int read() const { return hp; } };\n\nint main() {\n    // Objeto constante: seus membros comuns não podem ser alterados.\n    const Stats hero;\n    // read devolve uma cópia do int; mostrar o valor sem contas preserva o estado.\n    std::cout << hero.read() << \"\\n\";\n    return 0;\n}",
        "explanation": "O método de consulta qualificado const aceita objetos const e comunica que não modificará seus membros comuns por esse acesso."
      }
    },
    {
      "id": "ex-2",
      "title": "Consulta sem cópia",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cpp-const-correctness-c2",
        "cpp-const-correctness-c3"
      ],
      "prompt": "Faça inspect devolver a vida de Stats por const referência; imprima 75.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '75\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nstruct Stats { int hp; };\n// Revise o parâmetro: a função só consulta e não precisa de uma cópia própria.\n// Verifique também se o valor devolvido é exatamente a vida.\nint inspect(Stats s) { return s.hp+1; }\n\nint main() {\n    Stats hero{75};\n    std::cout << inspect(hero) << \"\\n\";\n    return 0;\n}",
      "expectedStdout": "75\n",
      "hints": [
        "Leia a assinatura.",
        "Use const Stats& e retorne s.hp."
      ],
      "solution": {
        "code": "#include <iostream>\n\n// Agregado simples com um único campo.\nstruct Stats { int hp; };\n// const& evita a cópia e impede escrita por este caminho; devolve a vida sem\n// ajustes. Para um tipo tão pequeno o ganho é irrelevante, mas o contrato fica\n// explícito.\nint inspect(const Stats& s) { return s.hp; }\n\nint main() {\n    // Inicializa hp com 75.\n    Stats hero{75};\n    // A referência é válida porque hero vive durante toda a chamada.\n    std::cout << inspect(hero) << \"\\n\";\n    return 0;\n}",
        "explanation": "O contrato de consulta aceita referência const e não cria uma cópia de Stats na passagem do parâmetro. O resultado devolvido é um inteiro."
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
      "goal": "Definir interfaces que expressem leitura e mutação e usem const de modo verificável.",
      "steps": [
        "Leia uma classe C++ do projeto Unreal e classifique dois métodos como consulta ou alteração.",
        "Localize se o método de consulta tem const e identifique o tipo do retorno.",
        "Em projeto descartável, experimente uma chamada em objeto C++ const se aplicável; registre a mensagem real caso rejeitada."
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
      "text": "Projete um contrato de leitura de atributos e mutação de inventário, com dois testes de compilação e dois de resultado.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice",
      "concepts": [
        "cpp-const-correctness-c1"
      ],
      "skill": "design",
      "kind": "choice",
      "prompt": "Qual contrato permite modificar vida deliberadamente?",
      "explanation": "Referência não const comunica possibilidade de mutação.",
      "options": [
        {
          "text": "int inspect(const Stats& s)",
          "why": "Esta alternativa não corresponde à regra demonstrada. Referência não const comunica possibilidade de mutação."
        },
        {
          "text": "const Stats& como único acesso",
          "why": "Esta alternativa não corresponde à regra demonstrada. Referência não const comunica possibilidade de mutação."
        },
        {
          "text": "void hit(Stats& s)",
          "correct": true,
          "why": "Referência não const comunica possibilidade de mutação."
        }
      ]
    },
    {
      "id": "m-predict-1",
      "concepts": [
        "cpp-const-correctness-c1"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "hp=10, const int& v=hp, hp=3. Qual v?",
      "explanation": "O resultado esperado é 3. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "3"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-2",
      "concepts": [
        "cpp-const-correctness-c2"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Stats tem hp=45 e getter retorna hp. Qual retorno?",
      "explanation": "O resultado esperado é 45. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "45"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-3",
      "concepts": [
        "cpp-const-correctness-c3"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Se uma função recebe int por valor e altera de 8 para 2, qual original?",
      "explanation": "O resultado esperado é 8. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "8"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-order",
      "concepts": [
        "cpp-const-correctness-c2"
      ],
      "skill": "explain",
      "kind": "order",
      "prompt": "Organize os passos para aplicar o mecanismo de Const correctness no caso estudado.",
      "explanation": "A sequência respeita as dependências entre as operações: Separar operações de consulta das mutações → Escolher tipos e qualificadores de acesso → Compilar chamadas com objetos const → Testar resultados e alterações de estado.",
      "items": [
        "Separar operações de consulta das mutações",
        "Escolher tipos e qualificadores de acesso",
        "Compilar chamadas com objetos const",
        "Testar resultados e alterações de estado"
      ]
    },
    {
      "id": "m-lines",
      "concepts": [
        "cpp-const-correctness-c3"
      ],
      "skill": "debug",
      "kind": "lines",
      "prompt": "A consulta deve poder ser chamada em um objeto const Stats sem alterar o estado. Marque a linha que precisa ser corrigida.",
      "explanation": "A linha indicada é responsável pelo problema. O getter precisa ser const para a consulta em objeto const.",
      "code": {
        "context": "cpp-standard",
        "title": "Trecho para revisão (não execute se inválido)",
        "code": "struct Stats { int hp{100}; int read() { return hp; } };\nconst Stats hero;\n// intenção: hero.read()"
      },
      "correctLines": [
        1
      ]
    },
    {
      "id": "m-multi",
      "concepts": [
        "cpp-const-correctness-c1"
      ],
      "skill": "review",
      "kind": "multi",
      "prompt": "Selecione todas as afirmações tecnicamente corretas sobre Const correctness.",
      "explanation": "Corretas: Um const int& pode referir-se a int mutável. const não prova segurança concorrente. As demais não são garantidas pela linguagem ou pelo modelo.",
      "options": [
        {
          "text": "Um const int& pode referir-se a int mutável.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "Todo objeto alcançado a partir de método const é automaticamente const.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        },
        {
          "text": "const não prova segurança concorrente.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "const_cast torna segura qualquer escrita.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        }
      ]
    },
    {
      "id": "m-open",
      "concepts": [
        "cpp-const-correctness-c3"
      ],
      "skill": "investigate",
      "kind": "open",
      "prompt": "Projete interface de inventário com consulta de quantidade e adição de itens. Explique quais operações são const.",
      "explanation": "Compare a solução com cada critério da rubrica; a intenção é defender a decisão, não memorizar uma frase.",
      "rubric": [
        "Consulta sem mutação usa método const.",
        "Adição permanece não const.",
        "Não retornar acesso mutável sem necessidade."
      ],
      "modelAnswer": "Use int count() const e void add(int amount) com validação. A consulta funciona sobre inventário const; a adição exige objeto mutável. Teste que a consulta não muda o estado."
    }
  ],
  "summary": [
    "Distinguir objeto const de acesso const por referência.",
    "Ler qualificador const de função-membro e suas limitações.",
    "Escolher parâmetros e resultados que comuniquem intenção.",
    "O qualificador depois de () permite consulta em objeto const.",
    "Const no alias não congela o original.",
    "A função comunica intenção de leitura."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "O que significa Const object neste contexto?",
      "back": "Objeto cujo tipo é const e não deve ser modificado pelas operações usuais.",
      "concepts": [
        "cpp-const-correctness-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "O que significa Const reference neste contexto?",
      "back": "Acesso por referência que não permite mutar o alvo por esse caminho.",
      "concepts": [
        "cpp-const-correctness-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "O que significa Const member function neste contexto?",
      "back": "Método com qualificador const aplicado ao acesso ao objeto.",
      "concepts": [
        "cpp-const-correctness-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "O que significa Mutation neste contexto?",
      "back": "Alteração do estado de um objeto.",
      "concepts": [
        "cpp-const-correctness-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "O que significa Read-only access neste contexto?",
      "back": "Forma de acesso que restringe mudanças por esse caminho.",
      "concepts": [
        "cpp-const-correctness-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "O que significa Mutable member neste contexto?",
      "back": "Membro declarado mutable, que pode ser modificado em contexto const conforme regras da linguagem.",
      "concepts": [
        "cpp-const-correctness-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "O que significa Const correctness neste contexto?",
      "back": "Prática de expressar e respeitar contratos de leitura e mutação com const.",
      "concepts": [
        "cpp-const-correctness-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "O que significa Const cast neste contexto?",
      "back": "Conversão que pode remover qualificação const, sem tornar toda mutação válida.",
      "concepts": [
        "cpp-const-correctness-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cpp-const-correctness-term-1",
      "term": "Const object",
      "definition": "Objeto cujo tipo é const e não deve ser modificado pelas operações usuais.",
      "usage": "The const object cannot be assigned a new value."
    },
    {
      "id": "cpp-const-correctness-term-2",
      "term": "Const reference",
      "definition": "Acesso por referência que não permite mutar o alvo por esse caminho.",
      "usage": "Pass the inventory by const reference."
    },
    {
      "id": "cpp-const-correctness-term-3",
      "term": "Const member function",
      "definition": "Método com qualificador const aplicado ao acesso ao objeto.",
      "usage": "The getter is a const member function."
    },
    {
      "id": "cpp-const-correctness-term-4",
      "term": "Mutation",
      "definition": "Alteração do estado de um objeto.",
      "usage": "This method performs a mutation."
    },
    {
      "id": "cpp-const-correctness-term-5",
      "term": "Read-only access",
      "definition": "Forma de acesso que restringe mudanças por esse caminho.",
      "usage": "The view provides read-only access."
    },
    {
      "id": "cpp-const-correctness-term-6",
      "term": "Mutable member",
      "definition": "Membro declarado mutable, que pode ser modificado em contexto const conforme regras da linguagem.",
      "usage": "A mutable cache is not automatically thread-safe."
    },
    {
      "id": "cpp-const-correctness-term-7",
      "term": "Const correctness",
      "definition": "Prática de expressar e respeitar contratos de leitura e mutação com const.",
      "usage": "The review checks const correctness."
    },
    {
      "id": "cpp-const-correctness-term-8",
      "term": "Const cast",
      "definition": "Conversão que pode remover qualificação const, sem tornar toda mutação válida.",
      "usage": "Avoid using const cast to bypass the API."
    }
  ],
  "references": [
    {
      "title": "CV qualifiers",
      "url": "https://en.cppreference.com/w/cpp/language/cv",
      "source": "cppreference"
    },
    {
      "title": "Member functions",
      "url": "https://en.cppreference.com/w/cpp/language/member_functions",
      "source": "cppreference"
    },
    {
      "title": "Reference declaration",
      "url": "https://en.cppreference.com/w/cpp/language/reference",
      "source": "cppreference"
    },
    {
      "title": "Const cast",
      "url": "https://en.cppreference.com/w/cpp/language/const_cast",
      "source": "cppreference"
    },
    {
      "title": "C++ Core Guidelines",
      "url": "https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines",
      "source": "Core Guidelines"
    },
    {
      "title": "UFunctions",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/ufunctions-in-unreal-engine?application_version=5.8",
      "source": "Epic"
    }
  ]
};
