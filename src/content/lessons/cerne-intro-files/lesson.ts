import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cerne-intro-files",
  "areaId": "cpp-foundations",
  "title": "Arquivos .cpp e .h: prepare-se para o build",
  "subtitle": "Organizar uma função entre declaração, definição e uso sem entrar em detalhes do linker. Exemplos pequenos, rastreamento guiado e prática verificável.",
  "tier": "fundamental",
  "layers": [
    "fundamentos",
    "cpp-padrao",
    "unreal"
  ],
  "duration": 45,
  "objectives": [
    "Distinguir anunciar uma função de escrever seu corpo.",
    "Ler #include, .h e .cpp e entender a interface compartilhada.",
    "Distinguir arquivos-fonte e programa executável, usando comandos simples.",
    "Explicar a aplicação e seus limites na Unreal Engine."
  ],
  "prerequisites": [
    {
      "lessonId": "cerne-intro-addresses",
      "text": "Ter praticado a aula anterior ou pré-requisito indicado na trilha."
    }
  ],
  "concepts": [
    "cerne-intro-files-c1",
    "cerne-intro-files-c2",
    "cerne-intro-files-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "O problema de engenharia",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Seu protótipo possui uma regra de dano e um programa que a usa. Queremos separar a regra do ponto de entrada. O mesmo contrato de função precisa ser conhecido pelo código que chama e pelo código que implementa. Este é o preparo para a aula original sobre o executável."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Objetivo",
          "text": "Organizar uma função entre declaração, definição e uso sem entrar em detalhes do linker."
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
          "text": "int damage(int base); é uma declaração: informa nome, parâmetro e tipo de retorno, mas não traz corpo. int damage(int base) { return base + 5; } também é declaração e é uma definição, pois fornece a implementação. O ponto e vírgula após a lista de parâmetros caracteriza esta declaração simples."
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
              "Source file",
              "Arquivo de texto que contém código escrito na linguagem."
            ],
            [
              "Header file basics",
              "Arquivo compartilhado que pode disponibilizar declarações e outras construções."
            ],
            [
              "Function declaration basics",
              "Anúncio do nome e dos tipos de uma função sem exigir seu corpo."
            ],
            [
              "Function body",
              "Bloco de instruções que implementa uma função."
            ],
            [
              "Include directive",
              "Diretiva #include usada para incluir conteúdo de um header."
            ],
            [
              "Build input",
              "Arquivo ou configuração fornecida ao processo de construção."
            ],
            [
              "Executable",
              "Artefato que pode ser executado pelo sistema operacional compatível."
            ],
            [
              "Compiler driver",
              "Programa de comando que coordena ferramentas de construção, como g++."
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
          "text": "Um header, normalmente .h ou .hpp, contém declarações e outras construções compartilhadas. #include \"damage.h\" solicita inclusão do arquivo; no modelo tradicional, seu conteúdo entra na unidade que está sendo preparada. O arquivo damage.cpp contém a definição e inclui seu próprio header. main.cpp também inclui o header e chama a função. Não inclua damage.cpp em main.cpp para substituir o build."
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
          "title": "Declaração antes do uso",
          "code": "#include <iostream>\n\nint damage(int base);\nint damage(int base) { return base + 5; }\n\nint main() {\n    std::cout << damage(10) << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 7,
              "text": "Este exemplo usa arquivo único para praticar declaração antes do corpo."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada do exemplo",
          "code": "15"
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
          "labId": "cerne-intro-files-trace"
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
          "text": "Um build transforma arquivos-fonte em um resultado utilizável. O comando g++ -std=c++20 main.cpp damage.cpp -o game.exe é um exemplo com GCC no Windows. Em outros sistemas o nome pode ser game. A ferramenta coordena etapas que estudaremos depois; agora só precisamos distinguir entrada e saída. #pragma once evita inclusão repetida do mesmo header em uma unidade de tradução nas ferramentas comuns; o termo unidade de tradução será aprofundado na próxima aula. Na aula seguinte você encontrará macros (#define cria uma substituição definida para o pré-processador), arquivos .obj (resultado intermediário) e .dll (biblioteca carregável no ambiente Windows). Uma palavra como virtual indica despacho polimórfico, protected é um nível de acesso relacionado à herança, e __cdecl é uma convenção de chamada específica do compilador. Neste momento basta reconhecer que esses termos aparecem em diagnósticos; seus mecanismos não são pré-requisitos para seguir o pipeline."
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
          "title": "Parâmetro e definição",
          "code": "#include <iostream>\n\nint bonus(int);\nint bonus(int value) { return value + 2; }\n\nint main() {\n    std::cout << bonus(7) << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 7,
              "text": "O tipo do parâmetro precisa corresponder."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "9"
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Duas regras",
          "code": "#include <iostream>\n\nint heal(int);\nint hit(int);\nint heal(int hp) { return hp+5; }\nint hit(int hp) { return hp-5; }\n\nint main() {\n    std::cout << heal(30) << \" \" << hit(30) << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 9,
              "text": "Interfaces pequenas deixam as responsabilidades explícitas."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "35 25"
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
          "text": "Abra o diretório Source de um projeto C++ da Unreal e identifique pares .h e .cpp. Leia uma declaração e encontre sua definição quando existir. A Unreal acrescenta suas próprias ferramentas e macros; não tente editar código gerado agora. Na próxima aula, UBT, UHT e linking serão apresentados no contexto do pipeline."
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
      "title": "Nome desconhecido",
      "symptom": "Chamada não reconhecida.",
      "cause": "Declaração não visível.",
      "fix": "Inclua header correto."
    },
    {
      "title": "Implementação divergente",
      "symptom": "Resultado errado apesar de build bem-sucedido.",
      "cause": "Corpo não cumpre contrato de gameplay.",
      "fix": "Teste saída."
    },
    {
      "title": "Arquivo omitido",
      "symptom": "Build não produz executável.",
      "cause": "Faltou fonte com implementação.",
      "fix": "Inclua ambos os .cpp no comando."
    },
    {
      "title": "Confusão de artefato",
      "symptom": "Tenta editar executável como código.",
      "cause": "Misturou entrada com saída.",
      "fix": "Edite .cpp ou .h e reconstrua."
    }
  ],
  "comprehension": [
    {
      "id": "q1",
      "concepts": [
        "cerne-intro-files-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Qual trecho apenas declara uma função?",
      "explanation": "A primeira forma anuncia contrato sem corpo.",
      "options": [
        {
          "text": "int damage(int base);",
          "correct": true,
          "why": "A primeira forma anuncia contrato sem corpo."
        },
        {
          "text": "int damage(int base){return base;}",
          "why": "Esta alternativa não corresponde à regra demonstrada. A primeira forma anuncia contrato sem corpo."
        },
        {
          "text": "damage(10);",
          "why": "Esta alternativa não corresponde à regra demonstrada. A primeira forma anuncia contrato sem corpo."
        }
      ]
    },
    {
      "id": "q2",
      "concepts": [
        "cerne-intro-files-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Qual arquivo normalmente compartilha a declaração?",
      "explanation": "Headers podem conter declarações compartilhadas.",
      "options": [
        {
          "text": "game.exe",
          "why": "Esta alternativa não corresponde à regra demonstrada. Headers podem conter declarações compartilhadas."
        },
        {
          "text": "arquivo de imagem",
          "why": "Esta alternativa não corresponde à regra demonstrada. Headers podem conter declarações compartilhadas."
        },
        {
          "text": "damage.h",
          "correct": true,
          "why": "Headers podem conter declarações compartilhadas."
        }
      ]
    },
    {
      "id": "q3",
      "concepts": [
        "cerne-intro-files-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Qual diretiva inclui um header?",
      "explanation": "A diretiva é processada no build.",
      "options": [
        {
          "text": "#main",
          "why": "Esta alternativa não corresponde à regra demonstrada. A diretiva é processada no build."
        },
        {
          "text": "#include",
          "correct": true,
          "why": "A diretiva é processada no build."
        },
        {
          "text": "#return",
          "why": "Esta alternativa não corresponde à regra demonstrada. A diretiva é processada no build."
        }
      ]
    },
    {
      "id": "q4",
      "concepts": [
        "cerne-intro-files-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Por que damage.cpp inclui seu próprio header?",
      "explanation": "O compilador pode verificar a declaração e definição.",
      "options": [
        {
          "text": "Conferir compatibilidade do contrato",
          "correct": true,
          "why": "O compilador pode verificar a declaração e definição."
        },
        {
          "text": "Executar main duas vezes",
          "why": "Esta alternativa não corresponde à regra demonstrada. O compilador pode verificar a declaração e definição."
        },
        {
          "text": "Evitar definir a função",
          "why": "Esta alternativa não corresponde à regra demonstrada. O compilador pode verificar a declaração e definição."
        }
      ]
    },
    {
      "id": "q5",
      "concepts": [
        "cerne-intro-files-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Qual resultado final do build de console?",
      "explanation": "O build produz artefato executável quando bem-sucedido.",
      "options": [
        {
          "text": "Só uma variável",
          "why": "Esta alternativa não corresponde à regra demonstrada. O build produz artefato executável quando bem-sucedido."
        },
        {
          "text": "Um arquivo .h novo obrigatório",
          "why": "Esta alternativa não corresponde à regra demonstrada. O build produz artefato executável quando bem-sucedido."
        },
        {
          "text": "Executável",
          "correct": true,
          "why": "O build produz artefato executável quando bem-sucedido."
        }
      ]
    },
    {
      "id": "q6",
      "concepts": [
        "cerne-intro-files-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Qual extensão normalmente identifica código-fonte C++?",
      "explanation": ".cpp é convenção para arquivos-fonte C++.",
      "options": [
        {
          "text": ".exe",
          "why": "Esta alternativa não corresponde à regra demonstrada. .cpp é convenção para arquivos-fonte C++."
        },
        {
          "text": ".cpp",
          "correct": true,
          "why": ".cpp é convenção para arquivos-fonte C++."
        },
        {
          "text": ".png",
          "why": "Esta alternativa não corresponde à regra demonstrada. .cpp é convenção para arquivos-fonte C++."
        }
      ]
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Implementar contrato",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cerne-intro-files-c1",
        "cerne-intro-files-c3"
      ],
      "prompt": "Preserve declaração int damage(int); e faça chamada damage(12) retornar 17.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '17\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nint damage(int);\nint damage(int base) { return base-5; }\n\nint main() {\n    std::cout << damage(12) << \"\\n\";\n    return 0;\n}",
      "expectedStdout": "17\n",
      "hints": [
        "Encontre a definição abaixo da declaração.",
        "Retorne base + 5."
      ],
      "solution": {
        "code": "#include <iostream>\n\nint damage(int);\nint damage(int base) { return base+5; }\n\nint main() {\n    std::cout << damage(12) << \"\\n\";\n    return 0;\n}",
        "explanation": "A declaração informa a interface sem impor a fórmula. Corrigir o corpo preserva a chamada e torna a regra disponível para outros usos."
      }
    },
    {
      "id": "ex-2",
      "title": "Separar as responsabilidades",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cerne-intro-files-c2",
        "cerne-intro-files-c3"
      ],
      "prompt": "Mantenha heal e hit distintos; imprima 35 25 para vida 30.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '35 25\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nint heal(int);\nint hit(int);\nint heal(int hp) { return hp+5; }\nint hit(int hp) { return hp-5; }\n\nint main() {\n    std::cout << hit(30) << \" \" << hit(30) << \"\\n\";\n    return 0;\n}",
      "expectedStdout": "35 25\n",
      "hints": [
        "Leia as duas declarações.",
        "A primeira chamada precisa ser heal."
      ],
      "solution": {
        "code": "#include <iostream>\n\nint heal(int);\nint hit(int);\nint heal(int hp) { return hp+5; }\nint hit(int hp) { return hp-5; }\n\nint main() {\n    std::cout << heal(30) << \" \" << hit(30) << \"\\n\";\n    return 0;\n}",
        "explanation": "A interface de cada função comunica a operação esperada. Usar hit duas vezes produz uma regra de dano, não uma combinação de cura e dano."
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
      "goal": "Organizar uma função entre declaração, definição e uso sem entrar em detalhes do linker.",
      "steps": [
        "Abra o diretório Source de um projeto C++ da Unreal.",
        "Identifique um par .h/.cpp e localize a declaração de uma função.",
        "Procure a definição correspondente sem alterar o projeto; registre nomes dos arquivos e da função."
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
      "text": "Crie manualmente heal.h, heal.cpp e main.cpp em seu toolchain local. Construa com os dois .cpp e compare a saída com a versão de arquivo único.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice",
      "concepts": [
        "cerne-intro-files-c1"
      ],
      "skill": "design",
      "kind": "choice",
      "prompt": "Qual organização mantém implementação separada?",
      "explanation": "Separar contrato e implementação é o caso tradicional estudado.",
      "options": [
        {
          "text": "Colar damage.cpp por include em todo lugar",
          "why": "Esta alternativa não corresponde à regra demonstrada. Separar contrato e implementação é o caso tradicional estudado."
        },
        {
          "text": "Duplicar todo corpo em main.cpp",
          "why": "Esta alternativa não corresponde à regra demonstrada. Separar contrato e implementação é o caso tradicional estudado."
        },
        {
          "text": "Declaração em damage.h; corpo em damage.cpp",
          "correct": true,
          "why": "Separar contrato e implementação é o caso tradicional estudado."
        }
      ]
    },
    {
      "id": "m-predict-1",
      "concepts": [
        "cerne-intro-files-c1"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "int f(int x){return x+3;} retorna quanto para f(4)?",
      "explanation": "O resultado esperado é 7. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "7"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-2",
      "concepts": [
        "cerne-intro-files-c2"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Se heal adiciona 5, qual heal(0)?",
      "explanation": "O resultado esperado é 5. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "5"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-3",
      "concepts": [
        "cerne-intro-files-c3"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Se hit subtrai 5, qual hit(20)?",
      "explanation": "O resultado esperado é 15. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "15"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-order",
      "concepts": [
        "cerne-intro-files-c2"
      ],
      "skill": "explain",
      "kind": "order",
      "prompt": "Ordene os passos do procedimento ensinado nesta aula.",
      "explanation": "A sequência respeita as dependências entre as operações: Escrever o contrato compartilhado no header → Implementar a função no arquivo .cpp → Incluir o header no chamador → Construir com os dois arquivos-fonte.",
      "items": [
        "Escrever o contrato compartilhado no header",
        "Implementar a função no arquivo .cpp",
        "Incluir o header no chamador",
        "Construir com os dois arquivos-fonte"
      ]
    },
    {
      "id": "m-lines",
      "concepts": [
        "cerne-intro-files-c3"
      ],
      "skill": "debug",
      "kind": "lines",
      "prompt": "A função deveria adicionar cinco pontos, respeitando a regra descrita. Marque a linha que precisa ser corrigida.",
      "explanation": "A linha indicada é responsável pelo problema. A definição viola a regra de gameplay, apesar de respeitar o tipo.",
      "code": {
        "context": "cpp-standard",
        "title": "Trecho para revisão (não execute se inválido)",
        "code": "int damage(int);\nint damage(int base) { return base-5; }\n// contrato do jogo: somar 5"
      },
      "correctLines": [
        2
      ]
    },
    {
      "id": "m-multi",
      "concepts": [
        "cerne-intro-files-c1"
      ],
      "skill": "review",
      "kind": "multi",
      "prompt": "Selecione todas as afirmações tecnicamente corretas sobre Arquivos .cpp e .h: prepare-se para o build.",
      "explanation": "Corretas: Uma definição de função comum contém corpo. Um header pode disponibilizar declarações. As demais não são garantidas pela linguagem ou pelo modelo.",
      "options": [
        {
          "text": "Uma definição de função comum contém corpo.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": ".exe contém necessariamente código-fonte C++ legível.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        },
        {
          "text": "Um header pode disponibilizar declarações.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "Todo arquivo .h deve conter main.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        }
      ]
    },
    {
      "id": "m-open",
      "concepts": [
        "cerne-intro-files-c3"
      ],
      "skill": "investigate",
      "kind": "open",
      "prompt": "Organize um projeto de cura em heal.h, heal.cpp e main.cpp. Descreva o conteúdo dos três e um comando de build.",
      "explanation": "Compare a solução com cada critério da rubrica; a intenção é defender a decisão, não memorizar uma frase.",
      "rubric": [
        "Header declara int heal(int).",
        "heal.cpp inclui header e define corpo; main inclui e chama.",
        "Comando inclui ambos os .cpp."
      ],
      "modelAnswer": "heal.h anuncia int heal(int); heal.cpp inclui heal.h e implementa a regra; main.cpp inclui heal.h e imprime o retorno. Use g++ -std=c++20 main.cpp heal.cpp -o game.exe no ambiente apropriado."
    }
  ],
  "summary": [
    "Distinguir anunciar uma função de escrever seu corpo.",
    "Ler #include, .h e .cpp e entender a interface compartilhada.",
    "Distinguir arquivos-fonte e programa executável, usando comandos simples.",
    "Este exemplo usa arquivo único para praticar declaração antes do corpo.",
    "O tipo do parâmetro precisa corresponder.",
    "Interfaces pequenas deixam as responsabilidades explícitas."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "O que significa Source file neste contexto?",
      "back": "Arquivo de texto que contém código escrito na linguagem.",
      "concepts": [
        "cerne-intro-files-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "O que significa Header file basics neste contexto?",
      "back": "Arquivo compartilhado que pode disponibilizar declarações e outras construções.",
      "concepts": [
        "cerne-intro-files-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "O que significa Function declaration basics neste contexto?",
      "back": "Anúncio do nome e dos tipos de uma função sem exigir seu corpo.",
      "concepts": [
        "cerne-intro-files-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "O que significa Function body neste contexto?",
      "back": "Bloco de instruções que implementa uma função.",
      "concepts": [
        "cerne-intro-files-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "O que significa Include directive neste contexto?",
      "back": "Diretiva #include usada para incluir conteúdo de um header.",
      "concepts": [
        "cerne-intro-files-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "O que significa Build input neste contexto?",
      "back": "Arquivo ou configuração fornecida ao processo de construção.",
      "concepts": [
        "cerne-intro-files-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "O que significa Executable neste contexto?",
      "back": "Artefato que pode ser executado pelo sistema operacional compatível.",
      "concepts": [
        "cerne-intro-files-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "O que significa Compiler driver neste contexto?",
      "back": "Programa de comando que coordena ferramentas de construção, como g++.",
      "concepts": [
        "cerne-intro-files-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cerne-intro-files-term-1",
      "term": "Source file",
      "definition": "Arquivo de texto que contém código escrito na linguagem.",
      "usage": "Open the source file in the editor."
    },
    {
      "id": "cerne-intro-files-term-2",
      "term": "Header file basics",
      "definition": "Arquivo compartilhado que pode disponibilizar declarações e outras construções.",
      "usage": "The header declares the function."
    },
    {
      "id": "cerne-intro-files-term-3",
      "term": "Function declaration basics",
      "definition": "Anúncio do nome e dos tipos de uma função sem exigir seu corpo.",
      "usage": "The declaration matches the definition."
    },
    {
      "id": "cerne-intro-files-term-4",
      "term": "Function body",
      "definition": "Bloco de instruções que implementa uma função.",
      "usage": "The function body contains the calculation."
    },
    {
      "id": "cerne-intro-files-term-5",
      "term": "Include directive",
      "definition": "Diretiva #include usada para incluir conteúdo de um header.",
      "usage": "Include the corresponding header."
    },
    {
      "id": "cerne-intro-files-term-6",
      "term": "Build input",
      "definition": "Arquivo ou configuração fornecida ao processo de construção.",
      "usage": "Both source files are build inputs."
    },
    {
      "id": "cerne-intro-files-term-7",
      "term": "Executable",
      "definition": "Artefato que pode ser executado pelo sistema operacional compatível.",
      "usage": "Run the executable after the build."
    },
    {
      "id": "cerne-intro-files-term-8",
      "term": "Compiler driver",
      "definition": "Programa de comando que coordena ferramentas de construção, como g++.",
      "usage": "The compiler driver invokes the build stages."
    }
  ],
  "references": [
    {
      "title": "Function declaration",
      "url": "https://en.cppreference.com/w/cpp/language/function",
      "source": "cppreference"
    },
    {
      "title": "Definitions",
      "url": "https://en.cppreference.com/w/cpp/language/definition",
      "source": "cppreference"
    },
    {
      "title": "Source file inclusion",
      "url": "https://en.cppreference.com/w/cpp/preprocessor/include",
      "source": "cppreference"
    },
    {
      "title": "GCC — Overall Options",
      "url": "https://gcc.gnu.org/onlinedocs/gcc/Overall-Options.html",
      "source": "Compilador"
    },
    {
      "title": "Unreal Engine Modules",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/unreal-engine-modules?application_version=5.8",
      "source": "Epic"
    }
  ]
};
