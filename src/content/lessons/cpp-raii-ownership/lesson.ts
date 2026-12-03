import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cpp-raii-ownership",
  "areaId": "cpp-foundations",
  "title": "RAII e ownership",
  "subtitle": "Associar a duração de um recurso à vida de um objeto que o possui. Exemplos pequenos, rastreamento guiado e prática verificável.",
  "tier": "intermediario",
  "layers": [
    "fundamentos",
    "cpp-padrao",
    "tradeoffs",
    "qualidade"
  ],
  "duration": 75,
  "objectives": [
    "Distinguir quem possui um recurso de quem apenas o acessa.",
    "Associar aquisição e liberação ao ciclo de vida do objeto.",
    "Prever liberação em saída de escopo e retornos antecipados.",
    "Explicar a aplicação e seus limites na Unreal Engine."
  ],
  "prerequisites": [
    {
      "lessonId": "cpp-classes-objects",
      "text": "Ter praticado a aula anterior ou pré-requisito indicado na trilha."
    }
  ],
  "concepts": [
    "cpp-raii-ownership-c1",
    "cpp-raii-ownership-c2",
    "cpp-raii-ownership-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "O problema de engenharia",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Imagine uma função de carregamento que adquire um recurso e retorna cedo quando detecta um erro. Se a liberação depender de lembrar de chamar uma função em cada saída, um caminho novo pode vazar o recurso. RAII desloca essa responsabilidade para o ciclo de vida de um objeto."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Objetivo",
          "text": "Associar a duração de um recurso à vida de um objeto que o possui."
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
          "text": "Resource Acquisition Is Initialization (RAII) associa um recurso a um objeto responsável. O objeto é construído em estado válido ou a construção falha; ao terminar sua vida normalmente, o destrutor libera o recurso. O recurso pode ser memória, arquivo, lock ou outro objeto do sistema. Ownership significa responsabilidade pela liberação, não apenas ter um endereço."
        },
        {
          "type": "table",
          "head": [
            "Termo (inglês)",
            "Significado nesta aula"
          ],
          "rows": [
            [
              "Resource",
              "Algo que exige responsabilidade pela aquisição e liberação, como memória ou arquivo."
            ],
            [
              "Ownership",
              "Responsabilidade pela duração e liberação de um recurso."
            ],
            [
              "RAII",
              "Técnica que vincula recurso à vida de um objeto responsável."
            ],
            [
              "Destructor",
              "Função especial chamada ao destruir um objeto conforme suas regras de lifetime."
            ],
            [
              "Scope exit",
              "Saída de um bloco, que destrói os objetos automáticos aplicáveis."
            ],
            [
              "Reverse destruction order",
              "Objetos automáticos do escopo são destruídos em ordem inversa de construção concluída."
            ],
            [
              "Rule of zero",
              "Preferência por compor tipos gerenciadores sem escrever operações especiais manualmente."
            ],
            [
              "Observer",
              "Acesso sem responsabilidade pela liberação do recurso observado."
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
          "text": "Objetos automáticos construídos no mesmo escopo são destruídos na ordem inversa de conclusão de construção quando o escopo termina normalmente, inclusive por return. Um destrutor é uma função-membro especial ~Nome(). Um tipo que possui um recurso exclusivo não deve ser copiado sem definir corretamente a semântica. Tipos da biblioteca padrão podem cuidar da propriedade em nosso lugar. Na forma Guard(int n):id(n){...}, o trecho após os dois-pontos é uma lista de inicialização de membro: id recebe n antes do corpo. Guard a{1} chama esse construtor. Os exemplos são instrumentações de eventos, não proprietários de um recurso real."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Rastreamento de estados do caso apresentado em RAII e ownership.",
          "simplified": "Diagrama de estados selecionados para estudo; não representa todo o código de máquina nem a execução interna de um compilador.",
          "wide": true
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Vida de um guard",
          "code": "#include <iostream>\n\nstruct Scope { Scope(){std::cout << \"Acquire\\n\";} ~Scope(){std::cout << \"Release\\n\";} };\n\nint main() {\n    { Scope guard; std::cout << \"Work\\n\"; }\n    std::cout << \"After\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 7,
              "text": "A saída do escopo aciona o destrutor."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada do exemplo",
          "code": "Acquire\nWork\nRelease\nAfter"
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
          "labId": "cpp-raii-ownership-trace"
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
          "text": "A regra de zero recomenda compor tipos que já gerenciam seus recursos, em vez de escrever destrutores e cópias manuais sem necessidade. O exemplo de Scope abaixo apenas registra construção e destruição: não possui recurso real. RAII não implica que destructors executarão em toda forma de encerramento abrupto, como abort. Não faça destrutores dependerem de exceções para fluxo normal."
        }
      ]
    },
    {
      "id": "resource-contract",
      "title": "De logs a um recurso administrado",
      "kind": "deep",
      "blocks": [
        {
          "type": "p",
          "text": "Os exemplos iniciais imprimem eventos, mas isso não demonstra liberação real. Um recurso pode ser um lock, arquivo, buffer ou slot escasso. O owner é o objeto que tem a obrigação de liberá-lo. Um std::vector é exemplo de owner de armazenamento gerenciado: quando termina seu lifetime, seu armazenamento é administrado pela própria implementação. Em produção, prefira tipos de biblioteca que já possuem contrato correto."
        },
        {
          "type": "p",
          "text": "Para estudar sem filesystem nem alocação manual, modele um slot de recurso com bool e um guard que recebe referência ao estado. O construtor muda false para true sob pré-condição de slot livre; o destrutor restaura false. Delete a cópia e a atribuição: duas cópias de um guard exclusivo liberariam a mesma posse. `Guard(const Guard&) = delete;` declara operação proibida. O objeto só é construído quando recurso está disponível. O bool é simulação da posse, não lock thread-safe."
        },
        {
          "type": "p",
          "text": "Com return antecipado, a regra do escopo não depende de lembrar de chamar release. O recurso real ainda exige política de falha de aquisição, lifetime do pool e tratamento de erros. Em caso de encerramento abrupto, não prometa que destrutores serão executados."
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
          "title": "Ordem de liberação",
          "code": "#include <iostream>\n\nstruct Guard { int id; Guard(int n):id(n){std::cout<<id<<\"\\n\";} ~Guard(){std::cout<<-id<<\"\\n\";} };\n\nint main() {\n    { Guard a{1}; Guard b{2}; }\n    return 0;\n}",
          "notes": [
            {
              "line": 3,
              "text": "A ordem inversa permite dependências de escopo."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "1\n2\n-2\n-1"
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Retorno antecipado",
          "code": "#include <iostream>\n\nstruct Scope { Scope(){std::cout << \"Acquire\\n\";} ~Scope(){std::cout << \"Release\\n\";} };\nvoid work(){Scope guard; return;}\n\nint main() {\n    work();\n    std::cout << \"After\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 8,
              "text": "return normal não pula destruição de objetos automáticos."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "Acquire\nRelease\nAfter"
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Guard que libera um slot",
          "code": "#include <iostream>\nstruct SlotGuard {\n    bool& used;\n    explicit SlotGuard(bool& slot):used(slot) {\n        used=true;\n    }\n    SlotGuard(const SlotGuard&)=delete;\n    SlotGuard& operator=(const SlotGuard&)=delete;\n    ~SlotGuard() {\n        used=false;\n    }\n};\nvoid work(bool& slot,bool cancel) {\n    SlotGuard guard(slot);\n    if(cancel)return;\n    std::cout<<\"work\\n\";\n}\nint main() {\n    bool slot=false;\n    work(slot,true);\n    std::cout<<slot<<\"\\n\";\n}\n"
        },
        {
          "type": "p",
          "text": "Saída 0: o slot fica livre mesmo após retorno antecipado. Contrato: slot estava livre, a referência permanece válida e não há concorrência."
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
          "text": "Na Unreal, nem todo objeto é gerenciado como C++ padrão. UObjects têm regras próprias de criação, referências e coleta; não use delete manual para eles. RAII é apropriado para recursos C++ comuns, como buffers de containers e guardas de escopo. Investigue a documentação antes de aplicar RAII a recursos específicos da engine."
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "Vazamento",
      "symptom": "Recurso não liberado em erro.",
      "cause": "Liberação manual faltando no ramo.",
      "fix": "Use tipo RAII."
    },
    {
      "title": "Liberação dupla",
      "symptom": "Dois objetos liberam mesmo recurso exclusivo.",
      "cause": "Cópia de owner sem semântica correta.",
      "fix": "Use ownership exclusivo ou tipo gerenciador."
    },
    {
      "title": "Ordem incorreta",
      "symptom": "Recurso dependente usa objeto já destruído.",
      "cause": "Ordem de construção não respeita dependências.",
      "fix": "Organize construção e destruição."
    },
    {
      "title": "UObject tratado como recurso comum",
      "symptom": "Lifetime da engine é violado.",
      "cause": "Misturou modelo de UObject com delete.",
      "fix": "Use regras de criação e referências da Unreal."
    }
  ],
  "comprehension": [
    {
      "id": "q1",
      "concepts": [
        "cpp-raii-ownership-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Qual objeto deve liberar recurso?",
      "explanation": "A responsabilidade deve ser inequívoca.",
      "options": [
        {
          "text": "Seu owner",
          "correct": true,
          "why": "A responsabilidade deve ser inequívoca."
        },
        {
          "text": "Todo observador",
          "why": "Esta alternativa não corresponde à regra demonstrada. A responsabilidade deve ser inequívoca."
        },
        {
          "text": "Qualquer função que lê",
          "why": "Esta alternativa não corresponde à regra demonstrada. A responsabilidade deve ser inequívoca."
        }
      ]
    },
    {
      "id": "q2",
      "concepts": [
        "cpp-raii-ownership-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Quando o destrutor de objeto automático executa na saída normal do bloco?",
      "explanation": "O ciclo de vida aciona a destruição.",
      "options": [
        {
          "text": "Só ao fechar o computador",
          "why": "Esta alternativa não corresponde à regra demonstrada. O ciclo de vida aciona a destruição."
        },
        {
          "text": "Somente se chamado manualmente",
          "why": "Esta alternativa não corresponde à regra demonstrada. O ciclo de vida aciona a destruição."
        },
        {
          "text": "Ao terminar sua vida",
          "correct": true,
          "why": "O ciclo de vida aciona a destruição."
        }
      ]
    },
    {
      "id": "q3",
      "concepts": [
        "cpp-raii-ownership-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Dois guards a e b construídos nessa ordem são destruídos como?",
      "explanation": "A destruição segue ordem inversa.",
      "options": [
        {
          "text": "Aleatoriamente",
          "why": "Esta alternativa não corresponde à regra demonstrada. A destruição segue ordem inversa."
        },
        {
          "text": "b e a",
          "correct": true,
          "why": "A destruição segue ordem inversa."
        },
        {
          "text": "a e b",
          "why": "Esta alternativa não corresponde à regra demonstrada. A destruição segue ordem inversa."
        }
      ]
    },
    {
      "id": "q4",
      "concepts": [
        "cpp-raii-ownership-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Um return normal evita a destruição de objeto automático vivo?",
      "explanation": "A saída de função destrói objetos locais aplicáveis.",
      "options": [
        {
          "text": "Não",
          "correct": true,
          "why": "A saída de função destrói objetos locais aplicáveis."
        },
        {
          "text": "Sim",
          "why": "Esta alternativa não corresponde à regra demonstrada. A saída de função destrói objetos locais aplicáveis."
        },
        {
          "text": "Só com int",
          "why": "Esta alternativa não corresponde à regra demonstrada. A saída de função destrói objetos locais aplicáveis."
        }
      ]
    },
    {
      "id": "q5",
      "concepts": [
        "cpp-raii-ownership-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Qual é a regra de zero?",
      "explanation": "Delegue a responsabilidade a componentes corretos.",
      "options": [
        {
          "text": "Nunca criar objetos",
          "why": "Esta alternativa não corresponde à regra demonstrada. Delegue a responsabilidade a componentes corretos."
        },
        {
          "text": "Destruir manualmente todos os recursos",
          "why": "Esta alternativa não corresponde à regra demonstrada. Delegue a responsabilidade a componentes corretos."
        },
        {
          "text": "Compor tipos gerenciadores e evitar operações especiais manuais quando possível",
          "correct": true,
          "why": "Delegue a responsabilidade a componentes corretos."
        }
      ]
    },
    {
      "id": "q6",
      "concepts": [
        "cpp-raii-ownership-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "RAII é garantia de liberação após qualquer encerramento abrupto?",
      "explanation": "Encerramentos abruptos podem não executar destrutores.",
      "options": [
        {
          "text": "Só no MSVC",
          "why": "Esta alternativa não corresponde à regra demonstrada. Encerramentos abruptos podem não executar destrutores."
        },
        {
          "text": "Não",
          "correct": true,
          "why": "Encerramentos abruptos podem não executar destrutores."
        },
        {
          "text": "Sim",
          "why": "Esta alternativa não corresponde à regra demonstrada. Encerramentos abruptos podem não executar destrutores."
        }
      ]
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Guard de escopo",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-raii-ownership-c1",
        "cpp-raii-ownership-c3"
      ],
      "prompt": "Registre Release no destrutor, após Work.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente 'Acquire\\nWork\\nRelease\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nstruct Scope { Scope(){std::cout<<\"Acquire\\n\";} ~Scope(){\n    // A aquisição já acontece na construção. Escreva a ação oposta no ponto que o\n    // C++ executa automaticamente quando o objeto deixa de existir.\n\n} };\n\nint main() {\n    { Scope g; std::cout<<\"Work\\n\"; }\n    return 0;\n}",
      "expectedStdout": "Acquire\nWork\nRelease\n",
      "hints": [
        "Use a sintaxe ~Scope().",
        "Imprima Release no destrutor."
      ],
      "solution": {
        "code": "#include <iostream>\n\n// RAII: o construtor adquire e o destrutor libera. A liberação fica presa ao\n// lifetime do objeto, sem chamada manual que possa ser esquecida.\nstruct Scope { Scope(){std::cout<<\"Acquire\\n\";} ~Scope(){std::cout<<\"Release\\n\";} };\n\nint main() {\n    // Work acontece enquanto g vive; ao fechar o bloco, o destrutor roda e imprime\n    // Release.\n    { Scope g; std::cout<<\"Work\\n\"; }\n    return 0;\n}",
        "explanation": "O destrutor é acionado ao terminar o bloco normal. Assim a ação de liberação fica associada ao ciclo de vida, sem precisar ser lembrada em cada saída."
      }
    },
    {
      "id": "ex-2",
      "title": "Ordem inversa",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cpp-raii-ownership-c2",
        "cpp-raii-ownership-c3"
      ],
      "prompt": "Construa primeiro guard 1 e depois 2 para obter sequência 1,2,-2,-1.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '1\\n2\\n-2\\n-1\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nstruct Guard { int id; Guard(int n):id(n){std::cout<<id<<\"\\n\";} ~Guard(){std::cout<<-id<<\"\\n\";} };\n\nint main() {\n    // Observe a sequência desejada. A ordem das declarações controla a construção e,\n    // por consequência, a destruição.\n    { Guard b{2}; Guard a{1}; }\n    return 0;\n}",
      "expectedStdout": "1\n2\n-2\n-1\n",
      "hints": [
        "A ordem de declaração importa.",
        "Construa a antes de b."
      ],
      "solution": {
        "code": "#include <iostream>\n\n// Imprime o id ao nascer e o id negativo ao morrer, tornando o lifetime visível.\nstruct Guard { int id; Guard(int n):id(n){std::cout<<id<<\"\\n\";} ~Guard(){std::cout<<-id<<\"\\n\";} };\n\nint main() {\n    // Objetos automáticos são construídos na ordem de declaração e destruídos na\n    // ordem inversa: 1, 2, -2, -1. Isso permite que o segundo dependa do primeiro.\n    { Guard a{1}; Guard b{2}; }\n    // Os dois guards já foram destruídos ao sair do bloco.\n    return 0;\n}",
        "explanation": "No bloco, os objetos automáticos são destruídos na ordem inversa da conclusão de construção. Isso explica por que o guard 2 é liberado antes do guard 1."
      }
    },
    {
      "id": "ex-guard-slot",
      "title": "Recurso exclusivo e retorno antecipado",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-raii-ownership-c1",
        "cpp-raii-ownership-c2",
        "cpp-raii-ownership-c3"
      ],
      "prompt": "Leia indicador de cancelamento (0/1). O guard possui um slot booleano inicialmente livre, libera em todas as saídas normais. Imprima WORK apenas se não cancelado, e depois o estado 0 do slot. O editor fornece entradas por stdin; use std::cin e imprima apenas o resultado exigido.",
      "requirements": [
        "Proíba cópia do guard.",
        "Libere no destrutor, não em cada return."
      ],
      "starter": "#include <iostream>\nstruct Guard {\n    bool& used;\n    explicit Guard(bool& s):used(s) {\n        used=true;\n    }\n    Guard(const Guard&)=delete;\n    Guard& operator=(const Guard&)=delete;\n    ~Guard() {\n        // O guard é dono do slot enquanto vive. Devolva-o aqui, no único ponto que\n        // atende tanto ao retorno antecipado quanto ao fim normal.\n\n    }\n};\nvoid work(bool& slot,bool cancel) {\n    Guard g(slot);\n    if(cancel)return;\n    std::cout<<\"WORK \";\n}\nint main() {\n    int cancel{};\n    if(!(std::cin>>cancel))return 1;\n    bool slot=false;\n    work(slot,cancel!=0);\n    std::cout<<slot<<\"\\n\";\n}\n",
      "expectedStdout": "WORK 0\n",
      "testCases": [
        {
          "label": "Sucesso",
          "stdin": "0\n",
          "expectedStdout": "WORK 0\n"
        },
        {
          "label": "Cancelado",
          "stdin": "1\n",
          "expectedStdout": "0\n"
        }
      ],
      "hints": [
        "Guarde bool& como membro.",
        "Destrutor deve restaurar false."
      ],
      "solution": {
        "code": "#include <iostream>\nstruct Guard {\n    bool& used;\n    // Guarda uma referência ao slot do chamador e marca a ocupação na construção.\n    explicit Guard(bool& s):used(s) {\n        used=true;\n    }\n    // Posse exclusiva: duas cópias liberariam o mesmo slot.\n    Guard(const Guard&)=delete;\n    // Também impede transferir posse por atribuição.\n    Guard& operator=(const Guard&)=delete;\n    ~Guard() {\n        // Liberação no destrutor: executada em qualquer saída normal do escopo.\n        used=false;\n    }\n};\nvoid work(bool& slot,bool cancel) {\n    // Adquire o recurso; o nome mantém o objeto vivo até o fim da função.\n    Guard g(slot);\n    // Retorno antecipado sem código de limpeza: o destrutor cuida disso.\n    if(cancel)return;\n    std::cout<<\"WORK \";\n}\nint main() {\n    int cancel{};\n    if(!(std::cin>>cancel))return 1;\n    bool slot=false;\n    work(slot,cancel!=0);\n    // Depois de work, o slot precisa estar livre (0).\n    std::cout<<slot<<\"\\n\";\n}\n",
        "explanation": "A liberação está encapsulada no destrutor e acontece em ambos os caminhos. O tipo não pode ser copiado; sua referência é válida enquanto work executa. O slot é um modelo simples de recurso, não uma implementação concorrente."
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
      "goal": "Associar a duração de um recurso à vida de um objeto que o possui.",
      "steps": [
        "Leia duas variáveis locais de um trecho de C++ comum em projeto Unreal.",
        "Identifique um tipo que gerencia seus recursos e um acesso que apenas observa.",
        "Em projeto descartável, execute um pequeno guard de log e registre a ordem de construção e destruição, sem alterar UObject."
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
      "text": "Implemente um guard de contador de recursos; teste dois escopos aninhados e retorno antecipado. Defenda quem possui o recurso.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice",
      "concepts": [
        "cpp-raii-ownership-c1"
      ],
      "skill": "design",
      "kind": "choice",
      "prompt": "Qual estratégia reduz vazamento ao adicionar retornos antecipados?",
      "explanation": "O guard tem responsabilidade de liberação ligada ao escopo.",
      "options": [
        {
          "text": "Duplicar release manual em todo ramo",
          "why": "Esta alternativa não corresponde à regra demonstrada. O guard tem responsabilidade de liberação ligada ao escopo."
        },
        {
          "text": "Manter recurso sem owner",
          "why": "Esta alternativa não corresponde à regra demonstrada. O guard tem responsabilidade de liberação ligada ao escopo."
        },
        {
          "text": "Guard RAII local",
          "correct": true,
          "why": "O guard tem responsabilidade de liberação ligada ao escopo."
        }
      ]
    },
    {
      "id": "m-predict-1",
      "concepts": [
        "cpp-raii-ownership-c1"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Guards 1 e 2 construídos em ordem. Qual id é destruído primeiro?",
      "explanation": "O resultado esperado é 2. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "2"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-2",
      "concepts": [
        "cpp-raii-ownership-c2"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Um guard imprime 1 ao construir e 0 ao destruir. Após sair do bloco, qual último valor?",
      "explanation": "O resultado esperado é 0. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "0"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-3",
      "concepts": [
        "cpp-raii-ownership-c3"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Quantos destrutores de guards locais construídos normalmente executam ao sair de bloco com três guards?",
      "explanation": "O resultado esperado é 3. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "3"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-order",
      "concepts": [
        "cpp-raii-ownership-c2"
      ],
      "skill": "explain",
      "kind": "order",
      "prompt": "Organize os passos para aplicar o mecanismo de RAII e ownership no caso estudado.",
      "explanation": "A sequência respeita as dependências entre as operações: Adquirir recurso e construir o owner → Usar recurso enquanto owner existe → Sair do escopo normalmente → Destrutor libera o recurso.",
      "items": [
        "Adquirir recurso e construir o owner",
        "Usar recurso enquanto owner existe",
        "Sair do escopo normalmente",
        "Destrutor libera o recurso"
      ]
    },
    {
      "id": "m-lines",
      "concepts": [
        "cpp-raii-ownership-c3"
      ],
      "skill": "debug",
      "kind": "lines",
      "prompt": "O modelo deveria imprimir Release ao fim do escopo, mas a mensagem não aparece. Marque a linha que precisa ser corrigida.",
      "explanation": "A linha indicada é responsável pelo problema. O destrutor não executa a ação de liberação modelada.",
      "code": {
        "context": "cpp-standard",
        "title": "Trecho para revisão (não execute se inválido)",
        "code": "struct Scope {\n  Scope(){std::cout<<\"Acquire\";}\n  ~Scope(){}\n};"
      },
      "correctLines": [
        3
      ]
    },
    {
      "id": "m-multi",
      "concepts": [
        "cpp-raii-ownership-c1"
      ],
      "skill": "review",
      "kind": "multi",
      "prompt": "Selecione todas as afirmações tecnicamente corretas sobre RAII e ownership.",
      "explanation": "Corretas: Um return normal executa destruição de locais aplicáveis. Um observador não é necessariamente owner. As demais não são garantidas pela linguagem ou pelo modelo.",
      "options": [
        {
          "text": "Um return normal executa destruição de locais aplicáveis.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "RAII exige delete manual em todo retorno.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        },
        {
          "text": "Um observador não é necessariamente owner.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "É seguro aplicar delete diretamente a qualquer UObject.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        }
      ]
    },
    {
      "id": "m-open",
      "concepts": [
        "cpp-raii-ownership-c3"
      ],
      "skill": "investigate",
      "kind": "open",
      "prompt": "Projete o gerenciamento de um arquivo temporário aberto por uma função que pode retornar cedo. Explique a posse.",
      "explanation": "Compare a solução com cada critério da rubrica; a intenção é defender a decisão, não memorizar uma frase.",
      "rubric": [
        "Um único owner responsável pelo fechamento.",
        "Destruição fecha recurso em saídas normais.",
        "Observadores não fecham recurso; testar retorno cedo e sucesso."
      ],
      "modelAnswer": "Use um tipo gerenciador apropriado, por exemplo um stream de arquivo da biblioteca padrão; mantenha o objeto no escopo da operação, teste sucesso e erro e não distribua a responsabilidade de fechamento entre observadores."
    }
  ],
  "summary": [
    "Distinguir quem possui um recurso de quem apenas o acessa.",
    "Associar aquisição e liberação ao ciclo de vida do objeto.",
    "Prever liberação em saída de escopo e retornos antecipados.",
    "A saída do escopo aciona o destrutor.",
    "A ordem inversa permite dependências de escopo.",
    "return normal não pula destruição de objetos automáticos."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "O que significa Resource neste contexto?",
      "back": "Algo que exige responsabilidade pela aquisição e liberação, como memória ou arquivo.",
      "concepts": [
        "cpp-raii-ownership-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "O que significa Ownership neste contexto?",
      "back": "Responsabilidade pela duração e liberação de um recurso.",
      "concepts": [
        "cpp-raii-ownership-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "O que significa RAII neste contexto?",
      "back": "Técnica que vincula recurso à vida de um objeto responsável.",
      "concepts": [
        "cpp-raii-ownership-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "O que significa Destructor neste contexto?",
      "back": "Função especial chamada ao destruir um objeto conforme suas regras de lifetime.",
      "concepts": [
        "cpp-raii-ownership-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "O que significa Scope exit neste contexto?",
      "back": "Saída de um bloco, que destrói os objetos automáticos aplicáveis.",
      "concepts": [
        "cpp-raii-ownership-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "O que significa Reverse destruction order neste contexto?",
      "back": "Objetos automáticos do escopo são destruídos em ordem inversa de construção concluída.",
      "concepts": [
        "cpp-raii-ownership-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "O que significa Rule of zero neste contexto?",
      "back": "Preferência por compor tipos gerenciadores sem escrever operações especiais manualmente.",
      "concepts": [
        "cpp-raii-ownership-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "O que significa Observer neste contexto?",
      "back": "Acesso sem responsabilidade pela liberação do recurso observado.",
      "concepts": [
        "cpp-raii-ownership-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cpp-raii-ownership-term-1",
      "term": "Resource",
      "definition": "Algo que exige responsabilidade pela aquisição e liberação, como memória ou arquivo.",
      "usage": "The resource must be released."
    },
    {
      "id": "cpp-raii-ownership-term-2",
      "term": "Ownership",
      "definition": "Responsabilidade pela duração e liberação de um recurso.",
      "usage": "Ownership belongs to the manager."
    },
    {
      "id": "cpp-raii-ownership-term-3",
      "term": "RAII",
      "definition": "Técnica que vincula recurso à vida de um objeto responsável.",
      "usage": "Use RAII to release resources automatically."
    },
    {
      "id": "cpp-raii-ownership-term-4",
      "term": "Destructor",
      "definition": "Função especial chamada ao destruir um objeto conforme suas regras de lifetime.",
      "usage": "The destructor releases the resource."
    },
    {
      "id": "cpp-raii-ownership-term-5",
      "term": "Scope exit",
      "definition": "Saída de um bloco, que destrói os objetos automáticos aplicáveis.",
      "usage": "Scope exit destroys local guards."
    },
    {
      "id": "cpp-raii-ownership-term-6",
      "term": "Reverse destruction order",
      "definition": "Objetos automáticos do escopo são destruídos em ordem inversa de construção concluída.",
      "usage": "The guards follow reverse destruction order."
    },
    {
      "id": "cpp-raii-ownership-term-7",
      "term": "Rule of zero",
      "definition": "Preferência por compor tipos gerenciadores sem escrever operações especiais manualmente.",
      "usage": "Follow the rule of zero when possible."
    },
    {
      "id": "cpp-raii-ownership-term-8",
      "term": "Observer",
      "definition": "Acesso sem responsabilidade pela liberação do recurso observado.",
      "usage": "The observer must not delete the resource."
    }
  ],
  "references": [
    {
      "title": "RAII",
      "url": "https://en.cppreference.com/w/cpp/language/raii",
      "source": "cppreference"
    },
    {
      "title": "Destructor",
      "url": "https://en.cppreference.com/w/cpp/language/destructor",
      "source": "cppreference"
    },
    {
      "title": "Storage duration",
      "url": "https://en.cppreference.com/w/cpp/language/storage_duration",
      "source": "cppreference"
    },
    {
      "title": "Rule of three/five/zero",
      "url": "https://en.cppreference.com/w/cpp/language/rule_of_three",
      "source": "cppreference"
    },
    {
      "title": "C++ Core Guidelines",
      "url": "https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines",
      "source": "Core Guidelines"
    },
    {
      "title": "Unreal Object Handling",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/unreal-object-handling-in-unreal-engine?application_version=5.8",
      "source": "Epic"
    }
  ]
};
