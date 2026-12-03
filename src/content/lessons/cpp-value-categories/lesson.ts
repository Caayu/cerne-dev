import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cpp-value-categories",
  "areaId": "modern-cpp",
  "title": "Value categories e perfect forwarding",
  "subtitle": "Distinguir lvalue, prvalue e xvalue pela expressão, não apenas pelo tipo. Preservar categoria usando std::forward e evitar transferências acidentais.",
  "tier": "avancado",
  "layers": [
    "fundamentos",
    "cpp-padrao"
  ],
  "duration": 90,
  "objectives": [
    "Distinguir lvalue, prvalue e xvalue pela expressão, não apenas pelo tipo.",
    "Deduzir T e aplicar colapso em parâmetros de forwarding.",
    "Preservar categoria usando std::forward e evitar transferências acidentais.",
    "Defender uma decisão técnica e verificar o comportamento em exemplos reais."
  ],
  "prerequisites": [
    {
      "lessonId": "cpp-copy-move",
      "text": "Concluir cpp-copy-move antes desta aula."
    },
    {
      "lessonId": "cpp-templates",
      "text": "Concluir cpp-templates antes desta aula."
    }
  ],
  "concepts": [
    "cpp-value-categories-c1",
    "cpp-value-categories-c2",
    "cpp-value-categories-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "Problema de gameplay",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Você cria um wrapper de construção de entidades que recebe argumentos e repassa a outro construtor. Se copiar todos, perde eficiência. Se aplicar std::move em todos, pode consumir objetos do chamador sem autorização. A solução exige distinguir a categoria da expressão."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Competência",
          "text": "Distinguir lvalue, prvalue e xvalue pela expressão, não apenas pelo tipo."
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
          "text": "Uma expressão tem tipo e categoria de valor. `int hp=10;` contém um objeto; a expressão `hp` é lvalue. `10` é prvalue. `std::move(hp)` é xvalue, uma expressão que ainda identifica hp e permite selecionar operações de movimento. A expressão `hp` continua lvalue depois. std::move não altera o objeto por si só."
        },
        {
          "type": "p",
          "text": "Considere `void f(int&)` e `void f(int&&)`. Um int nomeado escolhe a primeira; um literal ou std::move escolhe a segunda. Dentro de `void g(int&& x)`, a expressão `x` tem nome, portanto é lvalue, apesar de seu tipo declarado ser int&&. Não confunda tipo de referência com categoria da expressão."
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
          "text": "`template<class T> void relay(T&& x)` pode receber lvalues e rvalues quando T é deduzido. Para lvalue int, T deduz int&, então T&& colapsa para int&. Para rvalue int, T é int e o parâmetro é int&&. A regra de colapso: &, combinada com qualquer referência, resulta em &; && com && resulta em &&. `const T&&` não é forwarding reference nesse sentido."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Representação dos parâmetros e resultados do modelo de Value categories e perfect forwarding.",
          "simplified": "Modelo didático de int sem const e sem arrays; não implementa todas as regras de dedução de C++."
        }
      ]
    },
    {
      "id": "lab",
      "title": "Bancada de categorias",
      "kind": "lab",
      "blocks": [
        {
          "type": "p",
          "text": "Rastrear categoria do chamador, tipo deduzido e categoria no destino."
        },
        {
          "type": "lab",
          "labId": "cpp-value-categories-lab"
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
          "text": "`std::forward<T>(x)` produz a categoria apropriada à dedução: para T=int&, devolve lvalue; para T=int, devolve xvalue. Ele depende do T original. Não use std::forward com tipo escolhido ao acaso. `std::move` expressa intenção de permitir consumo; `std::forward` conserva a intenção recebida. Se o wrapper guarda referência, perfect forwarding não garante lifetime. Retornar referência a temporário destruído continua incorreto."
        },
        {
          "type": "p",
          "text": "Um overload universal pode capturar chamadas que seriam esperadas por outra API; imponha restrições quando o domínio não é qualquer tipo. Em uma interface estável, passagem por valor ou const& pode ser mais clara. Lembre que o custo de cópia/move depende de implementação; teste e inspecione construtores, não apenas o número de &&."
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
          "title": "Overloads por categoria",
          "code": "#include <iostream>\n#include <utility>\nvoid show(int&) {\n    std::cout<<\"L\\n\";\n}\nvoid show(int&&) {\n    std::cout<<\"R\\n\";\n}\nint main() {\n    int hp=10;\n    show(hp);\n    show(10);\n}\n",
          "notes": [
            {
              "line": 4,
              "text": "Saída L, R. A expressão nomeada não muda de categoria porque seu valor é pequeno."
            }
          ]
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Parâmetro nomeado",
          "code": "#include <iostream>\n#include <utility>\nvoid show(int&) {\n    std::cout<<\"L\\n\";\n}\nvoid show(int&&) {\n    std::cout<<\"R\\n\";\n}\nvoid relay(int&& x) {\n    show(x);\n}\nint main() {\n    relay(10);\n}\n",
          "notes": [
            {
              "line": 4,
              "text": "Saída L: x é expressão lvalue dentro da função."
            }
          ]
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Encaminhar corretamente",
          "code": "#include <iostream>\n#include <utility>\nvoid show(int&) {\n    std::cout<<\"L\\n\";\n}\nvoid show(int&&) {\n    std::cout<<\"R\\n\";\n}\ntemplate<class T>void relay(T&& x) {\n    show(std::forward<T>(x));\n}\nint main() {\n    int hp=10;\n    relay(hp);\n    relay(10);\n}\n",
          "notes": [
            {
              "line": 4,
              "text": "Inclua <utility> para std::forward. Saída L, R."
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
          "text": "Procure Forward e MoveTemp em código da Unreal e identifique o contexto de dedução. Não trate suas assinaturas como garantidas por esta aula; compare a implementação instalada com std::forward e std::move. Reserve forwarding para wrappers e factories em que categoria realmente importa."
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
          "text": "Use quando categoria precisa sobreviver ao encaminhamento."
        },
        {
          "type": "callout",
          "tone": "pitfall",
          "title": "Verifique o contrato",
          "text": "Uma factory pode receber um lvalue cuja posse não foi oferecida. std::move permitiria consumir esse objeto. std::forward<T> respeita a dedução; ainda é preciso garantir que o objeto construído não armazene referência pendente."
        },
        {
          "type": "table",
          "head": [
            "Termo",
            "Definição"
          ],
          "rows": [
            [
              "Lvalue",
              "Expressão glvalue que não é xvalue; normalmente identifica entidade persistente."
            ],
            [
              "Prvalue",
              "Expressão usada para inicializar objeto ou calcular valor de operando."
            ],
            [
              "Xvalue",
              "Glvalue que identifica objeto cujos recursos podem ser reutilizados."
            ],
            [
              "Glvalue",
              "Categoria que determina identidade de entidade: lvalue ou xvalue."
            ],
            [
              "Rvalue",
              "Categoria que reúne prvalue e xvalue."
            ],
            [
              "Reference collapsing",
              "Regra que combina referências durante substituição: & prevalece exceto && com &&."
            ],
            [
              "Forwarding reference",
              "Parâmetro de referência a T deduzido na forma apropriada T&&, preservando categoria da chamada."
            ],
            [
              "Perfect forwarding",
              "Encaminhamento que conserva propriedades relevantes de categoria e qualificação do argumento."
            ]
          ]
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "Destrói hp",
      "symptom": "std::move(hp) por si só?",
      "cause": "A interpretação “Destrói hp” não corresponde ao contrato.",
      "fix": "Permite seleção de operação de movimento."
    },
    {
      "title": "Sempre rvalue",
      "symptom": "Dentro de relay, x nomeado é?",
      "cause": "A interpretação “Sempre rvalue” não corresponde ao contrato.",
      "fix": "Nomear o parâmetro produz expressão lvalue."
    },
    {
      "title": "Sempre",
      "symptom": "O forwarding prolonga lifetime?",
      "cause": "A interpretação “Sempre” não corresponde ao contrato.",
      "fix": "Referência encaminhada não é ownership."
    },
    {
      "title": "Todo getter const",
      "symptom": "Em que situação std::forward é útil?",
      "cause": "A interpretação “Todo getter const” não corresponde ao contrato.",
      "fix": "Use quando categoria precisa sobreviver ao encaminhamento."
    }
  ],
  "comprehension": [
    {
      "id": "c-1",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "cpp-value-categories-c1"
      ],
      "prompt": "Qual é a categoria da expressão hp nomeada?",
      "options": [
        {
          "text": "Sempre xvalue"
        },
        {
          "text": "Lvalue",
          "correct": true,
          "why": "O nome de objeto comum é lvalue."
        },
        {
          "text": "Prvalue"
        }
      ],
      "explanation": "O nome de objeto comum é lvalue."
    },
    {
      "id": "c-2",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "cpp-value-categories-c2"
      ],
      "prompt": "Qual categoria de literal 3?",
      "options": [
        {
          "text": "Prvalue",
          "correct": true,
          "why": "Um literal int fornece valor."
        },
        {
          "text": "Lvalue"
        },
        {
          "text": "Referência"
        }
      ],
      "explanation": "Um literal int fornece valor."
    },
    {
      "id": "c-3",
      "kind": "choice",
      "skill": "trace",
      "concepts": [
        "cpp-value-categories-c3"
      ],
      "prompt": "std::move(hp) por si só?",
      "options": [
        {
          "text": "Destrói hp"
        },
        {
          "text": "Copia hp"
        },
        {
          "text": "Converte a categoria da expressão",
          "correct": true,
          "why": "Permite seleção de operação de movimento."
        }
      ],
      "explanation": "Permite seleção de operação de movimento."
    },
    {
      "id": "c-4",
      "kind": "choice",
      "skill": "design",
      "concepts": [
        "cpp-value-categories-c1"
      ],
      "prompt": "int& combinado com && resulta em?",
      "options": [
        {
          "text": "int"
        },
        {
          "text": "int&",
          "correct": true,
          "why": "Referência lvalue prevalece no colapso."
        },
        {
          "text": "int&&"
        }
      ],
      "explanation": "Referência lvalue prevalece no colapso."
    },
    {
      "id": "c-5",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "cpp-value-categories-c2"
      ],
      "prompt": "Dentro de relay, x nomeado é?",
      "options": [
        {
          "text": "Lvalue",
          "correct": true,
          "why": "Nomear o parâmetro produz expressão lvalue."
        },
        {
          "text": "Sempre rvalue"
        },
        {
          "text": "Sem tipo"
        }
      ],
      "explanation": "Nomear o parâmetro produz expressão lvalue."
    },
    {
      "id": "c-6",
      "kind": "choice",
      "skill": "investigate",
      "concepts": [
        "cpp-value-categories-c3"
      ],
      "prompt": "Quando T&& é forwarding reference?",
      "options": [
        {
          "text": "Sempre, inclusive const T&&"
        },
        {
          "text": "Apenas se T for int"
        },
        {
          "text": "Quando T é parâmetro de tipo deduzido na forma apropriada",
          "correct": true,
          "why": "Dedução e forma importam."
        }
      ],
      "explanation": "Dedução e forma importam."
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Preservar intenção",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-value-categories-c1",
        "cpp-value-categories-c3"
      ],
      "prompt": "Leia n; se n for 0 chame relay com uma variável, senão com um literal. Complete relay para preservar a categoria. As entradas são fornecidas pela entrada padrão (stdin); use std::cin como no código inicial e escreva somente a saída pedida.",
      "requirements": [
        "Use std::forward<T>.",
        "Não mova indiscriminadamente."
      ],
      "starter": "#include <iostream>\n#include <utility>\nvoid sink(int&) {\n    std::cout<<\"L\\n\";\n}\nvoid sink(int&&) {\n    std::cout<<\"R\\n\";\n}\ntemplate<class T>void relay(T&& x) {\n    // Dentro de relay, x tem nome. Repasse-o de modo que sink receba a mesma\n    // categoria do argumento original, sem forçar movimento.\n    sink(x);\n}\nint main() {\n    int n{},hp=10;\n    if(!(std::cin>>n))return 1;\n    if(n==0)relay(hp);\n    else relay(10);\n}\n",
      "expectedStdout": "L\n",
      "testCases": [
        {
          "label": "Lvalue",
          "stdin": "0\n",
          "expectedStdout": "L\n"
        },
        {
          "label": "Prvalue",
          "stdin": "1\n",
          "expectedStdout": "R\n"
        },
        {
          "label": "Outro prvalue",
          "stdin": "2\n",
          "expectedStdout": "R\n"
        }
      ],
      "hints": [
        "x tem nome dentro da função.",
        "T pode ser referência deduzida."
      ],
      "solution": {
        "code": "#include <iostream>\n#include <utility>\n// Overload escolhido para lvalues.\nvoid sink(int&) {\n    std::cout<<\"L\\n\";\n}\n// Overload escolhido para rvalues.\nvoid sink(int&&) {\n    std::cout<<\"R\\n\";\n}\n// T&& com T deduzido é forwarding reference: T registra a categoria original.\ntemplate<class T>void relay(T&& x) {\n    // Uma expressão com nome é lvalue; std::forward só devolve a condição de rvalue\n    // quando o argumento original era um. É um cast, sem custo próprio.\n    sink(std::forward<T>(x));\n}\nint main() {\n    int n{},hp=10;\n    if(!(std::cin>>n))return 1;\n    // Passa um lvalue.\n    if(n==0)relay(hp);\n    // Passa um prvalue.\n    else relay(10);\n}\n",
        "explanation": "std::forward preserva a intenção expressa na chamada, ao contrário de passar x diretamente, que é lvalue. Nenhuma transferência de recursos acontece no exemplo de diagnóstico."
      }
    },
    {
      "id": "ex-2",
      "title": "Diagnosticar categoria",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cpp-value-categories-c2",
        "cpp-value-categories-c3"
      ],
      "prompt": "Leia modo; mostre a categoria selecionada ao passar hp (modo 0), std::move(hp) (1) ou literal (2) para sink. As entradas são fornecidas pela entrada padrão (stdin); use std::cin como no código inicial e escreva somente a saída pedida.",
      "requirements": [
        "Imprima L para lvalue e R para rvalue.",
        "Use std::move apenas no modo 1."
      ],
      "starter": "#include <iostream>\n#include <utility>\nvoid sink(int&) {\n    std::cout<<\"L\\n\";\n}\nvoid sink(int&&) {\n    std::cout<<\"R\\n\";\n}\nint main() {\n    int mode{},hp=2;\n    if(!(std::cin>>mode))return 1;\n    if(mode==0)sink(hp);\n    // Este ramo quer tratar hp como algo cujo conteúdo pode ser aproveitado. Altere\n    // apenas a categoria da expressão passada aqui.\n    else if(mode==1)sink(hp);\n    else sink(2);\n}\n",
      "expectedStdout": "L\n",
      "testCases": [
        {
          "label": "Nome",
          "stdin": "0\n",
          "expectedStdout": "L\n"
        },
        {
          "label": "Move",
          "stdin": "1\n",
          "expectedStdout": "R\n"
        },
        {
          "label": "Literal",
          "stdin": "2\n",
          "expectedStdout": "R\n"
        }
      ],
      "hints": [
        "A expressão nomeada hp é lvalue.",
        "std::move permite overload &&."
      ],
      "solution": {
        "code": "#include <iostream>\n#include <utility>\nvoid sink(int&) {\n    std::cout<<\"L\\n\";\n}\nvoid sink(int&&) {\n    std::cout<<\"R\\n\";\n}\nint main() {\n    int mode{},hp=2;\n    if(!(std::cin>>mode))return 1;\n    // Nome de variável é lvalue.\n    if(mode==0)sink(hp);\n    // std::move converte a expressão em xvalue; não move nada por si. Para int, nada\n    // é transferido: só muda o overload selecionado.\n    else if(mode==1)sink(std::move(hp));\n    // Um literal é prvalue e liga ao parâmetro &&.\n    else sink(2);\n}\n",
        "explanation": "As três expressões selecionam overloads distintos conforme categoria. A função sink apenas registra a seleção; isso evidencia que std::move não é, sozinho, uma operação de transferência."
      }
    }
  ],
  "unrealTasks": [
    {
      "id": "field-ue",
      "title": "Inspeção de uso na Unreal",
      "env": "unreal",
      "goal": "Procure Forward e MoveTemp em código da Unreal e identifique o contexto de dedução. Não trate suas assinaturas como garantidas por esta aula; compare a implementação instalada com std::forward e std::move. Reserve forwarding para wrappers e factories em que categoria realmente importa.",
      "steps": [
        "Abra um projeto descartável e identifique a versão e a configuração de build.",
        "Procure Forward e MoveTemp em código da Unreal e identifique o contexto de dedução. Não trate suas assinaturas como garantidas por esta aula; compare a implementação instalada com std::forward e std::move. Reserve forwarding para wrappers e factories em que categoria realmente importa.",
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
      "goal": "Construa um wrapper de logging que chama dois overloads e mostre quais são escolhidos para lvalue, const lvalue e rvalue. Descreva por que não guardar referências a temporários.",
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
      "text": "Construa um wrapper de logging que chama dois overloads e mostre quais são escolhidos para lvalue, const lvalue e rvalue. Descreva por que não guardar referências a temporários.",
      "open": true
    },
    {
      "id": "investigate",
      "title": "Defesa de engenharia",
      "text": "Explique por que uma factory com template<class T> make(T&& x) não deveria sempre chamar std::move(x).",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice-1",
      "kind": "choice",
      "skill": "design",
      "concepts": [
        "cpp-value-categories-c1"
      ],
      "prompt": "Por que não aplicar std::move a qualquer argumento?",
      "options": [
        {
          "text": "Porque impede overload"
        },
        {
          "text": "Pode permitir consumo não desejado de lvalue",
          "correct": true,
          "why": "A intenção do chamador deve ser preservada."
        },
        {
          "text": "Porque move sempre copia"
        }
      ],
      "explanation": "A intenção do chamador deve ser preservada."
    },
    {
      "id": "m-choice-2",
      "kind": "choice",
      "skill": "review",
      "concepts": [
        "cpp-value-categories-c2"
      ],
      "prompt": "O forwarding prolonga lifetime?",
      "options": [
        {
          "text": "Não",
          "correct": true,
          "why": "Referência encaminhada não é ownership."
        },
        {
          "text": "Sempre"
        },
        {
          "text": "Só para int"
        }
      ],
      "explanation": "Referência encaminhada não é ownership."
    },
    {
      "id": "m-choice-3",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "cpp-value-categories-c3"
      ],
      "prompt": "Em que situação std::forward é útil?",
      "options": [
        {
          "text": "Todo getter const"
        },
        {
          "text": "Toda função void"
        },
        {
          "text": "Wrapper que encaminha argumento deduzido",
          "correct": true,
          "why": "Use quando categoria precisa sobreviver ao encaminhamento."
        }
      ],
      "explanation": "Use quando categoria precisa sobreviver ao encaminhamento."
    },
    {
      "id": "m-predict",
      "kind": "predict",
      "skill": "trace",
      "concepts": [
        "cpp-value-categories-c1"
      ],
      "prompt": "T deduz int&; T&& colapsa em int& ou int&&?",
      "accept": [
        "int&"
      ],
      "explanation": "A referência lvalue & prevalece no colapso, então int& combinado com && continua int&.",
      "placeholder": "resposta"
    },
    {
      "id": "m-multi",
      "kind": "multi",
      "skill": "review",
      "concepts": [
        "cpp-value-categories-c2"
      ],
      "prompt": "Selecione as afirmações corretas: Value categories e perfect forwarding.",
      "options": [
        {
          "text": "A expressão x nomeada é lvalue",
          "correct": true,
          "why": "Categoria da expressão é distinta do tipo declarado."
        },
        {
          "text": "x é sempre xvalue"
        },
        {
          "text": "std::move permite selecionar movimento, mas não transfere recursos por si só.",
          "correct": true,
          "why": "std::move permite selecionar movimento, mas não transfere recursos por si só. Esse contrato está explicado no modelo mental."
        },
        {
          "text": "x nunca se refere a objeto"
        }
      ],
      "explanation": "Categoria da expressão é distinta do tipo declarado. std::move permite selecionar movimento, mas não transfere recursos por si só."
    },
    {
      "id": "m-order",
      "kind": "order",
      "skill": "trace",
      "concepts": [
        "cpp-value-categories-c3"
      ],
      "prompt": "Organize a sequência de trabalho para Value categories e perfect forwarding conforme o procedimento praticado.",
      "items": [
        "Identificar categoria do argumento na chamada",
        "Deduzir T",
        "Aplicar colapso de referências",
        "Usar std::forward<T> e observar overload"
      ],
      "explanation": "A sequência começa por identificar categoria do argumento na chamada e termina por usar std::forward<t> e observar overload."
    },
    {
      "id": "m-debug",
      "kind": "lines",
      "skill": "debug",
      "concepts": [
        "cpp-value-categories-c2"
      ],
      "prompt": "O wrapper precisa preservar a categoria da chamada. Marque a linha que perde a categoria.",
      "code": {
        "context": "cpp-standard",
        "title": "Revisão independente — trecho, não programa completo",
        "code": "template<class T> void relay(T&& x) {\n    log(x);\n    sink(x);\n}"
      },
      "correctLines": [
        3
      ],
      "explanation": "O parâmetro x nomeado é lvalue. Encaminhe ao sink com std::forward<T>(x). Aqui log recebe leitura síncrona; não consome o argumento."
    },
    {
      "id": "m-open",
      "kind": "open",
      "skill": "investigate",
      "concepts": [
        "cpp-value-categories-c3"
      ],
      "prompt": "Explique por que uma factory com template<class T> make(T&& x) não deveria sempre chamar std::move(x).",
      "rubric": [
        "Identifica lvalue deduzido como T&",
        "Descreve consumo acidental",
        "Preserva categoria e lifetime"
      ],
      "modelAnswer": "Uma factory pode receber um lvalue cuja posse não foi oferecida. std::move permitiria consumir esse objeto. std::forward<T> respeita a dedução; ainda é preciso garantir que o objeto construído não armazene referência pendente.",
      "explanation": "Uma factory pode receber um lvalue cuja posse não foi oferecida. std::move permitiria consumir esse objeto. std::forward<T> respeita a dedução; ainda é preciso garantir que o objeto construído não armazene referência pendente."
    }
  ],
  "summary": [
    "Distinguir lvalue, prvalue e xvalue pela expressão, não apenas pelo tipo.",
    "Deduzir T e aplicar colapso em parâmetros de forwarding.",
    "Preservar categoria usando std::forward e evitar transferências acidentais.",
    "A intenção do chamador deve ser preservada.",
    "Referência encaminhada não é ownership."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "Explique Lvalue.",
      "back": "Expressão glvalue que não é xvalue; normalmente identifica entidade persistente.",
      "concepts": [
        "cpp-value-categories-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "Explique Prvalue.",
      "back": "Expressão usada para inicializar objeto ou calcular valor de operando.",
      "concepts": [
        "cpp-value-categories-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "Explique Xvalue.",
      "back": "Glvalue que identifica objeto cujos recursos podem ser reutilizados.",
      "concepts": [
        "cpp-value-categories-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "Explique Glvalue.",
      "back": "Categoria que determina identidade de entidade: lvalue ou xvalue.",
      "concepts": [
        "cpp-value-categories-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "Explique Rvalue.",
      "back": "Categoria que reúne prvalue e xvalue.",
      "concepts": [
        "cpp-value-categories-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "Explique Reference collapsing.",
      "back": "Regra que combina referências durante substituição: & prevalece exceto && com &&.",
      "concepts": [
        "cpp-value-categories-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "Explique Forwarding reference.",
      "back": "Parâmetro de referência a T deduzido na forma apropriada T&&, preservando categoria da chamada.",
      "concepts": [
        "cpp-value-categories-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "Explique Perfect forwarding.",
      "back": "Encaminhamento que conserva propriedades relevantes de categoria e qualificação do argumento.",
      "concepts": [
        "cpp-value-categories-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cpp-value-categories-term-1",
      "term": "Lvalue",
      "definition": "Expressão glvalue que não é xvalue; normalmente identifica entidade persistente.",
      "usage": "A named variable expression is an lvalue."
    },
    {
      "id": "cpp-value-categories-term-2",
      "term": "Prvalue",
      "definition": "Expressão usada para inicializar objeto ou calcular valor de operando.",
      "usage": "The integer literal is a prvalue."
    },
    {
      "id": "cpp-value-categories-term-3",
      "term": "Xvalue",
      "definition": "Glvalue que identifica objeto cujos recursos podem ser reutilizados.",
      "usage": "std::move produces an xvalue for an object argument."
    },
    {
      "id": "cpp-value-categories-term-4",
      "term": "Glvalue",
      "definition": "Categoria que determina identidade de entidade: lvalue ou xvalue.",
      "usage": "A glvalue identifies an object."
    },
    {
      "id": "cpp-value-categories-term-5",
      "term": "Rvalue",
      "definition": "Categoria que reúne prvalue e xvalue.",
      "usage": "An rvalue reference can bind to an rvalue."
    },
    {
      "id": "cpp-value-categories-term-6",
      "term": "Reference collapsing",
      "definition": "Regra que combina referências durante substituição: & prevalece exceto && com &&.",
      "usage": "Reference collapsing turns int& && into int&."
    },
    {
      "id": "cpp-value-categories-term-7",
      "term": "Forwarding reference",
      "definition": "Parâmetro de referência a T deduzido na forma apropriada T&&, preservando categoria da chamada.",
      "usage": "The forwarding reference deduces T as int& for an lvalue."
    },
    {
      "id": "cpp-value-categories-term-8",
      "term": "Perfect forwarding",
      "definition": "Encaminhamento que conserva propriedades relevantes de categoria e qualificação do argumento.",
      "usage": "Use std::forward<T> to preserve the argument category."
    }
  ],
  "references": [
    {
      "title": "C++20 — deduction",
      "url": "https://timsong-cpp.github.io/cppwp/n4861/temp.deduct",
      "source": "ISO C++"
    },
    {
      "title": "Value categories",
      "url": "https://en.cppreference.com/w/cpp/language/value_category",
      "source": "cppreference"
    },
    {
      "title": "References",
      "url": "https://en.cppreference.com/w/cpp/language/reference",
      "source": "cppreference"
    },
    {
      "title": "std::forward",
      "url": "https://en.cppreference.com/w/cpp/utility/forward",
      "source": "cppreference"
    },
    {
      "title": "std::move",
      "url": "https://en.cppreference.com/w/cpp/utility/move",
      "source": "cppreference"
    },
    {
      "title": "C++ Core Guidelines",
      "url": "https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines",
      "source": "Core Guidelines"
    }
  ]
};
