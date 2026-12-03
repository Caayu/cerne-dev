import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cpp-polymorphism-deep",
  "areaId": "cpp-foundations",
  "title": "Polimorfismo a fundo",
  "subtitle": "Distinguir despacho virtual, slicing e custos dependentes de implementação. Exemplos pequenos, rastreamento guiado e prática verificável.",
  "tier": "intermediario",
  "layers": [
    "fundamentos",
    "cpp-padrao",
    "custos",
    "internals"
  ],
  "duration": 75,
  "objectives": [
    "Prever função selecionada por referência ou ponteiro de base.",
    "Reconhecer perda da parte derivada ao copiar objeto para tipo base.",
    "Ler override e destrutor virtual e avaliar custos sem presumir layout de ABI.",
    "Explicar a aplicação e seus limites na Unreal Engine."
  ],
  "prerequisites": [
    {
      "lessonId": "cpp-classes-objects",
      "text": "Ter praticado a aula anterior ou pré-requisito indicado na trilha."
    }
  ],
  "concepts": [
    "cpp-polymorphism-deep-c1",
    "cpp-polymorphism-deep-c2",
    "cpp-polymorphism-deep-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "O problema de engenharia",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Uma regra de combate recebe um inimigo, mas diferentes inimigos aplicam respostas diferentes. Queremos que a operação correta seja escolhida sem espalhar testes de tipo. Polimorfismo dinâmico permite invocar comportamento por uma interface de base."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Objetivo",
          "text": "Distinguir despacho virtual, slicing e custos dependentes de implementação."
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
          "text": "struct Enemy { virtual int damage() const { return 10; } }; declara função virtual. struct Boss : Enemy define tipo derivado; : indica herança. int damage() const override declara que a função deve sobrescrever uma virtual de base. override faz o compilador rejeitar assinatura incompatível. Uma chamada por referência ou ponteiro de base para objeto Boss seleciona a implementação final aplicável."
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
              "Dynamic dispatch",
              "Seleção da implementação virtual conforme o objeto dinâmico."
            ],
            [
              "Static type",
              "Tipo da expressão conhecido pela linguagem durante compilação."
            ],
            [
              "Dynamic type",
              "Tipo do objeto mais derivado em situações aplicáveis."
            ],
            [
              "Override",
              "Implementação de função virtual de uma classe base com assinatura correspondente."
            ],
            [
              "Object slicing",
              "Perda da parte derivada ao criar ou atribuir um objeto de tipo base por valor."
            ],
            [
              "Virtual destructor",
              "Destrutor virtual que permite destruição polimórfica quando o contrato exige."
            ],
            [
              "Vtable",
              "Tabela de despacho usada por implementações comuns, não layout exigido pelo padrão."
            ],
            [
              "Devirtualization",
              "Otimização que pode tornar direta uma chamada originalmente virtual."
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
          "text": "Passar Enemy por valor cria um objeto Enemy independente, perdendo a parte derivada: object slicing. Passar const Enemy& preserva a identidade do objeto e permite despacho virtual. Uma base destinada à destruição por ponteiro de base deve ter destrutor virtual apropriado ou impedir essa destruição. A função virtual não deve ser confundida com overload, que é resolvido por tipos e conversões em compilação."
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
          "title": "Despacho por referência",
          "code": "#include <iostream>\n\nstruct Enemy { virtual ~Enemy()=default; virtual int damage() const {return 10;} };\nstruct Boss : Enemy { int damage() const override {return 30;} };\n\nint main() {\n    Boss b;\n    const Enemy& view=b;\n    std::cout<<view.damage()<<\"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 9,
              "text": "O tipo estático da referência não elimina despacho virtual."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada do exemplo",
          "code": "30"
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
          "labId": "cpp-polymorphism-deep-trace"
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
          "text": "Implementações comuns usam vptr (ponteiro para tabela de despacho) e vtable (tabela de entradas de funções) para despacho virtual. O padrão não exige esse layout; ABI, herança múltipla, ajustes de ponteiro e otimizações podem mudar implementação. Devirtualização permite ao compilador transformar chamada virtual em direta quando comprova o alvo. Indireção e localidade podem importar mais que a palavra virtual. Não afirme custo fixo em ns. Em herança múltipla, conversões para bases podem ajustar endereços e chamadas podem exigir adaptação; prefira composição quando a relação não for realmente de substituição."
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
          "title": "Cópia por valor",
          "code": "#include <iostream>\n\nstruct Enemy { virtual ~Enemy()=default; virtual int damage() const {return 10;} };\nstruct Boss : Enemy { int damage() const override {return 30;} };\n\nint main() {\n    Boss b;\n    Enemy e=b;\n    std::cout<<e.damage()<<\"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 9,
              "text": "O slicing muda o tipo do novo objeto."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "10"
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Interface reutilizável",
          "code": "#include <iostream>\n\nstruct Enemy { virtual ~Enemy()=default; virtual int damage() const {return 10;} };\nstruct Boss : Enemy { int damage() const override {return 30;} };\nint attack(const Enemy& e){return e.damage();}\n\nint main() {\n    Boss b;\n    std::cout<<attack(b)<<\"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 9,
              "text": "A função não precisa conhecer o tipo concreto."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "30"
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
          "text": "AActor e outros tipos C++ da Unreal usam herança e virtual functions; macros de reflexão e eventos Blueprint acrescentam regras específicas. Leia a declaração de um método virtual e um override real. Compare com composição por componentes: não imponha hierarquias profundas para toda variação de comportamento."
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
      "title": "Slicing",
      "symptom": "Override deixa de aparecer.",
      "cause": "Parâmetro base por valor.",
      "fix": "Use referência ou ponteiro apropriado."
    },
    {
      "title": "Override incorreto",
      "symptom": "Função derivada não é escolhida.",
      "cause": "Assinatura divergente.",
      "fix": "Use override e confira const."
    },
    {
      "title": "Lifetime incorreto",
      "symptom": "Destruição por base não cumpre contrato.",
      "cause": "Destrutor inadequado.",
      "fix": "Modele destruição polimórfica corretamente."
    },
    {
      "title": "Hierarquia rígida",
      "symptom": "Muitas subclasses para combinar comportamentos.",
      "cause": "Variações foram acopladas à herança.",
      "fix": "Considere composição."
    }
  ],
  "comprehension": [
    {
      "id": "q1",
      "concepts": [
        "cpp-polymorphism-deep-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Qual qualificador declara função dinâmica de base?",
      "explanation": "virtual habilita despacho dinâmico conforme as regras da linguagem.",
      "options": [
        {
          "text": "virtual",
          "correct": true,
          "why": "virtual habilita despacho dinâmico conforme as regras da linguagem."
        },
        {
          "text": "constexpr obrigatoriamente",
          "why": "Esta alternativa não corresponde à regra demonstrada. virtual habilita despacho dinâmico conforme as regras da linguagem."
        },
        {
          "text": "namespace",
          "why": "Esta alternativa não corresponde à regra demonstrada. virtual habilita despacho dinâmico conforme as regras da linguagem."
        }
      ]
    },
    {
      "id": "q2",
      "concepts": [
        "cpp-polymorphism-deep-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Qual especificador verifica sobrescrita?",
      "explanation": "override exige que a função sobrescreva uma virtual.",
      "options": [
        {
          "text": "inline",
          "why": "Esta alternativa não corresponde à regra demonstrada. override exige que a função sobrescreva uma virtual."
        },
        {
          "text": "extern",
          "why": "Esta alternativa não corresponde à regra demonstrada. override exige que a função sobrescreva uma virtual."
        },
        {
          "text": "override",
          "correct": true,
          "why": "override exige que a função sobrescreva uma virtual."
        }
      ]
    },
    {
      "id": "q3",
      "concepts": [
        "cpp-polymorphism-deep-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "O que causa slicing neste contexto?",
      "explanation": "O novo objeto tem tipo base.",
      "options": [
        {
          "text": "Chamar método virtual",
          "why": "Esta alternativa não corresponde à regra demonstrada. O novo objeto tem tipo base."
        },
        {
          "text": "Copiar Boss para objeto Enemy por valor",
          "correct": true,
          "why": "O novo objeto tem tipo base."
        },
        {
          "text": "Usar const Enemy&",
          "why": "Esta alternativa não corresponde à regra demonstrada. O novo objeto tem tipo base."
        }
      ]
    },
    {
      "id": "q4",
      "concepts": [
        "cpp-polymorphism-deep-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "O padrão exige uma vtable específica?",
      "explanation": "Layout depende da implementação.",
      "options": [
        {
          "text": "Não",
          "correct": true,
          "why": "Layout depende da implementação."
        },
        {
          "text": "Sim, exatamente oito bytes",
          "why": "Esta alternativa não corresponde à regra demonstrada. Layout depende da implementação."
        },
        {
          "text": "Só no GCC",
          "why": "Esta alternativa não corresponde à regra demonstrada. Layout depende da implementação."
        }
      ]
    },
    {
      "id": "q5",
      "concepts": [
        "cpp-polymorphism-deep-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "O que devirtualização pode fazer?",
      "explanation": "É uma otimização dependente de análise.",
      "options": [
        {
          "text": "Apagar todas as classes",
          "why": "Esta alternativa não corresponde à regra demonstrada. É uma otimização dependente de análise."
        },
        {
          "text": "Sempre criar cópia",
          "why": "Esta alternativa não corresponde à regra demonstrada. É uma otimização dependente de análise."
        },
        {
          "text": "Transformar chamada virtual em direta quando o alvo é comprovado",
          "correct": true,
          "why": "É uma otimização dependente de análise."
        }
      ]
    },
    {
      "id": "q6",
      "concepts": [
        "cpp-polymorphism-deep-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Quando base destrói polimorficamente por ponteiro de base?",
      "explanation": "Destruição por base deve respeitar as regras da linguagem.",
      "options": [
        {
          "text": "Não precisa analisar lifetime",
          "why": "Esta alternativa não corresponde à regra demonstrada. Destruição por base deve respeitar as regras da linguagem."
        },
        {
          "text": "Precisa de contrato de destruição apropriado, geralmente destrutor virtual",
          "correct": true,
          "why": "Destruição por base deve respeitar as regras da linguagem."
        },
        {
          "text": "Sempre delete seguro sem virtual",
          "why": "Esta alternativa não corresponde à regra demonstrada. Destruição por base deve respeitar as regras da linguagem."
        }
      ]
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Evitar slicing",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-polymorphism-deep-c1",
        "cpp-polymorphism-deep-c3"
      ],
      "prompt": "Faça attack preservar tipo dinâmico e retornar 30 para Boss.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '30\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nstruct Enemy {virtual ~Enemy()=default; virtual int damage() const{return 10;}};\nstruct Boss:Enemy{int damage() const override{return 30;}};\nint attack(Enemy e){return e.damage();}\n\nint main() {\n    Boss b; std::cout<<attack(b)<<\"\\n\";\n    return 0;\n}",
      "expectedStdout": "30\n",
      "hints": [
        "Veja o tipo do parâmetro.",
        "Use const Enemy&."
      ],
      "solution": {
        "code": "#include <iostream>\n\nstruct Enemy {virtual ~Enemy()=default; virtual int damage() const{return 10;}};\nstruct Boss:Enemy{int damage() const override{return 30;}};\nint attack(const Enemy& e){return e.damage();}\n\nint main() {\n    Boss b; std::cout<<attack(b)<<\"\\n\";\n    return 0;\n}",
        "explanation": "A referência não cria um novo objeto Enemy; a chamada virtual observa a implementação de Boss. A passagem por valor cria um objeto base separado."
      }
    },
    {
      "id": "ex-2",
      "title": "Dois inimigos",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cpp-polymorphism-deep-c2",
        "cpp-polymorphism-deep-c3"
      ],
      "prompt": "Atribua uma referência de base ao Boss para obter 30, mantendo Enemy e Boss.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '10 30 30\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nstruct Enemy {virtual ~Enemy()=default; virtual int damage() const{return 10;}};\nstruct Boss:Enemy{int damage() const override{return 30;}};\n\nint main() {\n    Enemy e; Boss b;\n    const Enemy& view=e;\n    std::cout<<e.damage()<<\" \"<<b.damage()<<\" \"<<view.damage()<<\"\\n\";\n    return 0;\n}",
      "expectedStdout": "10 30 30\n",
      "hints": [
        "A referência pode vincular-se à base de Boss.",
        "Inicialize view com b."
      ],
      "solution": {
        "code": "#include <iostream>\n\nstruct Enemy {virtual ~Enemy()=default; virtual int damage() const{return 10;}};\nstruct Boss:Enemy{int damage() const override{return 30;}};\n\nint main() {\n    Enemy e; Boss b;\n    const Enemy& view=b;\n    std::cout<<e.damage()<<\" \"<<b.damage()<<\" \"<<view.damage()<<\"\\n\";\n    return 0;\n}",
        "explanation": "A referência aponta para o subobjeto de base do Boss. A chamada virtual usa o tipo dinâmico do objeto e retorna o comportamento sobrescrito."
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
      "goal": "Distinguir despacho virtual, slicing e custos dependentes de implementação.",
      "steps": [
        "Abra uma classe C++ do projeto Unreal.",
        "Identifique uma função virtual da base e um override na derivada; registre assinatura e const.",
        "Compare a hierarquia com uma solução por Actor Component para comportamento reutilizável."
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
      "text": "Modele ataques de três tipos de inimigo por interface e por composição; compare extensibilidade e escreva testes de despacho.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice",
      "concepts": [
        "cpp-polymorphism-deep-c1"
      ],
      "skill": "design",
      "kind": "choice",
      "prompt": "Qual assinatura preserva polimorfismo de leitura?",
      "explanation": "A referência evita criar objeto base por valor.",
      "options": [
        {
          "text": "int attack(Enemy e)",
          "why": "Esta alternativa não corresponde à regra demonstrada. A referência evita criar objeto base por valor."
        },
        {
          "text": "int attack(int e)",
          "why": "Esta alternativa não corresponde à regra demonstrada. A referência evita criar objeto base por valor."
        },
        {
          "text": "int attack(const Enemy& e)",
          "correct": true,
          "why": "A referência evita criar objeto base por valor."
        }
      ]
    },
    {
      "id": "m-predict-1",
      "concepts": [
        "cpp-polymorphism-deep-c1"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Base damage=4, Boss damage=9, referência Base ligada a Boss. Qual retorno virtual?",
      "explanation": "O resultado esperado é 9. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "9"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-2",
      "concepts": [
        "cpp-polymorphism-deep-c2"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Cópia de Boss para Base por valor, Base damage=4. Qual retorno?",
      "explanation": "O resultado esperado é 4. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "4"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-3",
      "concepts": [
        "cpp-polymorphism-deep-c3"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Dois objetos derivados têm overrides 9 e 12; referência ao segundo. Qual retorno?",
      "explanation": "O resultado esperado é 12. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "12"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-order",
      "concepts": [
        "cpp-polymorphism-deep-c2"
      ],
      "skill": "explain",
      "kind": "order",
      "prompt": "Ordene os passos do procedimento ensinado nesta aula.",
      "explanation": "A sequência respeita as dependências entre as operações: Definir interface virtual de base → Sobrescrever com override no derivado → Usar referência de base para objeto existente → Verificar a implementação selecionada.",
      "items": [
        "Definir interface virtual de base",
        "Sobrescrever com override no derivado",
        "Usar referência de base para objeto existente",
        "Verificar a implementação selecionada"
      ]
    },
    {
      "id": "m-lines",
      "concepts": [
        "cpp-polymorphism-deep-c3"
      ],
      "skill": "debug",
      "kind": "lines",
      "prompt": "O ataque deveria preservar o comportamento do objeto derivado. Marque a linha que precisa ser corrigida.",
      "explanation": "A linha indicada é responsável pelo problema. O parâmetro por valor causa slicing.",
      "code": {
        "context": "cpp-standard",
        "title": "Trecho para revisão (não execute se inválido)",
        "code": "struct Enemy {virtual int damage() const{return 10;}};\nstruct Boss:Enemy{int damage() const override{return 30;}};\nint attack(Enemy e){return e.damage();}"
      },
      "correctLines": [
        3
      ]
    },
    {
      "id": "m-multi",
      "concepts": [
        "cpp-polymorphism-deep-c1"
      ],
      "skill": "review",
      "kind": "multi",
      "prompt": "Selecione todas as afirmações tecnicamente corretas sobre Polimorfismo a fundo.",
      "explanation": "Corretas: O padrão não exige layout específico de vtable. Uma chamada por referência de base pode selecionar override derivado. As demais não são garantidas pela linguagem ou pelo modelo.",
      "options": [
        {
          "text": "O padrão não exige layout específico de vtable.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "Qualquer virtual sempre tem o mesmo custo em ns.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        },
        {
          "text": "Uma chamada por referência de base pode selecionar override derivado.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "Copiar para base por valor preserva o objeto mais derivado.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        }
      ]
    },
    {
      "id": "m-open",
      "concepts": [
        "cpp-polymorphism-deep-c3"
      ],
      "skill": "investigate",
      "kind": "open",
      "prompt": "Projete comportamento de ataque para dois inimigos, sem testes repetidos de tipo. Compare herança e composição.",
      "explanation": "Compare a solução com cada critério da rubrica; a intenção é defender a decisão, não memorizar uma frase.",
      "rubric": [
        "Interface com contrato claro e override.",
        "Preservar identidade sem slicing.",
        "Considerar composição se a variação não for uma relação is-a."
      ],
      "modelAnswer": "Use uma interface de ataque com método virtual e destruição apropriada, ou componha uma estratégia de ataque. Teste ambos os comportamentos via interface. Meça o custo real se for hot path, sem presumir overhead fixo."
    }
  ],
  "summary": [
    "Prever função selecionada por referência ou ponteiro de base.",
    "Reconhecer perda da parte derivada ao copiar objeto para tipo base.",
    "Ler override e destrutor virtual e avaliar custos sem presumir layout de ABI.",
    "O tipo estático da referência não elimina despacho virtual.",
    "O slicing muda o tipo do novo objeto.",
    "A função não precisa conhecer o tipo concreto."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "O que significa Dynamic dispatch neste contexto?",
      "back": "Seleção da implementação virtual conforme o objeto dinâmico.",
      "concepts": [
        "cpp-polymorphism-deep-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "O que significa Static type neste contexto?",
      "back": "Tipo da expressão conhecido pela linguagem durante compilação.",
      "concepts": [
        "cpp-polymorphism-deep-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "O que significa Dynamic type neste contexto?",
      "back": "Tipo do objeto mais derivado em situações aplicáveis.",
      "concepts": [
        "cpp-polymorphism-deep-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "O que significa Override neste contexto?",
      "back": "Implementação de função virtual de uma classe base com assinatura correspondente.",
      "concepts": [
        "cpp-polymorphism-deep-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "O que significa Object slicing neste contexto?",
      "back": "Perda da parte derivada ao criar ou atribuir um objeto de tipo base por valor.",
      "concepts": [
        "cpp-polymorphism-deep-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "O que significa Virtual destructor neste contexto?",
      "back": "Destrutor virtual que permite destruição polimórfica quando o contrato exige.",
      "concepts": [
        "cpp-polymorphism-deep-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "O que significa Vtable neste contexto?",
      "back": "Tabela de despacho usada por implementações comuns, não layout exigido pelo padrão.",
      "concepts": [
        "cpp-polymorphism-deep-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "O que significa Devirtualization neste contexto?",
      "back": "Otimização que pode tornar direta uma chamada originalmente virtual.",
      "concepts": [
        "cpp-polymorphism-deep-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cpp-polymorphism-deep-term-1",
      "term": "Dynamic dispatch",
      "definition": "Seleção da implementação virtual conforme o objeto dinâmico.",
      "usage": "Dynamic dispatch selects the boss implementation."
    },
    {
      "id": "cpp-polymorphism-deep-term-2",
      "term": "Static type",
      "definition": "Tipo da expressão conhecido pela linguagem durante compilação.",
      "usage": "The static type of the reference is Enemy."
    },
    {
      "id": "cpp-polymorphism-deep-term-3",
      "term": "Dynamic type",
      "definition": "Tipo do objeto mais derivado em situações aplicáveis.",
      "usage": "The dynamic type is Boss."
    },
    {
      "id": "cpp-polymorphism-deep-term-4",
      "term": "Override",
      "definition": "Implementação de função virtual de uma classe base com assinatura correspondente.",
      "usage": "Use override to verify the declaration."
    },
    {
      "id": "cpp-polymorphism-deep-term-5",
      "term": "Object slicing",
      "definition": "Perda da parte derivada ao criar ou atribuir um objeto de tipo base por valor.",
      "usage": "Passing the base by value causes slicing."
    },
    {
      "id": "cpp-polymorphism-deep-term-6",
      "term": "Virtual destructor",
      "definition": "Destrutor virtual que permite destruição polimórfica quando o contrato exige.",
      "usage": "The interface has a virtual destructor."
    },
    {
      "id": "cpp-polymorphism-deep-term-7",
      "term": "Vtable",
      "definition": "Tabela de despacho usada por implementações comuns, não layout exigido pelo padrão.",
      "usage": "Inspect the generated vtable for this ABI."
    },
    {
      "id": "cpp-polymorphism-deep-term-8",
      "term": "Devirtualization",
      "definition": "Otimização que pode tornar direta uma chamada originalmente virtual.",
      "usage": "The compiler can devirtualize the call."
    }
  ],
  "references": [
    {
      "title": "Virtual functions",
      "url": "https://en.cppreference.com/w/cpp/language/virtual",
      "source": "cppreference"
    },
    {
      "title": "Override",
      "url": "https://en.cppreference.com/w/cpp/language/override",
      "source": "cppreference"
    },
    {
      "title": "Derived classes",
      "url": "https://en.cppreference.com/w/cpp/language/derived_class",
      "source": "cppreference"
    },
    {
      "title": "Destructor",
      "url": "https://en.cppreference.com/w/cpp/language/destructor",
      "source": "cppreference"
    },
    {
      "title": "C++ Core Guidelines",
      "url": "https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines",
      "source": "Core Guidelines"
    },
    {
      "title": "Actors",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/actors-in-unreal-engine?application_version=5.8",
      "source": "Epic"
    }
  ]
};
