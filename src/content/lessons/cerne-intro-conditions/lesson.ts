import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cerne-intro-conditions",
  "areaId": "cpp-foundations",
  "title": "Condições e comparações: decidir sem ambiguidades",
  "subtitle": "Ler if, else, comparação e operações lógicas. Exemplos pequenos, rastreamento guiado e prática verificável.",
  "tier": "fundamental",
  "layers": [
    "fundamentos",
    "cpp-padrao",
    "unreal"
  ],
  "duration": 45,
  "objectives": [
    "Ler igualdade, ordem e resultados booleanos.",
    "Rastrear if e else sem executar os dois caminhos.",
    "Combinar condições com &&, || e ! e prever curto-circuito.",
    "Explicar a aplicação e seus limites na Unreal Engine."
  ],
  "prerequisites": [
    {
      "lessonId": "cerne-intro-types",
      "text": "Ter praticado a aula anterior ou pré-requisito indicado na trilha."
    }
  ],
  "concepts": [
    "cerne-intro-conditions-c1",
    "cerne-intro-conditions-c2",
    "cerne-intro-conditions-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "O problema de engenharia",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Uma porta de masmorra deve abrir apenas quando o jogador tem chave e não está em combate. Se a condição for invertida ou combinada com OU, o jogador entra indevidamente. A regra é simples, mas a sintaxe precisa ser familiar."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Objetivo",
          "text": "Ler if, else, comparação e operações lógicas."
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
          "text": "Uma condição é uma expressão usada para escolher o próximo caminho. == compara; = atribui. >, <, >= e <= comparam ordem; != testa diferença. O resultado lógico é true ou false. if avalia a condição e executa seu corpo quando verdadeiro; else executa o caminho alternativo."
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
              "Condition",
              "Expressão que determina a escolha de um caminho de execução."
            ],
            [
              "Comparison",
              "Operação que relaciona dois valores e produz um resultado lógico."
            ],
            [
              "Equality",
              "Comparação de igualdade, escrita com == em C++."
            ],
            [
              "Branch",
              "Caminho escolhido conforme o resultado de uma condição."
            ],
            [
              "Conjunction",
              "Operação lógica AND, verdadeira apenas quando ambas são verdadeiras."
            ],
            [
              "Disjunction",
              "Operação lógica OR, verdadeira quando pelo menos uma condição é verdadeira."
            ],
            [
              "Negation",
              "Inversão de um valor booleano com o operador !."
            ],
            [
              "Short circuit",
              "O segundo operando pode não ser avaliado se o primeiro já determina o resultado."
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
          "text": "Para dois valores booleanos, && exige ambos verdadeiros; || exige ao menos um; ! nega. && e || embutidos avaliam da esquerda para a direita e podem não avaliar o lado direito quando o resultado já está determinado. Escreva chaves mesmo para corpos curtos para evitar que uma instrução futura fique fora do bloco."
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
          "title": "Vida positiva",
          "code": "#include <iostream>\n\nint main() {\n    int hp{10};\n    if (hp > 0) { std::cout << \"Alive\\n\"; }\n    else { std::cout << \"Dead\\n\"; }\n    return 0;\n}",
          "notes": [
            {
              "line": 6,
              "text": "O else não executa neste caso."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada do exemplo",
          "code": "Alive"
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
          "labId": "cerne-intro-conditions-trace"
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
          "text": "C++ permite algumas conversões para bool, como inteiro zero para falso e diferente de zero para verdadeiro. Prefira comparações explícitas quando elas comunicam a regra. if (hp = 0) pode compilar: atribui zero e testa falso; warnings ajudam, mas não substituem leitura cuidadosa. Não dependa de efeitos colaterais dentro de uma condição até dominar a ordem de avaliação."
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
          "title": "Porta com chave",
          "code": "#include <iostream>\n\nint main() {\n    bool key{true};\n    bool combat{true};\n    if (key && !combat) { std::cout << \"Open\\n\"; }\n    else { std::cout << \"Closed\\n\"; }\n    return 0;\n}",
          "notes": [
            {
              "line": 7,
              "text": "A chave sozinha não basta."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "Closed"
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Escolha alternativa",
          "code": "#include <iostream>\n\nint main() {\n    bool gold{false};\n    bool quest{true};\n    if (gold || quest) { std::cout << \"Enter\\n\"; }\n    else { std::cout << \"Wait\\n\"; }\n    return 0;\n}",
          "notes": [
            {
              "line": 7,
              "text": "OR não exige as duas condições verdadeiras."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "Enter"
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
          "text": "O nó Branch de Blueprint escolhe True ou False a partir de um bool. AND e OR visuais expressam regras lógicas, mas não assuma que os nós pure do Blueprint implementem o curto-circuito de C++: organize explicitamente a execução quando depender de não avaliar outra operação."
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
      "title": "Atribuição acidental",
      "symptom": "A vida vira zero durante teste.",
      "cause": "Uso de = no lugar de ==.",
      "fix": "Use comparação e habilite warnings."
    },
    {
      "title": "OU indevido",
      "symptom": "Porta abre sem cumprir todos os requisitos.",
      "cause": "Usou || para regra cumulativa.",
      "fix": "Use &&."
    },
    {
      "title": "Fronteira incorreta",
      "symptom": "Zero é tratado como vivo.",
      "cause": "Usou >= em vez de >.",
      "fix": "Teste zero explicitamente."
    },
    {
      "title": "Chaves omitidas",
      "symptom": "Nova instrução executa fora do ramo.",
      "cause": "Bloco não delimitado.",
      "fix": "Use chaves nos ramos."
    }
  ],
  "comprehension": [
    {
      "id": "q1",
      "concepts": [
        "cerne-intro-conditions-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Qual operador compara igualdade?",
      "explanation": "O operador == testa igualdade, enquanto = atribui.",
      "options": [
        {
          "text": "==",
          "correct": true,
          "why": "O operador == testa igualdade, enquanto = atribui."
        },
        {
          "text": "=",
          "why": "Esta alternativa não corresponde à regra demonstrada. O operador == testa igualdade, enquanto = atribui."
        },
        {
          "text": "!=",
          "why": "Esta alternativa não corresponde à regra demonstrada. O operador == testa igualdade, enquanto = atribui."
        }
      ]
    },
    {
      "id": "q2",
      "concepts": [
        "cerne-intro-conditions-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "O que if(false) faz com seu corpo?",
      "explanation": "O ramo verdadeiro só executa quando a condição é verdadeira.",
      "options": [
        {
          "text": "Executa uma vez",
          "why": "Esta alternativa não corresponde à regra demonstrada. O ramo verdadeiro só executa quando a condição é verdadeira."
        },
        {
          "text": "Executa sempre",
          "why": "Esta alternativa não corresponde à regra demonstrada. O ramo verdadeiro só executa quando a condição é verdadeira."
        },
        {
          "text": "Não executa",
          "correct": true,
          "why": "O ramo verdadeiro só executa quando a condição é verdadeira."
        }
      ]
    },
    {
      "id": "q3",
      "concepts": [
        "cerne-intro-conditions-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "true && false resulta em quê?",
      "explanation": "AND exige ambos verdadeiros.",
      "options": [
        {
          "text": "1.5",
          "why": "Esta alternativa não corresponde à regra demonstrada. AND exige ambos verdadeiros."
        },
        {
          "text": "false",
          "correct": true,
          "why": "AND exige ambos verdadeiros."
        },
        {
          "text": "true",
          "why": "Esta alternativa não corresponde à regra demonstrada. AND exige ambos verdadeiros."
        }
      ]
    },
    {
      "id": "q4",
      "concepts": [
        "cerne-intro-conditions-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "false || true resulta em quê?",
      "explanation": "OR exige pelo menos uma condição verdadeira.",
      "options": [
        {
          "text": "true",
          "correct": true,
          "why": "OR exige pelo menos uma condição verdadeira."
        },
        {
          "text": "false",
          "why": "Esta alternativa não corresponde à regra demonstrada. OR exige pelo menos uma condição verdadeira."
        },
        {
          "text": "Erro de tipo",
          "why": "Esta alternativa não corresponde à regra demonstrada. OR exige pelo menos uma condição verdadeira."
        }
      ]
    },
    {
      "id": "q5",
      "concepts": [
        "cerne-intro-conditions-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Qual o resultado de !true?",
      "explanation": "A negação inverte o valor.",
      "options": [
        {
          "text": "true",
          "why": "Esta alternativa não corresponde à regra demonstrada. A negação inverte o valor."
        },
        {
          "text": "0.5",
          "why": "Esta alternativa não corresponde à regra demonstrada. A negação inverte o valor."
        },
        {
          "text": "false",
          "correct": true,
          "why": "A negação inverte o valor."
        }
      ]
    },
    {
      "id": "q6",
      "concepts": [
        "cerne-intro-conditions-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Em false && expressão, o lado direito é avaliado?",
      "explanation": "O primeiro operando já determina falso.",
      "options": [
        {
          "text": "Só em Release",
          "why": "Esta alternativa não corresponde à regra demonstrada. O primeiro operando já determina falso."
        },
        {
          "text": "Não, para && embutido",
          "correct": true,
          "why": "O primeiro operando já determina falso."
        },
        {
          "text": "Sim, sempre",
          "why": "Esta alternativa não corresponde à regra demonstrada. O primeiro operando já determina falso."
        }
      ]
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Regra de porta",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cerne-intro-conditions-c1",
        "cerne-intro-conditions-c3"
      ],
      "prompt": "A porta exige chave e ausência de combate. Para chave true e combate true, imprima Closed.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente 'Closed\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nint main() {\n    bool key{true}; bool combat{true};\n    if (key || combat) { std::cout << \"Open\\n\"; } else { std::cout << \"Closed\\n\"; }\n    return 0;\n}",
      "expectedStdout": "Closed\n",
      "hints": [
        "Exija as duas condições.",
        "Use key && !combat."
      ],
      "solution": {
        "code": "#include <iostream>\n\nint main() {\n    bool key{true}; bool combat{true};\n    if (key && !combat) { std::cout << \"Open\\n\"; } else { std::cout << \"Closed\\n\"; }\n    return 0;\n}",
        "explanation": "A conjunção exige que a chave exista e que o combate seja falso. O ramo alternativo comunica por que a porta permanece fechada."
      }
    },
    {
      "id": "ex-2",
      "title": "Limite de vida",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cerne-intro-conditions-c2",
        "cerne-intro-conditions-c3"
      ],
      "prompt": "Classifique exatamente zero como Dead.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente 'Dead\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nint main() {\n    int hp{0};\n    if (hp >= 0) { std::cout << \"Alive\\n\"; } else { std::cout << \"Dead\\n\"; }\n    return 0;\n}",
      "expectedStdout": "Dead\n",
      "hints": [
        "Pense no caso de fronteira.",
        "Use > em vez de >=."
      ],
      "solution": {
        "code": "#include <iostream>\n\nint main() {\n    int hp{0};\n    if (hp > 0) { std::cout << \"Alive\\n\"; } else { std::cout << \"Dead\\n\"; }\n    return 0;\n}",
        "explanation": "A condição estrita representa vida positiva. Testar a fronteira zero evita aceitar erroneamente um personagem sem vida como vivo."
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
      "goal": "Ler if, else, comparação e operações lógicas.",
      "steps": [
        "No Blueprint, crie dois booleanos de chave e combate.",
        "Combine a regra com NOT e AND e conecte Branch.",
        "Teste as quatro combinações e registre qual ramo imprime."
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
      "text": "Desenhe uma tabela verdade para três condições de acesso a uma sala; implemente e teste oito combinações.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice",
      "concepts": [
        "cerne-intro-conditions-c1"
      ],
      "skill": "design",
      "kind": "choice",
      "prompt": "Qual regra impede abrir uma porta bloqueada?",
      "explanation": "Exija chave e ausência de bloqueio.",
      "options": [
        {
          "text": "key || locked",
          "why": "Esta alternativa não corresponde à regra demonstrada. Exija chave e ausência de bloqueio."
        },
        {
          "text": "!key && locked",
          "why": "Esta alternativa não corresponde à regra demonstrada. Exija chave e ausência de bloqueio."
        },
        {
          "text": "key && !locked",
          "correct": true,
          "why": "Exija chave e ausência de bloqueio."
        }
      ]
    },
    {
      "id": "m-predict-1",
      "concepts": [
        "cerne-intro-conditions-c1"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Preveja o valor lógico de 4 >= 4.",
      "explanation": "O resultado esperado é true. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "true"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-2",
      "concepts": [
        "cerne-intro-conditions-c2"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Preveja o valor lógico de 9 != 9.",
      "explanation": "O resultado esperado é false. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "false"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-3",
      "concepts": [
        "cerne-intro-conditions-c3"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Preveja o valor lógico de !(true || false).",
      "explanation": "O resultado esperado é false. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "false"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-order",
      "concepts": [
        "cerne-intro-conditions-c2"
      ],
      "skill": "explain",
      "kind": "order",
      "prompt": "Ordene os passos do procedimento ensinado nesta aula.",
      "explanation": "A sequência respeita as dependências entre as operações: Avaliar a condição → Selecionar o ramo verdadeiro ou falso → Executar somente as instruções do ramo selecionado.",
      "items": [
        "Avaliar a condição",
        "Selecionar o ramo verdadeiro ou falso",
        "Executar somente as instruções do ramo selecionado"
      ]
    },
    {
      "id": "m-lines",
      "concepts": [
        "cerne-intro-conditions-c3"
      ],
      "skill": "debug",
      "kind": "lines",
      "prompt": "O código pretende testar se a vida chegou a zero, sem alterá-la. Marque a linha que precisa ser corrigida.",
      "explanation": "A linha indicada é responsável pelo problema. A linha usa atribuição em vez de comparação.",
      "code": {
        "context": "cpp-standard",
        "title": "Trecho para revisão (não execute se inválido)",
        "code": "int hp{5};\nif (hp = 0) { std::cout << \"Dead\"; }"
      },
      "correctLines": [
        2
      ]
    },
    {
      "id": "m-multi",
      "concepts": [
        "cerne-intro-conditions-c1"
      ],
      "skill": "review",
      "kind": "multi",
      "prompt": "Selecione todas as afirmações tecnicamente corretas sobre Condições e comparações: decidir sem ambiguidades.",
      "explanation": "Corretas: else é o ramo alternativo. false && expressão não avalia o lado direito para o operador embutido. As demais não são garantidas pela linguagem ou pelo modelo.",
      "options": [
        {
          "text": "else é o ramo alternativo.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "= e == são equivalentes.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        },
        {
          "text": "false && expressão não avalia o lado direito para o operador embutido.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "OR exige os dois lados verdadeiros.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        }
      ]
    },
    {
      "id": "m-open",
      "concepts": [
        "cerne-intro-conditions-c3"
      ],
      "skill": "investigate",
      "kind": "open",
      "prompt": "Defina a regra para usar uma poção: há poções e a vida está abaixo do máximo. Inclua teste de fronteira.",
      "explanation": "Compare a solução com cada critério da rubrica; a intenção é defender a decisão, não memorizar uma frase.",
      "rubric": [
        "Testar quantidade positiva.",
        "Comparar vida estritamente abaixo do máximo.",
        "Testar vida exatamente no máximo."
      ],
      "modelAnswer": "Use potions > 0 && hp < maxHp. Teste quantidade zero, vida cheia e um personagem ferido com poções; só o último caso deve permitir uso."
    }
  ],
  "summary": [
    "Ler igualdade, ordem e resultados booleanos.",
    "Rastrear if e else sem executar os dois caminhos.",
    "Combinar condições com &&, || e ! e prever curto-circuito.",
    "O else não executa neste caso.",
    "A chave sozinha não basta.",
    "OR não exige as duas condições verdadeiras."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "O que significa Condition neste contexto?",
      "back": "Expressão que determina a escolha de um caminho de execução.",
      "concepts": [
        "cerne-intro-conditions-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "O que significa Comparison neste contexto?",
      "back": "Operação que relaciona dois valores e produz um resultado lógico.",
      "concepts": [
        "cerne-intro-conditions-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "O que significa Equality neste contexto?",
      "back": "Comparação de igualdade, escrita com == em C++.",
      "concepts": [
        "cerne-intro-conditions-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "O que significa Branch neste contexto?",
      "back": "Caminho escolhido conforme o resultado de uma condição.",
      "concepts": [
        "cerne-intro-conditions-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "O que significa Conjunction neste contexto?",
      "back": "Operação lógica AND, verdadeira apenas quando ambas são verdadeiras.",
      "concepts": [
        "cerne-intro-conditions-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "O que significa Disjunction neste contexto?",
      "back": "Operação lógica OR, verdadeira quando pelo menos uma condição é verdadeira.",
      "concepts": [
        "cerne-intro-conditions-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "O que significa Negation neste contexto?",
      "back": "Inversão de um valor booleano com o operador !.",
      "concepts": [
        "cerne-intro-conditions-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "O que significa Short circuit neste contexto?",
      "back": "O segundo operando pode não ser avaliado se o primeiro já determina o resultado.",
      "concepts": [
        "cerne-intro-conditions-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cerne-intro-conditions-term-1",
      "term": "Condition",
      "definition": "Expressão que determina a escolha de um caminho de execução.",
      "usage": "Check the condition before opening the door."
    },
    {
      "id": "cerne-intro-conditions-term-2",
      "term": "Comparison",
      "definition": "Operação que relaciona dois valores e produz um resultado lógico.",
      "usage": "This comparison checks the health threshold."
    },
    {
      "id": "cerne-intro-conditions-term-3",
      "term": "Equality",
      "definition": "Comparação de igualdade, escrita com == em C++.",
      "usage": "Use equality, not assignment."
    },
    {
      "id": "cerne-intro-conditions-term-4",
      "term": "Branch",
      "definition": "Caminho escolhido conforme o resultado de uma condição.",
      "usage": "The false branch leaves the door closed."
    },
    {
      "id": "cerne-intro-conditions-term-5",
      "term": "Conjunction",
      "definition": "Operação lógica AND, verdadeira apenas quando ambas são verdadeiras.",
      "usage": "The conjunction requires both conditions."
    },
    {
      "id": "cerne-intro-conditions-term-6",
      "term": "Disjunction",
      "definition": "Operação lógica OR, verdadeira quando pelo menos uma condição é verdadeira.",
      "usage": "The disjunction accepts either key."
    },
    {
      "id": "cerne-intro-conditions-term-7",
      "term": "Negation",
      "definition": "Inversão de um valor booleano com o operador !.",
      "usage": "Negation reverses the boolean."
    },
    {
      "id": "cerne-intro-conditions-term-8",
      "term": "Short circuit",
      "definition": "O segundo operando pode não ser avaliado se o primeiro já determina o resultado.",
      "usage": "Short circuit avoids evaluating the right operand."
    }
  ],
  "references": [
    {
      "title": "If statement",
      "url": "https://en.cppreference.com/w/cpp/language/if",
      "source": "cppreference"
    },
    {
      "title": "Comparações",
      "url": "https://en.cppreference.com/w/cpp/language/operator_comparison",
      "source": "cppreference"
    },
    {
      "title": "Operadores lógicos",
      "url": "https://en.cppreference.com/w/cpp/language/operator_logical",
      "source": "cppreference"
    },
    {
      "title": "Atribuição",
      "url": "https://en.cppreference.com/w/cpp/language/operator_assignment",
      "source": "cppreference"
    },
    {
      "title": "Blueprint Variables",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/blueprint-variables-in-unreal-engine?application_version=5.8",
      "source": "Epic"
    }
  ]
};
