import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cpp-undefined-behavior",
  "areaId": "cpp-foundations",
  "title": "Undefined behavior",
  "subtitle": "Reconhecer violações de pré-condição e investigar UB com ferramentas. Exemplos pequenos, rastreamento guiado e prática verificável.",
  "tier": "intermediario",
  "layers": [
    "fundamentos",
    "cpp-padrao",
    "diagnostico",
    "qualidade"
  ],
  "duration": 75,
  "objectives": [
    "Distinguir comportamento definido, indefinido e dependente de implementação.",
    "Reconhecer limites, lifetime e ponteiros nulos sem executar UB.",
    "Usar warnings e sanitizers como evidência parcial, não prova de ausência de erros.",
    "Explicar a aplicação e seus limites na Unreal Engine."
  ],
  "prerequisites": [
    {
      "lessonId": "cpp-stack-heap-lifetime",
      "text": "Ter praticado a aula anterior ou pré-requisito indicado na trilha."
    }
  ],
  "concepts": [
    "cpp-undefined-behavior-c1",
    "cpp-undefined-behavior-c2",
    "cpp-undefined-behavior-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "O problema de engenharia",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Um inimigo some depois de uma alteração de código aparentemente inocente. O programa funciona no Debug e falha no Release. C++ possui regras que, quando violadas, deixam o comportamento sem exigências do padrão. Não espere uma exceção confiável como em linguagens com verificações obrigatórias."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Objetivo",
          "text": "Reconhecer violações de pré-condição e investigar UB com ferramentas."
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
          "text": "Undefined behavior (UB) significa que o padrão não impõe requisitos ao comportamento daquela execução. Um acesso fora dos limites de array, uma indireção de ponteiro nulo e overflow de inteiro com sinal são exemplos quando as condições aplicáveis são violadas. Não use o resultado de executar UB para aprender a semântica. Um programa com UB pode parecer funcionar, falhar ou produzir outro resultado."
        },
        {
          "type": "table",
          "head": [
            "Termo (inglês)",
            "Significado nesta aula"
          ],
          "rows": [
            [
              "Undefined behavior",
              "Comportamento para o qual o padrão C++ não impõe requisitos quando a regra é violada."
            ],
            [
              "Precondition",
              "Condição que precisa ser satisfeita antes de uma operação."
            ],
            [
              "Bounds",
              "Limites que delimitam posições válidas de uma sequência."
            ],
            [
              "Signed overflow",
              "Resultado aritmético com sinal que excede intervalo representável e pode gerar UB."
            ],
            [
              "Implementation-defined",
              "Escolha permitida que a implementação deve documentar."
            ],
            [
              "Unspecified behavior",
              "Comportamento entre alternativas permitidas sem exigência de documentar escolha."
            ],
            [
              "Sanitizer",
              "Instrumentação para detectar classes específicas de defeitos durante execução."
            ],
            [
              "False negative",
              "Defeito não detectado por uma ferramenta ou teste utilizado."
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
          "text": "Comportamento dependente de implementação é diferente: a implementação documenta uma escolha permitida, como certas propriedades de tipos. Comportamento não especificado oferece possibilidades permitidas sem exigir escolha documentada. Para evitar UB, valide pré-condições antes de acesso e mantenha lifetime correto. int a[3]{10,20,30} cria array de três elementos; índices válidos são 0,1,2. &a[0] é ponteiro ao primeiro; a[3] não é elemento válido."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Rastreamento de estados do caso apresentado em Undefined behavior.",
          "simplified": "Diagrama de estados selecionados para estudo; não representa todo o código de máquina nem a execução interna de um compilador.",
          "wide": true
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Índice validado",
          "code": "#include <iostream>\n\nint main() {\n    int a[3]{10,20,30};\n    int index{3};\n    if(index>=0 && index<3){std::cout<<a[index]<<\"\\n\";}else{std::cout<<\"Invalid\\n\";}\n    return 0;\n}",
          "notes": [
            {
              "line": 6,
              "text": "A checagem precisa preceder o acesso."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada do exemplo",
          "code": "Invalid"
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
          "labId": "cpp-undefined-behavior-trace"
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
          "text": "O otimizador pode assumir que caminhos com UB não ocorrem em execuções definidas; por isso mudanças de otimização podem expor defeitos. AddressSanitizer detecta diversas falhas de memória; UndefinedBehaviorSanitizer detecta certas violações. Eles não detectam todo UB, e sucesso em testes não prova segurança. Para GCC/Clang em ambiente suportado, -fsanitize=address,undefined -g ajuda a instrumentar. Não compile ou execute propositalmente os trechos inválidos desta aula; identifique a correção pelo contrato."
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
          "title": "Ponteiro nulo",
          "code": "#include <iostream>\n\nint main() {\n    int* p=nullptr;\n    if(p!=nullptr){std::cout<<*p<<\"\\n\";}else{std::cout<<\"None\\n\";}\n    return 0;\n}",
          "notes": [
            {
              "line": 5,
              "text": "Não tente observar o resultado de dereference inválido."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "None"
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Limite de soma",
          "code": "#include <iostream>\n\nint main() {\n    int hp{90};\n    int amount{20};\n    if(amount>100-hp){hp=100;}else{hp+=amount;}\n    std::cout<<hp<<\"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 7,
              "text": "O domínio pequeno garante que o cálculo mostrado é representável."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "100"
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
          "text": "Na Unreal, não presuma que asserts ou check garantem proteção em toda configuração. Consulte regras de build e instrumentação da engine. Teste em projeto descartável com entradas fora do domínio e valide antes de indexar ou acessar objetos; use ferramentas de diagnóstico disponíveis na plataforma."
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "Crash intermitente",
      "symptom": "Falha muda com otimização.",
      "cause": "Possível violação de contrato.",
      "fix": "Reproduza e instrumente."
    },
    {
      "title": "Limite superior errado",
      "symptom": "Acesso no índice size.",
      "cause": "Condição <=.",
      "fix": "Use limite exclusivo."
    },
    {
      "title": "Falsa confiança",
      "symptom": "Teste isolado passa.",
      "cause": "Caminho inválido não coberto.",
      "fix": "Teste fronteiras e contratos."
    },
    {
      "title": "Correção de sintoma",
      "symptom": "Crash sumiu mas acesso inválido permanece.",
      "cause": "Alterou build sem corrigir causa.",
      "fix": "Corrija a pré-condição."
    }
  ],
  "comprehension": [
    {
      "id": "q1",
      "concepts": [
        "cpp-undefined-behavior-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Qual descrição de UB é correta?",
      "explanation": "Não há resultado portátil garantido.",
      "options": [
        {
          "text": "O padrão não impõe requisitos ao comportamento",
          "correct": true,
          "why": "Não há resultado portátil garantido."
        },
        {
          "text": "O programa sempre lança exceção",
          "why": "Esta alternativa não corresponde à regra demonstrada. Não há resultado portátil garantido."
        },
        {
          "text": "O valor sempre é zero",
          "why": "Esta alternativa não corresponde à regra demonstrada. Não há resultado portátil garantido."
        }
      ]
    },
    {
      "id": "q2",
      "concepts": [
        "cpp-undefined-behavior-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Quais índices são válidos em int a[3]?",
      "explanation": "O índice superior é excluído.",
      "options": [
        {
          "text": "1,2,3",
          "why": "Esta alternativa não corresponde à regra demonstrada. O índice superior é excluído."
        },
        {
          "text": "0,1,2,3",
          "why": "Esta alternativa não corresponde à regra demonstrada. O índice superior é excluído."
        },
        {
          "text": "0,1,2",
          "correct": true,
          "why": "O índice superior é excluído."
        }
      ]
    },
    {
      "id": "q3",
      "concepts": [
        "cpp-undefined-behavior-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Quando verificar índice?",
      "explanation": "A pré-condição deve valer no acesso.",
      "options": [
        {
          "text": "Só se houve crash",
          "why": "Esta alternativa não corresponde à regra demonstrada. A pré-condição deve valer no acesso."
        },
        {
          "text": "Antes de acessar",
          "correct": true,
          "why": "A pré-condição deve valer no acesso."
        },
        {
          "text": "Depois de acessar",
          "why": "Esta alternativa não corresponde à regra demonstrada. A pré-condição deve valer no acesso."
        }
      ]
    },
    {
      "id": "q4",
      "concepts": [
        "cpp-undefined-behavior-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Sanitizer sem alertas prova ausência de UB?",
      "explanation": "Ferramentas e cobertura são limitadas.",
      "options": [
        {
          "text": "Não",
          "correct": true,
          "why": "Ferramentas e cobertura são limitadas."
        },
        {
          "text": "Sim",
          "why": "Esta alternativa não corresponde à regra demonstrada. Ferramentas e cobertura são limitadas."
        },
        {
          "text": "Só com Release",
          "why": "Esta alternativa não corresponde à regra demonstrada. Ferramentas e cobertura são limitadas."
        }
      ]
    },
    {
      "id": "q5",
      "concepts": [
        "cpp-undefined-behavior-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "UB e dependente de implementação são sinônimos?",
      "explanation": "A implementação documenta escolhas definidas como implementation-defined.",
      "options": [
        {
          "text": "Sim",
          "why": "Esta alternativa não corresponde à regra demonstrada. A implementação documenta escolhas definidas como implementation-defined."
        },
        {
          "text": "Somente em C++20",
          "why": "Esta alternativa não corresponde à regra demonstrada. A implementação documenta escolhas definidas como implementation-defined."
        },
        {
          "text": "Não",
          "correct": true,
          "why": "A implementação documenta escolhas definidas como implementation-defined."
        }
      ]
    },
    {
      "id": "q6",
      "concepts": [
        "cpp-undefined-behavior-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Por que otimização pode mudar manifestação de defeito?",
      "explanation": "As regras permitem otimizações baseadas em ausência de UB.",
      "options": [
        {
          "text": "Toda UB gera erro de compilação",
          "why": "Esta alternativa não corresponde à regra demonstrada. As regras permitem otimizações baseadas em ausência de UB."
        },
        {
          "text": "Compilador pode assumir execuções definidas",
          "correct": true,
          "why": "As regras permitem otimizações baseadas em ausência de UB."
        },
        {
          "text": "GPU corrige todos os acessos",
          "why": "Esta alternativa não corresponde à regra demonstrada. As regras permitem otimizações baseadas em ausência de UB."
        }
      ]
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Checagem de índice",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-undefined-behavior-c1",
        "cpp-undefined-behavior-c3"
      ],
      "prompt": "Corrija limite superior para aceitar índice 2 no array de três elementos e imprima 30, mantendo rejeição de negativos e de índice 3.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '30\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nint main() {\n    int a[3]{10,20,30};\n    int index{2};\n    // Liste os índices que existem neste array e compare com os que a condição\n    // aceita hoje.\n    if(index>=0 && index<2){std::cout<<a[index]<<\"\\n\";}else{std::cout<<\"Invalid\\n\";}\n    return 0;\n}",
      "expectedStdout": "30\n",
      "hints": [
        "O limite superior é exclusivo e igual ao tamanho.",
        "Use index < 3, preserve index >= 0."
      ],
      "solution": {
        "code": "#include <iostream>\n\nint main() {\n    // Três elementos: índices válidos 0, 1 e 2.\n    int a[3]{10,20,30};\n    int index{2};\n    // Os dois limites são testados antes do acesso. O índice 3 fica fora: ler a[3]\n    // seria comportamento indefinido, não um erro garantido.\n    if(index>=0 && index<3){std::cout<<a[index]<<\"\\n\";}else{std::cout<<\"Invalid\\n\";}\n    return 0;\n}",
        "explanation": "O starter rejeita um índice válido; a correção preserva a checagem de limite inferior e usa o tamanho real do array como limite superior exclusivo."
      }
    },
    {
      "id": "ex-2",
      "title": "Alvo opcional",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cpp-undefined-behavior-c2",
        "cpp-undefined-behavior-c3"
      ],
      "prompt": "Implemente read de forma que nullptr produza 0 e ponteiro válido para 9 produza 9. Imprima 0 9.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '0 9\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\n// O caso sem alvo já está tratado. Falta o outro caminho: o que deve ser\n// devolvido quando o ponteiro é válido?\nint read(const int* p){if(p==nullptr){return 0;} return 0;}\n\nint main() {\n    int hp{9};\n    std::cout<<read(nullptr)<<\" \"<<read(&hp)<<\"\\n\";\n    return 0;\n}",
      "expectedStdout": "0 9\n",
      "hints": [
        "Teste ausência antes de usar *p.",
        "Se p == nullptr, retorne 0; senão retorne *p."
      ],
      "solution": {
        "code": "#include <iostream>\n\n// Testa nulo antes de desreferenciar; depois lê o objeto apontado. const impede\n// alterá-lo. O teste não detecta ponteiro dangling: o chamador precisa garantir\n// o lifetime.\nint read(const int* p){if(p==nullptr){return 0;} return *p;}\n\nint main() {\n    // Objeto vivo durante toda a chamada.\n    int hp{9};\n    // Exercita os dois caminhos: sem objeto e com objeto.\n    std::cout<<read(nullptr)<<\" \"<<read(&hp)<<\"\\n\";\n    return 0;\n}",
        "explanation": "A verificação precede a indireção e não depende de observar UB. A solução distingue ausência e valor existente para estes dois casos; em API real, zero também pode ser um valor válido, portanto documente a convenção ou modele ausência separadamente."
      }
    },
    {
      "id": "ex-index-boundaries",
      "title": "Acesso validado em quatro fronteiras",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-undefined-behavior-c1",
        "cpp-undefined-behavior-c2",
        "cpp-undefined-behavior-c3"
      ],
      "prompt": "Leia índice de um array de três inteiros 10,20,30. Imprima o elemento ou INVALID. O editor fornece entradas por stdin; use std::cin e imprima apenas o resultado exigido.",
      "requirements": [
        "Valide índice negativo e >=3.",
        "Nunca faça acesso antes da checagem."
      ],
      "starter": "#include <iostream>\nint main() {\n    int a[3]{10,20,30},index{};\n    if(!(std::cin>>index))return 1;\n    // (void)a só evita o aviso enquanto o array não é usado.\n    (void)a;\n    // Antes de tocar no array, decida se o índice pertence a ele, olhando os dois\n    // limites.\n\n    // Se pertencer, mostre o elemento correspondente.\n\n    // Caso contrário, use a resposta abaixo, que passa a valer só para esse caso.\n    std::cout<<\"INVALID\\n\";\n}\n",
      "expectedStdout": "10\n",
      "testCases": [
        {
          "label": "Primeiro",
          "stdin": "0\n",
          "expectedStdout": "10\n"
        },
        {
          "label": "Último",
          "stdin": "2\n",
          "expectedStdout": "30\n"
        },
        {
          "label": "Negativo",
          "stdin": "-1\n",
          "expectedStdout": "INVALID\n"
        },
        {
          "label": "Acima",
          "stdin": "3\n",
          "expectedStdout": "INVALID\n"
        }
      ],
      "hints": [
        "Condição válida: index>=0 && index<3.",
        "Use else para saída de falha."
      ],
      "solution": {
        "code": "#include <iostream>\nint main() {\n    // O array e o índice, que começa em zero até ser lido.\n    int a[3]{10,20,30},index{};\n    // Não prossegue se a entrada não for um inteiro.\n    if(!(std::cin>>index))return 1;\n    // && avalia da esquerda para a direita; o acesso só acontece depois das duas\n    // verificações. [] em array não confere limites sozinho.\n    if(index>=0&&index<3)std::cout<<a[index]<<\"\\n\";\n    // Entrada fora do intervalo é um resultado previsto, sem acesso à memória.\n    else std::cout<<\"INVALID\\n\";\n}\n",
        "explanation": "O acesso ocorre somente depois das duas comparações. Testar apenas último índice válido não verifica ambos os limites. O starter é seguro mas rejeita todos os casos; a solução implementa a política correta."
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
      "goal": "Reconhecer violações de pré-condição e investigar UB com ferramentas.",
      "steps": [
        "Confira a configuração de build de um projeto Unreal descartável.",
        "Implemente acesso validado a uma pequena coleção com entrada limite; não execute acesso inválido.",
        "Registre resultados para índice válido, ausente e fronteira, e leia quais diagnósticos estão disponíveis na plataforma."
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
      "text": "Faça revisão de código de um inventário para cinco pré-condições de acesso e lifetime; proponha testes e correções sem depender de executar UB.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice",
      "concepts": [
        "cpp-undefined-behavior-c1"
      ],
      "skill": "design",
      "kind": "choice",
      "prompt": "Qual estratégia de diagnóstico evita conclusões falsas?",
      "explanation": "O diagnóstico precisa identificar a violação, não apenas sintomas.",
      "options": [
        {
          "text": "Executar UB e confiar no resultado observado",
          "why": "Esta alternativa não corresponde à regra demonstrada. O diagnóstico precisa identificar a violação, não apenas sintomas."
        },
        {
          "text": "Remover toda otimização e declarar corrigido",
          "why": "Esta alternativa não corresponde à regra demonstrada. O diagnóstico precisa identificar a violação, não apenas sintomas."
        },
        {
          "text": "Checar contrato, reproduzir entrada e instrumentar",
          "correct": true,
          "why": "O diagnóstico precisa identificar a violação, não apenas sintomas."
        }
      ]
    },
    {
      "id": "m-predict-1",
      "concepts": [
        "cpp-undefined-behavior-c1"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Array com tamanho 5 tem maior índice válido igual a quanto?",
      "explanation": "O resultado esperado é 4. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "4"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-2",
      "concepts": [
        "cpp-undefined-behavior-c2"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Quantos elementos válidos tem int a[2]?",
      "explanation": "O resultado esperado é 2. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "2"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-3",
      "concepts": [
        "cpp-undefined-behavior-c3"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "hp=90, amount=20 e máximo=100; resultado limitado?",
      "explanation": "O resultado esperado é 100. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "100"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-order",
      "concepts": [
        "cpp-undefined-behavior-c2"
      ],
      "skill": "explain",
      "kind": "order",
      "prompt": "Organize os passos para aplicar o mecanismo de Undefined behavior no caso estudado.",
      "explanation": "A sequência respeita as dependências entre as operações: Identificar a operação e sua pré-condição → Construir teste de entrada limite sem executar acesso inválido → Corrigir validação antes da operação → Rodar testes e ferramentas de diagnóstico.",
      "items": [
        "Identificar a operação e sua pré-condição",
        "Construir teste de entrada limite sem executar acesso inválido",
        "Corrigir validação antes da operação",
        "Rodar testes e ferramentas de diagnóstico"
      ]
    },
    {
      "id": "m-lines",
      "concepts": [
        "cpp-undefined-behavior-c3"
      ],
      "skill": "debug",
      "kind": "lines",
      "prompt": "O código precisa impedir acesso a um índice fora do limite. Marque a linha que precisa ser corrigida.",
      "explanation": "A linha indicada é responsável pelo problema. O acesso viola o limite; não execute este exemplo.",
      "code": {
        "context": "cpp-standard",
        "title": "Trecho para revisão (não execute se inválido)",
        "code": "int a[3]{10,20,30};\nint i=3;\nstd::cout<<a[i];"
      },
      "correctLines": [
        3
      ]
    },
    {
      "id": "m-multi",
      "concepts": [
        "cpp-undefined-behavior-c1"
      ],
      "skill": "review",
      "kind": "multi",
      "prompt": "Selecione todas as afirmações tecnicamente corretas sobre Undefined behavior.",
      "explanation": "Corretas: Um relatório limpo não prova ausência de UB. Ponteiro nulo não deve ser dereferenciado. As demais não são garantidas pela linguagem ou pelo modelo.",
      "options": [
        {
          "text": "Um relatório limpo não prova ausência de UB.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "Toda UB resulta em exceção garantida.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        },
        {
          "text": "Ponteiro nulo não deve ser dereferenciado.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "Debug e Release precisam mostrar o mesmo sintoma de UB.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        }
      ]
    },
    {
      "id": "m-open",
      "concepts": [
        "cpp-undefined-behavior-c3"
      ],
      "skill": "investigate",
      "kind": "open",
      "prompt": "Uma função de inventário recebe índice externo. Projete validação e estratégia de testes para impedir acesso inválido.",
      "explanation": "Compare a solução com cada critério da rubrica; a intenção é defender a decisão, não memorizar uma frase.",
      "rubric": [
        "Validar 0<=index e index<size antes de acessar.",
        "Testar -1, 0, size-1, size e tamanho zero.",
        "Rodar ferramentas suportadas e registrar limitações."
      ],
      "modelAnswer": "Rejeite índices negativos e índices iguais ou maiores que size antes de acesso. Teste fronteiras e coleção vazia. Use warnings, sanitizers e debugger quando suportados, sem tratar resultados limpos como prova formal."
    }
  ],
  "summary": [
    "Distinguir comportamento definido, indefinido e dependente de implementação.",
    "Reconhecer limites, lifetime e ponteiros nulos sem executar UB.",
    "Usar warnings e sanitizers como evidência parcial, não prova de ausência de erros.",
    "A checagem precisa preceder o acesso.",
    "Não tente observar o resultado de dereference inválido.",
    "O domínio pequeno garante que o cálculo mostrado é representável."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "O que significa Undefined behavior neste contexto?",
      "back": "Comportamento para o qual o padrão C++ não impõe requisitos quando a regra é violada.",
      "concepts": [
        "cpp-undefined-behavior-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "O que significa Precondition neste contexto?",
      "back": "Condição que precisa ser satisfeita antes de uma operação.",
      "concepts": [
        "cpp-undefined-behavior-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "O que significa Bounds neste contexto?",
      "back": "Limites que delimitam posições válidas de uma sequência.",
      "concepts": [
        "cpp-undefined-behavior-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "O que significa Signed overflow neste contexto?",
      "back": "Resultado aritmético com sinal que excede intervalo representável e pode gerar UB.",
      "concepts": [
        "cpp-undefined-behavior-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "O que significa Implementation-defined neste contexto?",
      "back": "Escolha permitida que a implementação deve documentar.",
      "concepts": [
        "cpp-undefined-behavior-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "O que significa Unspecified behavior neste contexto?",
      "back": "Comportamento entre alternativas permitidas sem exigência de documentar escolha.",
      "concepts": [
        "cpp-undefined-behavior-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "O que significa Sanitizer neste contexto?",
      "back": "Instrumentação para detectar classes específicas de defeitos durante execução.",
      "concepts": [
        "cpp-undefined-behavior-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "O que significa False negative neste contexto?",
      "back": "Defeito não detectado por uma ferramenta ou teste utilizado.",
      "concepts": [
        "cpp-undefined-behavior-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cpp-undefined-behavior-term-1",
      "term": "Undefined behavior",
      "definition": "Comportamento para o qual o padrão C++ não impõe requisitos quando a regra é violada.",
      "usage": "Out-of-bounds access can cause undefined behavior."
    },
    {
      "id": "cpp-undefined-behavior-term-2",
      "term": "Precondition",
      "definition": "Condição que precisa ser satisfeita antes de uma operação.",
      "usage": "Check the precondition before indexing."
    },
    {
      "id": "cpp-undefined-behavior-term-3",
      "term": "Bounds",
      "definition": "Limites que delimitam posições válidas de uma sequência.",
      "usage": "The index must be within bounds."
    },
    {
      "id": "cpp-undefined-behavior-term-4",
      "term": "Signed overflow",
      "definition": "Resultado aritmético com sinal que excede intervalo representável e pode gerar UB.",
      "usage": "Avoid signed integer overflow."
    },
    {
      "id": "cpp-undefined-behavior-term-5",
      "term": "Implementation-defined",
      "definition": "Escolha permitida que a implementação deve documentar.",
      "usage": "The result is implementation-defined in this case."
    },
    {
      "id": "cpp-undefined-behavior-term-6",
      "term": "Unspecified behavior",
      "definition": "Comportamento entre alternativas permitidas sem exigência de documentar escolha.",
      "usage": "Do not depend on an unspecified choice."
    },
    {
      "id": "cpp-undefined-behavior-term-7",
      "term": "Sanitizer",
      "definition": "Instrumentação para detectar classes específicas de defeitos durante execução.",
      "usage": "Run the tests with sanitizers enabled."
    },
    {
      "id": "cpp-undefined-behavior-term-8",
      "term": "False negative",
      "definition": "Defeito não detectado por uma ferramenta ou teste utilizado.",
      "usage": "A clean report may still contain false negatives."
    }
  ],
  "references": [
    {
      "title": "Undefined behavior",
      "url": "https://en.cppreference.com/w/cpp/language/ub",
      "source": "cppreference"
    },
    {
      "title": "Arrays",
      "url": "https://en.cppreference.com/w/cpp/language/array",
      "source": "cppreference"
    },
    {
      "title": "Pointers",
      "url": "https://en.cppreference.com/w/cpp/language/pointer",
      "source": "cppreference"
    },
    {
      "title": "GCC Instrumentation Options",
      "url": "https://gcc.gnu.org/onlinedocs/gcc/Instrumentation-Options.html",
      "source": "Compilador"
    },
    {
      "title": "C++ Core Guidelines",
      "url": "https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines",
      "source": "Core Guidelines"
    },
    {
      "title": "Build Configurations Reference",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/build-configurations-reference-for-unreal-engine?application_version=5.8",
      "source": "Epic"
    }
  ]
};
