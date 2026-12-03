import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "perf-methodology",
  "areaId": "graphics-performance",
  "title": "Metodologia de benchmarking",
  "subtitle": "Planejar medição reprodutível, isolar fatores e interpretar distribuição de tempos. Exemplos pequenos, rastreamento guiado e prática verificável.",
  "tier": "avancado",
  "layers": [
    "fundamentos",
    "diagnostico",
    "qualidade"
  ],
  "duration": 75,
  "objectives": [
    "Definir baseline, workload, métrica e uma variável independente.",
    "Calcular mediana e percentis simples em amostras e interpretar cauda.",
    "Comparar resultados com repetições, contexto e limitações sem inventar causalidade.",
    "Explicar a aplicação e seus limites na Unreal Engine."
  ],
  "prerequisites": [
    {
      "lessonId": "perf-frame-anatomy",
      "text": "Ter praticado a aula anterior ou pré-requisito indicado na trilha."
    }
  ],
  "concepts": [
    "perf-methodology-c1",
    "perf-methodology-c2",
    "perf-methodology-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "O problema de engenharia",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Você reduz a qualidade das sombras e observa aumento de 42 para 58 FPS. Mas a câmera também mudou e a segunda execução estava aquecida. A comparação não separa o efeito da configuração de outros fatores. Benchmark é experimento, não apenas um número coletado."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Objetivo",
          "text": "Planejar medição reprodutível, isolar fatores e interpretar distribuição de tempos."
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
          "text": "Hipótese: reduzir resolução interna diminui tempo de passes dependentes de pixels. Variável independente é o fator que alteramos; métrica é o que medimos, como tempo GPU. Controle cena, câmera, resolução de saída, build, drivers, carga de fundo e política térmica quando possível. Warm-up é período inicial descartado ou analisado separadamente, para reduzir influência de caches e preparação."
        },
        {
          "type": "table",
          "head": [
            "Termo (inglês)",
            "Significado nesta aula"
          ],
          "rows": [
            [
              "Baseline",
              "Condição de referência usada para comparar mudanças."
            ],
            [
              "Workload",
              "Conjunto representativo de operações e conteúdo submetido ao teste."
            ],
            [
              "Independent variable",
              "Fator que o experimento altera de maneira deliberada."
            ],
            [
              "Warm-up",
              "Período de preparação antes de medir regime definido."
            ],
            [
              "Sample",
              "Observação individual registrada segundo método definido."
            ],
            [
              "Percentile",
              "Valor que delimita fração da distribuição conforme convenção escolhida."
            ],
            [
              "Confounder",
              "Fator que pode influenciar resultado e comprometer atribuição causal."
            ],
            [
              "Reproducibility",
              "Capacidade de repetir procedimento e obter evidências comparáveis."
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
          "text": "Colete frames ao longo de intervalo definido, salve amostras e registre condições. Ordene tempos para calcular quantis. Nesta aula usamos nearest-rank: posição 1-based ceil(p*n), com p entre 0 e 1. Exemplo [8,10,12,14,30] ms: mediana por nearest-rank=12 e P95=30. Para n par, mediana convencional pode usar média dos dois centrais; declare convenção. FPS agregado é frames divididos pelo tempo total, não média aritmética de FPS instantâneo."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Rastreamento de estados do caso apresentado em Metodologia de benchmarking.",
          "simplified": "Diagrama de estados selecionados para estudo; não representa todo o código de máquina nem a execução interna de um compilador.",
          "wide": true
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Mediana ímpar",
          "code": "#include <iostream>\n#include <vector>\n#include <algorithm>\n\nint main() {\n    std::vector<int> t{30,8,14,10,12};\n    std::sort(t.begin(),t.end());\n    std::cout<<t[2]<<\"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 8,
              "text": "A mediana não é o máximo."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada do exemplo",
          "code": "12"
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
          "labId": "perf-methodology-trace"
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
          "text": "Repetições independentes ajudam estimar variabilidade entre execuções. Frames adjacentes podem ser correlacionados, então não trate milhares de frames como milhares de ensaios independentes. P99 de poucas amostras fica instável e pode representar o máximo; informe tamanho da amostra. Alterne ordem A/B quando viável para reduzir viés de aquecimento, e use cenário automatizado. Percentuais de melhoria devem distinguir redução de tempo de aumento de FPS. Uma diferença pequena diante da variabilidade pode exigir mais dados."
        }
      ]
    },
    {
      "id": "reporting",
      "title": "Do microbenchmark ao relatório",
      "kind": "deep",
      "blocks": [
        {
          "type": "p",
          "text": "Uma regressão é diferença em relação a uma baseline definida, não um único frame lento. Use mesma build, cenário e configurações; rode repetições em ordem A/B alternada quando possível. Relate tempo médio, P50/P95/P99 com convenção, quantidade de frames, duração, dispersão entre execuções e observações de picos. Não compare média de FPS instantâneo com FPS agregado."
        },
        {
          "type": "p",
          "text": "Se 1000 frames ocupam 20 segundos, FPS agregado é 50. Se mediana é 12 ms mas P99 é 55 ms, a mediana não conta toda a experiência. Atribua picos a eventos no trace antes de concluir que são streaming, shaders ou GC. Registre incerteza e não aceite ganhos menores que variação sem evidência."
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
          "title": "P95 nearest-rank",
          "code": "#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<int> t{8,10,12,14,30};\n    int n=5; int rank=(95*n+99)/100;\n    std::cout<<t[rank-1]<<\"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 7,
              "text": "Para inteiros positivos, fórmula calcula ceil de percentual inteiro."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "30"
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Redução de tempo",
          "code": "#include <iostream>\n\nint main() {\n    int before{20},after{15};\n    std::cout<<100*(before-after)/before<<\"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 5,
              "text": "FPS teórico passaria de 50 para cerca de 66,7 sob mesmas hipóteses."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "25"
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
          "text": "Na Unreal, use stat unit, Unreal Insights e ferramentas de profiling compatíveis com a build. Documente versão do projeto, configuração, resolução e hardware. Em cena fixa, capture A e B alterando somente uma opção, repita e compare distribuição de frame time e tempos CPU/GPU. Se não houver dados suficientes, relate limitação em vez de prometer ganho."
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "Ganho não reproduzido",
      "symptom": "A/B varia muito.",
      "cause": "Condições não controladas.",
      "fix": "Padronize cenário e repita."
    },
    {
      "title": "Percentual errado",
      "symptom": "Relatório usa denominador novo.",
      "cause": "Baseline esquecida.",
      "fix": "Divida redução pelo valor anterior."
    },
    {
      "title": "P99 instável",
      "symptom": "Quantil muda muito.",
      "cause": "Amostra pequena ou hitches raros.",
      "fix": "Colete mais e informe N."
    },
    {
      "title": "Causalidade falsa",
      "symptom": "Configurações e câmera mudaram.",
      "cause": "Confounder.",
      "fix": "Isole variável e mantenha workload."
    }
  ],
  "comprehension": [
    {
      "id": "q1",
      "concepts": [
        "perf-methodology-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Qual procedimento isola efeito de resolução?",
      "explanation": "A hipótese exige controle de outros fatores.",
      "options": [
        {
          "text": "Alterar só resolução interna mantendo cena e condições",
          "correct": true,
          "why": "A hipótese exige controle de outros fatores."
        },
        {
          "text": "Alterar IA e resolução juntas",
          "why": "Esta alternativa não corresponde à regra demonstrada. A hipótese exige controle de outros fatores."
        },
        {
          "text": "Comparar cenas diferentes",
          "why": "Esta alternativa não corresponde à regra demonstrada. A hipótese exige controle de outros fatores."
        }
      ]
    },
    {
      "id": "q2",
      "concepts": [
        "perf-methodology-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Por que aquecer antes de capturar?",
      "explanation": "Warm-up define fase comparável do experimento.",
      "options": [
        {
          "text": "Garantir ausência de stutter",
          "why": "Esta alternativa não corresponde à regra demonstrada. Warm-up define fase comparável do experimento."
        },
        {
          "text": "Forçar CPU-bound",
          "why": "Esta alternativa não corresponde à regra demonstrada. Warm-up define fase comparável do experimento."
        },
        {
          "text": "Reduzir influência de preparação inicial",
          "correct": true,
          "why": "Warm-up define fase comparável do experimento."
        }
      ]
    },
    {
      "id": "q3",
      "concepts": [
        "perf-methodology-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Qual métrica mostra a cauda lenta?",
      "explanation": "O quantil alto evidencia frames lentos.",
      "options": [
        {
          "text": "Número de shaders compilados",
          "why": "Esta alternativa não corresponde à regra demonstrada. O quantil alto evidencia frames lentos."
        },
        {
          "text": "P99 de frame time",
          "correct": true,
          "why": "O quantil alto evidencia frames lentos."
        },
        {
          "text": "Somente FPS médio",
          "why": "Esta alternativa não corresponde à regra demonstrada. O quantil alto evidencia frames lentos."
        }
      ]
    },
    {
      "id": "q4",
      "concepts": [
        "perf-methodology-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "P95 de cinco amostras por nearest-rank é qual posição?",
      "explanation": "A posição é ceil(0.95*5)=5, arredondada para cima; neste conjunto o quantil é o maior valor.",
      "options": [
        {
          "text": "5",
          "correct": true,
          "why": "A posição é ceil(0.95*5)=5, arredondada para cima; neste conjunto o quantil é o maior valor."
        },
        {
          "text": "3",
          "why": "Esta alternativa não corresponde à regra demonstrada. A posição é ceil(0.95*5)=5, arredondada para cima; neste conjunto o quantil é o maior valor."
        },
        {
          "text": "1",
          "why": "Esta alternativa não corresponde à regra demonstrada. A posição é ceil(0.95*5)=5, arredondada para cima; neste conjunto o quantil é o maior valor."
        }
      ]
    },
    {
      "id": "q5",
      "concepts": [
        "perf-methodology-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "A diferença entre duas medições prova causalidade?",
      "explanation": "Fatores de confusão podem explicar diferença.",
      "options": [
        {
          "text": "Sim, sempre",
          "why": "Esta alternativa não corresponde à regra demonstrada. Fatores de confusão podem explicar diferença."
        },
        {
          "text": "Só em 4K",
          "why": "Esta alternativa não corresponde à regra demonstrada. Fatores de confusão podem explicar diferença."
        },
        {
          "text": "Não, é preciso controlar fatores",
          "correct": true,
          "why": "Fatores de confusão podem explicar diferença."
        }
      ]
    },
    {
      "id": "q6",
      "concepts": [
        "perf-methodology-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "FPS agregado é calculado como?",
      "explanation": "Taxa agregada utiliza total de frames e tempo.",
      "options": [
        {
          "text": "Maior FPS observado",
          "why": "Esta alternativa não corresponde à regra demonstrada. Taxa agregada utiliza total de frames e tempo."
        },
        {
          "text": "Frames divididos pelo tempo total",
          "correct": true,
          "why": "Taxa agregada utiliza total de frames e tempo."
        },
        {
          "text": "Média de FPS instantâneo sempre",
          "why": "Esta alternativa não corresponde à regra demonstrada. Taxa agregada utiliza total de frames e tempo."
        }
      ]
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Ordenar antes do quantil",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "perf-methodology-c1",
        "perf-methodology-c3"
      ],
      "prompt": "Calcule mediana das cinco amostras; imprima 12.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '12\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n#include <vector>\n#include <algorithm>\n\nint main() {\n    std::vector<int> t{30,8,14,10,12};\n    // A mediana é definida sobre amostras em ordem. Prepare os dados antes de ler a\n    // posição central.\n    std::cout<<t[2]<<\"\\n\";\n    return 0;\n}",
      "expectedStdout": "12\n",
      "hints": [
        "Quantil depende da ordem dos valores.",
        "Ordene o vector antes de ler posição central."
      ],
      "solution": {
        "code": "#include <iostream>\n#include <vector>\n#include <algorithm>\n\nint main() {\n    // Cinco amostras na ordem em que foram coletadas.\n    std::vector<int> t{30,8,14,10,12};\n    // Ordena no próprio buffer, O(n log n). Em uma ferramenta real, preserve os\n    // dados brutos se a ordem temporal importar.\n    std::sort(t.begin(),t.end());\n    // Com cinco elementos ordenados, o índice 2 é o central.\n    std::cout<<t[2]<<\"\\n\";\n    return 0;\n}",
        "explanation": "A posição central só representa a mediana após ordenar. A amostra ímpar de cinco tem terceiro elemento 12 na ordenação crescente."
      }
    },
    {
      "id": "ex-2",
      "title": "Relatar redução",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "perf-methodology-c2",
        "perf-methodology-c3"
      ],
      "prompt": "Tempo original 20 ms, novo 15 ms. Imprima redução percentual 25.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '25\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nint main() {\n    int before{20},after{15};\n    // Uma redução percentual é medida em relação a um dos dois tempos. Qual deles é\n    // a referência?\n    std::cout<<100*(before-after)/after<<\"\\n\";\n    return 0;\n}",
      "expectedStdout": "25\n",
      "hints": [
        "A referência é o valor original.",
        "Divida a diferença por before."
      ],
      "solution": {
        "code": "#include <iostream>\n\nint main() {\n    // Baseline e novo resultado, na mesma unidade.\n    int before{20},after{15};\n    // A diferença é dividida pelo valor original. Multiplicar por 100 antes de\n    // dividir evita que a divisão inteira zere a razão.\n    std::cout<<100*(before-after)/before<<\"\\n\";\n    return 0;\n}",
        "explanation": "Redução percentual usa baseline como denominador. Dividir pelo novo valor responde outra pergunta e produziria resultado diferente."
      }
    },
    {
      "id": "ex-quantile",
      "title": "P90 pelo método nearest-rank",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "perf-methodology-c1",
        "perf-methodology-c2",
        "perf-methodology-c3"
      ],
      "prompt": "Leia dez frame times inteiros positivos fora de ordem. Calcule P90 pelo nearest-rank: índice ceil(0.9*10)-1 = 8 após ordenar. Imprima P90 e máximo. O editor fornece entradas por stdin; use std::cin e imprima apenas o resultado exigido.",
      "requirements": [
        "Ordene primeiro.",
        "Use índice 8 e 9 em sequência de dez elementos."
      ],
      "starter": "#include <iostream>\n#include <array>\n#include <algorithm>\nint main() {\n    std::array<int,10> t{};\n    for(int& x:t)if(!(std::cin>>x))return 1;\n    // Os índices do método só fazem sentido sobre uma sequência preparada. Faça essa\n    // preparação antes de ler.\n\n    std::cout<<t[8]<<\" \"<<t[9]<<\"\\n\";\n}\n",
      "expectedStdout": "9 10\n",
      "testCases": [
        {
          "label": "Desordenado",
          "stdin": "10 9 8 7 6 5 4 3 2 1\n",
          "expectedStdout": "9 10\n"
        },
        {
          "label": "Pico",
          "stdin": "15 16 14 11 12 13 16 14 80 15\n",
          "expectedStdout": "16 80\n"
        },
        {
          "label": "Empate",
          "stdin": "8 8 8 8 8 8 8 8 8 8\n",
          "expectedStdout": "8 8\n"
        }
      ],
      "hints": [
        "std::sort(begin,end).",
        "P90 não é necessariamente máximo."
      ],
      "solution": {
        "code": "#include <iostream>\n#include <array>\n#include <algorithm>\nint main() {\n    // Tamanho fixo conhecido na compilação, sem alocação no heap.\n    std::array<int,10> t{};\n    // A referência permite gravar a leitura diretamente em cada elemento.\n    for(int& x:t)if(!(std::cin>>x))return 1;\n    // Coloca as amostras em ordem crescente, condição do nearest-rank.\n    std::sort(t.begin(),t.end());\n    // Índice 8 é o P90 deste método e o índice 9 é o máximo.\n    std::cout<<t[8]<<\" \"<<t[9]<<\"\\n\";\n}\n",
        "explanation": "Nearest-rank é uma convenção de quantil. Ordenar antes é indispensável; o máximo pode ser bem maior que o P90. Isso não substitui amostras suficientes e metodologia para medir caudas reais."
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
      "goal": "Planejar medição reprodutível, isolar fatores e interpretar distribuição de tempos.",
      "steps": [
        "Fixe uma cena Unreal e registre configuração inicial.",
        "Faça pelo menos três capturas de mesma duração por configuração, alterando só sombras ou resolução; use ferramentas suportadas.",
        "Compare distribuição e variabilidade entre execuções; documente limitações e não extrapole para outras cenas."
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
      "text": "Produza relatório A/B de uma cena: hipótese, dados brutos, hardware, versão, baseline, variante, visual e conclusão limitada à evidência.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice",
      "concepts": [
        "perf-methodology-c1"
      ],
      "skill": "design",
      "kind": "choice",
      "prompt": "Qual registro torna benchmark mais reprodutível?",
      "explanation": "O procedimento precisa ser reconstruível.",
      "options": [
        {
          "text": "Apenas maior FPS",
          "why": "Esta alternativa não corresponde à regra demonstrada. O procedimento precisa ser reconstruível."
        },
        {
          "text": "Uma captura sem contexto",
          "why": "Esta alternativa não corresponde à regra demonstrada. O procedimento precisa ser reconstruível."
        },
        {
          "text": "Versão, build, hardware, cenário, configuração e amostras",
          "correct": true,
          "why": "O procedimento precisa ser reconstruível."
        }
      ]
    },
    {
      "id": "m-predict-1",
      "concepts": [
        "perf-methodology-c1"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Mediana de 5,9,12,13,40 ms?",
      "explanation": "O resultado esperado é 12. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "12"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-2",
      "concepts": [
        "perf-methodology-c2"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Tempo cai de 25 para 20 ms. Redução percentual inteira?",
      "explanation": "O resultado esperado é 20. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "20"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-3",
      "concepts": [
        "perf-methodology-c3"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "P90 nearest-rank de 10 amostras tem posição 1-based igual a quanto?",
      "explanation": "O resultado esperado é 9. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "9"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-order",
      "concepts": [
        "perf-methodology-c2"
      ],
      "skill": "explain",
      "kind": "order",
      "prompt": "Organize os passos para aplicar o mecanismo de Metodologia de benchmarking no caso estudado.",
      "explanation": "A sequência respeita as dependências entre as operações: Definir hipótese, cenário e métrica → Aquecer e coletar baseline com condições registradas → Alterar uma variável e repetir A/B → Comparar distribuição, variabilidade e limitações.",
      "items": [
        "Definir hipótese, cenário e métrica",
        "Aquecer e coletar baseline com condições registradas",
        "Alterar uma variável e repetir A/B",
        "Comparar distribuição, variabilidade e limitações"
      ]
    },
    {
      "id": "m-lines",
      "concepts": [
        "perf-methodology-c3"
      ],
      "skill": "debug",
      "kind": "lines",
      "prompt": "A mediana deve ser calculada de uma sequência ordenada. Marque a linha que precisa ser corrigida.",
      "explanation": "A linha indicada é responsável pelo problema. O acesso à posição central precede a ordenação e não calcula a mediana.",
      "code": {
        "context": "cpp-standard",
        "title": "Trecho para revisão (não execute se inválido)",
        "code": "std::vector<int> t{30,8,14,10,12};\nint median=t[2];\nstd::cout<<median;"
      },
      "correctLines": [
        2
      ]
    },
    {
      "id": "m-multi",
      "concepts": [
        "perf-methodology-c1"
      ],
      "skill": "review",
      "kind": "multi",
      "prompt": "Selecione todas as afirmações tecnicamente corretas sobre Metodologia de benchmarking.",
      "explanation": "Corretas: Frames adjacentes podem ser correlacionados. P99 de amostra pequena pode ser instável. As demais não são garantidas pela linguagem ou pelo modelo.",
      "options": [
        {
          "text": "Frames adjacentes podem ser correlacionados.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "Uma execução isolada prova qualquer ganho pequeno.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        },
        {
          "text": "P99 de amostra pequena pode ser instável.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "Redução de 25% no tempo equivale sempre a aumento de 25% em FPS.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        }
      ]
    },
    {
      "id": "m-open",
      "concepts": [
        "perf-methodology-c3"
      ],
      "skill": "investigate",
      "kind": "open",
      "prompt": "Planeje benchmark de sombras para meta 60 FPS. Inclua hipótese, métrica, condições, repetição e critérios de conclusão.",
      "explanation": "Compare a solução com cada critério da rubrica; a intenção é defender a decisão, não memorizar uma frase.",
      "rubric": [
        "Alterar somente configuração de sombras.",
        "Medir frame time e GPU, com cena e build controlados.",
        "Repetir A/B e relatar distribuição e incerteza."
      ],
      "modelAnswer": "Fixe câmera e workload, capture baseline e variante após aquecimento, alternando ordem se possível. Registre mediana/P95/P99 e GPU. Conclua somente se a diferença superar variabilidade observada e a qualidade visual estiver dentro do requisito."
    }
  ],
  "summary": [
    "Definir baseline, workload, métrica e uma variável independente.",
    "Calcular mediana e percentis simples em amostras e interpretar cauda.",
    "Comparar resultados com repetições, contexto e limitações sem inventar causalidade.",
    "A mediana não é o máximo.",
    "Para inteiros positivos, fórmula calcula ceil de percentual inteiro.",
    "FPS teórico passaria de 50 para cerca de 66,7 sob mesmas hipóteses."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "O que significa Baseline neste contexto?",
      "back": "Condição de referência usada para comparar mudanças.",
      "concepts": [
        "perf-methodology-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "O que significa Workload neste contexto?",
      "back": "Conjunto representativo de operações e conteúdo submetido ao teste.",
      "concepts": [
        "perf-methodology-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "O que significa Independent variable neste contexto?",
      "back": "Fator que o experimento altera de maneira deliberada.",
      "concepts": [
        "perf-methodology-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "O que significa Warm-up neste contexto?",
      "back": "Período de preparação antes de medir regime definido.",
      "concepts": [
        "perf-methodology-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "O que significa Sample neste contexto?",
      "back": "Observação individual registrada segundo método definido.",
      "concepts": [
        "perf-methodology-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "O que significa Percentile neste contexto?",
      "back": "Valor que delimita fração da distribuição conforme convenção escolhida.",
      "concepts": [
        "perf-methodology-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "O que significa Confounder neste contexto?",
      "back": "Fator que pode influenciar resultado e comprometer atribuição causal.",
      "concepts": [
        "perf-methodology-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "O que significa Reproducibility neste contexto?",
      "back": "Capacidade de repetir procedimento e obter evidências comparáveis.",
      "concepts": [
        "perf-methodology-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "perf-methodology-term-1",
      "term": "Baseline",
      "definition": "Condição de referência usada para comparar mudanças.",
      "usage": "Record the baseline before changing settings."
    },
    {
      "id": "perf-methodology-term-2",
      "term": "Workload",
      "definition": "Conjunto representativo de operações e conteúdo submetido ao teste.",
      "usage": "Keep the workload identical across runs."
    },
    {
      "id": "perf-methodology-term-3",
      "term": "Independent variable",
      "definition": "Fator que o experimento altera de maneira deliberada.",
      "usage": "Internal resolution is the independent variable."
    },
    {
      "id": "perf-methodology-term-4",
      "term": "Warm-up",
      "definition": "Período de preparação antes de medir regime definido.",
      "usage": "Warm up the scene before capturing samples."
    },
    {
      "id": "perf-methodology-term-5",
      "term": "Sample",
      "definition": "Observação individual registrada segundo método definido.",
      "usage": "Collect frame time samples."
    },
    {
      "id": "perf-methodology-term-6",
      "term": "Percentile",
      "definition": "Valor que delimita fração da distribuição conforme convenção escolhida.",
      "usage": "Report the 99th percentile of frame time."
    },
    {
      "id": "perf-methodology-term-7",
      "term": "Confounder",
      "definition": "Fator que pode influenciar resultado e comprometer atribuição causal.",
      "usage": "Camera motion is a possible confounder."
    },
    {
      "id": "perf-methodology-term-8",
      "term": "Reproducibility",
      "definition": "Capacidade de repetir procedimento e obter evidências comparáveis.",
      "usage": "Document the conditions for reproducibility."
    }
  ],
  "references": [
    {
      "title": "Performance Profiling",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/introduction-to-performance-profiling-and-configuration-in-unreal-engine?application_version=5.8",
      "source": "Epic"
    },
    {
      "title": "Unreal Insights",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/unreal-insights-in-unreal-engine?application_version=5.8",
      "source": "Epic"
    },
    {
      "title": "GPUOpen Unreal Engine Performance Guide",
      "url": "https://gpuopen.com/learn/unreal-engine-performance-guide/",
      "source": "Outro"
    },
    {
      "title": "Google Benchmark User Guide",
      "url": "https://google.github.io/benchmark/user_guide.html",
      "source": "Outro"
    },
    {
      "title": "std::sort",
      "url": "https://en.cppreference.com/w/cpp/algorithm/sort",
      "source": "cppreference"
    }
  ]
};
