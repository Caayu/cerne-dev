import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cpp-lambdas-callables",
  "areaId": "modern-cpp",
  "title": "Lambdas e callables",
  "subtitle": "Explicar lambda como objeto chamável com estado. Comparar template, ponteiro de função e std::function.",
  "tier": "intermediario",
  "layers": [
    "fundamentos",
    "cpp-padrao",
    "custos"
  ],
  "duration": 90,
  "objectives": [
    "Explicar lambda como objeto chamável com estado.",
    "Escolher valor ou referência e garantir lifetime.",
    "Comparar template, ponteiro de função e std::function.",
    "Defender uma decisão técnica e verificar o comportamento em exemplos reais."
  ],
  "prerequisites": [
    {
      "lessonId": "cpp-templates",
      "text": "Concluir cpp-templates antes desta aula."
    }
  ],
  "concepts": [
    "cpp-lambdas-callables-c1",
    "cpp-lambdas-callables-c2",
    "cpp-lambdas-callables-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "Problema de gameplay",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Uma busca de inimigos deve aceitar filtros diferentes: vivos, próximos ou com pouca vida. Você quer passar comportamento ao algoritmo sem criar classe derivada para cada filtro. Em callbacks adiados, porém, capturar a variável errada pode causar acesso inválido."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Competência",
          "text": "Explicar lambda como objeto chamável com estado."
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
          "text": "Uma expressão lambda tem forma `[capturas](parâmetros){ corpo }`. Ela cria um objeto de tipo único não nomeado pela sintaxe comum. `auto` deduz seu tipo. O compilador disponibiliza um operador de chamada; escrever `filter(health)` invoca esse operador. Em JavaScript, funções também carregam contexto, mas lifetime e captura explícita em C++ exigem atenção."
        },
        {
          "type": "p",
          "text": "`[limit]` captura uma cópia do valor de limit ao criar a lambda. Mudanças posteriores na variável original não mudam essa cópia. `[&limit]` acessa a variável externa; uma alteração posterior é vista na chamada. O acesso só é válido enquanto o alvo existe. Capturar `this` não torna o objeto possuído pela lambda. Para callbacks que sobrevivem ao escopo, prefira capturas de valor ou um protocolo explícito de ownership."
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
          "text": "Por padrão o operador de chamada de uma lambda de valor é const. `mutable` permite alterar as cópias internas, não a variável original. Parâmetros `auto` criam uma lambda genérica, com dedução a cada tipo relevante. Uma lambda sem captura e não genérica pode converter para ponteiro de função compatível."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Representação dos parâmetros e resultados do modelo de Lambdas e callables.",
          "simplified": "Valores inteiros e closures hipotéticos; não mede tamanho real, alocação ou lifetime de objetos arbitrários."
        }
      ]
    },
    {
      "id": "lab",
      "title": "Laboratório de capturas",
      "kind": "lab",
      "blocks": [
        {
          "type": "p",
          "text": "Comparar o resultado de três estratégias de captura quando o valor externo muda."
        },
        {
          "type": "lab",
          "labId": "cpp-lambdas-callables-lab"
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
          "text": "Templates recebem o tipo concreto do callable e podem permitir inlining; `std::function<R(Args...)>` é um wrapper copiável que uniformiza callables compatíveis com assinatura, usando type erasure. Pode envolver alocação e despacho indireto; não prometa um custo fixo nem que toda captura cabe em armazenamento local. Uma função vazia lançaria bad_function_call se chamada; valide `if (f)` quando o callback é opcional. Em C++20, não use std::function para armazenar um closure move-only sem adaptação."
        },
        {
          "type": "p",
          "text": "Uma fila de trabalho assíncrono torna lifetime explícito: `queue([&local]{...})` é perigoso quando local morre antes da execução. Uma cópia de ponteiro bruto ainda não possui o alvo. Copiar um buffer grande por valor também pode ser caro. Defina se o callback é síncrono ou armazenado, quem possui os dados e em que thread executa."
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
          "title": "Valor versus referência",
          "code": "#include <iostream>\nint main() {\n    int limit=10;\n    auto byValue=[limit](int hp) {\n        return hp<limit;\n    };\n    auto byRef=[&limit](int hp) {\n        return hp<limit;\n    };\n    limit=20;\n    std::cout<<byValue(15)<<\" \"<<byRef(15)<<\"\\n\";\n}\n",
          "notes": [
            {
              "line": 11,
              "text": "A primeira compara com 10 e a segunda com 20: 0 1."
            }
          ]
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Estado interno",
          "code": "#include <iostream>\nint main() {\n    int count=2;\n    auto next=[count]()mutable {\n        return ++count;\n    };\n    std::cout<<next()<<\" \"<<next()<<\" \"<<count<<\"\\n\";\n}\n",
          "notes": [
            {
              "line": 7,
              "text": "O closure guarda a sua própria cópia: 3 4 2."
            }
          ]
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Algoritmo parametrizado",
          "code": "#include <iostream>\ntemplate<class F> int countAlive(F filter) {\n    int hp[]={0,10,20};\n    int n=0;\n    for(int x:hp)if(filter(x))++n;\n    return n;\n}\nint main() {\n    std::cout<<countAlive([](int hp) {\n        return hp>0;\n    })<<\"\\n\";\n}\n",
          "notes": [
            {
              "line": 9,
              "text": "F deduz o tipo concreto da lambda. Saída: 2."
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
          "text": "Na Unreal, delegates e funções assíncronas podem aceitar callables, mas o contrato de binding determina lifetime e segurança. Inspecione a documentação de delegates e um callback existente; compare captura de valor e referência. Não assuma que capturar um UObject mantém sua validade; estude os mecanismos de referências fracas da engine."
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
          "text": "O tipo concreto pode ser usado diretamente."
        },
        {
          "type": "callout",
          "tone": "pitfall",
          "title": "Verifique o contrato",
          "text": "Para o filtro síncrono posso referenciar dados garantidamente vivos. Para o callback armazenado copio parâmetros pequenos e uso um mecanismo de validade/propriedade para objetos, evitando capturas de locais. Testo mudança do limite e desaparecimento do alvo."
        },
        {
          "type": "table",
          "head": [
            "Termo",
            "Definição"
          ],
          "rows": [
            [
              "Callable",
              "Objeto ou função que pode ser invocado com argumentos."
            ],
            [
              "Closure",
              "Objeto produzido pela expressão lambda, contendo estado capturado quando necessário."
            ],
            [
              "Capture",
              "Regra que determina como a lambda acessa entidades do escopo externo."
            ],
            [
              "Capture by reference",
              "Captura que referencia entidade externa sem prolongar automaticamente seu lifetime."
            ],
            [
              "Mutable lambda",
              "Lambda que permite modificar suas cópias capturadas no operador de chamada."
            ],
            [
              "Generic lambda",
              "Lambda com parâmetro auto que possui operador de chamada parametrizado."
            ],
            [
              "Type erasure",
              "Ocultação do tipo concreto atrás de uma interface uniforme."
            ],
            [
              "Function pointer",
              "Valor que identifica função com assinatura compatível."
            ]
          ]
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "Quando x vale zero",
      "symptom": "Quando [&x] é perigoso?",
      "cause": "A interpretação “Quando x vale zero” não corresponde ao contrato.",
      "fix": "A referência não prolonga automaticamente o lifetime."
    },
    {
      "title": "Sempre não há código",
      "symptom": "Por que template pode facilitar inlining?",
      "cause": "A interpretação “Sempre não há código” não corresponde ao contrato.",
      "fix": "O otimizador pode ver o alvo, sem garantia."
    },
    {
      "title": "Sim, transforma em shared_ptr",
      "symptom": "Um ponteiro capturado por valor garante lifetime?",
      "cause": "A interpretação “Sim, transforma em shared_ptr” não corresponde ao contrato.",
      "fix": "Endereço e propriedade são conceitos diferentes."
    },
    {
      "title": "Criar thread sempre",
      "symptom": "Qual design para callback síncrono genérico?",
      "cause": "A interpretação “Criar thread sempre” não corresponde ao contrato.",
      "fix": "O tipo concreto pode ser usado diretamente."
    }
  ],
  "comprehension": [
    {
      "id": "c-1",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "cpp-lambdas-callables-c1"
      ],
      "prompt": "O que [] representa em uma lambda?",
      "options": [
        {
          "text": "Lista de capturas",
          "correct": true,
          "why": "A lista define como o closure acessa o escopo externo."
        },
        {
          "text": "Tipo de retorno"
        },
        {
          "text": "Índice de array"
        }
      ],
      "explanation": "A lista define como o closure acessa o escopo externo."
    },
    {
      "id": "c-2",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "cpp-lambdas-callables-c2"
      ],
      "prompt": "Uma captura [x] de int mantém?",
      "options": [
        {
          "text": "Ponteiro de função"
        },
        {
          "text": "Referência obrigatória"
        },
        {
          "text": "Cópia do valor",
          "correct": true,
          "why": "O valor é capturado ao criar o closure."
        }
      ],
      "explanation": "O valor é capturado ao criar o closure."
    },
    {
      "id": "c-3",
      "kind": "choice",
      "skill": "trace",
      "concepts": [
        "cpp-lambdas-callables-c3"
      ],
      "prompt": "Quando [&x] é perigoso?",
      "options": [
        {
          "text": "Quando x é int"
        },
        {
          "text": "Quando a lambda pode sobreviver a x",
          "correct": true,
          "why": "A referência não prolonga automaticamente o lifetime."
        },
        {
          "text": "Quando x vale zero"
        }
      ],
      "explanation": "A referência não prolonga automaticamente o lifetime."
    },
    {
      "id": "c-4",
      "kind": "choice",
      "skill": "design",
      "concepts": [
        "cpp-lambdas-callables-c1"
      ],
      "prompt": "O que mutable permite nesse contexto?",
      "options": [
        {
          "text": "Modificar cópias capturadas",
          "correct": true,
          "why": "O operador de chamada deixa de ser const."
        },
        {
          "text": "Modificar qualquer variável externa"
        },
        {
          "text": "Desativar verificação de tipos"
        }
      ],
      "explanation": "O operador de chamada deixa de ser const."
    },
    {
      "id": "c-5",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "cpp-lambdas-callables-c2"
      ],
      "prompt": "Por que template pode facilitar inlining?",
      "options": [
        {
          "text": "Sempre não há código"
        },
        {
          "text": "Toda chamada usa heap"
        },
        {
          "text": "Tipo concreto conhecido",
          "correct": true,
          "why": "O otimizador pode ver o alvo, sem garantia."
        }
      ],
      "explanation": "O otimizador pode ver o alvo, sem garantia."
    },
    {
      "id": "c-6",
      "kind": "choice",
      "skill": "investigate",
      "concepts": [
        "cpp-lambdas-callables-c3"
      ],
      "prompt": "std::function sempre aloca?",
      "options": [
        {
          "text": "Nunca"
        },
        {
          "text": "Não, depende de implementação e alvo",
          "correct": true,
          "why": "O wrapper pode usar armazenamento interno para alguns alvos."
        },
        {
          "text": "Sim"
        }
      ],
      "explanation": "O wrapper pode usar armazenamento interno para alguns alvos."
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Filtro de alvo",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-lambdas-callables-c1",
        "cpp-lambdas-callables-c3"
      ],
      "prompt": "Leia limite e três valores de vida. Use lambda que captura limite por valor, conte hp positivos menores que limite. As entradas são fornecidas pela entrada padrão (stdin); use std::cin como no código inicial e escreva somente a saída pedida.",
      "requirements": [
        "Não inclua mortos.",
        "O filtro deve depender do limite recebido."
      ],
      "starter": "#include <iostream>\nint main() {\n    int limit{},x{};\n    if(!(std::cin>>limit))return 1;\n    auto filter=[limit](int hp) {\n        // A regra de filtro tem duas exigências sobre o valor de vida. Releia o\n        // enunciado e complete a expressão devolvida.\n        return hp<limit;\n    };\n    int n=0;\n    for(int i=0;i<3;++i) {\n        if(!(std::cin>>x))return 1;\n        if(filter(x))++n;\n    }\n    std::cout<<n<<\"\\n\";\n}\n",
      "expectedStdout": "1\n",
      "testCases": [
        {
          "label": "Morto e fronteira",
          "stdin": "10 0 5 10\n",
          "expectedStdout": "1\n"
        },
        {
          "label": "Todos vivos",
          "stdin": "100 1 2 3\n",
          "expectedStdout": "3\n"
        },
        {
          "label": "Nenhum",
          "stdin": "0 0 10 20\n",
          "expectedStdout": "0\n"
        }
      ],
      "hints": [
        "Capture limit com [limit].",
        "Combine hp>0 e hp<limit."
      ],
      "solution": {
        "code": "#include <iostream>\nint main() {\n    int limit{},x{};\n    if(!(std::cin>>limit))return 1;\n    // A lambda é um objeto com uma cópia de limit como membro; o tipo é anônimo, por\n    // isso se usa auto.\n    auto filter=[limit](int hp) {\n        // Conta só quem está vivo e abaixo do limite.\n        return hp>0&&hp<limit;\n    };\n    int n=0;\n    // Processa os três valores sem guardá-los.\n    for(int i=0;i<3;++i) {\n        if(!(std::cin>>x))return 1;\n        // Chamada direta do objeto, que o compilador normalmente consegue expandir\n        // inline, sem alocação.\n        if(filter(x))++n;\n    }\n    // Exibe a contagem final.\n    std::cout<<n<<\"\\n\";\n}\n",
        "explanation": "O filtro combina duas condições e captura o limite definido pelo chamador. O laço usa a mesma regra para cada entidade, sem depender de valores fixos no programa."
      }
    },
    {
      "id": "ex-2",
      "title": "Callback com snapshot",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cpp-lambdas-callables-c2",
        "cpp-lambdas-callables-c3"
      ],
      "prompt": "Leia bônus inicial, novo bônus e dano. Crie dois callables, um snapshot e outro que observa a variável; atualize o bônus e imprima os dois danos. As entradas são fornecidas pela entrada padrão (stdin); use std::cin como no código inicial e escreva somente a saída pedida.",
      "requirements": [
        "Snapshot usa o valor original.",
        "Observador usa o novo valor durante lifetime válido."
      ],
      "starter": "#include <iostream>\nint main() {\n    int bonus{},next{},damage{};\n    if(!(std::cin>>bonus>>next>>damage))return 1;\n    // Um destes callables deve lembrar o bônus do momento da criação. Revise a lista\n    // de captura dele.\n    auto snapshot=[&bonus](int d) {\n        return d+bonus;\n    };\n    // Este deve acompanhar mudanças posteriores. Confirme que a captura atende e que\n    // a variável continua viva enquanto ele é usado.\n    auto live=[&bonus](int d) {\n        return d+bonus;\n    };\n    bonus=next;\n    std::cout<<snapshot(damage)<<\" \"<<live(damage)<<\"\\n\";\n}\n",
      "expectedStdout": "25 30\n",
      "testCases": [
        {
          "label": "Aumento",
          "stdin": "5 10 20\n",
          "expectedStdout": "25 30\n"
        },
        {
          "label": "Redução",
          "stdin": "8 1 0\n",
          "expectedStdout": "8 1\n"
        },
        {
          "label": "Sem alteração",
          "stdin": "2 2 5\n",
          "expectedStdout": "7 7\n"
        }
      ],
      "hints": [
        "Escolha captura por valor e por referência.",
        "Atualize bônus só após criar as lambdas."
      ],
      "solution": {
        "code": "#include <iostream>\nint main() {\n    int bonus{},next{},damage{};\n    if(!(std::cin>>bonus>>next>>damage))return 1;\n    // Captura por valor: a lambda guarda sua cópia, feita agora.\n    auto snapshot=[bonus](int d) {\n        return d+bonus;\n    };\n    // Captura por referência: lê a variável no momento da chamada. Se a lambda\n    // sobrevivesse a bonus, a referência ficaria pendurada.\n    auto live=[&bonus](int d) {\n        return d+bonus;\n    };\n    // Muda depois da criação das duas, o que torna a diferença observável.\n    bonus=next;\n    // Primeiro o bônus antigo, depois o novo.\n    std::cout<<snapshot(damage)<<\" \"<<live(damage)<<\"\\n\";\n}\n",
        "explanation": "A diferença é o estado armazenado pelo closure. A captura por referência só é segura aqui porque ambas as chamadas acontecem antes do fim do escopo da variável bonus."
      }
    }
  ],
  "unrealTasks": [
    {
      "id": "field-ue",
      "title": "Inspeção de uso na Unreal",
      "env": "unreal",
      "goal": "Na Unreal, delegates e funções assíncronas podem aceitar callables, mas o contrato de binding determina lifetime e segurança. Inspecione a documentação de delegates e um callback existente; compare captura de valor e referência. Não assuma que capturar um UObject mantém sua validade; estude os mecanismos de referências fracas da engine.",
      "steps": [
        "Abra um projeto descartável e identifique a versão e a configuração de build.",
        "Na Unreal, delegates e funções assíncronas podem aceitar callables, mas o contrato de binding determina lifetime e segurança. Inspecione a documentação de delegates e um callback existente; compare captura de valor e referência. Não assuma que capturar um UObject mantém sua validade; estude os mecanismos de referências fracas da engine.",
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
      "goal": "Implemente um filtro de alvo parametrizado e um pequeno event queue de callbacks que recebem dados por valor. Teste callbacks após a função que os criou terminar; não use referências pendentes.",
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
      "text": "Implemente um filtro de alvo parametrizado e um pequeno event queue de callbacks que recebem dados por valor. Teste callbacks após a função que os criou terminar; não use referências pendentes.",
      "open": true
    },
    {
      "id": "investigate",
      "title": "Defesa de engenharia",
      "text": "Projete filtros de alvo para uma busca síncrona e um evento executado depois do fim da função.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice-1",
      "kind": "choice",
      "skill": "design",
      "concepts": [
        "cpp-lambdas-callables-c1"
      ],
      "prompt": "Como guardar callback opcional?",
      "options": [
        {
          "text": "Verificar presença antes da chamada",
          "correct": true,
          "why": "std::function pode estar vazio."
        },
        {
          "text": "Invocar sempre"
        },
        {
          "text": "Capturar this obrigatoriamente"
        }
      ],
      "explanation": "std::function pode estar vazio."
    },
    {
      "id": "m-choice-2",
      "kind": "choice",
      "skill": "review",
      "concepts": [
        "cpp-lambdas-callables-c2"
      ],
      "prompt": "Um ponteiro capturado por valor garante lifetime?",
      "options": [
        {
          "text": "Sim, transforma em shared_ptr"
        },
        {
          "text": "Sim se for const"
        },
        {
          "text": "Não, copia o endereço",
          "correct": true,
          "why": "Endereço e propriedade são conceitos diferentes."
        }
      ],
      "explanation": "Endereço e propriedade são conceitos diferentes."
    },
    {
      "id": "m-choice-3",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "cpp-lambdas-callables-c3"
      ],
      "prompt": "Qual design para callback síncrono genérico?",
      "options": [
        {
          "text": "Usar variável global"
        },
        {
          "text": "Receber callable por template quando adequado",
          "correct": true,
          "why": "O tipo concreto pode ser usado diretamente."
        },
        {
          "text": "Criar thread sempre"
        }
      ],
      "explanation": "O tipo concreto pode ser usado diretamente."
    },
    {
      "id": "m-predict",
      "kind": "predict",
      "skill": "trace",
      "concepts": [
        "cpp-lambdas-callables-c1"
      ],
      "prompt": "x=2; auto f=[x]{return x;}; x=9; f() retorna quanto?",
      "accept": [
        "2"
      ],
      "explanation": "A captura por valor conserva 2.",
      "placeholder": "resposta"
    },
    {
      "id": "m-multi",
      "kind": "multi",
      "skill": "review",
      "concepts": [
        "cpp-lambdas-callables-c2"
      ],
      "prompt": "Selecione as afirmações corretas: Lambdas e callables.",
      "options": [
        {
          "text": "O alvo precisa estar vivo na chamada",
          "correct": true,
          "why": "A validade depende do lifetime do alvo."
        },
        {
          "text": "O alvo vive enquanto closure vive"
        },
        {
          "text": "Capturar uma referência não prolonga automaticamente o lifetime do alvo.",
          "correct": true,
          "why": "Capturar uma referência não prolonga automaticamente o lifetime do alvo. Esse contrato está explicado no modelo mental."
        },
        {
          "text": "A captura cria uma cópia"
        }
      ],
      "explanation": "A validade depende do lifetime do alvo. Capturar uma referência não prolonga automaticamente o lifetime do alvo."
    },
    {
      "id": "m-order",
      "kind": "order",
      "skill": "trace",
      "concepts": [
        "cpp-lambdas-callables-c3"
      ],
      "prompt": "Organize a sequência de trabalho para Lambdas e callables conforme o procedimento praticado.",
      "items": [
        "Definir quando o callback executa",
        "Identificar dados que precisa acessar",
        "Escolher captura e propriedade",
        "Testar após mudanças de estado e fim de escopo aplicável"
      ],
      "explanation": "A sequência começa por definir quando o callback executa e termina por testar após mudanças de estado e fim de escopo aplicável."
    },
    {
      "id": "m-debug",
      "kind": "lines",
      "skill": "debug",
      "concepts": [
        "cpp-lambdas-callables-c2"
      ],
      "prompt": "O callback é retornado para ser executado depois. Marque a linha que produz captura pendente.",
      "code": {
        "context": "cpp-standard",
        "title": "Revisão independente — trecho, não programa completo",
        "code": "auto makeFilter() {\n    int threshold = 10;\n    return [&threshold](int hp) { return hp < threshold; };\n}"
      },
      "correctLines": [
        3
      ],
      "explanation": "threshold termina o lifetime na saída de makeFilter. Capture por valor [threshold] se precisa do snapshot; não execute a versão com captura pendente."
    },
    {
      "id": "m-open",
      "kind": "open",
      "skill": "investigate",
      "concepts": [
        "cpp-lambdas-callables-c3"
      ],
      "prompt": "Projete filtros de alvo para uma busca síncrona e um evento executado depois do fim da função.",
      "rubric": [
        "Distingue captura por valor e referência",
        "Justifica lifetime de cada callback",
        "Propõe testes de alteração e destruição"
      ],
      "modelAnswer": "Para o filtro síncrono posso referenciar dados garantidamente vivos. Para o callback armazenado copio parâmetros pequenos e uso um mecanismo de validade/propriedade para objetos, evitando capturas de locais. Testo mudança do limite e desaparecimento do alvo.",
      "explanation": "Para o filtro síncrono posso referenciar dados garantidamente vivos. Para o callback armazenado copio parâmetros pequenos e uso um mecanismo de validade/propriedade para objetos, evitando capturas de locais. Testo mudança do limite e desaparecimento do alvo."
    }
  ],
  "summary": [
    "Explicar lambda como objeto chamável com estado.",
    "Escolher valor ou referência e garantir lifetime.",
    "Comparar template, ponteiro de função e std::function.",
    "std::function pode estar vazio.",
    "Endereço e propriedade são conceitos diferentes."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "Explique Callable.",
      "back": "Objeto ou função que pode ser invocado com argumentos.",
      "concepts": [
        "cpp-lambdas-callables-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "Explique Closure.",
      "back": "Objeto produzido pela expressão lambda, contendo estado capturado quando necessário.",
      "concepts": [
        "cpp-lambdas-callables-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "Explique Capture.",
      "back": "Regra que determina como a lambda acessa entidades do escopo externo.",
      "concepts": [
        "cpp-lambdas-callables-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "Explique Capture by reference.",
      "back": "Captura que referencia entidade externa sem prolongar automaticamente seu lifetime.",
      "concepts": [
        "cpp-lambdas-callables-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "Explique Mutable lambda.",
      "back": "Lambda que permite modificar suas cópias capturadas no operador de chamada.",
      "concepts": [
        "cpp-lambdas-callables-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "Explique Generic lambda.",
      "back": "Lambda com parâmetro auto que possui operador de chamada parametrizado.",
      "concepts": [
        "cpp-lambdas-callables-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "Explique Type erasure.",
      "back": "Ocultação do tipo concreto atrás de uma interface uniforme.",
      "concepts": [
        "cpp-lambdas-callables-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "Explique Function pointer.",
      "back": "Valor que identifica função com assinatura compatível.",
      "concepts": [
        "cpp-lambdas-callables-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cpp-lambdas-callables-term-1",
      "term": "Callable",
      "definition": "Objeto ou função que pode ser invocado com argumentos.",
      "usage": "Pass a callable to the algorithm."
    },
    {
      "id": "cpp-lambdas-callables-term-2",
      "term": "Closure",
      "definition": "Objeto produzido pela expressão lambda, contendo estado capturado quando necessário.",
      "usage": "The closure stores a copy of the damage bonus."
    },
    {
      "id": "cpp-lambdas-callables-term-3",
      "term": "Capture",
      "definition": "Regra que determina como a lambda acessa entidades do escopo externo.",
      "usage": "Capture the threshold by value."
    },
    {
      "id": "cpp-lambdas-callables-term-4",
      "term": "Capture by reference",
      "definition": "Captura que referencia entidade externa sem prolongar automaticamente seu lifetime.",
      "usage": "A reference capture must not outlive its target."
    },
    {
      "id": "cpp-lambdas-callables-term-5",
      "term": "Mutable lambda",
      "definition": "Lambda que permite modificar suas cópias capturadas no operador de chamada.",
      "usage": "The mutable lambda updates its internal count."
    },
    {
      "id": "cpp-lambdas-callables-term-6",
      "term": "Generic lambda",
      "definition": "Lambda com parâmetro auto que possui operador de chamada parametrizado.",
      "usage": "A generic lambda accepts several numeric types."
    },
    {
      "id": "cpp-lambdas-callables-term-7",
      "term": "Type erasure",
      "definition": "Ocultação do tipo concreto atrás de uma interface uniforme.",
      "usage": "Type erasure enables storing different callable types."
    },
    {
      "id": "cpp-lambdas-callables-term-8",
      "term": "Function pointer",
      "definition": "Valor que identifica função com assinatura compatível.",
      "usage": "A captureless lambda can convert to a function pointer."
    }
  ],
  "references": [
    {
      "title": "Lambda expressions",
      "url": "https://en.cppreference.com/w/cpp/language/lambda",
      "source": "cppreference"
    },
    {
      "title": "std::function",
      "url": "https://en.cppreference.com/w/cpp/utility/functional/function",
      "source": "cppreference"
    },
    {
      "title": "Placeholder types",
      "url": "https://en.cppreference.com/w/cpp/language/auto",
      "source": "cppreference"
    },
    {
      "title": "C++20 — lambda expressions",
      "url": "https://timsong-cpp.github.io/cppwp/n4861/expr.prim.lambda",
      "source": "ISO C++"
    },
    {
      "title": "C++ Core Guidelines",
      "url": "https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines",
      "source": "Core Guidelines"
    },
    {
      "title": "Epic C++ Coding Standard",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/epic-cplusplus-coding-standard-for-unreal-engine?application_version=5.8",
      "source": "Epic"
    }
  ]
};
