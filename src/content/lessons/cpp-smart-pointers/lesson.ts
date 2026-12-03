import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cpp-smart-pointers",
  "areaId": "cpp-foundations",
  "title": "Smart pointers",
  "subtitle": "Escolher ownership exclusivo, compartilhado ou observação sem prolongar vida. Exemplos pequenos, rastreamento guiado e prática verificável.",
  "tier": "intermediario",
  "layers": [
    "cpp-padrao",
    "custos",
    "tradeoffs",
    "unreal"
  ],
  "duration": 75,
  "objectives": [
    "Usar unique_ptr para recurso de um único owner.",
    "Entender shared_ptr e destruição quando último proprietário forte desaparece.",
    "Usar weak_ptr e lock para obter acesso temporário seguro quando disponível.",
    "Explicar a aplicação e seus limites na Unreal Engine."
  ],
  "prerequisites": [
    {
      "lessonId": "cpp-copy-move",
      "text": "Ter praticado a aula anterior ou pré-requisito indicado na trilha."
    }
  ],
  "concepts": [
    "cpp-smart-pointers-c1",
    "cpp-smart-pointers-c2",
    "cpp-smart-pointers-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "O problema de engenharia",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Um sistema de missões aponta para dados de uma entidade. Nem todos que precisam ler o objeto devem possuir sua duração. Se todos forem donos compartilhados, referências cíclicas podem impedir liberação. Se nenhum for dono, acesso pode sobreviver ao objeto."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Objetivo",
          "text": "Escolher ownership exclusivo, compartilhado ou observação sem prolongar vida."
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
          "text": "std::unique_ptr<T> possui um objeto gerenciado com exclusividade. std::make_unique<T>(valor) cria o objeto e o owner. Pode ser movido, não copiado. Ao terminar sua vida ou resetar, o owner libera o recurso conforme seu deleter. Use quando uma relação de propriedade exclusiva representa o design. Na declaração auto a=..., auto pede que o compilador deduza o tipo a partir do inicializador. Os sinais <int> selecionam o tipo gerenciado. A comparação a==nullptr produz bool; a saída padrão imprime 1 para true e 0 para false quando não se altera a formatação."
        },
        {
          "type": "table",
          "head": [
            "Termo (inglês)",
            "Significado nesta aula"
          ],
          "rows": [
            [
              "Unique ownership",
              "Relação em que exatamente um owner responde pelo recurso."
            ],
            [
              "Shared ownership",
              "Relação em que proprietários fortes podem manter o mesmo objeto vivo."
            ],
            [
              "Smart pointer",
              "Tipo que encapsula comportamento de ownership ou observação de ponteiro."
            ],
            [
              "Control block",
              "Estrutura de controle associada ao ownership compartilhado, com informações como contagens."
            ],
            [
              "Strong reference",
              "Posse compartilhada que contribui para manter o objeto gerenciado vivo."
            ],
            [
              "Weak reference",
              "Observação que não contribui para manter o objeto vivo."
            ],
            [
              "Lock",
              "Operação de weak_ptr que tenta obter posse forte temporária."
            ],
            [
              "Ownership cycle",
              "Ciclo de proprietários fortes que pode impedir destruição automática."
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
          "text": "std::shared_ptr<T> representa propriedade compartilhada com controle de contagem. Cópias do shared_ptr compartilham ownership. Quando o último proprietário forte libera sua posse, o objeto gerenciado é destruído. std::weak_ptr<T> observa esse ownership sem mantê-lo vivo. lock() tenta produzir shared_ptr forte: o resultado pode ser vazio; verifique antes de acessar."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Rastreamento de estados do caso apresentado em Smart pointers.",
          "simplified": "Diagrama de estados selecionados para estudo; não representa todo o código de máquina nem a execução interna de um compilador.",
          "wide": true
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Owner exclusivo",
          "code": "#include <iostream>\n#include <memory>\n#include <utility>\n\nint main() {\n    auto a=std::make_unique<int>(7);\n    auto b=std::move(a);\n    std::cout<<*b<<\" \"<<(a==nullptr)<<\"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 8,
              "text": "unique_ptr moved-from tem garantia de vazio para esse movimento."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada do exemplo",
          "code": "7 1"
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
          "labId": "cpp-smart-pointers-trace"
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
          "text": "A contagem de propriedade compartilhada possui custos e pode exigir operações sincronizadas. O controle de lifetime não torna operações sobre o objeto apontado thread-safe. Dois objetos que se possuem por shared_ptr podem formar ciclo; use weak_ptr para relação observadora quando o design justifica. Não converta ponteiro bruto de objeto já possuído em um shared_ptr independente."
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
          "title": "Dois owners fortes",
          "code": "#include <iostream>\n#include <memory>\n\nint main() {\n    auto a=std::make_shared<int>(9);\n    auto b=a;\n    a.reset();\n    std::cout<<*b<<\"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 8,
              "text": "A última posse forte controla destruição."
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
          "title": "Observador expira",
          "code": "#include <iostream>\n#include <memory>\n\nint main() {\n    auto a=std::make_shared<int>(9);\n    std::weak_ptr<int> w=a;\n    a.reset();\n    if (w.lock()) { std::cout<<\"Live\\n\"; } else { std::cout<<\"Expired\\n\"; }\n    return 0;\n}",
          "notes": [
            {
              "line": 8,
              "text": "weak_ptr não impede destruição."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "Expired"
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
          "text": "A Unreal possui TUniquePtr, TSharedPtr e TWeakPtr para tipos adequados de C++ e mecanismos próprios para UObjects. Não use shared_ptr de C++ padrão como solução de lifetime de UObject. Leia a documentação de Smart Pointer Library e Object Pointers; escolher o modelo errado pode gerar bugs graves."
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "Ciclo de ownership",
      "symptom": "Objetos permanecem vivos sem uso.",
      "cause": "Relações fortes recíprocas.",
      "fix": "Modele observação fraca."
    },
    {
      "title": "Acesso vazio",
      "symptom": "Indireção sem objeto.",
      "cause": "Não verificou lock.",
      "fix": "Guarde o shared_ptr retornado e teste."
    },
    {
      "title": "Contagem desnecessária",
      "symptom": "Custo de gerenciamento em hot path.",
      "cause": "Compartilhamento usado sem necessidade.",
      "fix": "Considere propriedade exclusiva e meça."
    },
    {
      "title": "Lifetime incorreto de UObject",
      "symptom": "Modelo de posse não combina com engine.",
      "cause": "Usou smart pointer comum para objeto refletido.",
      "fix": "Siga sistema de referência da Unreal."
    }
  ],
  "comprehension": [
    {
      "id": "q1",
      "concepts": [
        "cpp-smart-pointers-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Qual tipo representa ownership exclusivo?",
      "explanation": "unique_ptr comunica propriedade exclusiva.",
      "options": [
        {
          "text": "unique_ptr",
          "correct": true,
          "why": "unique_ptr comunica propriedade exclusiva."
        },
        {
          "text": "weak_ptr",
          "why": "Esta alternativa não corresponde à regra demonstrada. unique_ptr comunica propriedade exclusiva."
        },
        {
          "text": "int* sempre",
          "why": "Esta alternativa não corresponde à regra demonstrada. unique_ptr comunica propriedade exclusiva."
        }
      ]
    },
    {
      "id": "q2",
      "concepts": [
        "cpp-smart-pointers-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "unique_ptr pode ser copiado normalmente?",
      "explanation": "A cópia é desabilitada; move permite transferência.",
      "options": [
        {
          "text": "Sim",
          "why": "Esta alternativa não corresponde à regra demonstrada. A cópia é desabilitada; move permite transferência."
        },
        {
          "text": "Só se não nulo",
          "why": "Esta alternativa não corresponde à regra demonstrada. A cópia é desabilitada; move permite transferência."
        },
        {
          "text": "Não",
          "correct": true,
          "why": "A cópia é desabilitada; move permite transferência."
        }
      ]
    },
    {
      "id": "q3",
      "concepts": [
        "cpp-smart-pointers-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Qual tipo observa posse compartilhada sem manter objeto vivo?",
      "explanation": "weak_ptr não contribui para posse forte.",
      "options": [
        {
          "text": "unique_ptr",
          "why": "Esta alternativa não corresponde à regra demonstrada. weak_ptr não contribui para posse forte."
        },
        {
          "text": "weak_ptr",
          "correct": true,
          "why": "weak_ptr não contribui para posse forte."
        },
        {
          "text": "shared_ptr",
          "why": "Esta alternativa não corresponde à regra demonstrada. weak_ptr não contribui para posse forte."
        }
      ]
    },
    {
      "id": "q4",
      "concepts": [
        "cpp-smart-pointers-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Qual operação tenta obter shared_ptr a partir de weak_ptr?",
      "explanation": "lock retorna posse forte ou valor vazio.",
      "options": [
        {
          "text": "lock()",
          "correct": true,
          "why": "lock retorna posse forte ou valor vazio."
        },
        {
          "text": "delete",
          "why": "Esta alternativa não corresponde à regra demonstrada. lock retorna posse forte ou valor vazio."
        },
        {
          "text": "std::move obrigatoriamente",
          "why": "Esta alternativa não corresponde à regra demonstrada. lock retorna posse forte ou valor vazio."
        }
      ]
    },
    {
      "id": "q5",
      "concepts": [
        "cpp-smart-pointers-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Quando objeto gerenciado por shared_ptr é destruído no caso comum?",
      "explanation": "A contagem de fortes governa destruição.",
      "options": [
        {
          "text": "Quando primeiro observador sai",
          "why": "Esta alternativa não corresponde à regra demonstrada. A contagem de fortes governa destruição."
        },
        {
          "text": "Quando qualquer cópia é criada",
          "why": "Esta alternativa não corresponde à regra demonstrada. A contagem de fortes governa destruição."
        },
        {
          "text": "Quando última posse forte termina",
          "correct": true,
          "why": "A contagem de fortes governa destruição."
        }
      ]
    },
    {
      "id": "q6",
      "concepts": [
        "cpp-smart-pointers-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "shared_ptr torna toda mutação do objeto thread-safe?",
      "explanation": "Segurança da posse não é sincronização de estado do objeto.",
      "options": [
        {
          "text": "Somente se int",
          "why": "Esta alternativa não corresponde à regra demonstrada. Segurança da posse não é sincronização de estado do objeto."
        },
        {
          "text": "Não",
          "correct": true,
          "why": "Segurança da posse não é sincronização de estado do objeto."
        },
        {
          "text": "Sim",
          "why": "Esta alternativa não corresponde à regra demonstrada. Segurança da posse não é sincronização de estado do objeto."
        }
      ]
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Transferir posse",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-smart-pointers-c1",
        "cpp-smart-pointers-c3"
      ],
      "prompt": "Mova owner de a para b e imprima valor 7 e a vazio.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '7 1\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n#include <memory>\n#include <utility>\n\nint main() {\n    auto a=std::make_unique<int>(7);\n    // b não deve criar um objeto novo: ele precisa assumir o que a possui. Como se\n    // expressa a transferência de um dono único?\n    auto b=std::make_unique<int>(4);\n    std::cout<<*b<<\" \"<<(a==nullptr)<<\"\\n\";\n    return 0;\n}",
      "expectedStdout": "7 1\n",
      "hints": [
        "A posse exclusiva é transferível por move.",
        "Use auto b=std::move(a)."
      ],
      "solution": {
        "code": "#include <iostream>\n#include <memory>\n#include <utility>\n\nint main() {\n    // Aloca um int no heap com um único proprietário.\n    auto a=std::make_unique<int>(7);\n    // unique_ptr não pode ser copiado. O movimento entrega o ponteiro a b e deixa a\n    // nulo; não há nova alocação.\n    auto b=std::move(a);\n    // *b lê o objeto transferido; a==nullptr mostra 1 porque a ficou vazio.\n    std::cout<<*b<<\" \"<<(a==nullptr)<<\"\\n\";\n    // b libera o int ao sair de escopo, sem delete manual.\n    return 0;\n}",
        "explanation": "O construtor de movimento de unique_ptr transfere a posse e deixa a origem vazia. b passa a ser o único responsável pelo objeto."
      }
    },
    {
      "id": "ex-2",
      "title": "Observador sem posse",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cpp-smart-pointers-c2",
        "cpp-smart-pointers-c3"
      ],
      "prompt": "Faça w observar sem manter a vivo. Após reset, imprima Expired.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente 'Expired\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n#include <memory>\n\nint main() {\n    auto a=std::make_shared<int>(9);\n    // auto aqui produz mais um proprietário. Declare w como alguém que observa sem\n    // manter o objeto vivo.\n    auto w=a;\n    a.reset();\n    // Um observador não é acessado diretamente. Peça acesso temporário e teste se\n    // ele foi concedido.\n    if (w) {std::cout<<\"Live\\n\";} else {std::cout<<\"Expired\\n\";}\n    return 0;\n}",
      "expectedStdout": "Expired\n",
      "hints": [
        "A cópia de shared_ptr mantém posse forte.",
        "Use weak_ptr e verifique lock()."
      ],
      "solution": {
        "code": "#include <iostream>\n#include <memory>\n\nint main() {\n    // Dono compartilhado, com contador de referências fortes.\n    auto a=std::make_shared<int>(9);\n    // weak_ptr não incrementa a contagem forte; apenas observa.\n    std::weak_ptr<int> w=a;\n    // Era o último dono: o int é destruído. O bloco de controle, onde ficam as\n    // contagens, continua enquanto houver observadores.\n    a.reset();\n    // lock devolve um shared_ptr vazio se o objeto já morreu. Quando funciona, ele\n    // mantém o objeto vivo durante o uso.\n    if (w.lock()) {std::cout<<\"Live\\n\";} else {std::cout<<\"Expired\\n\";}\n    // w libera o bloco de controle ao ser destruído.\n    return 0;\n}",
        "explanation": "O observador fraco não mantém o objeto gerenciado vivo. Quando a última posse forte acaba, lock não consegue obter novo proprietário válido."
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
      "goal": "Escolher ownership exclusivo, compartilhado ou observação sem prolongar vida.",
      "steps": [
        "Consulte a Smart Pointer Library da Unreal e Object Pointers.",
        "Identifique diferença entre tipos C++ comuns e UObject.",
        "Faça um experimento descartável com smart pointers apropriados para tipo não UObject e registre a validade após liberação."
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
      "text": "Desenhe grafo de propriedade de party, inventário e observadores. Justifique cada relação forte ou fraca e teste destruição.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice",
      "concepts": [
        "cpp-smart-pointers-c1"
      ],
      "skill": "design",
      "kind": "choice",
      "prompt": "Qual relação evita que uma referência de volta mantenha dois owners em ciclo?",
      "explanation": "A relação observadora não mantém posse forte.",
      "options": [
        {
          "text": "Dois shared_ptr fortes por padrão",
          "why": "Esta alternativa não corresponde à regra demonstrada. A relação observadora não mantém posse forte."
        },
        {
          "text": "Dois unique_ptr para o mesmo objeto",
          "why": "Esta alternativa não corresponde à regra demonstrada. A relação observadora não mantém posse forte."
        },
        {
          "text": "Observação weak_ptr quando apropriado",
          "correct": true,
          "why": "A relação observadora não mantém posse forte."
        }
      ]
    },
    {
      "id": "m-predict-1",
      "concepts": [
        "cpp-smart-pointers-c1"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "a e b são dois shared_ptr fortes ao mesmo int. Após a.reset(), quantos owners fortes permanecem?",
      "explanation": "O resultado esperado é 1. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "1"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-2",
      "concepts": [
        "cpp-smart-pointers-c2"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Se único shared_ptr é resetado e só weak_ptr resta, quantos owners fortes?",
      "explanation": "O resultado esperado é 0. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "0"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-3",
      "concepts": [
        "cpp-smart-pointers-c3"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "unique_ptr de 4 movido para b; qual *b?",
      "explanation": "O resultado esperado é 4. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "4"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-order",
      "concepts": [
        "cpp-smart-pointers-c2"
      ],
      "skill": "explain",
      "kind": "order",
      "prompt": "Organize os passos para aplicar o mecanismo de Smart pointers no caso estudado.",
      "explanation": "A sequência respeita as dependências entre as operações: Criar owner forte de recurso → Criar observador weak_ptr quando necessário → Tentar lock no ponto de uso → Verificar resultado antes de acessar.",
      "items": [
        "Criar owner forte de recurso",
        "Criar observador weak_ptr quando necessário",
        "Tentar lock no ponto de uso",
        "Verificar resultado antes de acessar"
      ]
    },
    {
      "id": "m-lines",
      "concepts": [
        "cpp-smart-pointers-c3"
      ],
      "skill": "debug",
      "kind": "lines",
      "prompt": "A leitura deve ser segura mesmo depois que a última posse forte for liberada. Marque a linha que precisa ser corrigida.",
      "explanation": "A linha indicada é responsável pelo problema. lock pode retornar vazio; após reset do último owner neste exemplo, não existe alvo.",
      "code": {
        "context": "cpp-standard",
        "title": "Trecho para revisão (não execute se inválido)",
        "code": "auto a=std::make_shared<int>(9);\nstd::weak_ptr<int> w=a;\na.reset();\nstd::cout<<*w.lock();"
      },
      "correctLines": [
        4
      ]
    },
    {
      "id": "m-multi",
      "concepts": [
        "cpp-smart-pointers-c1"
      ],
      "skill": "review",
      "kind": "multi",
      "prompt": "Selecione todas as afirmações tecnicamente corretas sobre Smart pointers.",
      "explanation": "Corretas: weak_ptr não mantém objeto gerenciado vivo. unique_ptr pode transferir posse por move. As demais não são garantidas pela linguagem ou pelo modelo.",
      "options": [
        {
          "text": "weak_ptr não mantém objeto gerenciado vivo.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "shared_ptr elimina automaticamente todos os ciclos.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        },
        {
          "text": "unique_ptr pode transferir posse por move.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "shared_ptr substitui o gerenciamento de UObjects.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        }
      ]
    },
    {
      "id": "m-open",
      "concepts": [
        "cpp-smart-pointers-c3"
      ],
      "skill": "investigate",
      "kind": "open",
      "prompt": "Modele relação entre Party e Member: Party possui members, Member consulta Party. Escolha propriedade e explique lifetime.",
      "explanation": "Compare a solução com cada critério da rubrica; a intenção é defender a decisão, não memorizar uma frase.",
      "rubric": [
        "Identificar quem possui membros.",
        "Evitar ciclo forte na relação de volta.",
        "Garantir validade antes de acessar o observador."
      ],
      "modelAnswer": "Uma opção é Party possuir members exclusivamente e estes terem acesso não proprietário com lifetime garantido. Se a Party usa shared ownership justificado, a referência de volta pode ser weak_ptr; use lock no acesso e lide com expiração."
    }
  ],
  "summary": [
    "Usar unique_ptr para recurso de um único owner.",
    "Entender shared_ptr e destruição quando último proprietário forte desaparece.",
    "Usar weak_ptr e lock para obter acesso temporário seguro quando disponível.",
    "unique_ptr moved-from tem garantia de vazio para esse movimento.",
    "A última posse forte controla destruição.",
    "weak_ptr não impede destruição."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "O que significa Unique ownership neste contexto?",
      "back": "Relação em que exatamente um owner responde pelo recurso.",
      "concepts": [
        "cpp-smart-pointers-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "O que significa Shared ownership neste contexto?",
      "back": "Relação em que proprietários fortes podem manter o mesmo objeto vivo.",
      "concepts": [
        "cpp-smart-pointers-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "O que significa Smart pointer neste contexto?",
      "back": "Tipo que encapsula comportamento de ownership ou observação de ponteiro.",
      "concepts": [
        "cpp-smart-pointers-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "O que significa Control block neste contexto?",
      "back": "Estrutura de controle associada ao ownership compartilhado, com informações como contagens.",
      "concepts": [
        "cpp-smart-pointers-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "O que significa Strong reference neste contexto?",
      "back": "Posse compartilhada que contribui para manter o objeto gerenciado vivo.",
      "concepts": [
        "cpp-smart-pointers-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "O que significa Weak reference neste contexto?",
      "back": "Observação que não contribui para manter o objeto vivo.",
      "concepts": [
        "cpp-smart-pointers-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "O que significa Lock neste contexto?",
      "back": "Operação de weak_ptr que tenta obter posse forte temporária.",
      "concepts": [
        "cpp-smart-pointers-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "O que significa Ownership cycle neste contexto?",
      "back": "Ciclo de proprietários fortes que pode impedir destruição automática.",
      "concepts": [
        "cpp-smart-pointers-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cpp-smart-pointers-term-1",
      "term": "Unique ownership",
      "definition": "Relação em que exatamente um owner responde pelo recurso.",
      "usage": "Use unique ownership for the resource."
    },
    {
      "id": "cpp-smart-pointers-term-2",
      "term": "Shared ownership",
      "definition": "Relação em que proprietários fortes podem manter o mesmo objeto vivo.",
      "usage": "Shared ownership extends the object lifetime."
    },
    {
      "id": "cpp-smart-pointers-term-3",
      "term": "Smart pointer",
      "definition": "Tipo que encapsula comportamento de ownership ou observação de ponteiro.",
      "usage": "Select the smart pointer that matches the lifetime."
    },
    {
      "id": "cpp-smart-pointers-term-4",
      "term": "Control block",
      "definition": "Estrutura de controle associada ao ownership compartilhado, com informações como contagens.",
      "usage": "The control block tracks owners."
    },
    {
      "id": "cpp-smart-pointers-term-5",
      "term": "Strong reference",
      "definition": "Posse compartilhada que contribui para manter o objeto gerenciado vivo.",
      "usage": "The last strong reference releases the object."
    },
    {
      "id": "cpp-smart-pointers-term-6",
      "term": "Weak reference",
      "definition": "Observação que não contribui para manter o objeto vivo.",
      "usage": "A weak reference does not extend lifetime."
    },
    {
      "id": "cpp-smart-pointers-term-7",
      "term": "Lock",
      "definition": "Operação de weak_ptr que tenta obter posse forte temporária.",
      "usage": "Lock the weak pointer before use."
    },
    {
      "id": "cpp-smart-pointers-term-8",
      "term": "Ownership cycle",
      "definition": "Ciclo de proprietários fortes que pode impedir destruição automática.",
      "usage": "Break the ownership cycle with an observing link."
    }
  ],
  "references": [
    {
      "title": "unique_ptr",
      "url": "https://en.cppreference.com/w/cpp/memory/unique_ptr",
      "source": "cppreference"
    },
    {
      "title": "shared_ptr",
      "url": "https://en.cppreference.com/w/cpp/memory/shared_ptr",
      "source": "cppreference"
    },
    {
      "title": "weak_ptr",
      "url": "https://en.cppreference.com/w/cpp/memory/weak_ptr",
      "source": "cppreference"
    },
    {
      "title": "weak_ptr::lock",
      "url": "https://en.cppreference.com/w/cpp/memory/weak_ptr/lock",
      "source": "cppreference"
    },
    {
      "title": "Unreal Smart Pointer Library",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/smart-pointers-in-unreal-engine?application_version=5.8",
      "source": "Epic"
    },
    {
      "title": "Object Pointers",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/object-pointers-in-unreal-engine?application_version=5.8",
      "source": "Epic"
    }
  ]
};
