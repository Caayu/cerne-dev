import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cerne-intro-functions",
  "areaId": "cpp-foundations",
  "title": "Funções, parâmetros e resultados",
  "subtitle": "Definir, chamar e ler funções pequenas em C++. Exemplos pequenos, rastreamento guiado e prática verificável.",
  "tier": "fundamental",
  "layers": [
    "fundamentos",
    "cpp-padrao",
    "unreal"
  ],
  "duration": 45,
  "objectives": [
    "Identificar nome, tipo de retorno e lista de parâmetros.",
    "Distinguir argumentos de parâmetros e passagem por valor.",
    "Distinguir devolver um valor de imprimir ou modificar estado.",
    "Explicar a aplicação e seus limites na Unreal Engine."
  ],
  "prerequisites": [
    {
      "lessonId": "cerne-intro-loops",
      "text": "Ter praticado a aula anterior ou pré-requisito indicado na trilha."
    }
  ],
  "concepts": [
    "cerne-intro-functions-c1",
    "cerne-intro-functions-c2",
    "cerne-intro-functions-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "O problema de engenharia",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Uma regra de dano será usada por três inimigos. Repetir a fórmula em cada lugar cria versões divergentes. Uma função recebe os valores necessários e devolve um resultado que cada chamador pode utilizar."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Objetivo",
          "text": "Definir, chamar e ler funções pequenas em C++."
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
          "text": "Na definição int damage(int base, int bonus) { return base + bonus; }, int antes do nome é o tipo do resultado; base e bonus são parâmetros com tipo declarado. A chamada damage(10, 3) fornece argumentos concretos. return devolve o resultado para a expressão que chamou a função."
        },
        {
          "type": "table",
          "head": [
            "Termo (inglês)",
            "Significado nesta aula"
          ],
          "rows": [
            [
              "Function definition",
              "Corpo e declaração que estabelecem a implementação de uma função."
            ],
            [
              "Return type",
              "Tipo do valor devolvido pela função; void significa ausência de valor."
            ],
            [
              "Parameter",
              "Nome e tipo de um valor recebido dentro da função."
            ],
            [
              "Argument",
              "Expressão fornecida pelo chamador a um parâmetro."
            ],
            [
              "Function call",
              "Expressão que solicita a execução de uma função."
            ],
            [
              "Pass by value",
              "Parâmetro inicializado com valor do argumento, sem alias para o int original."
            ],
            [
              "Return statement",
              "Instrução que encerra a função e, quando apropriado, devolve um valor."
            ],
            [
              "Side effect",
              "Alteração observável além do valor devolvido, como escrever na saída."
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
          "text": "Em passagem por valor, o parâmetro é um objeto inicializado a partir do argumento; modificar um parâmetro int não modifica a variável original. A função deve estar declarada antes de seu uso. Por enquanto defina-a acima de main. void indica ausência de valor de retorno; uma função void ainda pode produzir efeitos, como escrever no console."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Rastreamento de estados do caso apresentado em Funções, parâmetros e resultados.",
          "simplified": "Diagrama de estados selecionados para estudo; não representa todo o código de máquina nem a execução interna de um compilador.",
          "wide": true
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Dano reutilizável",
          "code": "#include <iostream>\n\nint damage(int base, int bonus) { return base + bonus; }\n\nint main() {\n    std::cout << damage(10,3) << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 6,
              "text": "O chamador utiliza o resultado."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada do exemplo",
          "code": "13"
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
          "labId": "cerne-intro-functions-trace"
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
          "text": "A palavra assinatura costuma referir-se ao nome e aos tipos relevantes para distinguir funções; o tipo de retorno não permite sozinho diferenciar overloads de funções comuns. Não confundimos a descrição da interface com toda a definição. A regra de dano deve retornar um resultado, separando cálculo de apresentação. Ponteiros, referências e overloads serão aprofundados depois."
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
          "title": "Cópia do inteiro",
          "code": "#include <iostream>\n\nvoid reduce(int hp) { hp -= 5; std::cout << hp << \"\\n\"; }\n\nint main() {\n    int hp{20};\n    reduce(hp);\n    std::cout << hp << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 8,
              "text": "O parâmetro não é um alias da variável."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "15\n20"
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Capturando o retorno",
          "code": "#include <iostream>\n\nint reduce(int hp) { return hp - 5; }\n\nint main() {\n    int hp{20};\n    hp = reduce(hp);\n    std::cout << hp << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 8,
              "text": "A mudança do original é explícita."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "15"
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
          "text": "Crie uma função Blueprint com entradas Base e Bonus e uma saída Result, todos inteiros. Some entradas e conecte o retorno. Compare a ideia de pinos de entrada e saída com os parâmetros e o return de C++; não é uma tradução automática entre as duas ferramentas."
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "Retorno ignorado",
      "symptom": "Vida não mudou.",
      "cause": "Chamador descartou resultado.",
      "fix": "Atribua o retorno."
    },
    {
      "title": "Nome desconhecido",
      "symptom": "Compilador não encontra função.",
      "cause": "Não há declaração visível.",
      "fix": "Defina antes da chamada."
    },
    {
      "title": "Tipo errado",
      "symptom": "Retorno não corresponde ao contrato.",
      "cause": "Tipo ou expressão incompatível.",
      "fix": "Leia o tipo de retorno."
    },
    {
      "title": "Impressão acoplada",
      "symptom": "Não consegue testar cálculo separadamente.",
      "cause": "Cálculo e exibição misturados.",
      "fix": "Retorne resultado e imprima no chamador."
    }
  ],
  "comprehension": [
    {
      "id": "q1",
      "concepts": [
        "cerne-intro-functions-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Em int sum(int a,int b), qual é o tipo de retorno?",
      "explanation": "O tipo antes do nome descreve o retorno.",
      "options": [
        {
          "text": "int",
          "correct": true,
          "why": "O tipo antes do nome descreve o retorno."
        },
        {
          "text": "sum",
          "why": "Esta alternativa não corresponde à regra demonstrada. O tipo antes do nome descreve o retorno."
        },
        {
          "text": "void",
          "why": "Esta alternativa não corresponde à regra demonstrada. O tipo antes do nome descreve o retorno."
        }
      ]
    },
    {
      "id": "q2",
      "concepts": [
        "cerne-intro-functions-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Na chamada sum(2,3), o que são 2 e 3?",
      "explanation": "São valores fornecidos pelo chamador.",
      "options": [
        {
          "text": "Nomes dos parâmetros",
          "why": "Esta alternativa não corresponde à regra demonstrada. São valores fornecidos pelo chamador."
        },
        {
          "text": "Tipos",
          "why": "Esta alternativa não corresponde à regra demonstrada. São valores fornecidos pelo chamador."
        },
        {
          "text": "Argumentos",
          "correct": true,
          "why": "São valores fornecidos pelo chamador."
        }
      ]
    },
    {
      "id": "q3",
      "concepts": [
        "cerne-intro-functions-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Qual instrução devolve um resultado?",
      "explanation": "return encerra a função e devolve o valor.",
      "options": [
        {
          "text": "if",
          "why": "Esta alternativa não corresponde à regra demonstrada. return encerra a função e devolve o valor."
        },
        {
          "text": "return",
          "correct": true,
          "why": "return encerra a função e devolve o valor."
        },
        {
          "text": "std::cout",
          "why": "Esta alternativa não corresponde à regra demonstrada. return encerra a função e devolve o valor."
        }
      ]
    },
    {
      "id": "q4",
      "concepts": [
        "cerne-intro-functions-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Modificar um parâmetro int por valor modifica a variável original?",
      "explanation": "O parâmetro é um objeto distinto.",
      "options": [
        {
          "text": "Não",
          "correct": true,
          "why": "O parâmetro é um objeto distinto."
        },
        {
          "text": "Sempre",
          "why": "Esta alternativa não corresponde à regra demonstrada. O parâmetro é um objeto distinto."
        },
        {
          "text": "Só quando zero",
          "why": "Esta alternativa não corresponde à regra demonstrada. O parâmetro é um objeto distinto."
        }
      ]
    },
    {
      "id": "q5",
      "concepts": [
        "cerne-intro-functions-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "O que significa void como tipo de retorno?",
      "explanation": "Uma função void ainda pode ter efeitos.",
      "options": [
        {
          "text": "Não executa nada",
          "why": "Esta alternativa não corresponde à regra demonstrada. Uma função void ainda pode ter efeitos."
        },
        {
          "text": "Não aceita parâmetros",
          "why": "Esta alternativa não corresponde à regra demonstrada. Uma função void ainda pode ter efeitos."
        },
        {
          "text": "Não devolve valor",
          "correct": true,
          "why": "Uma função void ainda pode ter efeitos."
        }
      ]
    },
    {
      "id": "q6",
      "concepts": [
        "cerne-intro-functions-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Por que definir a função acima de main neste exemplo?",
      "explanation": "O nome deve estar declarado antes de uso.",
      "options": [
        {
          "text": "main não pode chamar funções",
          "why": "Esta alternativa não corresponde à regra demonstrada. O nome deve estar declarado antes de uso."
        },
        {
          "text": "O compilador já conhece a declaração na chamada",
          "correct": true,
          "why": "O nome deve estar declarado antes de uso."
        },
        {
          "text": "A CPU só lê de cima para baixo",
          "why": "Esta alternativa não corresponde à regra demonstrada. O nome deve estar declarado antes de uso."
        }
      ]
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Dano de espada",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cerne-intro-functions-c1",
        "cerne-intro-functions-c3"
      ],
      "prompt": "Implemente uma função que some dano base e bônus; a chamada 12,8 deve imprimir 20.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '20\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\n// O corpo desta função devolve um resultado que contradiz o enunciado.\n// Revise como os dois parâmetros devem ser combinados.\nint damage(int base, int bonus) { return base - bonus; }\n\nint main() {\n    std::cout << damage(12,8) << \"\\n\";\n    return 0;\n}",
      "expectedStdout": "20\n",
      "hints": [
        "Os valores chegam por parâmetros.",
        "Retorne base + bonus."
      ],
      "solution": {
        "code": "#include <iostream>\n\n// base e bonus recebem cópias dos argumentos da chamada. A função só calcula\n// a soma e a devolve; não imprime nem altera nada fora dela.\nint damage(int base, int bonus) { return base + bonus; }\n\nint main() {\n    // A chamada damage(12,8) é substituída pelo valor devolvido, que então é\n    // exibido.\n    std::cout << damage(12,8) << \"\\n\";\n    return 0;\n}",
        "explanation": "A função retorna a soma, sem precisar conhecer a interface que irá exibir o resultado. O chamador imprime o valor retornado."
      }
    },
    {
      "id": "ex-2",
      "title": "Aplicar dano",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cerne-intro-functions-c2",
        "cerne-intro-functions-c3"
      ],
      "prompt": "Atualize a vida no chamador a partir do retorno de reduce; imprima 15.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '15\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nint reduce(int hp) { return hp - 5; }\n\nint main() {\n    int hp{20};\n    // A função calcula um novo valor, mas o que acontece com ele aqui? Faça a\n    // variável de main refletir o resultado, sem alterar reduce.\n    reduce(hp);\n    std::cout << hp << \"\\n\";\n    return 0;\n}",
      "expectedStdout": "15\n",
      "hints": [
        "A função retorna um valor.",
        "Atribua o retorno à variável hp."
      ],
      "solution": {
        "code": "#include <iostream>\n\n// O parâmetro é uma cópia (passagem por valor): calcular hp - 5 aqui não\n// altera a variável de quem chamou.\nint reduce(int hp) { return hp - 5; }\n\nint main() {\n    // Variável de main, distinta do parâmetro de mesmo nome.\n    int hp{20};\n    // O valor devolvido é atribuído à variável do chamador. Sem a atribuição, o\n    // resultado seria calculado e descartado.\n    hp = reduce(hp);\n    // Mostra o estado já atualizado.\n    std::cout << hp << \"\\n\";\n    return 0;\n}",
        "explanation": "A função recebe uma cópia e devolve a vida reduzida. A variável original só é atualizada pela atribuição explícita no chamador."
      }
    },
    {
      "id": "ex-function-cases",
      "title": "Cura limitada por função",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cerne-intro-functions-c1",
        "cerne-intro-functions-c2",
        "cerne-intro-functions-c3"
      ],
      "prompt": "Implemente heal(hp,amount,maximum) para retornar hp+amount limitado ao maximum. Leia três inteiros pequenos não negativos, com hp<=maximum. O editor fornece entradas por stdin; use std::cin e imprima apenas o resultado exigido.",
      "requirements": [
        "Não modifique estado externo.",
        "Use if para limitar resultado."
      ],
      "starter": "#include <iostream>\nint heal(int hp,int amount,int maximum) {\n    // A linha (void)maximum só evita o aviso de parâmetro não usado. Você pode\n    // removê-la quando passar a usar maximum.\n    (void)maximum;\n    // Calcule a vida que o personagem teria com a cura e guarde-a.\n\n    // Se esse valor ultrapassar o limite recebido, devolva o próprio limite.\n\n    // Caso contrário, devolva o valor calculado (o return abaixo pode ser\n    // adaptado para isso).\n\n    return hp+amount;\n}\nint main() {\n    int hp{},amount{},maximum{};\n    if(!(std::cin>>hp>>amount>>maximum))return 1;\n    std::cout<<heal(hp,amount,maximum)<<\"\\n\";\n}\n",
      "expectedStdout": "25\n",
      "testCases": [
        {
          "label": "Normal",
          "stdin": "20 5 100\n",
          "expectedStdout": "25\n"
        },
        {
          "label": "Acima",
          "stdin": "90 25 100\n",
          "expectedStdout": "100\n"
        },
        {
          "label": "Exato",
          "stdin": "50 50 100\n",
          "expectedStdout": "100\n"
        },
        {
          "label": "Cheio",
          "stdin": "100 5 100\n",
          "expectedStdout": "100\n"
        }
      ],
      "hints": [
        "Calcule novo hp em variável local.",
        "Se novo hp > maximum, retorne maximum."
      ],
      "solution": {
        "code": "#include <iostream>\nint heal(int hp,int amount,int maximum) {\n    // Guarda a soma em uma variável local para testá-la sem repetir a conta.\n    int result=hp+amount;\n    // return encerra a função imediatamente: a cura excedente é descartada. Com\n    // igualdade o if não entra, e a linha seguinte devolve o mesmo número.\n    if(result>maximum)return maximum;\n    // Caminho sem excesso. Nada externo foi modificado: os parâmetros são cópias.\n    return result;\n}\nint main() {\n    int hp{},amount{},maximum{};\n    // Lê os três inteiros; encerra com erro se a entrada não puder ser lida.\n    if(!(std::cin>>hp>>amount>>maximum))return 1;\n    // A função calcula e main decide o que fazer com o resultado: aqui, exibir.\n    std::cout<<heal(hp,amount,maximum)<<\"\\n\";\n}\n",
        "explanation": "A função representa uma regra independente de I/O. O retorno é limitado ao teto do domínio. Casos normais e fronteiras demonstram por que apenas testar uma entrada não verifica a regra completa."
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
      "goal": "Definir, chamar e ler funções pequenas em C++.",
      "steps": [
        "Crie função Blueprint com dois inputs inteiros e output inteiro.",
        "Ligue um nó de soma ao retorno.",
        "Chame com 10 e 3, imprima o resultado e teste outra entrada."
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
      "text": "Implemente regras de dano e cura como funções independentes; escreva três casos por função.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice",
      "concepts": [
        "cerne-intro-functions-c1"
      ],
      "skill": "design",
      "kind": "choice",
      "prompt": "Qual interface separa cálculo de exibição?",
      "explanation": "Retornar dados permite que chamadores escolham como apresentá-los.",
      "options": [
        {
          "text": "void printEverything()",
          "why": "Esta alternativa não corresponde à regra demonstrada. Retornar dados permite que chamadores escolham como apresentá-los."
        },
        {
          "text": "Uma função sem retorno que só imprime",
          "why": "Esta alternativa não corresponde à regra demonstrada. Retornar dados permite que chamadores escolham como apresentá-los."
        },
        {
          "text": "int calculate(int base)",
          "correct": true,
          "why": "Retornar dados permite que chamadores escolham como apresentá-los."
        }
      ]
    },
    {
      "id": "m-predict-1",
      "concepts": [
        "cerne-intro-functions-c1"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Qual retorno de int f(int x){return x*2;} ao chamar f(6)?",
      "explanation": "O resultado esperado é 12. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "12"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-2",
      "concepts": [
        "cerne-intro-functions-c2"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Qual retorno de int f(int x,int y){return x-y;} ao chamar f(8,3)?",
      "explanation": "O resultado esperado é 5. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "5"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-3",
      "concepts": [
        "cerne-intro-functions-c3"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Se hp=30 e hp=f(hp), com f retornando hp-10, qual hp final?",
      "explanation": "O resultado esperado é 20. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "20"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-order",
      "concepts": [
        "cerne-intro-functions-c2"
      ],
      "skill": "explain",
      "kind": "order",
      "prompt": "Organize os passos para aplicar o mecanismo de Funções, parâmetros e resultados no caso estudado.",
      "explanation": "A sequência respeita as dependências entre as operações: Fornecer argumentos na chamada → Inicializar parâmetros a partir dos argumentos → Executar o corpo → Devolver o resultado ao chamador.",
      "items": [
        "Fornecer argumentos na chamada",
        "Inicializar parâmetros a partir dos argumentos",
        "Executar o corpo",
        "Devolver o resultado ao chamador"
      ]
    },
    {
      "id": "m-lines",
      "concepts": [
        "cerne-intro-functions-c3"
      ],
      "skill": "debug",
      "kind": "lines",
      "prompt": "O chamador deveria atualizar hp com o valor devolvido pela função, mas não atualiza. Marque a linha que precisa ser corrigida.",
      "explanation": "A linha indicada é responsável pelo problema. O retorno foi descartado; a intenção é atualizar hp.",
      "code": {
        "context": "cpp-standard",
        "title": "Trecho para revisão (não execute se inválido)",
        "code": "int reduce(int hp) { return hp - 5; }\nint hp{20};\nreduce(hp);\nstd::cout << hp;"
      },
      "correctLines": [
        3
      ]
    },
    {
      "id": "m-multi",
      "concepts": [
        "cerne-intro-functions-c1"
      ],
      "skill": "review",
      "kind": "multi",
      "prompt": "Selecione todas as afirmações tecnicamente corretas sobre Funções, parâmetros e resultados.",
      "explanation": "Corretas: Parâmetro int por valor é independente do argumento original. return e impressão são operações distintas. As demais não são garantidas pela linguagem ou pelo modelo.",
      "options": [
        {
          "text": "Parâmetro int por valor é independente do argumento original.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "void proíbe efeitos colaterais.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        },
        {
          "text": "return e impressão são operações distintas.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "O tipo de retorno sozinho diferencia overloads comuns.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        }
      ]
    },
    {
      "id": "m-open",
      "concepts": [
        "cerne-intro-functions-c3"
      ],
      "skill": "investigate",
      "kind": "open",
      "prompt": "Projete uma função que calcule cura limitada ao máximo. Descreva assinatura, retorno e dois testes.",
      "explanation": "Compare a solução com cada critério da rubrica; a intenção é defender a decisão, não memorizar uma frase.",
      "rubric": [
        "Receber vida, cura e máximo.",
        "Retornar vida limitada sem depender de console.",
        "Testar cura que ultrapassa o máximo e que não ultrapassa."
      ],
      "modelAnswer": "Use int heal(int hp,int amount,int maxHp), calcule a soma para entradas pequenas válidas e limite ao máximo com if. Teste (80,30,100)=100 e (40,20,100)=60."
    }
  ],
  "summary": [
    "Identificar nome, tipo de retorno e lista de parâmetros.",
    "Distinguir argumentos de parâmetros e passagem por valor.",
    "Distinguir devolver um valor de imprimir ou modificar estado.",
    "O chamador utiliza o resultado.",
    "O parâmetro não é um alias da variável.",
    "A mudança do original é explícita."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "O que significa Function definition neste contexto?",
      "back": "Corpo e declaração que estabelecem a implementação de uma função.",
      "concepts": [
        "cerne-intro-functions-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "O que significa Return type neste contexto?",
      "back": "Tipo do valor devolvido pela função; void significa ausência de valor.",
      "concepts": [
        "cerne-intro-functions-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "O que significa Parameter neste contexto?",
      "back": "Nome e tipo de um valor recebido dentro da função.",
      "concepts": [
        "cerne-intro-functions-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "O que significa Argument neste contexto?",
      "back": "Expressão fornecida pelo chamador a um parâmetro.",
      "concepts": [
        "cerne-intro-functions-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "O que significa Function call neste contexto?",
      "back": "Expressão que solicita a execução de uma função.",
      "concepts": [
        "cerne-intro-functions-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "O que significa Pass by value neste contexto?",
      "back": "Parâmetro inicializado com valor do argumento, sem alias para o int original.",
      "concepts": [
        "cerne-intro-functions-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "O que significa Return statement neste contexto?",
      "back": "Instrução que encerra a função e, quando apropriado, devolve um valor.",
      "concepts": [
        "cerne-intro-functions-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "O que significa Side effect neste contexto?",
      "back": "Alteração observável além do valor devolvido, como escrever na saída.",
      "concepts": [
        "cerne-intro-functions-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cerne-intro-functions-term-1",
      "term": "Function definition",
      "definition": "Corpo e declaração que estabelecem a implementação de uma função.",
      "usage": "Read the function definition first."
    },
    {
      "id": "cerne-intro-functions-term-2",
      "term": "Return type",
      "definition": "Tipo do valor devolvido pela função; void significa ausência de valor.",
      "usage": "The return type is int."
    },
    {
      "id": "cerne-intro-functions-term-3",
      "term": "Parameter",
      "definition": "Nome e tipo de um valor recebido dentro da função.",
      "usage": "The function takes two parameters."
    },
    {
      "id": "cerne-intro-functions-term-4",
      "term": "Argument",
      "definition": "Expressão fornecida pelo chamador a um parâmetro.",
      "usage": "Pass the damage as an argument."
    },
    {
      "id": "cerne-intro-functions-term-5",
      "term": "Function call",
      "definition": "Expressão que solicita a execução de uma função.",
      "usage": "The call returns the total damage."
    },
    {
      "id": "cerne-intro-functions-term-6",
      "term": "Pass by value",
      "definition": "Parâmetro inicializado com valor do argumento, sem alias para o int original.",
      "usage": "Pass small scalar values by value."
    },
    {
      "id": "cerne-intro-functions-term-7",
      "term": "Return statement",
      "definition": "Instrução que encerra a função e, quando apropriado, devolve um valor.",
      "usage": "Return the computed result."
    },
    {
      "id": "cerne-intro-functions-term-8",
      "term": "Side effect",
      "definition": "Alteração observável além do valor devolvido, como escrever na saída.",
      "usage": "Printing is a side effect."
    }
  ],
  "references": [
    {
      "title": "Functions",
      "url": "https://en.cppreference.com/w/cpp/language/functions",
      "source": "cppreference"
    },
    {
      "title": "Function declaration",
      "url": "https://en.cppreference.com/w/cpp/language/function",
      "source": "cppreference"
    },
    {
      "title": "Return statement",
      "url": "https://en.cppreference.com/w/cpp/language/return",
      "source": "cppreference"
    },
    {
      "title": "Implicit conversions",
      "url": "https://en.cppreference.com/w/cpp/language/implicit_conversion",
      "source": "cppreference"
    },
    {
      "title": "Blueprint Functions",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/functions-in-unreal-engine?application_version=5.8",
      "source": "Epic"
    }
  ]
};
