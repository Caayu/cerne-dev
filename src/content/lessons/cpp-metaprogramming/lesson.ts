import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cpp-metaprogramming",
  "areaId": "modern-cpp",
  "title": "Metaprogramação e compile-time",
  "subtitle": "Consultar propriedades de tipos durante compilação. Usar constexpr, consteval e static_assert para gerar e verificar dados.",
  "tier": "profissional",
  "layers": [
    "fundamentos",
    "cpp-padrao",
    "internals"
  ],
  "duration": 120,
  "objectives": [
    "Consultar propriedades de tipos durante compilação.",
    "Selecionar ramo em template e distinguir de if comum.",
    "Usar constexpr, consteval e static_assert para gerar e verificar dados.",
    "Defender uma decisão técnica e verificar o comportamento em exemplos reais."
  ],
  "prerequisites": [
    {
      "lessonId": "cpp-generic-design",
      "text": "Concluir cpp-generic-design antes desta aula."
    }
  ],
  "concepts": [
    "cpp-metaprogramming-c1",
    "cpp-metaprogramming-c2",
    "cpp-metaprogramming-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "Problema de gameplay",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Uma engine precisa calcular tabelas pequenas de dano e escolher caminhos distintos para tipos inteiros e fracionários. Parte das decisões é conhecida antes de rodar o jogo. Metaprogramação permite transformar essa informação em código verificável, sem confundir avaliação constante com promessa de ganho de FPS."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Competência",
          "text": "Consultar propriedades de tipos durante compilação."
        }
      ]
    },
    {
      "id": "intuition",
      "title": "Da intuição à linguagem",
      "kind": "intuition",
      "blocks": [
        {
          "type": "p",
          "text": "`std::is_integral_v<T>` consulta uma propriedade de tipo; `std::is_integral<T>::value` é a forma tradicional equivalente. Inclua <type_traits>. `std::remove_cvref_t<T>` remove referências e qualificadores const/volatile de nível superior. O resultado é um tipo, não valor. O sufixo `_v` normalmente oferece valor, `_t` alias de tipo."
        },
        {
          "type": "p",
          "text": "`if constexpr (condição)` exige condição constante. Num template, depois de substituição, o ramo descartado não é instanciado nas condições previstas. Um if comum com condição conhecida pode ser otimizado, mas seus ramos precisam passar as regras usuais de formação. Não use if constexpr como forma de esconder qualquer erro sintático; mesmo ramo descartado precisa ser analisado e regras para nomes não dependentes continuam importantes."
        }
      ]
    },
    {
      "id": "model",
      "title": "Modelo mental e contratos",
      "kind": "model",
      "blocks": [
        {
          "type": "p",
          "text": "`constexpr int square(int n){return n*n;}` permite avaliação constante quando argumento e operações satisfazem requisitos. `constexpr int x=square(4);` exige expressão constante. `square(runtimeValue)` pode executar em runtime. `consteval` define função imediata, exigindo avaliação constante nas chamadas imediatas relevantes. `static_assert` rejeita configuração que viola condição em compilação."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Representação dos parâmetros e resultados do modelo de Metaprogramação e compile-time.",
          "simplified": "Modelo de três tipos e tabela pequena, não executa compilador nem representa todas as categorias de tipos."
        }
      ]
    },
    {
      "id": "lab",
      "title": "Seletor compile-time",
      "kind": "lab",
      "blocks": [
        {
          "type": "p",
          "text": "Comparar propriedade do tipo e seleção de ramo em um modelo de template."
        },
        {
          "type": "lab",
          "labId": "cpp-metaprogramming-lab"
        }
      ]
    },
    {
      "id": "deep",
      "title": "Limites, custos e decisões",
      "kind": "deep",
      "blocks": [
        {
          "type": "p",
          "text": "Para gerar tabela de consulta, use `std::array<int,N>` (array de tamanho fixo da biblioteca padrão) e função constexpr com laço. Se N e valores são pequenos, pode inicializar objeto constexpr antes de runtime. Isso pode trocar cálculo por leitura e aumentar tamanho de dados; custo real depende de cache, compilador e uso. Não gere milhares de especializações sem medir tempo de build."
        },
        {
          "type": "p",
          "text": "Prefira código explícito: concepts para restringir domínio, if constexpr para estratégia por tipo, traits para propriedades. Metaprogramação recursiva clássica é útil para ler legado, mas C++20 tem alternativas mais legíveis. Erros de domínio devem virar diagnóstico local; testes static_assert e runtime verificam caminhos distintos."
        }
      ]
    },
    {
      "id": "cpp",
      "title": "Código C++20: experimente",
      "kind": "cpp",
      "blocks": [
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Consultar tipos",
          "code": "#include <iostream>\n#include <type_traits>\n#include <array>\nint main() {\n    std::cout<<std::is_integral_v<int><<\" \"<<std::is_integral_v<double><<\"\\n\";\n}\n",
          "notes": [
            {
              "line": 5,
              "text": "Inclua <type_traits>. Saída 1 0."
            }
          ]
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Ramo por tipo",
          "code": "#include <iostream>\n#include <type_traits>\n#include <array>\ntemplate<class T>int kind(T) {\n    if constexpr(std::is_integral_v<T>)return 1;\n    else return 2;\n}\nint main() {\n    std::cout<<kind(1)<<\" \"<<kind(1.5)<<\"\\n\";\n}\n",
          "notes": [
            {
              "line": 9,
              "text": "Inclua <type_traits>. Cada especialização escolhe um ramo. Saída 1 2."
            }
          ]
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Tabela constante",
          "code": "#include <iostream>\n#include <type_traits>\n#include <array>\nconstexpr std::array<int,4> make() {\n    std::array<int,4>a{};\n    for(int i=0;i<4;++i)a[i]=i*i;\n    return a;\n}\nconstexpr auto table=make();\nstatic_assert(table[3]==9);\nint main() {\n    std::cout<<table[2]<<\"\\n\";\n}\n",
          "notes": [
            {
              "line": 12,
              "text": "Inclua <array>. static_assert verifica dado conhecido antes de runtime. Saída 4."
            }
          ]
        },
        {
          "type": "callout",
          "tone": "note",
          "title": "Entrada dos exercícios",
          "text": "std::cin lê valores da entrada padrão. `std::cin >> x` tenta ler x; `if (!(std::cin >> x)) return 1;` encerra com falha se não houver valor válido. A Cerne fornece entradas separadas para cada caso. Não imprima prompts; compare saída e código de retorno."
        }
      ]
    },
    {
      "id": "unreal",
      "title": "Aplicação à Unreal (prática local)",
      "kind": "unreal",
      "blocks": [
        {
          "type": "p",
          "text": "Inspecione traits ou helpers de compilação da Unreal e compare finalidade com type_traits de C++ padrão. Não presuma que os nomes ou garantias da engine são os mesmos. Aplique cálculo constante a tabela C++ comum e compare código emitido em configuração de produção."
        }
      ]
    },
    {
      "id": "debug",
      "title": "Diagnóstico e revisão",
      "kind": "debug",
      "blocks": [
        {
          "type": "p",
          "text": "Otimização não substitui regras de instanciação."
        },
        {
          "type": "callout",
          "tone": "pitfall",
          "title": "Verifique o contrato",
          "text": "Gero std::array constexpr com fórmula definida, static_assert verifica limites de configuração e runtime valida índice. Uso traits para selecionar tipos compatíveis, não para esconder contratos. Comparo código e desempenho com cálculo direto se custo for relevante."
        },
        {
          "type": "table",
          "head": [
            "Termo",
            "Definição"
          ],
          "rows": [
            [
              "Type trait",
              "Template que expõe propriedade ou transformação de tipo."
            ],
            [
              "if constexpr",
              "Seleção em que o ramo descartado tem regras especiais de instanciação."
            ],
            [
              "Discarded statement",
              "Ramo de if constexpr que não é instanciado em contexto de template nas condições previstas."
            ],
            [
              "Constant expression",
              "Expressão que satisfaz requisitos da linguagem para avaliação constante."
            ],
            [
              "Constexpr",
              "Especificador que permite uso em avaliação constante quando condições são satisfeitas."
            ],
            [
              "Consteval",
              "Especificador de função imediata que exige avaliação constante em chamadas relevantes."
            ],
            [
              "Static assertion",
              "Verificação de condição constante em compilação."
            ],
            [
              "Integral constant",
              "Wrapper de valor constante com tipo associado, base de vários traits."
            ]
          ]
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "Todo erro sintático é ignorado",
      "symptom": "Qual diferença de if constexpr no template?",
      "cause": "A interpretação “Todo erro sintático é ignorado” não corresponde ao contrato.",
      "fix": "Seleção ocorre sob condição constante."
    },
    {
      "title": "Função virtual",
      "symptom": "consteval expressa?",
      "cause": "A interpretação “Função virtual” não corresponde ao contrato.",
      "fix": "Chamadas relevantes devem formar expressão constante."
    },
    {
      "title": "Sempre macro",
      "symptom": "Qual técnica expressa restrição de interface?",
      "cause": "A interpretação “Sempre macro” não corresponde ao contrato.",
      "fix": "Concepts descrevem requisitos de template."
    },
    {
      "title": "Sim",
      "symptom": "Um if comum com condição constante tem as mesmas regras de formação de ramos?",
      "cause": "A interpretação “Sim” não corresponde ao contrato.",
      "fix": "Otimização não substitui regras de instanciação."
    }
  ],
  "comprehension": [
    {
      "id": "c-1",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "cpp-metaprogramming-c1"
      ],
      "prompt": "is_integral_v<T> é?",
      "options": [
        {
          "text": "Tipo de ponteiro"
        },
        {
          "text": "Objeto de engine"
        },
        {
          "text": "Valor booleano constante",
          "correct": true,
          "why": "Trait oferece propriedade do tipo."
        }
      ],
      "explanation": "Trait oferece propriedade do tipo."
    },
    {
      "id": "c-2",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "cpp-metaprogramming-c2"
      ],
      "prompt": "remove_cvref_t<T> fornece?",
      "options": [
        {
          "text": "Endereço de objeto"
        },
        {
          "text": "Tipo transformado",
          "correct": true,
          "why": "Alias _t representa tipo."
        },
        {
          "text": "Valor inteiro"
        }
      ],
      "explanation": "Alias _t representa tipo."
    },
    {
      "id": "c-3",
      "kind": "choice",
      "skill": "trace",
      "concepts": [
        "cpp-metaprogramming-c3"
      ],
      "prompt": "Qual diferença de if constexpr no template?",
      "options": [
        {
          "text": "Ramo descartado não é instanciado nas condições previstas",
          "correct": true,
          "why": "Seleção ocorre sob condição constante."
        },
        {
          "text": "Todo erro sintático é ignorado"
        },
        {
          "text": "Executa ambos os ramos"
        }
      ],
      "explanation": "Seleção ocorre sob condição constante."
    },
    {
      "id": "c-4",
      "kind": "choice",
      "skill": "design",
      "concepts": [
        "cpp-metaprogramming-c1"
      ],
      "prompt": "constexpr em função garante sempre execução no build?",
      "options": [
        {
          "text": "Sim"
        },
        {
          "text": "Só no Windows"
        },
        {
          "text": "Não",
          "correct": true,
          "why": "Chamadas runtime continuam possíveis."
        }
      ],
      "explanation": "Chamadas runtime continuam possíveis."
    },
    {
      "id": "c-5",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "cpp-metaprogramming-c2"
      ],
      "prompt": "consteval expressa?",
      "options": [
        {
          "text": "Variável global"
        },
        {
          "text": "Função imediata",
          "correct": true,
          "why": "Chamadas relevantes devem formar expressão constante."
        },
        {
          "text": "Função virtual"
        }
      ],
      "explanation": "Chamadas relevantes devem formar expressão constante."
    },
    {
      "id": "c-6",
      "kind": "choice",
      "skill": "investigate",
      "concepts": [
        "cpp-metaprogramming-c3"
      ],
      "prompt": "static_assert testa?",
      "options": [
        {
          "text": "Condição constante durante compilação",
          "correct": true,
          "why": "A condição falsa rejeita a compilação."
        },
        {
          "text": "FPS em runtime"
        },
        {
          "text": "Tempo de GPU"
        }
      ],
      "explanation": "A condição falsa rejeita a compilação."
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Classificação de tipo",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-metaprogramming-c1",
        "cpp-metaprogramming-c3"
      ],
      "prompt": "Leia modo; 0 chama category(int), 1 category(double), outros category(bool). Retorne 1 para tipos integrais e 0 para demais. As entradas são fornecidas pela entrada padrão (stdin); use std::cin como no código inicial e escreva somente a saída pedida.",
      "requirements": [
        "Use if constexpr ou trait.",
        "bool é integral na classificação padrão."
      ],
      "starter": "#include <iostream>\n#include <type_traits>\ntemplate<class T>int category(T) {\n    // A resposta depende de uma propriedade do tipo T. Consulte essa propriedade\n    // durante a compilação e separe os dois casos; o return abaixo atende só a um.\n\n    return 0;\n}\nint main() {\n    int mode{};\n    if(!(std::cin>>mode))return 1;\n    std::cout<<(mode==0?category(2):mode==1?category(2.5):category(true))<<\"\\n\";\n}\n",
      "expectedStdout": "1\n",
      "testCases": [
        {
          "label": "int",
          "stdin": "0\n",
          "expectedStdout": "1\n"
        },
        {
          "label": "double",
          "stdin": "1\n",
          "expectedStdout": "0\n"
        },
        {
          "label": "bool",
          "stdin": "2\n",
          "expectedStdout": "1\n"
        }
      ],
      "hints": [
        "Inclua type_traits.",
        "Use std::is_integral_v<T>."
      ],
      "solution": {
        "code": "#include <iostream>\n#include <type_traits>\n// Uma instanciação para cada tipo usado em main.\ntemplate<class T>int category(T) {\n    // O trait é uma constante de compilação; o ramo descartado não é instanciado\n    // neste template. bool conta como tipo integral.\n    if constexpr(std::is_integral_v<T>)return 1;\n    // Demais tipos, como double.\n    else return 0;\n}\nint main() {\n    int mode{};\n    if(!(std::cin>>mode))return 1;\n    // A escolha entre os modos é em execução; a categoria de cada tipo já está\n    // fixada pelo compilador.\n    std::cout<<(mode==0?category(2):mode==1?category(2.5):category(true))<<\"\\n\";\n}\n",
        "explanation": "A classificação é propriedade do tipo, não do valor numérico. O compilador pode verificar o trait em cada especialização sem executar operações sobre a variável."
      }
    },
    {
      "id": "ex-2",
      "title": "Tabela de custo",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cpp-metaprogramming-c2",
        "cpp-metaprogramming-c3"
      ],
      "prompt": "Gere constexpr array de quatro valores 2*i+1 para i=0..3. Leia índice válido e retorne valor; índice inválido retorna -1. As entradas são fornecidas pela entrada padrão (stdin); use std::cin como no código inicial e escreva somente a saída pedida.",
      "requirements": [
        "A tabela deve ser constexpr.",
        "Valide índice antes de acessar; static_assert confirma último valor."
      ],
      "starter": "#include <iostream>\n#include <array>\nconstexpr std::array<int,4> make() {\n    // Crie o array local que será preenchido.\n\n    // Preencha cada posição segundo a fórmula do enunciado.\n\n    // Devolva a tabela pronta, no lugar do retorno vazio abaixo.\n    return {};\n}\nconstexpr auto table=make();\n// Registre aqui uma verificação de compilação sobre o último valor.\n\nint main() {\n    int i{};\n    if(!(std::cin>>i))return 1;\n    std::cout<<(i>=0&&i<4?table[i]:-1)<<\"\\n\";\n}\n",
      "expectedStdout": "1\n",
      "testCases": [
        {
          "label": "Primeiro",
          "stdin": "0\n",
          "expectedStdout": "1\n"
        },
        {
          "label": "Último",
          "stdin": "3\n",
          "expectedStdout": "7\n"
        },
        {
          "label": "Fora",
          "stdin": "4\n",
          "expectedStdout": "-1\n"
        },
        {
          "label": "Negativo",
          "stdin": "-1\n",
          "expectedStdout": "-1\n"
        }
      ],
      "hints": [
        "Use std::array<int,4> inicializada.",
        "Gere cada elemento em laço constexpr."
      ],
      "solution": {
        "code": "#include <iostream>\n#include <array>\n// Pode ser executada pelo compilador.\nconstexpr std::array<int,4> make() {\n    // Inicializado, como exige a avaliação constante.\n    std::array<int,4>a{};\n    // Laços são permitidos em funções constexpr.\n    for(int i=0;i<4;++i)a[i]=2*i+1;\n    // Devolve a tabela por valor.\n    return a;\n}\n// Força o cálculo na compilação; o resultado fica pronto no programa.\nconstexpr auto table=make();\n// Quebra o build se a fórmula mudar o último valor.\nstatic_assert(table[3]==7);\nint main() {\n    int i{};\n    if(!(std::cin>>i))return 1;\n    // O índice vem em execução, então ainda precisa ser validado antes do acesso.\n    std::cout<<(i>=0&&i<4?table[i]:-1)<<\"\\n\";\n}\n",
        "explanation": "A inicialização constexpr exige resultado constante e static_assert verifica propriedade da tabela durante build. Em runtime apenas selecionamos índice após validação; não supomos que leitura é sempre mais rápida que aritmética."
      }
    }
  ],
  "unrealTasks": [
    {
      "id": "field-ue",
      "title": "Inspeção de uso na Unreal",
      "env": "unreal",
      "goal": "Inspecione traits ou helpers de compilação da Unreal e compare finalidade com type_traits de C++ padrão. Não presuma que os nomes ou garantias da engine são os mesmos. Aplique cálculo constante a tabela C++ comum e compare código emitido em configuração de produção.",
      "steps": [
        "Abra um projeto descartável e identifique a versão e a configuração de build.",
        "Inspecione traits ou helpers de compilação da Unreal e compare finalidade com type_traits de C++ padrão. Não presuma que os nomes ou garantias da engine são os mesmos. Aplique cálculo constante a tabela C++ comum e compare código emitido em configuração de produção.",
        "Registre o arquivo ou a API inspecionada, a evidência concreta e o que ainda não pôde verificar."
      ],
      "evidence": [
        "Registro do arquivo/documentação da versão instalada.",
        "Descrição de como o mecanismo se relaciona ao C++ padrão, incluindo uma diferença ou limitação."
      ]
    },
    {
      "id": "field-toolchain",
      "title": "Reproduza e modifique o exemplo",
      "env": "toolchain",
      "goal": "Crie uma tabela de curvas inteiras pequenas calculada em constexpr e teste invariantes com static_assert. Compare Assembly com cálculo em runtime sem alegar ganho antes de medir.",
      "steps": [
        "Crie um arquivo C++20 independente e copie o primeiro exemplo completo da aula.",
        "Compile com -std=c++20 -Wall -Wextra e execute; depois altere um dado ou parâmetro relevante.",
        "Compare previsão, saída e diagnóstico; registre comando, versão e resultado. Para exemplos com thread, use -pthread em GCC/Linux."
      ],
      "evidence": [
        "Comando, compilador e saída reais registrados.",
        "Ao menos uma alteração com previsão e resultado comparados."
      ]
    }
  ],
  "challenges": [
    {
      "id": "design",
      "title": "Implementação independente",
      "text": "Crie uma tabela de curvas inteiras pequenas calculada em constexpr e teste invariantes com static_assert. Compare Assembly com cálculo em runtime sem alegar ganho antes de medir.",
      "open": true
    },
    {
      "id": "investigate",
      "title": "Defesa de engenharia",
      "text": "Projete uma tabela constante de custos de 8 habilidades e um trait para escolher representação de valores. Explique limites e testes.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice-1",
      "kind": "choice",
      "skill": "design",
      "concepts": [
        "cpp-metaprogramming-c1"
      ],
      "prompt": "Por que não gerar tabela enorme sempre?",
      "options": [
        {
          "text": "É proibido em C++20"
        },
        {
          "text": "Elimina todos os testes"
        },
        {
          "text": "Pode aumentar dados e custos de cache/build",
          "correct": true,
          "why": "Trade-offs dependem de workload."
        }
      ],
      "explanation": "Trade-offs dependem de workload."
    },
    {
      "id": "m-choice-2",
      "kind": "choice",
      "skill": "review",
      "concepts": [
        "cpp-metaprogramming-c2"
      ],
      "prompt": "Qual técnica expressa restrição de interface?",
      "options": [
        {
          "text": "Somente throw"
        },
        {
          "text": "Concept",
          "correct": true,
          "why": "Concepts descrevem requisitos de template."
        },
        {
          "text": "Sempre macro"
        }
      ],
      "explanation": "Concepts descrevem requisitos de template."
    },
    {
      "id": "m-choice-3",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "cpp-metaprogramming-c3"
      ],
      "prompt": "Um if comum com condição constante tem as mesmas regras de formação de ramos?",
      "options": [
        {
          "text": "Não",
          "correct": true,
          "why": "Otimização não substitui regras de instanciação."
        },
        {
          "text": "Sim"
        },
        {
          "text": "Só com int"
        }
      ],
      "explanation": "Otimização não substitui regras de instanciação."
    },
    {
      "id": "m-predict",
      "kind": "predict",
      "skill": "trace",
      "concepts": [
        "cpp-metaprogramming-c1"
      ],
      "prompt": "Para tabela i*i, índice 3 vale quanto?",
      "accept": [
        "9"
      ],
      "explanation": "3 multiplicado por 3.",
      "placeholder": "resposta"
    },
    {
      "id": "m-multi",
      "kind": "multi",
      "skill": "review",
      "concepts": [
        "cpp-metaprogramming-c2"
      ],
      "prompt": "Selecione as afirmações corretas: Metaprogramação e compile-time.",
      "options": [
        {
          "text": "Verificação em compile-time complementa testes runtime",
          "correct": true,
          "why": "Verifique propriedades estáticas e comportamento dinâmico."
        },
        {
          "text": "constexpr elimina todos os bugs"
        },
        {
          "text": "Uma função constexpr pode ser chamada em runtime.",
          "correct": true,
          "why": "Uma função constexpr pode ser chamada em runtime. Esse contrato está explicado no modelo mental."
        },
        {
          "text": "Type trait mede custo da CPU"
        }
      ],
      "explanation": "Verifique propriedades estáticas e comportamento dinâmico. Uma função constexpr pode ser chamada em runtime."
    },
    {
      "id": "m-order",
      "kind": "order",
      "skill": "trace",
      "concepts": [
        "cpp-metaprogramming-c3"
      ],
      "prompt": "Organize a sequência de trabalho para Metaprogramação e compile-time conforme o procedimento praticado.",
      "items": [
        "Identificar informação conhecida durante compilação",
        "Escolher trait ou constexpr conforme contrato",
        "Validar com static_assert",
        "Inspecionar código emitido e medir se necessário"
      ],
      "explanation": "A sequência começa por identificar informação conhecida durante compilação e termina por inspecionar código emitido e medir se necessário."
    },
    {
      "id": "m-debug",
      "kind": "lines",
      "skill": "debug",
      "concepts": [
        "cpp-metaprogramming-c2"
      ],
      "prompt": "O resultado precisa estar disponível em compilação para inicializar x. Marque a declaração que impede isso.",
      "code": {
        "context": "cpp-standard",
        "title": "Revisão independente — trecho, não programa completo",
        "code": "int square(int x) { return x*x; }\nconstexpr int x = square(3);\nstatic_assert(x == 9);"
      },
      "correctLines": [
        1
      ],
      "explanation": "Uma função comum não é elegível para esta avaliação constante. Declare constexpr int square(int x) quando o corpo atende aos requisitos."
    },
    {
      "id": "m-open",
      "kind": "open",
      "skill": "investigate",
      "concepts": [
        "cpp-metaprogramming-c3"
      ],
      "prompt": "Projete uma tabela constante de custos de 8 habilidades e um trait para escolher representação de valores. Explique limites e testes.",
      "rubric": [
        "Distingue informação estática de runtime",
        "Inclui static_assert e teste de índice",
        "Não promete ganho sem medir"
      ],
      "modelAnswer": "Gero std::array constexpr com fórmula definida, static_assert verifica limites de configuração e runtime valida índice. Uso traits para selecionar tipos compatíveis, não para esconder contratos. Comparo código e desempenho com cálculo direto se custo for relevante.",
      "explanation": "Gero std::array constexpr com fórmula definida, static_assert verifica limites de configuração e runtime valida índice. Uso traits para selecionar tipos compatíveis, não para esconder contratos. Comparo código e desempenho com cálculo direto se custo for relevante."
    }
  ],
  "summary": [
    "Consultar propriedades de tipos durante compilação.",
    "Selecionar ramo em template e distinguir de if comum.",
    "Usar constexpr, consteval e static_assert para gerar e verificar dados.",
    "Trade-offs dependem de workload.",
    "Concepts descrevem requisitos de template."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "Explique Type trait.",
      "back": "Template que expõe propriedade ou transformação de tipo.",
      "concepts": [
        "cpp-metaprogramming-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "Explique if constexpr.",
      "back": "Seleção em que o ramo descartado tem regras especiais de instanciação.",
      "concepts": [
        "cpp-metaprogramming-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "Explique Discarded statement.",
      "back": "Ramo de if constexpr que não é instanciado em contexto de template nas condições previstas.",
      "concepts": [
        "cpp-metaprogramming-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "Explique Constant expression.",
      "back": "Expressão que satisfaz requisitos da linguagem para avaliação constante.",
      "concepts": [
        "cpp-metaprogramming-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "Explique Constexpr.",
      "back": "Especificador que permite uso em avaliação constante quando condições são satisfeitas.",
      "concepts": [
        "cpp-metaprogramming-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "Explique Consteval.",
      "back": "Especificador de função imediata que exige avaliação constante em chamadas relevantes.",
      "concepts": [
        "cpp-metaprogramming-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "Explique Static assertion.",
      "back": "Verificação de condição constante em compilação.",
      "concepts": [
        "cpp-metaprogramming-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "Explique Integral constant.",
      "back": "Wrapper de valor constante com tipo associado, base de vários traits.",
      "concepts": [
        "cpp-metaprogramming-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cpp-metaprogramming-term-1",
      "term": "Type trait",
      "definition": "Template que expõe propriedade ou transformação de tipo.",
      "usage": "Use a type trait to inspect an integral type."
    },
    {
      "id": "cpp-metaprogramming-term-2",
      "term": "if constexpr",
      "definition": "Seleção em que o ramo descartado tem regras especiais de instanciação.",
      "usage": "Use if constexpr to choose an implementation."
    },
    {
      "id": "cpp-metaprogramming-term-3",
      "term": "Discarded statement",
      "definition": "Ramo de if constexpr que não é instanciado em contexto de template nas condições previstas.",
      "usage": "The discarded statement does not instantiate the dependent call."
    },
    {
      "id": "cpp-metaprogramming-term-4",
      "term": "Constant expression",
      "definition": "Expressão que satisfaz requisitos da linguagem para avaliação constante.",
      "usage": "A constant expression can initialize this table."
    },
    {
      "id": "cpp-metaprogramming-term-5",
      "term": "Constexpr",
      "definition": "Especificador que permite uso em avaliação constante quando condições são satisfeitas.",
      "usage": "A constexpr function can also run at runtime."
    },
    {
      "id": "cpp-metaprogramming-term-6",
      "term": "Consteval",
      "definition": "Especificador de função imediata que exige avaliação constante em chamadas relevantes.",
      "usage": "A consteval call must produce a constant expression."
    },
    {
      "id": "cpp-metaprogramming-term-7",
      "term": "Static assertion",
      "definition": "Verificação de condição constante em compilação.",
      "usage": "Use static_assert for configuration invariants."
    },
    {
      "id": "cpp-metaprogramming-term-8",
      "term": "Integral constant",
      "definition": "Wrapper de valor constante com tipo associado, base de vários traits.",
      "usage": "The trait exposes an integral constant."
    }
  ],
  "references": [
    {
      "title": "Type support",
      "url": "https://en.cppreference.com/w/cpp/meta",
      "source": "cppreference"
    },
    {
      "title": "is_integral",
      "url": "https://en.cppreference.com/w/cpp/types/is_integral",
      "source": "cppreference"
    },
    {
      "title": "remove_cvref",
      "url": "https://en.cppreference.com/w/cpp/types/remove_cvref",
      "source": "cppreference"
    },
    {
      "title": "if constexpr",
      "url": "https://en.cppreference.com/w/cpp/language/if",
      "source": "cppreference"
    },
    {
      "title": "constexpr",
      "url": "https://en.cppreference.com/w/cpp/language/constexpr",
      "source": "cppreference"
    },
    {
      "title": "consteval",
      "url": "https://en.cppreference.com/w/cpp/language/consteval",
      "source": "cppreference"
    },
    {
      "title": "C++ Core Guidelines",
      "url": "https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines",
      "source": "Core Guidelines"
    }
  ]
};
