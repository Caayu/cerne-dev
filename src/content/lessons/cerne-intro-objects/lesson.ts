import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cerne-intro-objects",
  "areaId": "cpp-foundations",
  "title": "Structs, classes e objetos: leitura inicial",
  "subtitle": "Ler membros, acesso, instâncias e métodos antes do aprofundamento em classes. Exemplos pequenos, rastreamento guiado e prática verificável.",
  "tier": "fundamental",
  "layers": [
    "fundamentos",
    "cpp-padrao",
    "unreal"
  ],
  "duration": 45,
  "objectives": [
    "Distinguir a descrição de um tipo de cada objeto concreto.",
    "Ler campos, ponto, public e private sem herança.",
    "Ler chamadas de funções-membro e alterações em cada objeto.",
    "Explicar a aplicação e seus limites na Unreal Engine."
  ],
  "prerequisites": [
    {
      "lessonId": "cerne-intro-scope",
      "text": "Ter praticado a aula anterior ou pré-requisito indicado na trilha."
    }
  ],
  "concepts": [
    "cerne-intro-objects-c1",
    "cerne-intro-objects-c2",
    "cerne-intro-objects-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "O problema de engenharia",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Dois inimigos têm vida diferente. Usar variáveis soltas hp1, hp2 e damage1 dificulta manter dados relacionados juntos. Um tipo definido pelo programador descreve um conjunto de dados e operações; cada inimigo pode ter seu próprio objeto."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Objetivo",
          "text": "Ler membros, acesso, instâncias e métodos antes do aprofundamento em classes."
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
          "text": "struct Stats { int hp{100}; int armor{5}; }; define um tipo. Stats hero; cria um objeto do tipo. hero.hp acessa o membro hp desse objeto. Outro Stats possui seus próprios membros não estáticos. A chave fecha a definição do tipo e o ponto e vírgula termina a declaração."
        },
        {
          "type": "table",
          "head": [
            "Termo (inglês)",
            "Significado nesta aula"
          ],
          "rows": [
            [
              "User-defined type",
              "Tipo cuja descrição foi criada pelo programador, como Stats."
            ],
            [
              "Instance",
              "Objeto concreto de um tipo, com seu próprio estado."
            ],
            [
              "Data member",
              "Campo de dados pertencente à descrição de um tipo."
            ],
            [
              "Member access",
              "Uso de . para acessar um membro de um objeto."
            ],
            [
              "Struct",
              "Forma de definir um tipo de classe com acesso padrão público."
            ],
            [
              "Class",
              "Forma de definir um tipo de classe com acesso padrão privado."
            ],
            [
              "Access control",
              "Regras que restringem quais partes do código podem usar membros."
            ],
            [
              "Member function",
              "Função associada ao tipo e, neste exemplo, a um objeto."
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
          "text": "class e struct em C++ podem ter dados e funções-membro; a diferença inicial de acesso padrão é public em struct e private em class. public permite acesso a partir de código externo; private restringe o acesso aos membros e amigos autorizados. Um método é uma função-membro chamada em um objeto, por exemplo hero.hit(10)."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Rastreamento de estados do caso apresentado em Structs, classes e objetos: leitura inicial.",
          "simplified": "Diagrama de estados selecionados para estudo; não representa todo o código de máquina nem a execução interna de um compilador.",
          "wide": true
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Dois objetos",
          "code": "#include <iostream>\n\nstruct Stats { int hp{100}; };\n\nint main() {\n    Stats hero;\n    Stats enemy;\n    hero.hp = 80;\n    std::cout << hero.hp << \" \" << enemy.hp << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 9,
              "text": "Membros não estáticos pertencem a cada objeto."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada do exemplo",
          "code": "80 100"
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
          "labId": "cerne-intro-objects-trace"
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
          "text": "Um método pode preservar uma regra do objeto, como impedir vida negativa. Não confunda instância com definição de tipo. Construtores, destrutores, const, herança, virtual e layout serão estudados mais adiante. Aqui usamos inicializadores de membros e objetos locais simples, sem gerenciamento manual de memória."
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
          "title": "Acesso público",
          "code": "#include <iostream>\n\nstruct Stats { int armor{5}; };\n\nint main() {\n    Stats hero;\n    hero.armor = 9;\n    std::cout << hero.armor << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 8,
              "text": "struct tem acesso público por padrão."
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
          "title": "Método protege estado",
          "code": "#include <iostream>\n\nclass Health { int hp{100}; public: void hit(int amount) { hp -= amount; if(hp < 0) { hp=0; } } int read() { return hp; } };\n\nint main() {\n    Health hero;\n    hero.hit(120);\n    std::cout << hero.read() << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 8,
              "text": "O chamador não escreve diretamente no estado privado."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "0"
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
          "text": "Crie uma estrutura Blueprint com Health e Armor e duas variáveis desse tipo. Use Make/Break para observar os campos. Uma struct de C++ comum não se torna automaticamente um tipo refletido da Unreal; macros de reflexão serão explicadas em outro momento."
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "Objeto errado",
      "symptom": "Inimigo muda em vez do herói.",
      "cause": "Nome antes do ponto incorreto.",
      "fix": "Selecione o objeto correto."
    },
    {
      "title": "Acesso recusado",
      "symptom": "Compilador aponta private.",
      "cause": "Acesso externo a membro privado.",
      "fix": "Use método público."
    },
    {
      "title": "Definição incompleta",
      "symptom": "Erro após fechar struct.",
      "cause": "Falta ponto e vírgula.",
      "fix": "Termine a declaração com ;."
    },
    {
      "title": "Estado inválido",
      "symptom": "Vida negativa.",
      "cause": "Método não preserva regra.",
      "fix": "Valide entradas e limite estado."
    }
  ],
  "comprehension": [
    {
      "id": "q1",
      "concepts": [
        "cerne-intro-objects-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "O que Stats representa em struct Stats {...};?",
      "explanation": "A definição descreve o tipo.",
      "options": [
        {
          "text": "Um tipo",
          "correct": true,
          "why": "A definição descreve o tipo."
        },
        {
          "text": "Um objeto existente",
          "why": "Esta alternativa não corresponde à regra demonstrada. A definição descreve o tipo."
        },
        {
          "text": "Um endereço",
          "why": "Esta alternativa não corresponde à regra demonstrada. A definição descreve o tipo."
        }
      ]
    },
    {
      "id": "q2",
      "concepts": [
        "cerne-intro-objects-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "O que Stats hero; cria neste exemplo?",
      "explanation": "hero é uma instância local.",
      "options": [
        {
          "text": "Um namespace",
          "why": "Esta alternativa não corresponde à regra demonstrada. hero é uma instância local."
        },
        {
          "text": "Um header",
          "why": "Esta alternativa não corresponde à regra demonstrada. hero é uma instância local."
        },
        {
          "text": "Um objeto",
          "correct": true,
          "why": "hero é uma instância local."
        }
      ]
    },
    {
      "id": "q3",
      "concepts": [
        "cerne-intro-objects-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Qual operador acessa um membro de um objeto?",
      "explanation": "O ponto seleciona membro no objeto.",
      "options": [
        {
          "text": "%",
          "why": "Esta alternativa não corresponde à regra demonstrada. O ponto seleciona membro no objeto."
        },
        {
          "text": ".",
          "correct": true,
          "why": "O ponto seleciona membro no objeto."
        },
        {
          "text": "::",
          "why": "Esta alternativa não corresponde à regra demonstrada. O ponto seleciona membro no objeto."
        }
      ]
    },
    {
      "id": "q4",
      "concepts": [
        "cerne-intro-objects-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Qual acesso padrão de struct?",
      "explanation": "struct usa acesso público por padrão.",
      "options": [
        {
          "text": "public",
          "correct": true,
          "why": "struct usa acesso público por padrão."
        },
        {
          "text": "private",
          "why": "Esta alternativa não corresponde à regra demonstrada. struct usa acesso público por padrão."
        },
        {
          "text": "protected",
          "why": "Esta alternativa não corresponde à regra demonstrada. struct usa acesso público por padrão."
        }
      ]
    },
    {
      "id": "q5",
      "concepts": [
        "cerne-intro-objects-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "Qual acesso padrão de class?",
      "explanation": "class usa acesso privado por padrão.",
      "options": [
        {
          "text": "public",
          "why": "Esta alternativa não corresponde à regra demonstrada. class usa acesso privado por padrão."
        },
        {
          "text": "Nenhum",
          "why": "Esta alternativa não corresponde à regra demonstrada. class usa acesso privado por padrão."
        },
        {
          "text": "private",
          "correct": true,
          "why": "class usa acesso privado por padrão."
        }
      ]
    },
    {
      "id": "q6",
      "concepts": [
        "cerne-intro-objects-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Por que usar um método hit?",
      "explanation": "O método pode aplicar a regra em um único lugar.",
      "options": [
        {
          "text": "Eliminar tipos",
          "why": "Esta alternativa não corresponde à regra demonstrada. O método pode aplicar a regra em um único lugar."
        },
        {
          "text": "Concentrar a regra de alteração de vida",
          "correct": true,
          "why": "O método pode aplicar a regra em um único lugar."
        },
        {
          "text": "Obrigar todos os objetos a compartilhar hp",
          "why": "Esta alternativa não corresponde à regra demonstrada. O método pode aplicar a regra em um único lugar."
        }
      ]
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Dois personagens",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cerne-intro-objects-c1",
        "cerne-intro-objects-c3"
      ],
      "prompt": "Ajuste apenas hero.hp para 70; imprima 70 100.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '70 100\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nstruct Stats { int hp{100}; };\n\nint main() {\n    Stats hero; Stats enemy;\n    // Há dois objetos do mesmo tipo, cada um com seu próprio hp. Confira qual\n    // deles o enunciado manda alterar.\n    enemy.hp = 70;\n    std::cout << hero.hp << \" \" << enemy.hp << \"\\n\";\n    return 0;\n}",
      "expectedStdout": "70 100\n",
      "hints": [
        "Qual objeto deve receber a atribuição?",
        "Use hero.hp = 70."
      ],
      "solution": {
        "code": "#include <iostream>\n\n// Descrição do tipo: todo Stats nasce com o seu campo hp valendo 100.\nstruct Stats { int hp{100}; };\n\nint main() {\n    // Duas instâncias independentes, cada uma com memória própria para hp.\n    Stats hero; Stats enemy;\n    // O ponto escolhe o campo de um objeto específico. Só hero muda.\n    hero.hp = 70;\n    // Exibir os dois demonstra que o inimigo não foi afetado.\n    std::cout << hero.hp << \" \" << enemy.hp << \"\\n\";\n    return 0;\n}",
        "explanation": "Cada objeto contém seu próprio membro não estático. Selecionar o objeto correto antes do ponto permite atualizar a vida sem alterar o outro personagem."
      }
    },
    {
      "id": "ex-2",
      "title": "Limitar vida",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cerne-intro-objects-c2",
        "cerne-intro-objects-c3"
      ],
      "prompt": "Implemente a regra de não permitir vida abaixo de zero, imprimindo 0 após dano 120.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '0\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\n// O membro hp é privado: só funções da classe conseguem alterá-lo. É dentro\n// de hit que a regra do limite precisa ser garantida.\nclass Health { int hp{100}; public: void hit(int amount) {\n    hp -= amount;\n    // Depois do desconto, verifique se a vida passou do limite inferior e,\n    // nesse caso, corrija-a.\n\n} int read() { return hp; } };\n\nint main() {\n    Health hero; hero.hit(120);\n    std::cout << hero.read() << \"\\n\";\n    return 0;\n}",
      "expectedStdout": "0\n",
      "hints": [
        "O método pode modificar hp.",
        "Depois de subtrair, se hp < 0 atribua 0."
      ],
      "solution": {
        "code": "#include <iostream>\n\n// hp vem antes de public:, então é privado (padrão de class). hit é a porta de\n// entrada: desconta o dano e, na mesma operação, repõe o limite zero. Assim\n// quem usa o objeto nunca observa vida negativa. read apenas consulta.\nclass Health { int hp{100}; public: void hit(int amount) { hp -= amount; if(hp<0) { hp=0; } } int read() { return hp; } };\n\nint main() {\n    // Cria o objeto e pede que ele mesmo aplique o dano.\n    Health hero; hero.hit(120);\n    // Lê o valor pela função pública, sem acesso direto ao campo.\n    std::cout << hero.read() << \"\\n\";\n    return 0;\n}",
        "explanation": "A classe concentra o controle do estado. A condição impede que o resultado negativo se torne um estado observável para os valores pequenos usados neste exercício."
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
      "goal": "Ler membros, acesso, instâncias e métodos antes do aprofundamento em classes.",
      "steps": [
        "Crie Blueprint Struct com Health e Armor.",
        "Crie duas variáveis dessa struct com valores diferentes.",
        "Use Break para imprimir os campos e confirme que mudar uma não altera a outra."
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
      "text": "Modele stamina e vida com dois tipos; escreva uma interface pública mínima e demonstre três testes de fronteira.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice",
      "concepts": [
        "cerne-intro-objects-c1"
      ],
      "skill": "design",
      "kind": "choice",
      "prompt": "Qual organização protege uma regra de vida não negativa?",
      "explanation": "A interface centraliza atualizações válidas.",
      "options": [
        {
          "text": "Campo público alterado em todo lugar",
          "why": "Esta alternativa não corresponde à regra demonstrada. A interface centraliza atualizações válidas."
        },
        {
          "text": "Um global para todos os inimigos",
          "why": "Esta alternativa não corresponde à regra demonstrada. A interface centraliza atualizações válidas."
        },
        {
          "text": "Estado privado e método público que valida",
          "correct": true,
          "why": "A interface centraliza atualizações válidas."
        }
      ]
    },
    {
      "id": "m-predict-1",
      "concepts": [
        "cerne-intro-objects-c1"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Dois objetos com hp=50; altera só o primeiro para 10. Qual hp do segundo?",
      "explanation": "O resultado esperado é 50. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "50"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-2",
      "concepts": [
        "cerne-intro-objects-c2"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "hp inicial 100; método subtrai 30. Qual resultado?",
      "explanation": "O resultado esperado é 70. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "70"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-3",
      "concepts": [
        "cerne-intro-objects-c3"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Método limita hp a zero depois de dano 150 em hp=100. Qual resultado?",
      "explanation": "O resultado esperado é 0. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "0"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-order",
      "concepts": [
        "cerne-intro-objects-c2"
      ],
      "skill": "explain",
      "kind": "order",
      "prompt": "Organize os passos para aplicar o mecanismo de Structs, classes e objetos: leitura inicial no caso estudado.",
      "explanation": "A sequência respeita as dependências entre as operações: Definir o tipo e seus membros → Criar um objeto concreto → Chamar um método ou acessar membro permitido → Observar o estado do objeto.",
      "items": [
        "Definir o tipo e seus membros",
        "Criar um objeto concreto",
        "Chamar um método ou acessar membro permitido",
        "Observar o estado do objeto"
      ]
    },
    {
      "id": "m-lines",
      "concepts": [
        "cerne-intro-objects-c3"
      ],
      "skill": "debug",
      "kind": "lines",
      "prompt": "O herói deveria receber 80 pontos de vida; o inimigo deve permanecer inalterado. Marque a linha que precisa ser corrigida.",
      "explanation": "A linha indicada é responsável pelo problema. A regra pede alterar hero, não enemy.",
      "code": {
        "context": "cpp-standard",
        "title": "Trecho para revisão (não execute se inválido)",
        "code": "struct Stats { int hp{100}; };\nStats hero; Stats enemy;\nenemy.hp = 80;"
      },
      "correctLines": [
        3
      ]
    },
    {
      "id": "m-multi",
      "concepts": [
        "cerne-intro-objects-c1"
      ],
      "skill": "review",
      "kind": "multi",
      "prompt": "Selecione todas as afirmações tecnicamente corretas sobre Structs, classes e objetos: leitura inicial.",
      "explanation": "Corretas: Struct e class podem definir métodos. Membros não estáticos de objetos distintos têm estado próprio. As demais não são garantidas pela linguagem ou pelo modelo.",
      "options": [
        {
          "text": "Struct e class podem definir métodos.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "Toda struct é automaticamente refletida pela Unreal.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        },
        {
          "text": "Membros não estáticos de objetos distintos têm estado próprio.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "private permite acesso irrestrito de qualquer função.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        }
      ]
    },
    {
      "id": "m-open",
      "concepts": [
        "cerne-intro-objects-c3"
      ],
      "skill": "investigate",
      "kind": "open",
      "prompt": "Projete um tipo de stamina que não aceite valores negativos. Defina estado, operações e testes.",
      "explanation": "Compare a solução com cada critério da rubrica; a intenção é defender a decisão, não memorizar uma frase.",
      "rubric": [
        "Estado privado.",
        "Método de consumo com limite.",
        "Testes de consumo parcial e acima do disponível."
      ],
      "modelAnswer": "Use class Stamina com valor privado inicial 100, método consume para valores válidos não negativos e método read. Teste consumo 30 e depois 100: resultados 70 e 0."
    }
  ],
  "summary": [
    "Distinguir a descrição de um tipo de cada objeto concreto.",
    "Ler campos, ponto, public e private sem herança.",
    "Ler chamadas de funções-membro e alterações em cada objeto.",
    "Membros não estáticos pertencem a cada objeto.",
    "struct tem acesso público por padrão.",
    "O chamador não escreve diretamente no estado privado."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "O que significa User-defined type neste contexto?",
      "back": "Tipo cuja descrição foi criada pelo programador, como Stats.",
      "concepts": [
        "cerne-intro-objects-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "O que significa Instance neste contexto?",
      "back": "Objeto concreto de um tipo, com seu próprio estado.",
      "concepts": [
        "cerne-intro-objects-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "O que significa Data member neste contexto?",
      "back": "Campo de dados pertencente à descrição de um tipo.",
      "concepts": [
        "cerne-intro-objects-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "O que significa Member access neste contexto?",
      "back": "Uso de . para acessar um membro de um objeto.",
      "concepts": [
        "cerne-intro-objects-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "O que significa Struct neste contexto?",
      "back": "Forma de definir um tipo de classe com acesso padrão público.",
      "concepts": [
        "cerne-intro-objects-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "O que significa Class neste contexto?",
      "back": "Forma de definir um tipo de classe com acesso padrão privado.",
      "concepts": [
        "cerne-intro-objects-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "O que significa Access control neste contexto?",
      "back": "Regras que restringem quais partes do código podem usar membros.",
      "concepts": [
        "cerne-intro-objects-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "O que significa Member function neste contexto?",
      "back": "Função associada ao tipo e, neste exemplo, a um objeto.",
      "concepts": [
        "cerne-intro-objects-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cerne-intro-objects-term-1",
      "term": "User-defined type",
      "definition": "Tipo cuja descrição foi criada pelo programador, como Stats.",
      "usage": "Define a user-defined type for attributes."
    },
    {
      "id": "cerne-intro-objects-term-2",
      "term": "Instance",
      "definition": "Objeto concreto de um tipo, com seu próprio estado.",
      "usage": "Each enemy has an instance of the stats."
    },
    {
      "id": "cerne-intro-objects-term-3",
      "term": "Data member",
      "definition": "Campo de dados pertencente à descrição de um tipo.",
      "usage": "Health is a data member."
    },
    {
      "id": "cerne-intro-objects-term-4",
      "term": "Member access",
      "definition": "Uso de . para acessar um membro de um objeto.",
      "usage": "Member access selects the health field."
    },
    {
      "id": "cerne-intro-objects-term-5",
      "term": "Struct",
      "definition": "Forma de definir um tipo de classe com acesso padrão público.",
      "usage": "Use a struct to group related values."
    },
    {
      "id": "cerne-intro-objects-term-6",
      "term": "Class",
      "definition": "Forma de definir um tipo de classe com acesso padrão privado.",
      "usage": "The class exposes a small interface."
    },
    {
      "id": "cerne-intro-objects-term-7",
      "term": "Access control",
      "definition": "Regras que restringem quais partes do código podem usar membros.",
      "usage": "Access control protects the internal state."
    },
    {
      "id": "cerne-intro-objects-term-8",
      "term": "Member function",
      "definition": "Função associada ao tipo e, neste exemplo, a um objeto.",
      "usage": "Call the member function on the hero."
    }
  ],
  "references": [
    {
      "title": "Classes",
      "url": "https://en.cppreference.com/w/cpp/language/classes",
      "source": "cppreference"
    },
    {
      "title": "Class declaration",
      "url": "https://en.cppreference.com/w/cpp/language/class",
      "source": "cppreference"
    },
    {
      "title": "Access specifiers",
      "url": "https://en.cppreference.com/w/cpp/language/access",
      "source": "cppreference"
    },
    {
      "title": "Member functions",
      "url": "https://en.cppreference.com/w/cpp/language/member_functions",
      "source": "cppreference"
    },
    {
      "title": "Blueprint Struct Variables",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/blueprint-struct-variables-in-unreal-engine?application_version=5.8",
      "source": "Epic"
    }
  ]
};
