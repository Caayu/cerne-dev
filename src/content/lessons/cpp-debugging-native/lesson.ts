import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cpp-debugging-native",
  "areaId": "cpp-foundations",
  "title": "Debugging nativo",
  "subtitle": "Investigar um defeito com hipótese, breakpoint, call stack e valores observáveis. Exemplos pequenos, rastreamento guiado e prática verificável.",
  "tier": "intermediario",
  "layers": [
    "diagnostico",
    "qualidade"
  ],
  "duration": 75,
  "objectives": [
    "Definir entrada mínima e resultado esperado antes de depurar.",
    "Usar breakpoint e step into/over/out para investigar fluxo.",
    "Ler call stack, locals, watch e limitações de símbolos e otimização.",
    "Explicar a aplicação e seus limites na Unreal Engine."
  ],
  "prerequisites": [
    {
      "lessonId": "cpp-classes-objects",
      "text": "Ter praticado a aula anterior ou pré-requisito indicado na trilha."
    }
  ],
  "concepts": [
    "cpp-debugging-native-c1",
    "cpp-debugging-native-c2",
    "cpp-debugging-native-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "O problema de engenharia",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Um personagem com 100 de vida recebe 30 de dano mas termina com 40. Não basta ler o resultado final: precisamos localizar onde o estado divergiu da regra. O debugger nativo permite interromper a execução e inspecionar estado sem depender de mensagens espalhadas."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Objetivo",
          "text": "Investigar um defeito com hipótese, breakpoint, call stack e valores observáveis."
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
          "text": "Breakpoint é um ponto onde o debugger tenta interromper a execução. Step into entra em uma chamada quando possível; step over executa a chamada como uma etapa; step out continua até retornar da função selecionada. Call stack mostra a cadeia de chamadas observável com informações disponíveis. Locals e Watch mostram valores de variáveis e expressões; avaliar expressões com efeitos colaterais pode modificar o programa, portanto prefira inspeção passiva."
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
              "Breakpoint",
              "Ponto de interrupção configurado para investigar a execução."
            ],
            [
              "Step into",
              "Comando de depuração para avançar entrando em uma chamada quando possível."
            ],
            [
              "Step over",
              "Comando que avança sem acompanhar cada chamada internamente."
            ],
            [
              "Step out",
              "Comando que continua até sair da função atual conforme o debugger."
            ],
            [
              "Call stack",
              "Representação da cadeia de chamadas recuperada pelo debugger."
            ],
            [
              "Watch",
              "Inspeção de expressão ou variável em um contexto de depuração."
            ],
            [
              "Debug symbols",
              "Informações que auxiliam o mapeamento entre código, funções, variáveis e execução."
            ],
            [
              "Regression test",
              "Teste que protege comportamento corrigido de reaparecer como defeito."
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
          "text": "Comece com entrada reproduzível e expectativa: hp=100, amount=30, resultado=70. Coloque breakpoint antes da função e dentro dela. Observe argumentos e valor depois de cada alteração. Se uma função é chamada duas vezes, o estado pode ir de 100 a 70 e depois 40. Um breakpoint condicional restringe pausas a uma condição; data breakpoint, quando suportado, pode pausar em alterações de região de memória. Recursos dependem do debugger, arquitetura e configuração."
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
          "title": "Regra correta",
          "code": "#include <iostream>\n\nint hit(int hp,int amount){return hp-amount;}\n\nint main() {\n    int hp=100;\n    hp=hit(hp,30);\n    std::cout<<hp<<\"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 8,
              "text": "Compare entrada, corpo e retorno."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada do exemplo",
          "code": "70"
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
          "labId": "cpp-debugging-native-trace"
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
          "text": "Símbolos de depuração conectam código e endereços da máquina, mas otimização pode eliminar variáveis, reorganizar código e alterar stepping. Use build apropriada com símbolos; compare também a configuração em que o defeito ocorre. Logs instrumentados ajudam em defeitos que desaparecem sob pausas. Não conclua que o debugger prova ordem de eventos entre threads sem trace adequado. Um experimento bom identifica causa e valida correção com teste de regressão."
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
          "title": "Chamada duplicada",
          "code": "#include <iostream>\n\nint hit(int hp,int amount){return hp-amount;}\n\nint main() {\n    int hp=100;\n    hp=hit(hp,30);\n    hp=hit(hp,30);\n    std::cout<<hp<<\"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 9,
              "text": "O defeito está no chamador, não na fórmula."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "40"
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Correção com evidência",
          "code": "#include <iostream>\n\nint hit(int hp,int amount){return hp-amount;}\n\nint main() {\n    int hp=100;\n    hp=hit(hp,30);\n    if(hp==70){std::cout<<\"PASS\\n\";}else{std::cout<<\"FAIL\\n\";}\n    return 0;\n}",
          "notes": [
            {
              "line": 8,
              "text": "Um teste de regressão observa o comportamento corrigido."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "PASS"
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
          "text": "Abra o projeto C++ Unreal com debugger compatível e uma configuração de depuração suportada. Escolha uma função de gameplay simples em seu próprio código, coloque breakpoint e dispare ação no editor. Observe call stack e variáveis; evite alterar código da engine ou dependências enquanto está aprendendo. O procedimento exato depende de IDE, toolchain e versão."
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
      "title": "Reprodução instável",
      "symptom": "Bug muda a cada tentativa.",
      "cause": "Entrada e estado não controlados.",
      "fix": "Reduza a cenário mínimo."
    },
    {
      "title": "Break não alcançado",
      "symptom": "Debugger não para.",
      "cause": "Configuração, símbolos ou caminho incorreto.",
      "fix": "Confira módulo, build e fluxo."
    },
    {
      "title": "Variável indisponível",
      "symptom": "Watch mostra otimizada.",
      "cause": "Compilador removeu ou reorganizou estado.",
      "fix": "Use configuração adequada e evidências adicionais."
    },
    {
      "title": "Bug volta",
      "symptom": "Correção não protegida.",
      "cause": "Não há teste de regressão.",
      "fix": "Codifique a expectativa."
    }
  ],
  "comprehension": [
    {
      "id": "q1",
      "concepts": [
        "cpp-debugging-native-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "O que vem antes de investigar um defeito?",
      "explanation": "Uma hipótese precisa de entrada e resultado observáveis.",
      "options": [
        {
          "text": "Definir reprodução e expectativa",
          "correct": true,
          "why": "Uma hipótese precisa de entrada e resultado observáveis."
        },
        {
          "text": "Alterar funções aleatoriamente",
          "why": "Esta alternativa não corresponde à regra demonstrada. Uma hipótese precisa de entrada e resultado observáveis."
        },
        {
          "text": "Desativar todo teste",
          "why": "Esta alternativa não corresponde à regra demonstrada. Uma hipótese precisa de entrada e resultado observáveis."
        }
      ]
    },
    {
      "id": "q2",
      "concepts": [
        "cpp-debugging-native-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Qual comando tenta entrar em uma chamada?",
      "explanation": "Step into acompanha a chamada quando possível.",
      "options": [
        {
          "text": "Step over",
          "why": "Esta alternativa não corresponde à regra demonstrada. Step into acompanha a chamada quando possível."
        },
        {
          "text": "Stop",
          "why": "Esta alternativa não corresponde à regra demonstrada. Step into acompanha a chamada quando possível."
        },
        {
          "text": "Step into",
          "correct": true,
          "why": "Step into acompanha a chamada quando possível."
        }
      ]
    },
    {
      "id": "q3",
      "concepts": [
        "cpp-debugging-native-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Qual comando observa cadeia de chamadas?",
      "explanation": "Call stack ajuda localizar chamadores.",
      "options": [
        {
          "text": "Asset browser",
          "why": "Esta alternativa não corresponde à regra demonstrada. Call stack ajuda localizar chamadores."
        },
        {
          "text": "Call stack",
          "correct": true,
          "why": "Call stack ajuda localizar chamadores."
        },
        {
          "text": "Color grading",
          "why": "Esta alternativa não corresponde à regra demonstrada. Call stack ajuda localizar chamadores."
        }
      ]
    },
    {
      "id": "q4",
      "concepts": [
        "cpp-debugging-native-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Por que símbolos importam?",
      "explanation": "São informações úteis ao debugger.",
      "options": [
        {
          "text": "Ajudam mapear execução ao código",
          "correct": true,
          "why": "São informações úteis ao debugger."
        },
        {
          "text": "Eliminam todos os bugs",
          "why": "Esta alternativa não corresponde à regra demonstrada. São informações úteis ao debugger."
        },
        {
          "text": "Garantem ausência de otimização",
          "why": "Esta alternativa não corresponde à regra demonstrada. São informações úteis ao debugger."
        }
      ]
    },
    {
      "id": "q5",
      "concepts": [
        "cpp-debugging-native-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Uma variável pode desaparecer em build otimizada?",
      "explanation": "O compilador pode eliminar ou reorganizar variáveis.",
      "options": [
        {
          "text": "Nunca",
          "why": "Esta alternativa não corresponde à regra demonstrada. O compilador pode eliminar ou reorganizar variáveis."
        },
        {
          "text": "Só em Blueprint",
          "why": "Esta alternativa não corresponde à regra demonstrada. O compilador pode eliminar ou reorganizar variáveis."
        },
        {
          "text": "Sim",
          "correct": true,
          "why": "O compilador pode eliminar ou reorganizar variáveis."
        }
      ]
    },
    {
      "id": "q6",
      "concepts": [
        "cpp-debugging-native-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "O que protege contra retorno de bug corrigido?",
      "explanation": "Um teste codifica comportamento esperado.",
      "options": [
        {
          "text": "Alterar nome da função",
          "why": "Esta alternativa não corresponde à regra demonstrada. Um teste codifica comportamento esperado."
        },
        {
          "text": "Teste de regressão",
          "correct": true,
          "why": "Um teste codifica comportamento esperado."
        },
        {
          "text": "Somente print manual",
          "why": "Esta alternativa não corresponde à regra demonstrada. Um teste codifica comportamento esperado."
        }
      ]
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Remover duplicação",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-debugging-native-c1",
        "cpp-debugging-native-c3"
      ],
      "prompt": "Preserve hit; aplique dano exatamente uma vez e imprima 70.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '70\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nint hit(int hp,int amount){return hp-amount;}\n\nint main() {\n    int hp=100;\n    hp=hit(hp,30);\n    hp=hit(hp,30);\n    std::cout<<hp<<\"\\n\";\n    return 0;\n}",
      "expectedStdout": "70\n",
      "hints": [
        "Rastreie chamadas, não apenas fórmula.",
        "Remova segunda aplicação."
      ],
      "solution": {
        "code": "#include <iostream>\n\nint hit(int hp,int amount){return hp-amount;}\n\nint main() {\n    int hp=100;\n    hp=hit(hp,30);\n    std::cout<<hp<<\"\\n\";\n    return 0;\n}",
        "explanation": "A primeira chamada já produz o estado esperado. A segunda era a causa da divergência; remover duplicação preserva a função correta e corrige fluxo."
      }
    },
    {
      "id": "ex-2",
      "title": "Teste de regressão",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cpp-debugging-native-c2",
        "cpp-debugging-native-c3"
      ],
      "prompt": "Use a regra hit uma vez e valide 70; imprima PASS.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente 'PASS\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nint hit(int hp,int amount){return hp-amount;}\n\nint main() {\n    int hp=100; hp=hit(hp,30);\n    if(hp==40){std::cout<<\"PASS\\n\";}else{std::cout<<\"FAIL\\n\";}\n    return 0;\n}",
      "expectedStdout": "PASS\n",
      "hints": [
        "A expectativa deve vir do requisito, não do bug.",
        "Compare com 70."
      ],
      "solution": {
        "code": "#include <iostream>\n\nint hit(int hp,int amount){return hp-amount;}\n\nint main() {\n    int hp=100; hp=hit(hp,30);\n    if(hp==70){std::cout<<\"PASS\\n\";}else{std::cout<<\"FAIL\\n\";}\n    return 0;\n}",
        "explanation": "O teste deve codificar o requisito de uma aplicação de dano, e não o resultado incorreto observado. Isso impede que duplicação seja normalizada como sucesso."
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
      "goal": "Investigar um defeito com hipótese, breakpoint, call stack e valores observáveis.",
      "steps": [
        "Abra seu projeto Unreal em IDE com debugger nativo configurado.",
        "Coloque breakpoint em função de gameplay própria e dispare uma ação de teste.",
        "Observe a call stack e os parâmetros; registre o resultado e a configuração sem inserir efeitos colaterais no Watch."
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
      "text": "Investigue um caso de chamada duplicada em projeto descartável. Entregue hipótese, captura de call stack, menor correção e teste que falhava antes.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice",
      "concepts": [
        "cpp-debugging-native-c1"
      ],
      "skill": "design",
      "kind": "choice",
      "prompt": "Se a função calcula corretamente, mas hp perde dano duas vezes, onde investigar?",
      "explanation": "A duplicação pode estar no fluxo.",
      "options": [
        {
          "text": "Apenas shader",
          "why": "Esta alternativa não corresponde à regra demonstrada. A duplicação pode estar no fluxo."
        },
        {
          "text": "Mudar tipo de hp sem evidência",
          "why": "Esta alternativa não corresponde à regra demonstrada. A duplicação pode estar no fluxo."
        },
        {
          "text": "Chamadores e fluxo de execução",
          "correct": true,
          "why": "A duplicação pode estar no fluxo."
        }
      ]
    },
    {
      "id": "m-predict-1",
      "concepts": [
        "cpp-debugging-native-c1"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "hp=100, dano 25 aplicado uma vez. Qual hp?",
      "explanation": "O resultado esperado é 75. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "75"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-2",
      "concepts": [
        "cpp-debugging-native-c2"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "hp=100, dano 25 aplicado duas vezes. Qual hp?",
      "explanation": "O resultado esperado é 50. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "50"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-3",
      "concepts": [
        "cpp-debugging-native-c3"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "hp=90, dano 20 uma vez. Qual expectativa?",
      "explanation": "O resultado esperado é 70. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "70"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-order",
      "concepts": [
        "cpp-debugging-native-c2"
      ],
      "skill": "explain",
      "kind": "order",
      "prompt": "Ordene os passos do procedimento ensinado nesta aula.",
      "explanation": "A sequência respeita as dependências entre as operações: Definir cenário mínimo e resultado esperado → Colocar breakpoint antes da alteração → Inspecionar argumentos, chamadas e estado → Corrigir causa e rodar teste de regressão.",
      "items": [
        "Definir cenário mínimo e resultado esperado",
        "Colocar breakpoint antes da alteração",
        "Inspecionar argumentos, chamadas e estado",
        "Corrigir causa e rodar teste de regressão"
      ]
    },
    {
      "id": "m-lines",
      "concepts": [
        "cpp-debugging-native-c3"
      ],
      "skill": "debug",
      "kind": "lines",
      "prompt": "A regra deveria aplicar dano uma única vez, mas aplica duas. Marque a linha que precisa ser corrigida.",
      "explanation": "A linha indicada é responsável pelo problema. A segunda chamada duplica a alteração; mantenha apenas uma.",
      "code": {
        "context": "cpp-standard",
        "title": "Trecho para revisão (não execute se inválido)",
        "code": "int hp=100;\nhp=hit(hp,30);\nhp=hit(hp,30);\nstd::cout<<hp;"
      },
      "correctLines": [
        3
      ]
    },
    {
      "id": "m-multi",
      "concepts": [
        "cpp-debugging-native-c1"
      ],
      "skill": "review",
      "kind": "multi",
      "prompt": "Selecione todas as afirmações tecnicamente corretas sobre Debugging nativo.",
      "explanation": "Corretas: Otimização pode dificultar inspeção de variáveis. Call stack pode ajudar localizar chamadores. As demais não são garantidas pela linguagem ou pelo modelo.",
      "options": [
        {
          "text": "Otimização pode dificultar inspeção de variáveis.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "Todo watch é necessariamente sem efeito colateral.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        },
        {
          "text": "Call stack pode ajudar localizar chamadores.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "Uma pausa do debugger prova ordem de todos os eventos concorrentes.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        }
      ]
    },
    {
      "id": "m-open",
      "concepts": [
        "cpp-debugging-native-c3"
      ],
      "skill": "investigate",
      "kind": "open",
      "prompt": "Uma porta abre duas vezes por evento. Descreva uma investigação com debugger e teste de regressão.",
      "explanation": "Compare a solução com cada critério da rubrica; a intenção é defender a decisão, não memorizar uma frase.",
      "rubric": [
        "Reproduzir um único evento e estabelecer uma abertura esperada.",
        "Colocar breakpoint na operação e inspecionar call stack de cada chamada.",
        "Corrigir duplicação e verificar contagem em teste."
      ],
      "modelAnswer": "Capture duas pausas para o mesmo evento, compare os chamadores e confirme registro duplicado ou fluxo repetido. Corrija o ponto comprovado e teste que um evento produz exatamente uma abertura."
    }
  ],
  "summary": [
    "Definir entrada mínima e resultado esperado antes de depurar.",
    "Usar breakpoint e step into/over/out para investigar fluxo.",
    "Ler call stack, locals, watch e limitações de símbolos e otimização.",
    "Compare entrada, corpo e retorno.",
    "O defeito está no chamador, não na fórmula.",
    "Um teste de regressão observa o comportamento corrigido."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "O que significa Breakpoint neste contexto?",
      "back": "Ponto de interrupção configurado para investigar a execução.",
      "concepts": [
        "cpp-debugging-native-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "O que significa Step into neste contexto?",
      "back": "Comando de depuração para avançar entrando em uma chamada quando possível.",
      "concepts": [
        "cpp-debugging-native-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "O que significa Step over neste contexto?",
      "back": "Comando que avança sem acompanhar cada chamada internamente.",
      "concepts": [
        "cpp-debugging-native-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "O que significa Step out neste contexto?",
      "back": "Comando que continua até sair da função atual conforme o debugger.",
      "concepts": [
        "cpp-debugging-native-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "O que significa Call stack neste contexto?",
      "back": "Representação da cadeia de chamadas recuperada pelo debugger.",
      "concepts": [
        "cpp-debugging-native-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "O que significa Watch neste contexto?",
      "back": "Inspeção de expressão ou variável em um contexto de depuração.",
      "concepts": [
        "cpp-debugging-native-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "O que significa Debug symbols neste contexto?",
      "back": "Informações que auxiliam o mapeamento entre código, funções, variáveis e execução.",
      "concepts": [
        "cpp-debugging-native-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "O que significa Regression test neste contexto?",
      "back": "Teste que protege comportamento corrigido de reaparecer como defeito.",
      "concepts": [
        "cpp-debugging-native-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cpp-debugging-native-term-1",
      "term": "Breakpoint",
      "definition": "Ponto de interrupção configurado para investigar a execução.",
      "usage": "Set a breakpoint before the damage update."
    },
    {
      "id": "cpp-debugging-native-term-2",
      "term": "Step into",
      "definition": "Comando de depuração para avançar entrando em uma chamada quando possível.",
      "usage": "Step into the function to inspect its arguments."
    },
    {
      "id": "cpp-debugging-native-term-3",
      "term": "Step over",
      "definition": "Comando que avança sem acompanhar cada chamada internamente.",
      "usage": "Step over the logging function."
    },
    {
      "id": "cpp-debugging-native-term-4",
      "term": "Step out",
      "definition": "Comando que continua até sair da função atual conforme o debugger.",
      "usage": "Step out to inspect the caller."
    },
    {
      "id": "cpp-debugging-native-term-5",
      "term": "Call stack",
      "definition": "Representação da cadeia de chamadas recuperada pelo debugger.",
      "usage": "Inspect the call stack to find the caller."
    },
    {
      "id": "cpp-debugging-native-term-6",
      "term": "Watch",
      "definition": "Inspeção de expressão ou variável em um contexto de depuração.",
      "usage": "Add health to the watch window."
    },
    {
      "id": "cpp-debugging-native-term-7",
      "term": "Debug symbols",
      "definition": "Informações que auxiliam o mapeamento entre código, funções, variáveis e execução.",
      "usage": "Load debug symbols for the module."
    },
    {
      "id": "cpp-debugging-native-term-8",
      "term": "Regression test",
      "definition": "Teste que protege comportamento corrigido de reaparecer como defeito.",
      "usage": "Add a regression test for duplicated damage."
    }
  ],
  "references": [
    {
      "title": "Visual Studio — First look at the debugger",
      "url": "https://learn.microsoft.com/en-us/visualstudio/debugger/debugger-feature-tour",
      "source": "Compilador"
    },
    {
      "title": "Visual Studio — Breakpoints",
      "url": "https://learn.microsoft.com/en-us/visualstudio/debugger/using-breakpoints",
      "source": "Compilador"
    },
    {
      "title": "GDB Manual",
      "url": "https://sourceware.org/gdb/current/onlinedocs/gdb.html",
      "source": "Compilador"
    },
    {
      "title": "GCC Debugging Options",
      "url": "https://gcc.gnu.org/onlinedocs/gcc/Debugging-Options.html",
      "source": "Compilador"
    },
    {
      "title": "Build Configurations Reference",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/build-configurations-reference-for-unreal-engine?application_version=5.8",
      "source": "Epic"
    }
  ]
};
