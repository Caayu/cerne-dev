import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cerne-intro-loops",
  "areaId": "cpp-foundations",
  "title": "Laços, contadores e limites",
  "subtitle": "Rastrear for e while, evitando erros de fronteira. Exemplos pequenos, rastreamento guiado e prática verificável.",
  "tier": "fundamental",
  "layers": [
    "fundamentos",
    "cpp-padrao",
    "unreal"
  ],
  "duration": 45,
  "objectives": [
    "Reconhecer inicialização, condição e atualização do for.",
    "Manter um total atualizado a cada iteração.",
    "Testar limites, zero iterações e progresso do contador.",
    "Explicar a aplicação e seus limites na Unreal Engine."
  ],
  "prerequisites": [
    {
      "lessonId": "cerne-intro-conditions",
      "text": "Ter praticado a aula anterior ou pré-requisito indicado na trilha."
    }
  ],
  "concepts": [
    "cerne-intro-loops-c1",
    "cerne-intro-loops-c2",
    "cerne-intro-loops-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "O problema de engenharia",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Imagine conceder 10 pontos de experiência para cada um de cinco inimigos derrotados. Copiar a mesma instrução cinco vezes torna o código difícil de adaptar. Um laço descreve a repetição e seus limites."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Objetivo",
          "text": "Rastrear for e while, evitando erros de fronteira."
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
          "text": "for (int i = 0; i < 5; ++i) repete o corpo com i igual a 0, 1, 2, 3 e 4. A primeira parte inicializa uma vez; a condição é testada antes de cada iteração; ++i incrementa o contador ao final de cada iteração. while testa uma condição antes de cada execução. ++i incrementa i antes de produzir o valor da expressão; como descartamos esse resultado no for, aqui basta pensar em i=i+1. --i decrementa. xp += 10 equivale a somar dez e guardar o resultado em xp neste caso simples."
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
              "Loop",
              "Estrutura de controle que repete um conjunto de instruções."
            ],
            [
              "Iteration",
              "Uma execução individual do corpo de um laço."
            ],
            [
              "Counter",
              "Variável que acompanha o número ou índice da repetição."
            ],
            [
              "Increment",
              "Operação que aumenta o valor de uma variável."
            ],
            [
              "Accumulator",
              "Variável que agrega resultados ao longo das iterações."
            ],
            [
              "Exclusive bound",
              "Limite que não faz parte do intervalo percorrido."
            ],
            [
              "Off-by-one",
              "Erro de limite que executa uma iteração a mais ou a menos."
            ],
            [
              "Termination",
              "Propriedade de que a repetição eventualmente chega ao fim."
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
          "text": "Rastreie o estado numa tabela: contador no início, resultado do teste, alteração no corpo, incremento. Um acumulador começa em valor definido, como zero; a cada iteração acrescentamos a contribuição. O padrão [0,n) inclui zero e exclui n; ele se alinha com índices de sequências, que veremos posteriormente."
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
          "title": "Cinco recompensas",
          "code": "#include <iostream>\n\nint main() {\n    int xp{0};\n    for (int i = 0; i < 5; ++i) { xp += 10; }\n    std::cout << xp << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 6,
              "text": "+= soma ao valor existente."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada do exemplo",
          "code": "50"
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
          "labId": "cerne-intro-loops-trace"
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
          "text": "O erro off-by-one é executar uma iteração a mais ou a menos. Um while precisa de uma condição que possa ficar falsa. break termina o laço mais interno; continue pula para a próxima iteração, mas pode impedir uma atualização necessária em while. Custo cresce com quantidade de iterações e com o trabalho interno; não há duração fixa por laço."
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
          "title": "Consumir poções",
          "code": "#include <iostream>\n\nint main() {\n    int potions{3};\n    while (potions > 0) { --potions; }\n    std::cout << potions << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 6,
              "text": "while testa antes de executar."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "0"
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Nenhum inimigo",
          "code": "#include <iostream>\n\nint main() {\n    int xp{0};\n    for (int i = 0; i < 0; ++i) { xp += 10; }\n    std::cout << xp << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 6,
              "text": "Um for pode executar zero vezes."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "0"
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
          "text": "Compare o nó For Loop do Blueprint com o for de C++: confira a inclusão do último índice no nó da versão instalada. Para cinco repetições partindo de zero, use índices 0 a 4. Não confunda o limite exclusivo de i < 5 com um parâmetro de último índice."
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
      "title": "Recompensa duplicada",
      "symptom": "Total é maior que esperado.",
      "cause": "Limite inclusivo incorreto.",
      "fix": "Rastreie índices."
    },
    {
      "title": "Loop infinito",
      "symptom": "Programa não termina.",
      "cause": "Condição nunca muda.",
      "fix": "Garanta progresso."
    },
    {
      "title": "Total não confiável",
      "symptom": "Resultado varia inesperadamente.",
      "cause": "Acumulador não inicializado.",
      "fix": "Inicialize antes do laço."
    },
    {
      "title": "Última unidade perdida",
      "symptom": "Contagem termina em 1.",
      "cause": "Limite do while errado.",
      "fix": "Teste exatamente a fronteira."
    }
  ],
  "comprehension": [
    {
      "id": "q1",
      "concepts": [
        "cerne-intro-loops-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Quantas vezes executa for(int i=0;i<3;++i)?",
      "explanation": "São os índices 0, 1 e 2.",
      "options": [
        {
          "text": "3",
          "correct": true,
          "why": "São os índices 0, 1 e 2."
        },
        {
          "text": "4",
          "why": "Esta alternativa não corresponde à regra demonstrada. São os índices 0, 1 e 2."
        },
        {
          "text": "2",
          "why": "Esta alternativa não corresponde à regra demonstrada. São os índices 0, 1 e 2."
        }
      ]
    },
    {
      "id": "q2",
      "concepts": [
        "cerne-intro-loops-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "O que ++i faz?",
      "explanation": "O incremento modifica o contador.",
      "options": [
        {
          "text": "Compara i",
          "why": "Esta alternativa não corresponde à regra demonstrada. O incremento modifica o contador."
        },
        {
          "text": "Cria outra variável",
          "why": "Esta alternativa não corresponde à regra demonstrada. O incremento modifica o contador."
        },
        {
          "text": "Incrementa i",
          "correct": true,
          "why": "O incremento modifica o contador."
        }
      ]
    },
    {
      "id": "q3",
      "concepts": [
        "cerne-intro-loops-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "O corpo de while(false) executa quantas vezes?",
      "explanation": "O teste precede o corpo.",
      "options": [
        {
          "text": "Infinitas",
          "why": "Esta alternativa não corresponde à regra demonstrada. O teste precede o corpo."
        },
        {
          "text": "0",
          "correct": true,
          "why": "O teste precede o corpo."
        },
        {
          "text": "1",
          "why": "Esta alternativa não corresponde à regra demonstrada. O teste precede o corpo."
        }
      ]
    },
    {
      "id": "q4",
      "concepts": [
        "cerne-intro-loops-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Um acumulador de soma deve começar em quê?",
      "explanation": "Zero é o elemento neutro da soma.",
      "options": [
        {
          "text": "0",
          "correct": true,
          "why": "Zero é o elemento neutro da soma."
        },
        {
          "text": "Valor indeterminado",
          "why": "Esta alternativa não corresponde à regra demonstrada. Zero é o elemento neutro da soma."
        },
        {
          "text": "Sempre 1",
          "why": "Esta alternativa não corresponde à regra demonstrada. Zero é o elemento neutro da soma."
        }
      ]
    },
    {
      "id": "q5",
      "concepts": [
        "cerne-intro-loops-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Qual o efeito de break dentro de um laço?",
      "explanation": "break sai do laço que o contém.",
      "options": [
        {
          "text": "Encerra qualquer programa",
          "why": "Esta alternativa não corresponde à regra demonstrada. break sai do laço que o contém."
        },
        {
          "text": "Incrementa automaticamente",
          "why": "Esta alternativa não corresponde à regra demonstrada. break sai do laço que o contém."
        },
        {
          "text": "Encerra o laço mais interno",
          "correct": true,
          "why": "break sai do laço que o contém."
        }
      ]
    },
    {
      "id": "q6",
      "concepts": [
        "cerne-intro-loops-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Com i iniciando em zero, qual condição permite n iterações?",
      "explanation": "O limite exclusivo não inclui n.",
      "options": [
        {
          "text": "i > n",
          "why": "Esta alternativa não corresponde à regra demonstrada. O limite exclusivo não inclui n."
        },
        {
          "text": "i < n",
          "correct": true,
          "why": "O limite exclusivo não inclui n."
        },
        {
          "text": "i <= n",
          "why": "Esta alternativa não corresponde à regra demonstrada. O limite exclusivo não inclui n."
        }
      ]
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Cinco inimigos",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cerne-intro-loops-c1",
        "cerne-intro-loops-c3"
      ],
      "prompt": "Corrija o limite para conceder exatamente cinco recompensas de 10.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '50\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nint main() {\n    int xp{0};\n    for(int i=0;i<=5;++i) { xp+=10; }\n    std::cout << xp << \"\\n\";\n    return 0;\n}",
      "expectedStdout": "50\n",
      "hints": [
        "Liste os valores de i.",
        "Troque <= por <."
      ],
      "solution": {
        "code": "#include <iostream>\n\nint main() {\n    int xp{0};\n    for(int i=0;i<5;++i) { xp+=10; }\n    std::cout << xp << \"\\n\";\n    return 0;\n}",
        "explanation": "O limite exclusivo permite índices 0 até 4, portanto são cinco iterações. Com <=, i igual a 5 também executaria o corpo."
      }
    },
    {
      "id": "ex-2",
      "title": "Contagem regressiva",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cerne-intro-loops-c2",
        "cerne-intro-loops-c3"
      ],
      "prompt": "Desconte quatro unidades até zero, usando while.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '0\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nint main() {\n    int count{4};\n    while(count > 1) { --count; }\n    std::cout << count << \"\\n\";\n    return 0;\n}",
      "expectedStdout": "0\n",
      "hints": [
        "Observe o último valor antes de parar.",
        "Mantenha a condição count > 0."
      ],
      "solution": {
        "code": "#include <iostream>\n\nint main() {\n    int count{4};\n    while(count > 0) { --count; }\n    std::cout << count << \"\\n\";\n    return 0;\n}",
        "explanation": "O teste deve permanecer verdadeiro para count igual a 1, permitindo o último decremento. Quando chega a zero, o próximo teste encerra o laço."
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
      "goal": "Rastrear for e while, evitando erros de fronteira.",
      "steps": [
        "Crie um Blueprint com For Loop e saída Print String do índice.",
        "Escolha intervalo 0 a 4 e observe o último índice.",
        "Compare com um programa C++ usando i < 5 e registre os cinco valores."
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
      "text": "Modele experiência acumulada com recompensas diferentes em cada iteração; teste zero, um e dez inimigos.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice",
      "concepts": [
        "cerne-intro-loops-c1"
      ],
      "skill": "design",
      "kind": "choice",
      "prompt": "Qual teste revela erro de limite com maior facilidade?",
      "explanation": "Casos pequenos tornam contagem esperada explícita.",
      "options": [
        {
          "text": "Apenas n=1000",
          "why": "Esta alternativa não corresponde à regra demonstrada. Casos pequenos tornam contagem esperada explícita."
        },
        {
          "text": "Só medir FPS",
          "why": "Esta alternativa não corresponde à regra demonstrada. Casos pequenos tornam contagem esperada explícita."
        },
        {
          "text": "n=0 e n=1",
          "correct": true,
          "why": "Casos pequenos tornam contagem esperada explícita."
        }
      ]
    },
    {
      "id": "m-predict-1",
      "concepts": [
        "cerne-intro-loops-c1"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Quantas iterações para i=1; i<=4; ++i?",
      "explanation": "O resultado esperado é 4. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "4"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-2",
      "concepts": [
        "cerne-intro-loops-c2"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Qual soma ao adicionar 3 em 4 iterações iniciando em 0?",
      "explanation": "O resultado esperado é 12. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "12"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-3",
      "concepts": [
        "cerne-intro-loops-c3"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Quantas iterações se o primeiro teste é falso?",
      "explanation": "O resultado esperado é 0. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "0"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-order",
      "concepts": [
        "cerne-intro-loops-c2"
      ],
      "skill": "explain",
      "kind": "order",
      "prompt": "Ordene os passos do procedimento ensinado nesta aula.",
      "explanation": "A sequência respeita as dependências entre as operações: Inicializar o contador → Testar a condição → Executar o corpo se verdadeiro → Atualizar o contador e testar novamente.",
      "items": [
        "Inicializar o contador",
        "Testar a condição",
        "Executar o corpo se verdadeiro",
        "Atualizar o contador e testar novamente"
      ]
    },
    {
      "id": "m-lines",
      "concepts": [
        "cerne-intro-loops-c3"
      ],
      "skill": "debug",
      "kind": "lines",
      "prompt": "O jogo deve conceder exatamente três recompensas de cinco pontos. Marque a linha que precisa ser corrigida.",
      "explanation": "A linha indicada é responsável pelo problema. O limite inclui quatro índices; para três use i < 3.",
      "code": {
        "context": "cpp-standard",
        "title": "Trecho para revisão (não execute se inválido)",
        "code": "int total{0};\nfor(int i=0;i<=3;++i) { total += 5; }\nstd::cout << total;"
      },
      "correctLines": [
        2
      ]
    },
    {
      "id": "m-multi",
      "concepts": [
        "cerne-intro-loops-c1"
      ],
      "skill": "review",
      "kind": "multi",
      "prompt": "Selecione todas as afirmações tecnicamente corretas sobre Laços, contadores e limites.",
      "explanation": "Corretas: Um while pode executar zero vezes. O custo depende do trabalho do corpo. As demais não são garantidas pela linguagem ou pelo modelo.",
      "options": [
        {
          "text": "Um while pode executar zero vezes.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "Todo for executa ao menos uma vez.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        },
        {
          "text": "O custo depende do trabalho do corpo.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "i <= n sempre executa n vezes partindo de zero.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        }
      ]
    },
    {
      "id": "m-open",
      "concepts": [
        "cerne-intro-loops-c3"
      ],
      "skill": "investigate",
      "kind": "open",
      "prompt": "Planeje um laço que aplique 7 XP por inimigo, com n inteiro não negativo. Descreva testes.",
      "explanation": "Compare a solução com cada critério da rubrica; a intenção é defender a decisão, não memorizar uma frase.",
      "rubric": [
        "Inicializar soma em zero.",
        "Executar exatamente n iterações.",
        "Testar n=0, n=1 e n=4."
      ],
      "modelAnswer": "Use for com i=0 e i<n; acumule sete. Os testes esperam 0, 7 e 28. Não execute n+1 iterações."
    }
  ],
  "summary": [
    "Reconhecer inicialização, condição e atualização do for.",
    "Manter um total atualizado a cada iteração.",
    "Testar limites, zero iterações e progresso do contador.",
    "+= soma ao valor existente.",
    "while testa antes de executar.",
    "Um for pode executar zero vezes."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "O que significa Loop neste contexto?",
      "back": "Estrutura de controle que repete um conjunto de instruções.",
      "concepts": [
        "cerne-intro-loops-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "O que significa Iteration neste contexto?",
      "back": "Uma execução individual do corpo de um laço.",
      "concepts": [
        "cerne-intro-loops-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "O que significa Counter neste contexto?",
      "back": "Variável que acompanha o número ou índice da repetição.",
      "concepts": [
        "cerne-intro-loops-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "O que significa Increment neste contexto?",
      "back": "Operação que aumenta o valor de uma variável.",
      "concepts": [
        "cerne-intro-loops-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "O que significa Accumulator neste contexto?",
      "back": "Variável que agrega resultados ao longo das iterações.",
      "concepts": [
        "cerne-intro-loops-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "O que significa Exclusive bound neste contexto?",
      "back": "Limite que não faz parte do intervalo percorrido.",
      "concepts": [
        "cerne-intro-loops-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "O que significa Off-by-one neste contexto?",
      "back": "Erro de limite que executa uma iteração a mais ou a menos.",
      "concepts": [
        "cerne-intro-loops-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "O que significa Termination neste contexto?",
      "back": "Propriedade de que a repetição eventualmente chega ao fim.",
      "concepts": [
        "cerne-intro-loops-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cerne-intro-loops-term-1",
      "term": "Loop",
      "definition": "Estrutura de controle que repete um conjunto de instruções.",
      "usage": "The loop updates each enemy."
    },
    {
      "id": "cerne-intro-loops-term-2",
      "term": "Iteration",
      "definition": "Uma execução individual do corpo de um laço.",
      "usage": "Each iteration adds ten points."
    },
    {
      "id": "cerne-intro-loops-term-3",
      "term": "Counter",
      "definition": "Variável que acompanha o número ou índice da repetição.",
      "usage": "The counter starts at zero."
    },
    {
      "id": "cerne-intro-loops-term-4",
      "term": "Increment",
      "definition": "Operação que aumenta o valor de uma variável.",
      "usage": "Increment the counter after each iteration."
    },
    {
      "id": "cerne-intro-loops-term-5",
      "term": "Accumulator",
      "definition": "Variável que agrega resultados ao longo das iterações.",
      "usage": "Initialize the accumulator to zero."
    },
    {
      "id": "cerne-intro-loops-term-6",
      "term": "Exclusive bound",
      "definition": "Limite que não faz parte do intervalo percorrido.",
      "usage": "Use an exclusive upper bound."
    },
    {
      "id": "cerne-intro-loops-term-7",
      "term": "Off-by-one",
      "definition": "Erro de limite que executa uma iteração a mais ou a menos.",
      "usage": "The off-by-one error duplicates a reward."
    },
    {
      "id": "cerne-intro-loops-term-8",
      "term": "Termination",
      "definition": "Propriedade de que a repetição eventualmente chega ao fim.",
      "usage": "Check termination for every input."
    }
  ],
  "references": [
    {
      "title": "For statement",
      "url": "https://en.cppreference.com/w/cpp/language/for",
      "source": "cppreference"
    },
    {
      "title": "While statement",
      "url": "https://en.cppreference.com/w/cpp/language/while",
      "source": "cppreference"
    },
    {
      "title": "Break",
      "url": "https://en.cppreference.com/w/cpp/language/break",
      "source": "cppreference"
    },
    {
      "title": "Continue",
      "url": "https://en.cppreference.com/w/cpp/language/continue",
      "source": "cppreference"
    },
    {
      "title": "Flow Control",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/flow-control-in-unreal-engine?application_version=5.8",
      "source": "Epic"
    }
  ]
};
