import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cerne-intro-types",
  "areaId": "cpp-foundations",
  "title": "Tipos, valores e operações: o que cada símbolo quer dizer",
  "subtitle": "Escolher tipos básicos e prever expressões sem adivinhar. Exemplos pequenos, rastreamento guiado e prática verificável.",
  "tier": "fundamental",
  "layers": [
    "fundamentos",
    "cpp-padrao",
    "unreal"
  ],
  "duration": 45,
  "objectives": [
    "Reconhecer int, double e bool e escolher um tipo pelo significado.",
    "Avaliar divisão inteira, resto e parênteses.",
    "Distinguir inicializar, atribuir e converter um valor.",
    "Explicar a aplicação e seus limites na Unreal Engine."
  ],
  "prerequisites": [
    {
      "lessonId": "cerne-intro-first-program",
      "text": "Ter praticado a aula anterior ou pré-requisito indicado na trilha."
    }
  ],
  "concepts": [
    "cerne-intro-types-c1",
    "cerne-intro-types-c2",
    "cerne-intro-types-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "O problema de engenharia",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Você quer calcular a porcentagem de vida restante de um herói com 75 de 100 pontos. Em JavaScript, 75 / 100 dá 0.75. Em C++, com dois int, dá 0. O defeito pode passar despercebido se a barra de vida for calculada com a operação errada."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Objetivo",
          "text": "Escolher tipos básicos e prever expressões sem adivinhar."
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
          "text": "Um tipo informa quais valores e operações fazem sentido. int guarda inteiros com limites dependentes da implementação; double representa números de ponto flutuante, com aproximações; bool guarda true ou false. Em C++, o tipo dos operandos importa antes de atribuir o resultado."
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
              "Integer",
              "Número inteiro sem parte fracionária, como 75 ou -10."
            ],
            [
              "Floating point",
              "Representação numérica aproximada que permite frações."
            ],
            [
              "Boolean",
              "Tipo lógico com dois valores, true e false."
            ],
            [
              "Operand",
              "Valor utilizado por um operador em uma expressão."
            ],
            [
              "Integer division",
              "Divisão entre inteiros que descarta a parte fracionária."
            ],
            [
              "Remainder",
              "Resto de uma divisão entre valores inteiros."
            ],
            [
              "Narrowing",
              "Conversão que pode perder valores e que certas inicializações rejeitam."
            ],
            [
              "Precedence",
              "Regras que determinam como operadores se agrupam."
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
          "text": "Leia a operação de dentro para fora: parênteses, multiplicação/divisão/resto, depois soma/subtração. Divisão de dois inteiros trunca em direção a zero. O operador % calcula o resto de divisão inteira, não porcentagem. Quando um operando é double e outro int, o int é convertido para double nas operações simples aqui. Converter depois da divisão não recupera a fração perdida."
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
          "title": "Divisão inteira",
          "code": "#include <iostream>\n\nint main() {\n    int hp{75};\n    int maxHp{100};\n    std::cout << hp / maxHp << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 6,
              "text": "75/100 não chega a 1 como inteiro."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada do exemplo",
          "code": "0"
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
          "labId": "cerne-intro-types-trace"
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
          "text": "Inicialização com chaves, por exemplo int hp{100};, cria o valor inicial. A forma int hp{2.5}; é rejeitada por estreitamento (narrowing). Não use igualdade exata para resultados de cálculos de ponto flutuante em geral. Nesta aula escolhemos números simples, sem overflow ou imprecisão relevante. Tamanhos, limites e representação serão estudados na aula de memória. O tipo float também representa ponto flutuante; 30.0f é um literal float (o sufixo f distingue de double). char representa uma unidade de caractere, como a escrita entre aspas simples. std::string é um tipo da biblioteca padrão para texto, disponível pelo header <string>; não precisamos conhecer sua implementação agora."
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
          "title": "Divisão fracionária",
          "code": "#include <iostream>\n\nint main() {\n    int hp{75};\n    std::cout << hp / 100.0 << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 5,
              "text": "A conversão ocorre antes de dividir."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "0.75"
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Resto de munição",
          "code": "#include <iostream>\n\nint main() {\n    int rounds{17};\n    std::cout << rounds % 5 << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 5,
              "text": "O operador % não calcula percentual."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "2"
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
          "text": "No Blueprint, crie variáveis Integer e uma de ponto flutuante; conecte os pinos e compare a divisão inteira com a divisão em ponto flutuante. Não suponha que os tipos numéricos expostos no editor sejam idênticos em todas as versões. O princípio é escolher o tipo antes da operação."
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
      "title": "Barra zerada",
      "symptom": "A barra mostra 0 antes de morrer.",
      "cause": "Divisão inteira de hp pelo máximo.",
      "fix": "Converter um operando antes da divisão."
    },
    {
      "title": "Resto errado",
      "symptom": "Código imprime quociente.",
      "cause": "Uso de / em vez de %.",
      "fix": "Use % para sobra de inteiros."
    },
    {
      "title": "Conversão recusada",
      "symptom": "O compilador recusa int com chaves e fração.",
      "cause": "Conversão estreitante.",
      "fix": "Escolha double ou uma conversão deliberada."
    },
    {
      "title": "Prioridade errada",
      "symptom": "Dano total não coincide com a intenção.",
      "cause": "Expressão sem parênteses necessários.",
      "fix": "Agrupe explicitamente a operação desejada."
    }
  ],
  "comprehension": [
    {
      "id": "q1",
      "concepts": [
        "cerne-intro-types-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Qual tipo representa um estado ligado/desligado?",
      "explanation": "bool expressa dois estados lógicos.",
      "options": [
        {
          "text": "bool",
          "correct": true,
          "why": "bool expressa dois estados lógicos."
        },
        {
          "text": "double",
          "why": "Esta alternativa não corresponde à regra demonstrada. bool expressa dois estados lógicos."
        },
        {
          "text": "int obrigatório",
          "why": "Esta alternativa não corresponde à regra demonstrada. bool expressa dois estados lógicos."
        }
      ]
    },
    {
      "id": "q2",
      "concepts": [
        "cerne-intro-types-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Quanto resulta 9 / 4 com operandos int?",
      "explanation": "A divisão inteira trunca em direção a zero.",
      "options": [
        {
          "text": "2.25",
          "why": "Esta alternativa não corresponde à regra demonstrada. A divisão inteira trunca em direção a zero."
        },
        {
          "text": "3",
          "why": "Esta alternativa não corresponde à regra demonstrada. A divisão inteira trunca em direção a zero."
        },
        {
          "text": "2",
          "correct": true,
          "why": "A divisão inteira trunca em direção a zero."
        }
      ]
    },
    {
      "id": "q3",
      "concepts": [
        "cerne-intro-types-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Qual expressão conserva a fração de 3 dividido por 4?",
      "explanation": "O divisor double promove a operação a ponto flutuante.",
      "options": [
        {
          "text": "3 % 4",
          "why": "Esta alternativa não corresponde à regra demonstrada. O divisor double promove a operação a ponto flutuante."
        },
        {
          "text": "3 / 4.0",
          "correct": true,
          "why": "O divisor double promove a operação a ponto flutuante."
        },
        {
          "text": "3 / 4",
          "why": "Esta alternativa não corresponde à regra demonstrada. O divisor double promove a operação a ponto flutuante."
        }
      ]
    },
    {
      "id": "q4",
      "concepts": [
        "cerne-intro-types-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "O que 11 % 4 representa?",
      "explanation": "Dois grupos de quatro deixam três unidades.",
      "options": [
        {
          "text": "Resto 3",
          "correct": true,
          "why": "Dois grupos de quatro deixam três unidades."
        },
        {
          "text": "Percentual 44",
          "why": "Esta alternativa não corresponde à regra demonstrada. Dois grupos de quatro deixam três unidades."
        },
        {
          "text": "Quociente 2",
          "why": "Esta alternativa não corresponde à regra demonstrada. Dois grupos de quatro deixam três unidades."
        }
      ]
    },
    {
      "id": "q5",
      "concepts": [
        "cerne-intro-types-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Por que int v{2.5}; é rejeitado?",
      "explanation": "A inicialização por lista impede essa conversão de double para int.",
      "options": [
        {
          "text": "Falta de main",
          "why": "Esta alternativa não corresponde à regra demonstrada. A inicialização por lista impede essa conversão de double para int."
        },
        {
          "text": "Resto inválido",
          "why": "Esta alternativa não corresponde à regra demonstrada. A inicialização por lista impede essa conversão de double para int."
        },
        {
          "text": "Conversão estreitante",
          "correct": true,
          "why": "A inicialização por lista impede essa conversão de double para int."
        }
      ]
    },
    {
      "id": "q6",
      "concepts": [
        "cerne-intro-types-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Qual operação é agrupada primeiro em 2 + 3 * 4?",
      "explanation": "Multiplicação tem precedência sobre adição.",
      "options": [
        {
          "text": "Nenhuma",
          "why": "Esta alternativa não corresponde à regra demonstrada. Multiplicação tem precedência sobre adição."
        },
        {
          "text": "3 * 4",
          "correct": true,
          "why": "Multiplicação tem precedência sobre adição."
        },
        {
          "text": "2 + 3",
          "why": "Esta alternativa não corresponde à regra demonstrada. Multiplicação tem precedência sobre adição."
        }
      ]
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Barra de vida",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cerne-intro-types-c1",
        "cerne-intro-types-c3"
      ],
      "prompt": "Calcule uma razão fracionária de 50 para 100.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '0.5\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nint main() {\n    int hp{50};\n    std::cout << hp / 100 << \"\\n\";\n    return 0;\n}",
      "expectedStdout": "0.5\n",
      "hints": [
        "Verifique os tipos antes da divisão.",
        "Troque o divisor por 100.0."
      ],
      "solution": {
        "code": "#include <iostream>\n\nint main() {\n    int hp{50};\n    std::cout << hp / 100.0 << \"\\n\";\n    return 0;\n}",
        "explanation": "A expressão com double conserva a parte fracionária; alterar apenas o tipo de uma variável que recebe a divisão inteira não corrigiria a operação."
      }
    },
    {
      "id": "ex-2",
      "title": "Packs de munição",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cerne-intro-types-c2",
        "cerne-intro-types-c3"
      ],
      "prompt": "Com 23 munições e pacotes de 6, imprima quantas sobram.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '5\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nint main() {\n    int ammo{23};\n    std::cout << ammo / 6 << \"\\n\";\n    return 0;\n}",
      "expectedStdout": "5\n",
      "hints": [
        "O quociente não é a sobra.",
        "Use o operador de resto %."
      ],
      "solution": {
        "code": "#include <iostream>\n\nint main() {\n    int ammo{23};\n    std::cout << ammo % 6 << \"\\n\";\n    return 0;\n}",
        "explanation": "O quociente inteiro é 3; três pacotes consomem 18 unidades e restam 5. O operador % calcula diretamente esse resto."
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
      "goal": "Escolher tipos básicos e prever expressões sem adivinhar.",
      "steps": [
        "No Blueprint, crie uma variável Integer com valor 75.",
        "Monte uma divisão inteira e outra de ponto flutuante usando 100 e 100.0 conforme o tipo do nó.",
        "Use Print String para observar cada valor e documente os tipos dos pinos."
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
      "text": "Defina três atributos de um personagem com tipos distintos. Teste dois valores de cada e explique uma conversão que deve ser evitada.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice",
      "concepts": [
        "cerne-intro-types-c1"
      ],
      "skill": "design",
      "kind": "choice",
      "prompt": "Atribuir 1/2 a double corrige o cálculo?",
      "explanation": "O tipo da variável de destino não muda retroativamente a expressão.",
      "options": [
        {
          "text": "Sim, sempre",
          "why": "Esta alternativa não corresponde à regra demonstrada. O tipo da variável de destino não muda retroativamente a expressão."
        },
        {
          "text": "Só no Blueprint",
          "why": "Esta alternativa não corresponde à regra demonstrada. O tipo da variável de destino não muda retroativamente a expressão."
        },
        {
          "text": "Não, a divisão já ocorreu como int",
          "correct": true,
          "why": "O tipo da variável de destino não muda retroativamente a expressão."
        }
      ]
    },
    {
      "id": "m-predict-1",
      "concepts": [
        "cerne-intro-types-c1"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Preveja a saída de 17 / 5.",
      "explanation": "O resultado esperado é 3. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "3"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-2",
      "concepts": [
        "cerne-intro-types-c2"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Preveja a saída de (2 + 3) * 4.",
      "explanation": "O resultado esperado é 20. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "20"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-3",
      "concepts": [
        "cerne-intro-types-c3"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Preveja a saída de 7 % 3.",
      "explanation": "O resultado esperado é 1. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "1"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-order",
      "concepts": [
        "cerne-intro-types-c2"
      ],
      "skill": "explain",
      "kind": "order",
      "prompt": "Ordene os passos do procedimento ensinado nesta aula.",
      "explanation": "A sequência respeita as dependências entre as operações: Escolher operandos e seus tipos → Avaliar a expressão respeitando precedência → Inicializar o resultado ou imprimi-lo.",
      "items": [
        "Escolher operandos e seus tipos",
        "Avaliar a expressão respeitando precedência",
        "Inicializar o resultado ou imprimi-lo"
      ]
    },
    {
      "id": "m-lines",
      "concepts": [
        "cerne-intro-types-c3"
      ],
      "skill": "debug",
      "kind": "lines",
      "prompt": "A barra de vida de 75/100 precisa representar 0.75, mas o valor calculado é zero. Marque a linha que precisa ser corrigida.",
      "explanation": "A linha indicada é responsável pelo problema. O cálculo da linha 2 usa dois operandos int.",
      "code": {
        "context": "cpp-standard",
        "title": "Trecho para revisão (não execute se inválido)",
        "code": "int hp{75};\ndouble ratio = hp / 100;\nstd::cout << ratio;"
      },
      "correctLines": [
        2
      ]
    },
    {
      "id": "m-multi",
      "concepts": [
        "cerne-intro-types-c1"
      ],
      "skill": "review",
      "kind": "multi",
      "prompt": "Selecione todas as afirmações tecnicamente corretas sobre Tipos, valores e operações: o que cada símbolo quer dizer.",
      "explanation": "Corretas: Um literal 2.0 tem tipo double. 7 % 4 vale 3. As demais não são garantidas pela linguagem ou pelo modelo.",
      "options": [
        {
          "text": "Um literal 2.0 tem tipo double.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "5 / 2 vale 2.5 em C++.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        },
        {
          "text": "7 % 4 vale 3.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "Todo double representa qualquer fração exatamente.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        }
      ]
    },
    {
      "id": "m-open",
      "concepts": [
        "cerne-intro-types-c3"
      ],
      "skill": "investigate",
      "kind": "open",
      "prompt": "Projete os tipos de vida, porcentagem e estado de uma porta. Justifique a divisão.",
      "explanation": "Compare a solução com cada critério da rubrica; a intenção é defender a decisão, não memorizar uma frase.",
      "rubric": [
        "Vida inteira para pontos discretos.",
        "Razão de ponto flutuante e divisor não inteiro.",
        "bool para porta aberta."
      ],
      "modelAnswer": "Use int para pontos, double para razão calculada com pelo menos um operando double e bool para a porta. Explique o que aconteceria se dividisse dois inteiros."
    }
  ],
  "summary": [
    "Reconhecer int, double e bool e escolher um tipo pelo significado.",
    "Avaliar divisão inteira, resto e parênteses.",
    "Distinguir inicializar, atribuir e converter um valor.",
    "75/100 não chega a 1 como inteiro.",
    "A conversão ocorre antes de dividir.",
    "O operador % não calcula percentual."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "O que significa Integer neste contexto?",
      "back": "Número inteiro sem parte fracionária, como 75 ou -10.",
      "concepts": [
        "cerne-intro-types-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "O que significa Floating point neste contexto?",
      "back": "Representação numérica aproximada que permite frações.",
      "concepts": [
        "cerne-intro-types-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "O que significa Boolean neste contexto?",
      "back": "Tipo lógico com dois valores, true e false.",
      "concepts": [
        "cerne-intro-types-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "O que significa Operand neste contexto?",
      "back": "Valor utilizado por um operador em uma expressão.",
      "concepts": [
        "cerne-intro-types-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "O que significa Integer division neste contexto?",
      "back": "Divisão entre inteiros que descarta a parte fracionária.",
      "concepts": [
        "cerne-intro-types-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "O que significa Remainder neste contexto?",
      "back": "Resto de uma divisão entre valores inteiros.",
      "concepts": [
        "cerne-intro-types-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "O que significa Narrowing neste contexto?",
      "back": "Conversão que pode perder valores e que certas inicializações rejeitam.",
      "concepts": [
        "cerne-intro-types-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "O que significa Precedence neste contexto?",
      "back": "Regras que determinam como operadores se agrupam.",
      "concepts": [
        "cerne-intro-types-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cerne-intro-types-term-1",
      "term": "Integer",
      "definition": "Número inteiro sem parte fracionária, como 75 ou -10.",
      "usage": "Use an integer for ammunition."
    },
    {
      "id": "cerne-intro-types-term-2",
      "term": "Floating point",
      "definition": "Representação numérica aproximada que permite frações.",
      "usage": "Use floating point for a ratio."
    },
    {
      "id": "cerne-intro-types-term-3",
      "term": "Boolean",
      "definition": "Tipo lógico com dois valores, true e false.",
      "usage": "The boolean indicates whether a door is open."
    },
    {
      "id": "cerne-intro-types-term-4",
      "term": "Operand",
      "definition": "Valor utilizado por um operador em uma expressão.",
      "usage": "Both operands are integers."
    },
    {
      "id": "cerne-intro-types-term-5",
      "term": "Integer division",
      "definition": "Divisão entre inteiros que descarta a parte fracionária.",
      "usage": "Integer division truncates toward zero."
    },
    {
      "id": "cerne-intro-types-term-6",
      "term": "Remainder",
      "definition": "Resto de uma divisão entre valores inteiros.",
      "usage": "The remainder is two."
    },
    {
      "id": "cerne-intro-types-term-7",
      "term": "Narrowing",
      "definition": "Conversão que pode perder valores e que certas inicializações rejeitam.",
      "usage": "List initialization rejects narrowing."
    },
    {
      "id": "cerne-intro-types-term-8",
      "term": "Precedence",
      "definition": "Regras que determinam como operadores se agrupam.",
      "usage": "Parentheses make precedence explicit."
    }
  ],
  "references": [
    {
      "title": "Tipos fundamentais",
      "url": "https://en.cppreference.com/w/cpp/language/types",
      "source": "cppreference"
    },
    {
      "title": "Operadores aritméticos",
      "url": "https://en.cppreference.com/w/cpp/language/operator_arithmetic",
      "source": "cppreference"
    },
    {
      "title": "Inicialização por lista",
      "url": "https://en.cppreference.com/w/cpp/language/list_initialization",
      "source": "cppreference"
    },
    {
      "title": "Conversões implícitas",
      "url": "https://en.cppreference.com/w/cpp/language/implicit_conversion",
      "source": "cppreference"
    },
    {
      "title": "Blueprint Variables",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/blueprint-variables-in-unreal-engine?application_version=5.8",
      "source": "Epic"
    }
  ]
};
