import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cpp-functions-overloading",
  "areaId": "cpp-foundations",
  "title": "Funções: overloads, inline e constexpr",
  "subtitle": "Escolher overloads por tipos, distinguir inline de otimização e avaliar constexpr. Exemplos pequenos, rastreamento guiado e prática verificável.",
  "tier": "fundamental",
  "layers": [
    "fundamentos",
    "cpp-padrao",
    "custos"
  ],
  "duration": 75,
  "objectives": [
    "Distinguir candidatos, viabilidade e conversões usuais.",
    "Distinguir permissão de múltiplas definições de expansão da chamada.",
    "Distinguir constexpr de execução obrigatória em tempo de compilação.",
    "Explicar a aplicação e seus limites na Unreal Engine."
  ],
  "prerequisites": [
    {
      "lessonId": "cpp-pointers-references",
      "text": "Ter praticado a aula anterior ou pré-requisito indicado na trilha."
    }
  ],
  "concepts": [
    "cpp-functions-overloading-c1",
    "cpp-functions-overloading-c2",
    "cpp-functions-overloading-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "O problema de engenharia",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Uma função de dano recebe inteiros para atributos discretos e double para multiplicadores. Você quer um nome uniforme, sem que uma conversão acidental selecione uma fórmula diferente. Também quer separar custo em runtime de trabalho em build."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Objetivo",
          "text": "Escolher overloads por tipos, distinguir inline de otimização e avaliar constexpr."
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
          "text": "Overload é uma função com mesmo nome e lista de parâmetros diferente. Ao chamar, o compilador encontra candidatos, descarta os inviáveis e compara conversões. Para exemplos simples, uma correspondência exata é melhor que uma conversão padrão menos precisa. O tipo de retorno sozinho não diferencia overloads comuns."
        },
        {
          "type": "p",
          "text": "Os termos abaixo serão usados ao longo da aula; leia cada definição antes de continuar."
        },
        {
          "type": "table",
          "head": [
            "Termo (inglês)",
            "Significado nesta aula"
          ],
          "rows": [
            [
              "Overload",
              "Uma função de um conjunto de mesmo nome distinguido pelos parâmetros relevantes."
            ],
            [
              "Candidate function",
              "Função considerada durante a resolução de uma chamada."
            ],
            [
              "Viable function",
              "Candidata que pode aceitar os argumentos segundo as regras aplicáveis."
            ],
            [
              "Exact match",
              "Correspondência de tipo classificada melhor que conversões mais fracas nestes exemplos."
            ],
            [
              "Inline specifier",
              "Especificador com consequências semânticas sobre definições, não promessa de expansão."
            ],
            [
              "Inlining",
              "Otimização que pode substituir uma chamada pelo corpo ou representação equivalente."
            ],
            [
              "Constant expression",
              "Expressão que satisfaz requisitos da linguagem para avaliação constante."
            ],
            [
              "Constexpr function",
              "Função que pode participar de avaliação constante quando atende aos requisitos."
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
          "text": "inline, na linguagem C++20, permite definições idênticas de uma entidade apropriada em unidades de tradução distintas, respeitando ODR e condições de ligação. Não obriga substituir a chamada pelo corpo. A expansão de chamadas é decisão do compilador. constexpr permite que uma função elegível seja usada em expressão constante; a mesma função pode executar em runtime quando chamada com dados de runtime."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Rastreamento visual do primeiro caso, destacando os estados importantes em sua ordem.",
          "simplified": "Diagrama de estados selecionados para estudo; não representa todo o código de máquina nem a execução interna de um compilador.",
          "wide": true
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Correspondência exata",
          "code": "#include <iostream>\n\nint damage(int v) { return v*2; }\ndouble damage(double v) { return v*1.5; }\n\nint main() {\n    std::cout << damage(4) << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 7,
              "text": "O compilador seleciona pela chamada."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada do exemplo",
          "code": "8"
        }
      ]
    },
    {
      "id": "lab",
      "title": "Laboratório: preveja e avance",
      "kind": "lab",
      "blocks": [
        {
          "type": "p",
          "text": "Escolha um caso. Antes de avançar cada passo, escreva o estado que espera observar. Compare sua previsão com o rastreamento e, ao final, execute o código de verdade pelo toolchain."
        },
        {
          "type": "lab",
          "labId": "cpp-functions-overloading-trace"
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
          "text": "O compilador pode expandir uma função sem inline e não expandir outra marcada inline. Uma constante constexpr precisa de inicializador válido como expressão constante. static_assert testa uma condição constante durante tradução. Não trate o tempo economizado em runtime como automaticamente medido: inspecione assembly e benchmark controlado quando aprender essas ferramentas."
        }
      ]
    },
    {
      "id": "cpp",
      "title": "Experimentos em C++ padrão",
      "kind": "cpp",
      "blocks": [
        {
          "type": "p",
          "text": "Leia os dois exemplos seguintes e preveja suas saídas antes de conferir. Os exemplos são completos para console e usam apenas os recursos apresentados ou explicitamente contextualizados."
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Argumento double",
          "code": "#include <iostream>\n\nint damage(int v) { return v*2; }\ndouble damage(double v) { return v*1.5; }\n\nint main() {\n    std::cout << damage(4.0) << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 7,
              "text": "Mudar o tipo altera a seleção."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "6"
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Constante verificada",
          "code": "#include <iostream>\n\nconstexpr int twice(int x) { return x*2; }\n\nint main() {\n    constexpr int maxHp = twice(50);\n    static_assert(maxHp == 100);\n    std::cout << maxHp << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 8,
              "text": "A função é usada em expressão constante."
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
          "text": "Na Unreal, observe funções C++ pequenas e constantes usadas em gameplay. Não presuma que uma UFUNCTION aceita o mesmo conjunto de overloads que C++ padrão: reflexão tem restrições próprias. Prefira nomes explícitos para APIs expostas a Blueprint e verifique as regras da versão antes de tentar overload refletido."
        },
        {
          "type": "callout",
          "tone": "simplification",
          "title": "Limite da comparação",
          "text": "O exemplo C++ de console ensina o mecanismo da linguagem ou o modelo computacional. O comportamento específico do editor e da engine deve ser observado na instalação local; não é simulado como se fosse a Unreal."
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "Overload inesperado",
      "symptom": "Fórmula errada.",
      "cause": "Literal com tipo diferente.",
      "fix": "Leia os tipos."
    },
    {
      "title": "Ambiguidade",
      "symptom": "Compilador não escolhe candidata.",
      "cause": "Conversões empatadas.",
      "fix": "Expresse o tipo desejado ou redesenhe a API."
    },
    {
      "title": "Otimização presumida",
      "symptom": "A chamada ainda existe.",
      "cause": "Confundiu inline com inlining.",
      "fix": "Inspecione código gerado."
    },
    {
      "title": "Constante inválida",
      "symptom": "static_assert falha.",
      "cause": "Fórmula ou contexto não constante.",
      "fix": "Verifique a expressão."
    }
  ],
  "comprehension": [
    {
      "id": "q1",
      "concepts": [
        "cpp-functions-overloading-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Qual overload é escolhido para literal 4 com candidatos int e double?",
      "explanation": "A correspondência exata int é melhor.",
      "options": [
        {
          "text": "int",
          "correct": true,
          "why": "A correspondência exata int é melhor."
        },
        {
          "text": "double",
          "why": "Esta alternativa não corresponde à regra demonstrada. A correspondência exata int é melhor."
        },
        {
          "text": "Sempre ambíguo",
          "why": "Esta alternativa não corresponde à regra demonstrada. A correspondência exata int é melhor."
        }
      ]
    },
    {
      "id": "q2",
      "concepts": [
        "cpp-functions-overloading-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Podemos diferenciar duas funções comuns apenas pelo retorno?",
      "explanation": "O retorno não diferencia esse conjunto de overloads.",
      "options": [
        {
          "text": "Sim sempre",
          "why": "Esta alternativa não corresponde à regra demonstrada. O retorno não diferencia esse conjunto de overloads."
        },
        {
          "text": "Só em Debug",
          "why": "Esta alternativa não corresponde à regra demonstrada. O retorno não diferencia esse conjunto de overloads."
        },
        {
          "text": "Não",
          "correct": true,
          "why": "O retorno não diferencia esse conjunto de overloads."
        }
      ]
    },
    {
      "id": "q3",
      "concepts": [
        "cpp-functions-overloading-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "inline garante expansão da chamada?",
      "explanation": "Inlining é decisão do compilador.",
      "options": [
        {
          "text": "Só em Windows",
          "why": "Esta alternativa não corresponde à regra demonstrada. Inlining é decisão do compilador."
        },
        {
          "text": "Não",
          "correct": true,
          "why": "Inlining é decisão do compilador."
        },
        {
          "text": "Sim",
          "why": "Esta alternativa não corresponde à regra demonstrada. Inlining é decisão do compilador."
        }
      ]
    },
    {
      "id": "q4",
      "concepts": [
        "cpp-functions-overloading-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "constexpr permite chamada em runtime?",
      "explanation": "A função pode executar normalmente fora de contexto constante.",
      "options": [
        {
          "text": "Sim, com dados adequados",
          "correct": true,
          "why": "A função pode executar normalmente fora de contexto constante."
        },
        {
          "text": "Não, nunca",
          "why": "Esta alternativa não corresponde à regra demonstrada. A função pode executar normalmente fora de contexto constante."
        },
        {
          "text": "Somente se void",
          "why": "Esta alternativa não corresponde à regra demonstrada. A função pode executar normalmente fora de contexto constante."
        }
      ]
    },
    {
      "id": "q5",
      "concepts": [
        "cpp-functions-overloading-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Qual construção exige uma condição constante e verifica em tradução?",
      "explanation": "static_assert exige condição constante apropriada.",
      "options": [
        {
          "text": "std::cout",
          "why": "Esta alternativa não corresponde à regra demonstrada. static_assert exige condição constante apropriada."
        },
        {
          "text": "while",
          "why": "Esta alternativa não corresponde à regra demonstrada. static_assert exige condição constante apropriada."
        },
        {
          "text": "static_assert",
          "correct": true,
          "why": "static_assert exige condição constante apropriada."
        }
      ]
    },
    {
      "id": "q6",
      "concepts": [
        "cpp-functions-overloading-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Por que evitar overload ambíguo na API de gameplay?",
      "explanation": "Uma escolha surpreendente pode mudar a semântica.",
      "options": [
        {
          "text": "Para eliminar headers",
          "why": "Esta alternativa não corresponde à regra demonstrada. Uma escolha surpreendente pode mudar a semântica."
        },
        {
          "text": "Para tornar intenção e conversões claras",
          "correct": true,
          "why": "Uma escolha surpreendente pode mudar a semântica."
        },
        {
          "text": "Para impedir qualquer uso de funções",
          "why": "Esta alternativa não corresponde à regra demonstrada. Uma escolha surpreendente pode mudar a semântica."
        }
      ]
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Selecionar fórmula discreta",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-functions-overloading-c1",
        "cpp-functions-overloading-c3"
      ],
      "prompt": "Chame o overload int para argumento 8 e imprima 16.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '16\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nint damage(int v) { return v*2; }\ndouble damage(double v) { return v*1.5; }\n\nint main() {\n    std::cout << damage(8.0) << \"\\n\";\n    return 0;\n}",
      "expectedStdout": "16\n",
      "hints": [
        "Leia o tipo do literal.",
        "Remova .0 para chamar int."
      ],
      "solution": {
        "code": "#include <iostream>\n\nint damage(int v) { return v*2; }\ndouble damage(double v) { return v*1.5; }\n\nint main() {\n    std::cout << damage(8) << \"\\n\";\n    return 0;\n}",
        "explanation": "A chamada com literal inteiro corresponde exatamente ao parâmetro int. Com literal double, o outro overload é escolhido, gerando fórmula diferente."
      }
    },
    {
      "id": "ex-2",
      "title": "Constante do jogo",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cpp-functions-overloading-c2",
        "cpp-functions-overloading-c3"
      ],
      "prompt": "Corrija a função constexpr para duplicar 40; static_assert deve passar.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '80\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nconstexpr int twice(int x) { return x+2; }\n\nint main() {\n    constexpr int hp = twice(40);\n    std::cout << hp << \"\\n\";\n    return 0;\n}",
      "expectedStdout": "80\n",
      "hints": [
        "Corrija a fórmula, não o valor de teste.",
        "Retorne x*2."
      ],
      "solution": {
        "code": "#include <iostream>\n\nconstexpr int twice(int x) { return x*2; }\n\nint main() {\n    constexpr int hp = twice(40);\n    static_assert(hp == 80);\n    std::cout << hp << \"\\n\";\n    return 0;\n}",
        "explanation": "O inicializador constexpr exige expressão constante válida. O static_assert transforma a regra esperada em verificação durante tradução, antes de executar o programa."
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
      "goal": "Escolher overloads por tipos, distinguir inline de otimização e avaliar constexpr.",
      "steps": [
        "No código C++ de projeto Unreal, identifique uma função comum que recebe parâmetros.",
        "Procure se há overloads ou nomes alternativos; confira as regras de reflexão antes de modificar.",
        "Registre o tipo de cada argumento em duas chamadas e explique a seleção em C++ padrão."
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
      "text": "Projete uma API de dano que minimize escolhas ambíguas e compare dois contratos usando testes.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice",
      "concepts": [
        "cpp-functions-overloading-c1"
      ],
      "skill": "design",
      "kind": "choice",
      "prompt": "Uma função marcada inline não foi expandida no assembly. Isso viola a linguagem?",
      "explanation": "O especificador não obriga expansão.",
      "options": [
        {
          "text": "Sim",
          "why": "Esta alternativa não corresponde à regra demonstrada. O especificador não obriga expansão."
        },
        {
          "text": "Somente no MSVC",
          "why": "Esta alternativa não corresponde à regra demonstrada. O especificador não obriga expansão."
        },
        {
          "text": "Não",
          "correct": true,
          "why": "O especificador não obriga expansão."
        }
      ]
    },
    {
      "id": "m-predict-1",
      "concepts": [
        "cpp-functions-overloading-c1"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Com damage(int)=2*x e damage(double)=1.5*x, qual damage(10)?",
      "explanation": "O resultado esperado é 20. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "20"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-2",
      "concepts": [
        "cpp-functions-overloading-c2"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Com as mesmas fórmulas, qual damage(10.0)?",
      "explanation": "O resultado esperado é 15. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "15"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-3",
      "concepts": [
        "cpp-functions-overloading-c3"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "constexpr int twice(int x){return x*2;} quanto vale twice(9)?",
      "explanation": "O resultado esperado é 18. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "18"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-order",
      "concepts": [
        "cpp-functions-overloading-c2"
      ],
      "skill": "explain",
      "kind": "order",
      "prompt": "Ordene os passos do procedimento ensinado nesta aula.",
      "explanation": "A sequência respeita as dependências entre as operações: Encontrar candidatas com o nome chamado → Descartar candidatas não viáveis → Comparar as conversões → Selecionar a melhor quando existe uma única.",
      "items": [
        "Encontrar candidatas com o nome chamado",
        "Descartar candidatas não viáveis",
        "Comparar as conversões",
        "Selecionar a melhor quando existe uma única"
      ]
    },
    {
      "id": "m-lines",
      "concepts": [
        "cpp-functions-overloading-c3"
      ],
      "skill": "debug",
      "kind": "lines",
      "prompt": "A função twice precisa duplicar seu argumento e a asserção está falhando. Marque a linha que precisa ser corrigida.",
      "explanation": "A linha indicada é responsável pelo problema. A implementação deveria duplicar, não somar dois.",
      "code": {
        "context": "cpp-standard",
        "title": "Trecho para revisão (não execute se inválido)",
        "code": "constexpr int twice(int x) { return x+2; }\nconstexpr int hp = twice(40);\nstatic_assert(hp == 80);"
      },
      "correctLines": [
        1
      ]
    },
    {
      "id": "m-multi",
      "concepts": [
        "cpp-functions-overloading-c1"
      ],
      "skill": "review",
      "kind": "multi",
      "prompt": "Selecione todas as afirmações tecnicamente corretas sobre Funções: overloads, inline e constexpr.",
      "explanation": "Corretas: Uma constexpr pode ser usada em expressão constante quando válida. O compilador pode fazer inlining sem a palavra-chave inline. As demais não são garantidas pela linguagem ou pelo modelo.",
      "options": [
        {
          "text": "Uma constexpr pode ser usada em expressão constante quando válida.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "O retorno sozinho resolve overload comum.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        },
        {
          "text": "O compilador pode fazer inlining sem a palavra-chave inline.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "Todo constexpr executa exclusivamente durante build.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        }
      ]
    },
    {
      "id": "m-open",
      "concepts": [
        "cpp-functions-overloading-c3"
      ],
      "skill": "investigate",
      "kind": "open",
      "prompt": "Projete duas funções de dano com tipos diferentes e explique como impedir conversões que mudam a regra.",
      "explanation": "Compare a solução com cada critério da rubrica; a intenção é defender a decisão, não memorizar uma frase.",
      "rubric": [
        "Descrever tipos de entrada e semântica.",
        "Testar chamadas com literais de tipos distintos.",
        "Considerar nomes diferentes se semânticas divergem."
      ],
      "modelAnswer": "Se dano inteiro e multiplicador são conceitos distintos, nomes damagePoints e scaledDamage podem ser melhores que overloads. Se usar overloads, teste chamadas int e double e documente as conversões aceitas."
    }
  ],
  "summary": [
    "Distinguir candidatos, viabilidade e conversões usuais.",
    "Distinguir permissão de múltiplas definições de expansão da chamada.",
    "Distinguir constexpr de execução obrigatória em tempo de compilação.",
    "O compilador seleciona pela chamada.",
    "Mudar o tipo altera a seleção.",
    "A função é usada em expressão constante."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "O que significa Overload neste contexto?",
      "back": "Uma função de um conjunto de mesmo nome distinguido pelos parâmetros relevantes.",
      "concepts": [
        "cpp-functions-overloading-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "O que significa Candidate function neste contexto?",
      "back": "Função considerada durante a resolução de uma chamada.",
      "concepts": [
        "cpp-functions-overloading-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "O que significa Viable function neste contexto?",
      "back": "Candidata que pode aceitar os argumentos segundo as regras aplicáveis.",
      "concepts": [
        "cpp-functions-overloading-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "O que significa Exact match neste contexto?",
      "back": "Correspondência de tipo classificada melhor que conversões mais fracas nestes exemplos.",
      "concepts": [
        "cpp-functions-overloading-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "O que significa Inline specifier neste contexto?",
      "back": "Especificador com consequências semânticas sobre definições, não promessa de expansão.",
      "concepts": [
        "cpp-functions-overloading-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "O que significa Inlining neste contexto?",
      "back": "Otimização que pode substituir uma chamada pelo corpo ou representação equivalente.",
      "concepts": [
        "cpp-functions-overloading-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "O que significa Constant expression neste contexto?",
      "back": "Expressão que satisfaz requisitos da linguagem para avaliação constante.",
      "concepts": [
        "cpp-functions-overloading-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "O que significa Constexpr function neste contexto?",
      "back": "Função que pode participar de avaliação constante quando atende aos requisitos.",
      "concepts": [
        "cpp-functions-overloading-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cpp-functions-overloading-term-1",
      "term": "Overload",
      "definition": "Uma função de um conjunto de mesmo nome distinguido pelos parâmetros relevantes.",
      "usage": "Choose the correct overload."
    },
    {
      "id": "cpp-functions-overloading-term-2",
      "term": "Candidate function",
      "definition": "Função considerada durante a resolução de uma chamada.",
      "usage": "The compiler collects candidate functions."
    },
    {
      "id": "cpp-functions-overloading-term-3",
      "term": "Viable function",
      "definition": "Candidata que pode aceitar os argumentos segundo as regras aplicáveis.",
      "usage": "Only viable functions are ranked."
    },
    {
      "id": "cpp-functions-overloading-term-4",
      "term": "Exact match",
      "definition": "Correspondência de tipo classificada melhor que conversões mais fracas nestes exemplos.",
      "usage": "The int overload is an exact match."
    },
    {
      "id": "cpp-functions-overloading-term-5",
      "term": "Inline specifier",
      "definition": "Especificador com consequências semânticas sobre definições, não promessa de expansão.",
      "usage": "Inline does not guarantee call expansion."
    },
    {
      "id": "cpp-functions-overloading-term-6",
      "term": "Inlining",
      "definition": "Otimização que pode substituir uma chamada pelo corpo ou representação equivalente.",
      "usage": "Inspect whether the compiler performed inlining."
    },
    {
      "id": "cpp-functions-overloading-term-7",
      "term": "Constant expression",
      "definition": "Expressão que satisfaz requisitos da linguagem para avaliação constante.",
      "usage": "The initializer is a constant expression."
    },
    {
      "id": "cpp-functions-overloading-term-8",
      "term": "Constexpr function",
      "definition": "Função que pode participar de avaliação constante quando atende aos requisitos.",
      "usage": "The constexpr function can also run at runtime."
    }
  ],
  "references": [
    {
      "title": "Overload resolution",
      "url": "https://en.cppreference.com/w/cpp/language/overload_resolution",
      "source": "cppreference"
    },
    {
      "title": "Inline specifier",
      "url": "https://en.cppreference.com/w/cpp/language/inline",
      "source": "cppreference"
    },
    {
      "title": "Constexpr specifier",
      "url": "https://en.cppreference.com/w/cpp/language/constexpr",
      "source": "cppreference"
    },
    {
      "title": "Static assert",
      "url": "https://en.cppreference.com/w/cpp/language/static_assert",
      "source": "cppreference"
    },
    {
      "title": "UFunctions",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/ufunctions-in-unreal-engine?application_version=5.8",
      "source": "Epic"
    }
  ]
};
