import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cpp-generic-design",
  "areaId": "modern-cpp",
  "title": "Concepts e design genérico",
  "subtitle": "Usar concepts para expressar requisitos sintáticos e semânticos. Ler substituição inválida no contexto imediato em código legado.",
  "tier": "avancado",
  "layers": [
    "cpp-padrao",
    "tradeoffs",
    "qualidade"
  ],
  "duration": 90,
  "objectives": [
    "Usar concepts para expressar requisitos sintáticos e semânticos.",
    "Entender quando uma restrição elimina candidato e como restrições mais específicas participam da seleção.",
    "Ler substituição inválida no contexto imediato em código legado.",
    "Defender uma decisão técnica e verificar o comportamento em exemplos reais."
  ],
  "prerequisites": [
    {
      "lessonId": "cpp-templates",
      "text": "Concluir cpp-templates antes desta aula."
    }
  ],
  "concepts": [
    "cpp-generic-design-c1",
    "cpp-generic-design-c2",
    "cpp-generic-design-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "Problema de gameplay",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Uma função genérica de gameplay aceita qualquer T e tenta chamar `health()` no corpo. O erro aparece longe da chamada quando alguém passa um tipo errado. Você quer que a interface anuncie o requisito e rejeite argumentos incompatíveis antes de instanciar o corpo."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Competência",
          "text": "Usar concepts para expressar requisitos sintáticos e semânticos."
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
          "text": "Um concept é uma restrição nomeada. `template<class T> concept HasHealth = requires(const T& t) { t.health(); };` verifica se a expressão é válida para uma referência const de T. O parâmetro t da requires-expression serve à verificação, não cria objeto em runtime. Use `template<HasHealth T>` ou `template<class T> requires HasHealth<T>` para restringir uma função."
        },
        {
          "type": "p",
          "text": "O requisito simples `t.health();` apenas verifica se a chamada é bem formada. Para exigir tipo de retorno, use `{ t.health() } -> std::same_as<int>;` com <concepts>. As chaves aqui delimitam um requisito composto, não um bloco executado. `std::same_as` exige igualdade do tipo relevante; `std::convertible_to<int>` expressa outro contrato, conversão. Não escolha um mais restritivo só para parecer sofisticado."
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
          "text": "Um overload restrito não participa como candidato viável se a restrição não for satisfeita. Quando sobrecargas têm restrições, a ordenação pode usar subsumption formal, não qualquer equivalência matemática que você imagine. Reutilize concepts nomeados na composição: `HasHealth<T> && ...` em vez de duplicar expressões aparentemente equivalentes."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Representação dos parâmetros e resultados do modelo de Concepts e design genérico.",
          "simplified": "Modelo de três propriedades declaradas; não é parser de C++ nem implementa subsumption completa."
        }
      ]
    },
    {
      "id": "lab",
      "title": "Selecionador de contratos",
      "kind": "lab",
      "blocks": [
        {
          "type": "p",
          "text": "Visualizar satisfação de requisito simples versus composto e seleção de fallback."
        },
        {
          "type": "lab",
          "labId": "cpp-generic-design-lab"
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
          "text": "Em código anterior a C++20, SFINAE é técnica comum. Por exemplo, `template<class T> auto read(const T& x) -> decltype(x.health())` tenta formar o tipo de retorno. Quando essa substituição falha no contexto imediato, o candidato pode ser descartado. Um erro no corpo após seleção não é magicamente SFINAE. `decltype` examina o tipo de uma expressão sem executá-la nesse contexto."
        },
        {
          "type": "p",
          "text": "Concepts verificam a forma que o compilador pode analisar; não provam a semântica de toda operação. Uma função `health()` que retorna int pode retornar -100. A API precisa documentar invariantes, testar entradas e não confundir satisfação de restrição com aprovação comportamental. Para depurar, reduza o tipo, teste com static_assert e examine a primeira restrição falha."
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
          "title": "Requisito simples",
          "code": "#include <iostream>\n#include <concepts>\ntemplate<class T> concept HasHealth=requires(const T& t) {\n    t.health();\n};\nstruct Hero {\n    int health()const{return 9;\n    }\n};\nint main() {\n    std::cout<<HasHealth<Hero><<\" \"<<HasHealth<int><<\"\\n\";\n}\n",
          "notes": [
            {
              "line": 11,
              "text": "Saída 1 0; int não tem função-membro health."
            }
          ]
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Tipo de retorno",
          "code": "#include <iostream>\n#include <concepts>\ntemplate<class T> concept HealthInt=requires(const T& t) {\n    {\n        t.health()\n    }\n    ->std::same_as<int>;\n};\nstruct A {\n    int health()const{return 1;\n    }\n};\nstruct B {\n    double health()const{return 1;\n    }\n};\nint main() {\n    std::cout<<HealthInt<A><<\" \"<<HealthInt<B><<\"\\n\";\n}\n",
          "notes": [
            {
              "line": 18,
              "text": "Inclua <concepts>. Saída 1 0; conversibilidade não é identidade."
            }
          ]
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "SFINAE legado",
          "code": "#include <iostream>\n#include <concepts>\ntemplate<class T>auto inspect(const T& t)->decltype(t.health()) {\n    return t.health();\n}\nint inspect(int x) {\n    return x;\n}\nstruct H {\n    int health()const{return 5;\n    }\n};\nint main() {\n    std::cout<<inspect(H{})<<\" \"<<inspect(7)<<\"\\n\";\n}\n",
          "notes": [
            {
              "line": 14,
              "text": "Para int, o template não oferece tipo de retorno válido; overload comum resolve. Saída 5 7."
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
          "text": "Use C++20 conforme a baseline e confira a toolchain da Unreal antes de adotar concepts em um módulo. Restrinja helpers C++ comuns, não presuma suporte arbitrário do UHT para declarações genéricas refletidas. Inspecione um helper do projeto e escreva teste de compilação para tipo aceito e rejeitado."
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
          "text": "O contexto imediato é uma limitação central."
        },
        {
          "type": "callout",
          "tone": "pitfall",
          "title": "Verifique o contrato",
          "text": "O concept exige { s.damage() } -> std::same_as<int> sobre const T&. static_assert testa tipos compatíveis e incompatíveis; testes de runtime verificam valores válidos, pois o retorno int não garante dano não negativo."
        },
        {
          "type": "table",
          "head": [
            "Termo",
            "Definição"
          ],
          "rows": [
            [
              "Concept",
              "Predicado nomeado sobre argumentos de template, avaliado em compilação."
            ],
            [
              "Requires expression",
              "Expressão booleana que testa se requisitos são válidos."
            ],
            [
              "Constraint",
              "Condição que limita a participação de declaração parametrizada."
            ],
            [
              "Simple requirement",
              "Requisito de que uma expressão seja bem formada."
            ],
            [
              "Compound requirement",
              "Requisito que pode testar expressão, noexcept e restrição sobre o resultado."
            ],
            [
              "Subsumption",
              "Relação formal usada na ordenação de restrições normalizadas."
            ],
            [
              "SFINAE",
              "Falha de substituição no contexto imediato que remove candidato em vez de causar erro imediato."
            ],
            [
              "Semantic requirement",
              "Contrato de comportamento que pode não ser verificável só pelo compilador."
            ]
          ]
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "<iostream>",
      "symptom": "Que cabeçalho declara std::same_as?",
      "cause": "A interpretação “<iostream>” não corresponde ao contrato.",
      "fix": "É parte dos concepts da biblioteca."
    },
    {
      "title": "Qualquer erro dentro da função",
      "symptom": "O que SFINAE trata?",
      "cause": "A interpretação “Qualquer erro dentro da função” não corresponde ao contrato.",
      "fix": "Falhas fora do contexto imediato podem continuar sendo erros."
    },
    {
      "title": "Para forçar alocação",
      "symptom": "Por que compor concepts nomeados?",
      "cause": "A interpretação “Para forçar alocação” não corresponde ao contrato.",
      "fix": "Subsumption usa normalização de restrições."
    },
    {
      "title": "Sempre",
      "symptom": "O erro no corpo de função selecionada é automaticamente SFINAE?",
      "cause": "A interpretação “Sempre” não corresponde ao contrato.",
      "fix": "O contexto imediato é uma limitação central."
    }
  ],
  "comprehension": [
    {
      "id": "c-1",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "cpp-generic-design-c1"
      ],
      "prompt": "O que requires-expression faz?",
      "options": [
        {
          "text": "Testa requisitos durante compilação",
          "correct": true,
          "why": "A expressão verifica validade sem executar a chamada."
        },
        {
          "text": "Executa o método para todos os objetos"
        },
        {
          "text": "Faz reflection em runtime"
        }
      ],
      "explanation": "A expressão verifica validade sem executar a chamada."
    },
    {
      "id": "c-2",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "cpp-generic-design-c2"
      ],
      "prompt": "Requisito t.health(); garante retorno int?",
      "options": [
        {
          "text": "Sim"
        },
        {
          "text": "Só no MSVC"
        },
        {
          "text": "Não",
          "correct": true,
          "why": "O requisito simples verifica validade, não identidade do tipo."
        }
      ],
      "explanation": "O requisito simples verifica validade, não identidade do tipo."
    },
    {
      "id": "c-3",
      "kind": "choice",
      "skill": "trace",
      "concepts": [
        "cpp-generic-design-c3"
      ],
      "prompt": "Que cabeçalho declara std::same_as?",
      "options": [
        {
          "text": "<thread>"
        },
        {
          "text": "<concepts>",
          "correct": true,
          "why": "É parte dos concepts da biblioteca."
        },
        {
          "text": "<iostream>"
        }
      ],
      "explanation": "É parte dos concepts da biblioteca."
    },
    {
      "id": "c-4",
      "kind": "choice",
      "skill": "design",
      "concepts": [
        "cpp-generic-design-c1"
      ],
      "prompt": "Um concept verdadeiro garante hp positivo?",
      "options": [
        {
          "text": "Não",
          "correct": true,
          "why": "Semântica precisa de contrato e testes."
        },
        {
          "text": "Sim"
        },
        {
          "text": "Somente com int"
        }
      ],
      "explanation": "Semântica precisa de contrato e testes."
    },
    {
      "id": "c-5",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "cpp-generic-design-c2"
      ],
      "prompt": "O que SFINAE trata?",
      "options": [
        {
          "text": "Qualquer erro dentro da função"
        },
        {
          "text": "Qualquer crash"
        },
        {
          "text": "Falhas de substituição no contexto imediato",
          "correct": true,
          "why": "Falhas fora do contexto imediato podem continuar sendo erros."
        }
      ],
      "explanation": "Falhas fora do contexto imediato podem continuar sendo erros."
    },
    {
      "id": "c-6",
      "kind": "choice",
      "skill": "investigate",
      "concepts": [
        "cpp-generic-design-c3"
      ],
      "prompt": "Como testar tipo rejeitado sem quebrar build?",
      "options": [
        {
          "text": "Executar método inexistente"
        },
        {
          "text": "static_assert(!HasHealth<int>)",
          "correct": true,
          "why": "Valide o resultado da restrição."
        },
        {
          "text": "Instanciar int.health()"
        }
      ],
      "explanation": "Valide o resultado da restrição."
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Contrato de leitura",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-generic-design-c1",
        "cpp-generic-design-c3"
      ],
      "prompt": "Complete o concept HealthInt para aceitar exatamente retorno int em objeto const. Leia modo e exiba se A (int), B (double) ou int satisfaz. As entradas são fornecidas pela entrada padrão (stdin); use std::cin como no código inicial e escreva somente a saída pedida.",
      "requirements": [
        "Use requisito composto com same_as<int>.",
        "Verifique chamada const e tipo exato."
      ],
      "starter": "#include <iostream>\n#include <concepts>\ntemplate<class T>concept HealthInt=requires(const T& t) {\n    // O requisito atual só pede que a chamada exista. Expresse também qual deve ser\n    // exatamente o tipo do resultado.\n    t.health();\n};\nstruct A {\n    int health()const{return 1;\n    }\n};\nstruct B {\n    double health()const{return 1;\n    }\n};\nint main() {\n    int m{};\n    if(!(std::cin>>m))return 1;\n    std::cout<<(m==0?HealthInt<A>:m==1?HealthInt<B>:HealthInt<int>)<<\"\\n\";\n}\n",
      "expectedStdout": "1\n",
      "testCases": [
        {
          "label": "Aceito",
          "stdin": "0\n",
          "expectedStdout": "1\n"
        },
        {
          "label": "Retorno diferente",
          "stdin": "1\n",
          "expectedStdout": "0\n"
        },
        {
          "label": "Sem membro",
          "stdin": "2\n",
          "expectedStdout": "0\n"
        }
      ],
      "hints": [
        "Use requires(const T& t).",
        "Dentro das chaves escreva { t.health() } -> std::same_as<int>;"
      ],
      "solution": {
        "code": "#include <iostream>\n#include <concepts>\n// t é const, então só métodos chamáveis em objeto constante satisfazem.\ntemplate<class T>concept HealthInt=requires(const T& t) {\n    // Requisito composto: exige a expressão e restringe o tipo dela.\n    {\n        t.health()\n    }\n    // same_as não aceita conversões: um retorno double é rejeitado. Tudo é avaliado\n    // na compilação.\n    ->std::same_as<int>;\n};\n// Satisfaz o contrato.\nstruct A {\n    int health()const{return 1;\n    }\n};\n// Tem o método, mas com o tipo errado.\nstruct B {\n    double health()const{return 1;\n    }\n};\nint main() {\n    int m{};\n    if(!(std::cin>>m))return 1;\n    // Um concept usado como expressão vale true ou false, exibido como 1 ou 0.\n    std::cout<<(m==0?HealthInt<A>:m==1?HealthInt<B>:HealthInt<int>)<<\"\\n\";\n}\n",
        "explanation": "O requisito composto verifica expressão e restrição sobre seu tipo. Não execute health para avaliar o concept; o resultado da requires-expression é obtido durante compilação."
      }
    },
    {
      "id": "ex-2",
      "title": "Overload restrito",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cpp-generic-design-c2",
        "cpp-generic-design-c3"
      ],
      "prompt": "Crie inspect genérico que retorna 0 e overload restrito a HasHealth que devolve t.health(). O modo seleciona H ou int. As entradas são fornecidas pela entrada padrão (stdin); use std::cin como no código inicial e escreva somente a saída pedida.",
      "requirements": [
        "Use requires HasHealth<T> na sobrecarga.",
        "O caso int continua usando fallback."
      ],
      "starter": "#include <iostream>\ntemplate<class T>concept HasHealth=requires(const T& t) {\n    t.health();\n};\nstruct H {\n    int value;\n    int health()const{return value;\n    }\n};\n// Mantenha este fallback geral.\ntemplate<class T>int inspect(const T&) {\n    return 0;\n}\n// Acrescente uma versão que só participe para tipos que cumprem o concept.\n\n// Nela, use a capacidade garantida pela restrição para produzir o resultado.\n\nint main() {\n    int m{},v{};\n    if(!(std::cin>>m>>v))return 1;\n    std::cout<<(m==0?inspect(H{v}):inspect(v))<<\"\\n\";\n}\n",
      "expectedStdout": "9\n",
      "testCases": [
        {
          "label": "Com membro",
          "stdin": "0 9\n",
          "expectedStdout": "9\n"
        },
        {
          "label": "Outro valor",
          "stdin": "0 25\n",
          "expectedStdout": "25\n"
        },
        {
          "label": "Fallback",
          "stdin": "1 9\n",
          "expectedStdout": "0\n"
        }
      ],
      "hints": [
        "Reaproveite o concept nomeado.",
        "Não chame health no fallback."
      ],
      "solution": {
        "code": "#include <iostream>\n// Descreve a capacidade necessária: chamar health em um objeto const.\ntemplate<class T>concept HasHealth=requires(const T& t) {\n    t.health();\n};\nstruct H {\n    int value;\n    int health()const{return value;\n    }\n};\n// Versão sem restrição, usada quando a outra não se aplica.\ntemplate<class T>int inspect(const T&) {\n    return 0;\n}\n// Quando as duas são viáveis, a mais restrita vence. Para int, a restrição\n// falha e ela sai da disputa.\ntemplate<class T>requires HasHealth<T> int inspect(const T& t) {\n    // A restrição documenta que esta chamada é válida.\n    return t.health();\n}\nint main() {\n    int m{},v{};\n    if(!(std::cin>>m>>v))return 1;\n    // A seleção é estática: não há tabela virtual nem teste de tipo em execução.\n    std::cout<<(m==0?inspect(H{v}):inspect(v))<<\"\\n\";\n}\n",
        "explanation": "A restrição participa da seleção de overload; o fallback não tenta instanciar uma expressão inválida. O teste muda o valor para verificar que o código lê o objeto e não imprime uma constante."
      }
    }
  ],
  "unrealTasks": [
    {
      "id": "field-ue",
      "title": "Inspeção de uso na Unreal",
      "env": "unreal",
      "goal": "Use C++20 conforme a baseline e confira a toolchain da Unreal antes de adotar concepts em um módulo. Restrinja helpers C++ comuns, não presuma suporte arbitrário do UHT para declarações genéricas refletidas. Inspecione um helper do projeto e escreva teste de compilação para tipo aceito e rejeitado.",
      "steps": [
        "Abra um projeto descartável e identifique a versão e a configuração de build.",
        "Use C++20 conforme a baseline e confira a toolchain da Unreal antes de adotar concepts em um módulo. Restrinja helpers C++ comuns, não presuma suporte arbitrário do UHT para declarações genéricas refletidas. Inspecione um helper do projeto e escreva teste de compilação para tipo aceito e rejeitado.",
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
      "goal": "Crie um concept para uma fonte de dano e um para uma fonte de cura, ambos com requisitos explícitos. Demonstre overloads restritos, diagnóstico de tipo incompatível e testes de invariantes.",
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
      "text": "Crie um concept para uma fonte de dano e um para uma fonte de cura, ambos com requisitos explícitos. Demonstre overloads restritos, diagnóstico de tipo incompatível e testes de invariantes.",
      "open": true
    },
    {
      "id": "investigate",
      "title": "Defesa de engenharia",
      "text": "Projete concept DamageSource que exige damage() const retornando int e descreva um teste de semântica que o concept não garante.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice-1",
      "kind": "choice",
      "skill": "design",
      "concepts": [
        "cpp-generic-design-c1"
      ],
      "prompt": "Qual contrato é mais estrito quanto ao retorno?",
      "options": [
        {
          "text": "same_as<int>",
          "correct": true,
          "why": "Conversibilidade admite outros tipos."
        },
        {
          "text": "convertible_to<int>"
        },
        {
          "text": "Um comentário"
        }
      ],
      "explanation": "Conversibilidade admite outros tipos."
    },
    {
      "id": "m-choice-2",
      "kind": "choice",
      "skill": "review",
      "concepts": [
        "cpp-generic-design-c2"
      ],
      "prompt": "Por que compor concepts nomeados?",
      "options": [
        {
          "text": "Para forçar alocação"
        },
        {
          "text": "Para ignorar dedução"
        },
        {
          "text": "Para preservar relações de restrições reconhecidas pelo compilador",
          "correct": true,
          "why": "Subsumption usa normalização de restrições."
        }
      ],
      "explanation": "Subsumption usa normalização de restrições."
    },
    {
      "id": "m-choice-3",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "cpp-generic-design-c3"
      ],
      "prompt": "O erro no corpo de função selecionada é automaticamente SFINAE?",
      "options": [
        {
          "text": "Apenas no Debug"
        },
        {
          "text": "Não",
          "correct": true,
          "why": "O contexto imediato é uma limitação central."
        },
        {
          "text": "Sempre"
        }
      ],
      "explanation": "O contexto imediato é uma limitação central."
    },
    {
      "id": "m-predict",
      "kind": "predict",
      "skill": "trace",
      "concepts": [
        "cpp-generic-design-c1"
      ],
      "prompt": "HasHealth<int> vale 0 ou 1 no exemplo?",
      "accept": [
        "0"
      ],
      "explanation": "int não tem método health.",
      "placeholder": "resposta"
    },
    {
      "id": "m-multi",
      "kind": "multi",
      "skill": "review",
      "concepts": [
        "cpp-generic-design-c2"
      ],
      "prompt": "Selecione as afirmações corretas: Concepts e design genérico.",
      "options": [
        {
          "text": "Concepts complementam testes semânticos",
          "correct": true,
          "why": "São requisitos de compilação, não prova geral de comportamento."
        },
        {
          "text": "Concepts provam todos os invariantes"
        },
        {
          "text": "Um requisito simples verifica se uma expressão é bem formada.",
          "correct": true,
          "why": "Um requisito simples verifica se uma expressão é bem formada. Esse contrato está explicado no modelo mental."
        },
        {
          "text": "Concepts são verificados apenas em runtime"
        }
      ],
      "explanation": "São requisitos de compilação, não prova geral de comportamento. Um requisito simples verifica se uma expressão é bem formada."
    },
    {
      "id": "m-order",
      "kind": "order",
      "skill": "trace",
      "concepts": [
        "cpp-generic-design-c3"
      ],
      "prompt": "Organize a sequência de trabalho para Concepts e design genérico conforme o procedimento praticado.",
      "items": [
        "Definir requisito do domínio",
        "Expressar concept e testar tipos aceitos/rejeitados",
        "Restringir a declaração",
        "Testar comportamento e diagnóstico da chamada"
      ],
      "explanation": "A sequência começa por definir requisito do domínio e termina por testar comportamento e diagnóstico da chamada."
    },
    {
      "id": "m-debug",
      "kind": "lines",
      "skill": "debug",
      "concepts": [
        "cpp-generic-design-c2"
      ],
      "prompt": "HealthInt deve exigir retorno int exato, não mera existência da expressão. Marque o requisito insuficiente.",
      "code": {
        "context": "cpp-standard",
        "title": "Revisão independente — trecho, não programa completo",
        "code": "template<class T>\nconcept HealthInt = requires(const T& t) {\n    t.health();\n};"
      },
      "correctLines": [
        3
      ],
      "explanation": "O requisito simples não verifica o tipo do retorno. Use { t.health() } -> std::same_as<int>; e inclua <concepts>."
    },
    {
      "id": "m-open",
      "kind": "open",
      "skill": "investigate",
      "concepts": [
        "cpp-generic-design-c3"
      ],
      "prompt": "Projete concept DamageSource que exige damage() const retornando int e descreva um teste de semântica que o concept não garante.",
      "rubric": [
        "Escreve requisito composto",
        "Distingue type check de comportamento",
        "Inclui casos aceito, rejeitado e valor fora do domínio"
      ],
      "modelAnswer": "O concept exige { s.damage() } -> std::same_as<int> sobre const T&. static_assert testa tipos compatíveis e incompatíveis; testes de runtime verificam valores válidos, pois o retorno int não garante dano não negativo.",
      "explanation": "O concept exige { s.damage() } -> std::same_as<int> sobre const T&. static_assert testa tipos compatíveis e incompatíveis; testes de runtime verificam valores válidos, pois o retorno int não garante dano não negativo."
    }
  ],
  "summary": [
    "Usar concepts para expressar requisitos sintáticos e semânticos.",
    "Entender quando uma restrição elimina candidato e como restrições mais específicas participam da seleção.",
    "Ler substituição inválida no contexto imediato em código legado.",
    "Conversibilidade admite outros tipos.",
    "Subsumption usa normalização de restrições."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "Explique Concept.",
      "back": "Predicado nomeado sobre argumentos de template, avaliado em compilação.",
      "concepts": [
        "cpp-generic-design-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "Explique Requires expression.",
      "back": "Expressão booleana que testa se requisitos são válidos.",
      "concepts": [
        "cpp-generic-design-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "Explique Constraint.",
      "back": "Condição que limita a participação de declaração parametrizada.",
      "concepts": [
        "cpp-generic-design-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "Explique Simple requirement.",
      "back": "Requisito de que uma expressão seja bem formada.",
      "concepts": [
        "cpp-generic-design-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "Explique Compound requirement.",
      "back": "Requisito que pode testar expressão, noexcept e restrição sobre o resultado.",
      "concepts": [
        "cpp-generic-design-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "Explique Subsumption.",
      "back": "Relação formal usada na ordenação de restrições normalizadas.",
      "concepts": [
        "cpp-generic-design-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "Explique SFINAE.",
      "back": "Falha de substituição no contexto imediato que remove candidato em vez de causar erro imediato.",
      "concepts": [
        "cpp-generic-design-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "Explique Semantic requirement.",
      "back": "Contrato de comportamento que pode não ser verificável só pelo compilador.",
      "concepts": [
        "cpp-generic-design-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cpp-generic-design-term-1",
      "term": "Concept",
      "definition": "Predicado nomeado sobre argumentos de template, avaliado em compilação.",
      "usage": "The concept constrains valid damage types."
    },
    {
      "id": "cpp-generic-design-term-2",
      "term": "Requires expression",
      "definition": "Expressão booleana que testa se requisitos são válidos.",
      "usage": "The requires expression checks the member function."
    },
    {
      "id": "cpp-generic-design-term-3",
      "term": "Constraint",
      "definition": "Condição que limita a participação de declaração parametrizada.",
      "usage": "The constraint is not satisfied for this type."
    },
    {
      "id": "cpp-generic-design-term-4",
      "term": "Simple requirement",
      "definition": "Requisito de que uma expressão seja bem formada.",
      "usage": "The simple requirement checks that a call exists."
    },
    {
      "id": "cpp-generic-design-term-5",
      "term": "Compound requirement",
      "definition": "Requisito que pode testar expressão, noexcept e restrição sobre o resultado.",
      "usage": "The compound requirement checks the return type."
    },
    {
      "id": "cpp-generic-design-term-6",
      "term": "Subsumption",
      "definition": "Relação formal usada na ordenação de restrições normalizadas.",
      "usage": "Subsumption can make one overload more constrained."
    },
    {
      "id": "cpp-generic-design-term-7",
      "term": "SFINAE",
      "definition": "Falha de substituição no contexto imediato que remove candidato em vez de causar erro imediato.",
      "usage": "SFINAE removes the invalid candidate."
    },
    {
      "id": "cpp-generic-design-term-8",
      "term": "Semantic requirement",
      "definition": "Contrato de comportamento que pode não ser verificável só pelo compilador.",
      "usage": "Document the semantic requirement for the comparator."
    }
  ],
  "references": [
    {
      "title": "Constraints and concepts",
      "url": "https://en.cppreference.com/w/cpp/language/constraints",
      "source": "cppreference"
    },
    {
      "title": "Requires expression",
      "url": "https://en.cppreference.com/w/cpp/language/requires",
      "source": "cppreference"
    },
    {
      "title": "SFINAE",
      "url": "https://en.cppreference.com/w/cpp/language/sfinae",
      "source": "cppreference"
    },
    {
      "title": "std::same_as",
      "url": "https://en.cppreference.com/w/cpp/concepts/same_as",
      "source": "cppreference"
    },
    {
      "title": "C++20 — templates",
      "url": "https://timsong-cpp.github.io/cppwp/n4861/temp",
      "source": "ISO C++"
    },
    {
      "title": "Epic C++ Coding Standard",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/epic-cplusplus-coding-standard-for-unreal-engine?application_version=5.8",
      "source": "Epic"
    }
  ]
};
