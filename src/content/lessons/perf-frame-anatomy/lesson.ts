import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "perf-frame-anatomy",
  "areaId": "graphics-performance",
  "title": "Anatomia de um frame",
  "subtitle": "Ler orçamento de frame, sobreposição CPU/GPU e custo dos passes sem confundir throughput e latência. Exemplos pequenos, rastreamento guiado e prática verificável.",
  "tier": "avancado",
  "layers": [
    "fundamentos",
    "custos",
    "diagnostico"
  ],
  "duration": 75,
  "objectives": [
    "Converter meta FPS para milissegundos e interpretar percentis de frame time.",
    "Distinguir simulação, preparação, execução gráfica e apresentação com dependências.",
    "Localizar estágio limitante e formular experimento controlado.",
    "Explicar a aplicação e seus limites na Unreal Engine."
  ],
  "prerequisites": [
    {
      "lessonId": "ue-actors-components",
      "text": "Ter praticado a aula anterior ou pré-requisito indicado na trilha."
    }
  ],
  "concepts": [
    "perf-frame-anatomy-c1",
    "perf-frame-anatomy-c2",
    "perf-frame-anatomy-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "O problema de engenharia",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Um RPG 3D apresenta 42 FPS em combate. Reduzir qualidade de textura não resolve. Antes de otimizar, precisamos localizar onde o frame espera: simulação, preparação de comandos, GPU ou apresentação. O orçamento é temporal, não um número mágico de triângulos."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Objetivo",
          "text": "Ler orçamento de frame, sobreposição CPU/GPU e custo dos passes sem confundir throughput e latência."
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
          "text": "Para meta f frames por segundo, orçamento nominal é 1000/f milissegundos. A 30 FPS são 33,33 ms; 60 FPS, 16,67 ms; 120 FPS, 8,33 ms. Game Thread coordena gameplay e simulação; tarefas em workers podem executar física, animação ou outros trabalhos. Render Thread prepara trabalho gráfico; RHI pode registrar/submeter trabalho conforme configuração. GPU executa comandos e escreve recursos; apresentação envia uma imagem ao sistema de exibição."
        },
        {
          "type": "table",
          "head": [
            "Termo (inglês)",
            "Significado nesta aula"
          ],
          "rows": [
            [
              "Frame time",
              "Intervalo temporal entre frames conforme ponto de medição definido."
            ],
            [
              "Frame budget",
              "Tempo-alvo por frame dado pela taxa de quadros pretendida."
            ],
            [
              "Throughput",
              "Taxa de produção de frames em regime sustentado."
            ],
            [
              "Input latency",
              "Tempo entre entrada e efeito observável, incluindo filas e apresentação."
            ],
            [
              "Critical path",
              "Cadeia de dependências que limita a conclusão de um trabalho."
            ],
            [
              "GPU pass",
              "Conjunto de trabalho gráfico ou computacional com propósito e dependências de recursos."
            ],
            [
              "CPU-bound",
              "Situação em que trabalho ou espera no lado CPU limita desempenho observado."
            ],
            [
              "GPU-bound",
              "Situação em que execução gráfica limita desempenho observado."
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
          "text": "O pipeline pode sobrepor CPU de um frame com GPU de outro. Se estágios independentes em regime estacionário levam 6, 4 e 14 ms, o limite ideal de throughput é determinado pelo máximo, 14 ms, não pela soma 24. Latência de um frame pode incluir a soma, filas e espera de apresentação. Dependências, sincronização, VSync, recursos e trabalho não sobreposto podem alterar o resultado. Um frame com GPU 24 ms e CPU 8 ms sugere começar por GPU, mas confirme no trace."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Rastreamento de estados do caso apresentado em Anatomia de um frame.",
          "simplified": "Diagrama de estados selecionados para estudo; não representa todo o código de máquina nem a execução interna de um compilador.",
          "wide": true
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Orçamento inteiro em microssegundos",
          "code": "#include <iostream>\n\nint main() {\n    int budget = 1000000 / 60;\n    std::cout<<budget<<\"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 5,
              "text": "Usamos microssegundos inteiros para saída determinística."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada do exemplo",
          "code": "16666"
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
          "labId": "perf-frame-anatomy-trace"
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
          "text": "Exemplo hipotético de GPU em renderizador deferred: preparação/skinning 0,5 ms; depth e geometria/base pass 3 ms; sombras 2 ms; iluminação direta 1 ms; indireta/reflexos 4 ms; transparências/volumetria 1,5 ms; reconstrução e pós 1,5 ms; UI/outros 0,5 ms = 14 ms. Os tempos são inventados para ensino, não captura de GTA VI ou de Unreal. Sombras dependem de geometria e atualização de mapas; texturas pressionam capacidade, cache e largura de banda; materiais executam shaders; resolução multiplica pixels; Ray Tracing envolve estruturas de aceleração, interseções e reconstrução. Passes podem se sobrepor; não some tempos aninhados nem Async Compute sem considerar intervalos. CPU-bound: reduzir resolução pode ter pouco efeito. GPU-bound: reduzir resolução interna pode ajudar, especialmente trabalhos por pixel. P99 de frame time é valor que 99% dos frames medidos não excedem segundo convenção de quantil adotada; registre metodologia e distribuição, não apenas média. A distribuição de exemplo soma 14 ms em modelo serial. Um orçamento de renderização de 14 ms deixa cerca de 2,67 ms até a meta de 60 FPS; não reserve toda a margem como trabalho de CPU adicional, pois os estágios podem depender uns dos outros. Um shader é um programa executado pela GPU; depth registra profundidade; skinning deforma vértices segundo o esqueleto; base pass escreve atributos do material no caso deferred; volumetria trata meios como neblina; reconstrução usa amostras espaciais e/ou temporais para formar a saída. Cada termo será estudado no módulo gráfico."
        }
      ]
    },
    {
      "id": "dependencies",
      "title": "CPU, GPU e ordem de dependências",
      "kind": "deep",
      "blocks": [
        {
          "type": "p",
          "text": "A CPU lê input e atualiza o estado de gameplay. O Game Thread coordena sistemas, mas tarefas de física, animação e IA podem executar em workers. O renderer consome uma representação de cena; culling descarta trabalho não visível, preparação organiza objetos e comandos. RHI é a camada de interface com recursos e comandos gráficos. A ordem exata depende do renderer e da configuração: não trate thread e pass como sinônimos."
        },
        {
          "type": "p",
          "text": "A GPU lê vértices e índices. Transformações colocam geometria no espaço de projeção; rasterização determina cobertura de triângulos em amostras. Depth permite comparar profundidade; em caminho deferred, G-buffer armazena atributos úteis à iluminação, como normal e material. Shadows usam informações de visibilidade da luz; GI estima contribuição indireta; reflexos dependem da técnica. Transparências e volumetria combinam contribuições; reconstrução temporal usa dados de frames anteriores; pós-processamento e UI finalizam a imagem. Não existe uma ordem universal de todos os passes: dependências de recursos, técnicas escolhidas e async compute mudam o grafo."
        },
        {
          "type": "p",
          "text": "Texturas não são apenas tamanho de VRAM: resolução, amostragem, compressão, cache, streaming e largura de banda influenciam custo. Aumentar lado de shadow map de 1024 para 2048 quadruplica quantidade de texels, mas não garante multiplicar tempo por quatro; trabalho geométrico, cobertura, atualizações parciais e cache importam. Aumentar resolução interna tende a afetar passes por pixel, não toda a CPU."
        },
        {
          "type": "p",
          "text": "Exemplo de investigação: fixe resolução, cena, câmera, build e VSync; capture tempos Game/Render/GPU, identifique passes caros com GPU profiler, altere só sombras, capture novamente. Se Game Thread limita, reduzir sombras pode não aumentar FPS apesar de liberar margem GPU. Se houver sincronização ou dependência serial, max(Game,Render,RHI,GPU) é apenas modelo ideal de throughput. Latência de input inclui amostragem, filas, execução, apresentação e display; não a obtenha somando barras arbitrárias do profiler."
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
          "title": "Gargalo ideal",
          "code": "#include <iostream>\n\nint main() {\n    int game{6}, render{4}, gpu{14};\n    int slow=game;\n    if(render>slow){slow=render;}\n    if(gpu>slow){slow=gpu;}\n    std::cout<<slow<<\"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 8,
              "text": "O máximo é apenas aproximação do limite de throughput."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "14"
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Economia de pixels",
          "code": "#include <iostream>\n\nint main() {\n    int p1080=1920*1080;\n    int p4k=3840*2160;\n    std::cout<<p4k/p1080<<\"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 6,
              "text": "O custo dos efeitos não escala universalmente com pixels."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "4"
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
          "text": "Em uma build apropriada de Unreal, use stat unit e Unreal Insights para observar Game, Draw e GPU quando suportados. Capture GPU com o profiler da versão; inspecione passes e filas. Mantenha cenário, câmera, configuração e aquecimento comparáveis. Modifique uma variável de cada vez, por exemplo escala de resolução, e compare distribuição do frame time. Comandos e disponibilidades variam por configuração; verifique documentação e não confunda tempo de editor com build de produção."
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "Soma ingênua",
      "symptom": "Profiler soma mais tempo que duração total.",
      "cause": "Passes aninhados ou sobrepostos.",
      "fix": "Analise linha do tempo e dependências."
    },
    {
      "title": "Otimização errada",
      "symptom": "Redução de qualidade não melhora FPS.",
      "cause": "Gargalo possivelmente CPU.",
      "fix": "Compare tempos por estágio."
    },
    {
      "title": "Média enganosa",
      "symptom": "FPS médio bom, jogo engasga.",
      "cause": "Cauda de frames lentos.",
      "fix": "Registre P95/P99 e eventos."
    },
    {
      "title": "Benchmark contaminado",
      "symptom": "Resultado muda entre tentativas.",
      "cause": "Câmera, aquecimento ou condições diferentes.",
      "fix": "Controle cenário e repita."
    }
  ],
  "comprehension": [
    {
      "id": "q1",
      "concepts": [
        "perf-frame-anatomy-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Qual o orçamento aproximado de 60 FPS?",
      "explanation": "1000 dividido por 60.",
      "options": [
        {
          "text": "16,67 ms",
          "correct": true,
          "why": "1000 dividido por 60."
        },
        {
          "text": "33,33 ms",
          "why": "Esta alternativa não corresponde à regra demonstrada. 1000 dividido por 60."
        },
        {
          "text": "8,33 ms",
          "why": "Esta alternativa não corresponde à regra demonstrada. 1000 dividido por 60."
        }
      ]
    },
    {
      "id": "q2",
      "concepts": [
        "perf-frame-anatomy-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Qual estágio executa grande parte dos shaders?",
      "explanation": "Shaders são trabalho gráfico ou computacional da GPU neste modelo.",
      "options": [
        {
          "text": "Game Thread",
          "why": "Esta alternativa não corresponde à regra demonstrada. Shaders são trabalho gráfico ou computacional da GPU neste modelo."
        },
        {
          "text": "SSD",
          "why": "Esta alternativa não corresponde à regra demonstrada. Shaders são trabalho gráfico ou computacional da GPU neste modelo."
        },
        {
          "text": "GPU",
          "correct": true,
          "why": "Shaders são trabalho gráfico ou computacional da GPU neste modelo."
        }
      ]
    },
    {
      "id": "q3",
      "concepts": [
        "perf-frame-anatomy-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Com CPU 8 e GPU 24 ms, por onde investigar primeiro?",
      "explanation": "GPU tem maior tempo observado.",
      "options": [
        {
          "text": "Otimizar qualquer função aleatória",
          "why": "Esta alternativa não corresponde à regra demonstrada. GPU tem maior tempo observado."
        },
        {
          "text": "GPU, confirmando no trace",
          "correct": true,
          "why": "GPU tem maior tempo observado."
        },
        {
          "text": "Aumentar resolução",
          "why": "Esta alternativa não corresponde à regra demonstrada. GPU tem maior tempo observado."
        }
      ]
    },
    {
      "id": "q4",
      "concepts": [
        "perf-frame-anatomy-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Dobrar cada dimensão da resolução gera quantos pixels?",
      "explanation": "Largura e altura dobram.",
      "options": [
        {
          "text": "Quatro vezes",
          "correct": true,
          "why": "Largura e altura dobram."
        },
        {
          "text": "Duas vezes",
          "why": "Esta alternativa não corresponde à regra demonstrada. Largura e altura dobram."
        },
        {
          "text": "Mesma quantidade",
          "why": "Esta alternativa não corresponde à regra demonstrada. Largura e altura dobram."
        }
      ]
    },
    {
      "id": "q5",
      "concepts": [
        "perf-frame-anatomy-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "O máximo dos estágios sobrepostos é o quê?",
      "explanation": "Sobreposição permite frames diferentes em estágios simultâneos.",
      "options": [
        {
          "text": "Latência ponta a ponta exata",
          "why": "Esta alternativa não corresponde à regra demonstrada. Sobreposição permite frames diferentes em estágios simultâneos."
        },
        {
          "text": "Soma do custo de todos os núcleos",
          "why": "Esta alternativa não corresponde à regra demonstrada. Sobreposição permite frames diferentes em estágios simultâneos."
        },
        {
          "text": "Aproximação de limite de throughput ideal",
          "correct": true,
          "why": "Sobreposição permite frames diferentes em estágios simultâneos."
        }
      ]
    },
    {
      "id": "q6",
      "concepts": [
        "perf-frame-anatomy-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Por que medir P99 junto da média?",
      "explanation": "A distribuição revela hitches que médias escondem.",
      "options": [
        {
          "text": "Para substituir captura por palpite",
          "why": "Esta alternativa não corresponde à regra demonstrada. A distribuição revela hitches que médias escondem."
        },
        {
          "text": "Para detectar cauda de frames lentos",
          "correct": true,
          "why": "A distribuição revela hitches que médias escondem."
        },
        {
          "text": "Para medir apenas qualidade de textura",
          "why": "Esta alternativa não corresponde à regra demonstrada. A distribuição revela hitches que médias escondem."
        }
      ]
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Localizar estágio limitante",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "perf-frame-anatomy-c1",
        "perf-frame-anatomy-c3"
      ],
      "prompt": "Calcule máximo de Game 9, Render 7 e GPU 20 no modelo ideal; imprima 20.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '20\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nint main() {\n    int game{9},render{7},gpu{20};\n    // No modelo ideal, os estágios se sobrepõem. Descubra o mais demorado,\n    // comparando um candidato por vez.\n\n    // Troque o valor exibido: a soma abaixo representa execução sem sobreposição.\n    std::cout<<game+render+gpu<<\"\\n\";\n    return 0;\n}",
      "expectedStdout": "20\n",
      "hints": [
        "Estamos estimando throughput sobreposto.",
        "Use o maior tempo, não a soma."
      ],
      "solution": {
        "code": "#include <iostream>\n\nint main() {\n    // Tempo de cada estágio, em milissegundos.\n    int game{9},render{7},gpu{20};\n    // Começa supondo que Game é o maior e substitui o candidato quando outro o\n    // supera. O resultado é o estágio que limita o intervalo entre frames.\n    int slow=game; if(render>slow){slow=render;} if(gpu>slow){slow=gpu;}\n    // No modelo com sobreposição perfeita, vale o máximo; em um jogo real há\n    // dependências e sincronizações que precisam ser medidas.\n    std::cout<<slow<<\"\\n\";\n    return 0;\n}",
        "explanation": "A GPU é o estágio mais lento neste modelo ideal. A soma representa trabalho serial hipotético e não o intervalo sustentável entre frames quando existe sobreposição."
      }
    },
    {
      "id": "ex-2",
      "title": "Margem de GPU",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "perf-frame-anatomy-c2",
        "perf-frame-anatomy-c3"
      ],
      "prompt": "Meta arredondada de 16667 µs, GPU usa 14000. Imprima a margem 2667.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '2667\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nint main() {\n    int budget{16667},gpu{14000};\n    // Margem é o que sobra do orçamento depois do consumo. Ajuste a operação.\n    std::cout<<budget+gpu<<\"\\n\";\n    return 0;\n}",
      "expectedStdout": "2667\n",
      "hints": [
        "Margem é o orçamento restante.",
        "Subtraia gpu do budget."
      ],
      "solution": {
        "code": "#include <iostream>\n\nint main() {\n    // Valores em microssegundos para trabalhar com inteiros.\n    int budget{16667},gpu{14000};\n    // Orçamento menos custo. Positivo indica folga; negativo indicaria estouro da\n    // meta de frame.\n    std::cout<<budget-gpu<<\"\\n\";\n    return 0;\n}",
        "explanation": "A margem é a diferença entre meta temporal e custo observado. Os valores inteiros em microssegundos evitam discrepâncias de formatação de ponto flutuante."
      }
    },
    {
      "id": "ex-frame-budget-cases",
      "title": "Orçamento com vários alvos",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "perf-frame-anatomy-c1",
        "perf-frame-anatomy-c2",
        "perf-frame-anatomy-c3"
      ],
      "prompt": "Leia meta fps positiva e tempos de Game, Render e GPU em microssegundos, inteiros pequenos. Modelo ideal: intervalo é máximo dos três; orçamento é floor(1000000/fps). Imprima margem (orçamento menos intervalo). O editor fornece entradas por stdin; use std::cin e imprima apenas o resultado exigido.",
      "requirements": [
        "Use máximo, não soma, sob hipótese de sobreposição ideal.",
        "Permita margem negativa."
      ],
      "starter": "#include <iostream>\nint main() {\n    int fps{},g{},r{},gpu{};\n    if(!(std::cin>>fps>>g>>r>>gpu)||fps<=0)return 1;\n    // Converta a meta de quadros por segundo no tempo disponível por frame.\n\n    // Determine o intervalo imposto pelos três estágios sob sobreposição ideal.\n\n    // Exiba a folga; ela pode ser negativa. A linha abaixo supõe estágios em série.\n    std::cout<<1000000/fps-g-r-gpu<<\"\\n\";\n}\n",
      "expectedStdout": "2666\n",
      "testCases": [
        {
          "label": "GPU limita",
          "stdin": "60 6000 4000 14000\n",
          "expectedStdout": "2666\n"
        },
        {
          "label": "CPU limita",
          "stdin": "60 24000 4000 7000\n",
          "expectedStdout": "-7334\n"
        },
        {
          "label": "120 FPS",
          "stdin": "120 3000 4000 8000\n",
          "expectedStdout": "333\n"
        },
        {
          "label": "Empate",
          "stdin": "30 10000 10000 10000\n",
          "expectedStdout": "23333\n"
        }
      ],
      "hints": [
        "Use std::max ou comparações.",
        "Converta FPS em microssegundos antes de subtrair."
      ],
      "solution": {
        "code": "#include <iostream>\n#include <algorithm>\nint main() {\n    int fps{},g{},r{},gpu{};\n    // Rejeita leitura falha e fps não positivo, o que evita divisão por zero.\n    if(!(std::cin>>fps>>g>>r>>gpu)||fps<=0)return 1;\n    // std::max aceita uma lista entre chaves e devolve o maior valor: o estágio\n    // limitante deste modelo.\n    int slow=std::max({g,r,gpu});\n    // A divisão inteira descarta a fração, que é o floor pedido para positivos.\n    // Subtrair o máximo dá a margem do frame.\n    std::cout<<1000000/fps-slow<<\"\\n\";\n}\n",
        "explanation": "O máximo dos estágios limita o intervalo ideal quando trabalham sobre frames diferentes sem outras dependências. A divisão inteira trunca orçamento em microssegundos; a margem não é latência medida e não é universal para uma captura real."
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
      "goal": "Ler orçamento de frame, sobreposição CPU/GPU e custo dos passes sem confundir throughput e latência.",
      "steps": [
        "Abra cena Unreal de teste e fixe a câmera.",
        "Capture stat unit e, se disponível, GPU profiler em build apropriada após aquecimento.",
        "Altere apenas resolução interna, repita e registre Game/Draw/GPU e distribuição temporal."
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
      "text": "Projete orçamento de 60 FPS para uma vila 3D: CPU, GPU, margem e passes. Depois faça duas capturas controladas e substitua estimativas por dados reais, com limitações.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice",
      "concepts": [
        "perf-frame-anatomy-c1"
      ],
      "skill": "design",
      "kind": "choice",
      "prompt": "Qual teste ajuda distinguir gargalo de pixels de trabalho de CPU?",
      "explanation": "Uma variável isolada ajuda testar hipótese.",
      "options": [
        {
          "text": "Alterar resolução, IA e sombras juntos",
          "why": "Esta alternativa não corresponde à regra demonstrada. Uma variável isolada ajuda testar hipótese."
        },
        {
          "text": "Comparar dois jogos diferentes",
          "why": "Esta alternativa não corresponde à regra demonstrada. Uma variável isolada ajuda testar hipótese."
        },
        {
          "text": "Reduzir resolução interna isoladamente e medir CPU/GPU",
          "correct": true,
          "why": "Uma variável isolada ajuda testar hipótese."
        }
      ]
    },
    {
      "id": "m-predict-1",
      "concepts": [
        "perf-frame-anatomy-c1"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Qual orçamento inteiro em ms para 40 FPS?",
      "explanation": "O resultado esperado é 25. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "25"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-2",
      "concepts": [
        "perf-frame-anatomy-c2"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Se GPU leva 20 ms, qual FPS teórico sem outro limite?",
      "explanation": "O resultado esperado é 50. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "50"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-3",
      "concepts": [
        "perf-frame-anatomy-c3"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Se meta 25 ms e GPU 19 ms, qual margem inteira em ms?",
      "explanation": "O resultado esperado é 6. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "6"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-order",
      "concepts": [
        "perf-frame-anatomy-c2"
      ],
      "skill": "explain",
      "kind": "order",
      "prompt": "Organize os passos para aplicar o mecanismo de Anatomia de um frame no caso estudado.",
      "explanation": "A sequência respeita as dependências entre as operações: Estabelecer cenário e hipótese → Aquecer e capturar baseline → Alterar uma variável isolada → Repetir captura e comparar distribuição.",
      "items": [
        "Estabelecer cenário e hipótese",
        "Aquecer e capturar baseline",
        "Alterar uma variável isolada",
        "Repetir captura e comparar distribuição"
      ]
    },
    {
      "id": "m-lines",
      "concepts": [
        "perf-frame-anatomy-c3"
      ],
      "skill": "debug",
      "kind": "lines",
      "prompt": "A variável idealInterval pretende representar o intervalo ideal de estágios perfeitamente sobrepostos. Marque a linha que precisa ser corrigida.",
      "explanation": "A linha indicada é responsável pelo problema. No modelo ideal de estágios sobrepostos, o intervalo é limitado pelo maior estágio, não pela soma.",
      "code": {
        "context": "cpp-standard",
        "title": "Trecho para revisão (não execute se inválido)",
        "code": "int game=6,render=4,gpu=14;\nint idealInterval=game+render+gpu;\nstd::cout<<idealInterval;"
      },
      "correctLines": [
        2
      ]
    },
    {
      "id": "m-multi",
      "concepts": [
        "perf-frame-anatomy-c1"
      ],
      "skill": "review",
      "kind": "multi",
      "prompt": "Selecione todas as afirmações tecnicamente corretas sobre Anatomia de um frame.",
      "explanation": "Corretas: Textura pode pressionar VRAM sem aumentar FPS cost proporcionalmente. Tempos aninhados ou sobrepostos não devem ser somados sem análise. As demais não são garantidas pela linguagem ou pelo modelo.",
      "options": [
        {
          "text": "Textura pode pressionar VRAM sem aumentar FPS cost proporcionalmente.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "Todo aumento de resolução quadruplica exatamente o frame time.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        },
        {
          "text": "Tempos aninhados ou sobrepostos não devem ser somados sem análise.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "FPS médio sozinho prova ausência de stutter.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        }
      ]
    },
    {
      "id": "m-open",
      "concepts": [
        "perf-frame-anatomy-c3"
      ],
      "skill": "investigate",
      "kind": "open",
      "prompt": "Uma cena tem Game 8 ms, Draw 6 ms e GPU 22 ms. Meta 60 FPS. Proponha diagnóstico e experimento.",
      "explanation": "Compare a solução com cada critério da rubrica; a intenção é defender a decisão, não memorizar uma frase.",
      "rubric": [
        "Identificar GPU como suspeita, não certeza absoluta.",
        "Usar trace ou captura e verificar passes de maior custo.",
        "Alterar apenas um fator e comparar distribuição de frame time."
      ],
      "modelAnswer": "Comece pela GPU: 22 ms excedem 16,67. Capture passes, verifique se tempo decorre de sombras, iluminação, pixels ou esperas. Reduza resolução interna sem mudar a cena, compare CPU/GPU e P99. Se GPU diminuir muito, isso sustenta hipótese de trabalho dependente de pixels."
    }
  ],
  "summary": [
    "Converter meta FPS para milissegundos e interpretar percentis de frame time.",
    "Distinguir simulação, preparação, execução gráfica e apresentação com dependências.",
    "Localizar estágio limitante e formular experimento controlado.",
    "Usamos microssegundos inteiros para saída determinística.",
    "O máximo é apenas aproximação do limite de throughput.",
    "O custo dos efeitos não escala universalmente com pixels."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "O que significa Frame time neste contexto?",
      "back": "Intervalo temporal entre frames conforme ponto de medição definido.",
      "concepts": [
        "perf-frame-anatomy-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "O que significa Frame budget neste contexto?",
      "back": "Tempo-alvo por frame dado pela taxa de quadros pretendida.",
      "concepts": [
        "perf-frame-anatomy-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "O que significa Throughput neste contexto?",
      "back": "Taxa de produção de frames em regime sustentado.",
      "concepts": [
        "perf-frame-anatomy-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "O que significa Input latency neste contexto?",
      "back": "Tempo entre entrada e efeito observável, incluindo filas e apresentação.",
      "concepts": [
        "perf-frame-anatomy-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "O que significa Critical path neste contexto?",
      "back": "Cadeia de dependências que limita a conclusão de um trabalho.",
      "concepts": [
        "perf-frame-anatomy-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "O que significa GPU pass neste contexto?",
      "back": "Conjunto de trabalho gráfico ou computacional com propósito e dependências de recursos.",
      "concepts": [
        "perf-frame-anatomy-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "O que significa CPU-bound neste contexto?",
      "back": "Situação em que trabalho ou espera no lado CPU limita desempenho observado.",
      "concepts": [
        "perf-frame-anatomy-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "O que significa GPU-bound neste contexto?",
      "back": "Situação em que execução gráfica limita desempenho observado.",
      "concepts": [
        "perf-frame-anatomy-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "perf-frame-anatomy-term-1",
      "term": "Frame time",
      "definition": "Intervalo temporal entre frames conforme ponto de medição definido.",
      "usage": "Track frame time instead of FPS alone."
    },
    {
      "id": "perf-frame-anatomy-term-2",
      "term": "Frame budget",
      "definition": "Tempo-alvo por frame dado pela taxa de quadros pretendida.",
      "usage": "The sixty FPS budget is about 16.67 ms."
    },
    {
      "id": "perf-frame-anatomy-term-3",
      "term": "Throughput",
      "definition": "Taxa de produção de frames em regime sustentado.",
      "usage": "The slowest stage may limit throughput."
    },
    {
      "id": "perf-frame-anatomy-term-4",
      "term": "Input latency",
      "definition": "Tempo entre entrada e efeito observável, incluindo filas e apresentação.",
      "usage": "Input latency includes queueing and scanout."
    },
    {
      "id": "perf-frame-anatomy-term-5",
      "term": "Critical path",
      "definition": "Cadeia de dependências que limita a conclusão de um trabalho.",
      "usage": "Profile the critical path before optimizing."
    },
    {
      "id": "perf-frame-anatomy-term-6",
      "term": "GPU pass",
      "definition": "Conjunto de trabalho gráfico ou computacional com propósito e dependências de recursos.",
      "usage": "The shadow pass consumes part of the budget."
    },
    {
      "id": "perf-frame-anatomy-term-7",
      "term": "CPU-bound",
      "definition": "Situação em que trabalho ou espera no lado CPU limita desempenho observado.",
      "usage": "The scene appears CPU-bound."
    },
    {
      "id": "perf-frame-anatomy-term-8",
      "term": "GPU-bound",
      "definition": "Situação em que execução gráfica limita desempenho observado.",
      "usage": "Lower internal resolution may help a GPU-bound scene."
    }
  ],
  "references": [
    {
      "title": "Threaded Rendering",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/threaded-rendering-in-unreal-engine?application_version=5.8",
      "source": "Epic"
    },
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
      "title": "Lumen Performance Guide",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/lumen-performance-guide-for-unreal-engine?application_version=5.8",
      "source": "Epic"
    },
    {
      "title": "GPUOpen — Unreal Engine Performance Guide",
      "url": "https://gpuopen.com/learn/unreal-engine-performance-guide/",
      "source": "Outro"
    },
    {
      "title": "Direct3D 12 — Command queues and command lists",
      "url": "https://learn.microsoft.com/en-us/windows/win32/direct3d12/command-queues-and-command-lists",
      "source": "Outro"
    }
  ]
};
