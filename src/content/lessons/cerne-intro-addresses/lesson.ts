import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cerne-intro-addresses",
  "areaId": "cpp-foundations",
  "title": "Endereços, ponteiros e referências: leitura inicial",
  "subtitle": "Entender &, *, -> e nullptr em exemplos seguros, sem alocação dinâmica. Exemplos pequenos, rastreamento guiado e prática verificável.",
  "tier": "fundamental",
  "layers": [
    "fundamentos",
    "cpp-padrao",
    "unreal"
  ],
  "duration": 45,
  "objectives": [
    "Ler &objeto e T* como endereço e tipo de ponteiro.",
    "Ler *p e p->member quando o alvo está válido.",
    "Distinguir parâmetro por valor, por referência e ponteiro possivelmente nulo.",
    "Explicar a aplicação e seus limites na Unreal Engine."
  ],
  "prerequisites": [
    {
      "lessonId": "cerne-intro-objects",
      "text": "Ter praticado a aula anterior ou pré-requisito indicado na trilha."
    }
  ],
  "concepts": [
    "cerne-intro-addresses-c1",
    "cerne-intro-addresses-c2",
    "cerne-intro-addresses-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "O problema de engenharia",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Uma função de combate precisa modificar a vida do personagem existente. A aula de funções mostrou que alterar um parâmetro int não altera o original. Há duas formas de representar acesso ao objeto existente: ponteiro e referência. Nesta aula não vamos criar objetos dinamicamente."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Objetivo",
          "text": "Entender &, *, -> e nullptr em exemplos seguros, sem alocação dinâmica."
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
          "text": "Um objeto possui identidade e armazenamento durante sua existência. &hp produz um ponteiro para hp; int* p = &hp declara uma variável que contém esse ponteiro. Leia *p em uma expressão como acesso ao objeto apontado. O * na declaração indica um tipo; na expressão, a operação é diferente. Não precisamos saber o endereço numérico."
        },
        {
          "type": "table",
          "head": [
            "Termo (inglês)",
            "Significado nesta aula"
          ],
          "rows": [
            [
              "Address",
              "Identificação da posição de armazenamento de um objeto, acessível por & no caso simples."
            ],
            [
              "Pointer",
              "Valor que pode representar um endereço de objeto ou ausência de alvo."
            ],
            [
              "Dereference",
              "Operação de acessar o objeto apontado por um ponteiro válido."
            ],
            [
              "Null pointer",
              "Ponteiro que não aponta para um objeto ou função."
            ],
            [
              "Reference",
              "Vínculo de outro nome a um objeto existente no exemplo T&."
            ],
            [
              "Alias",
              "Outro caminho para acessar o mesmo objeto."
            ],
            [
              "Arrow operator",
              "Acesso a membro por ponteiro, escrito -> no caso comum."
            ],
            [
              "Pointee",
              "Objeto ao qual um ponteiro válido se refere."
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
          "text": "Se p aponta para um objeto válido, *p = 80 modifica o alvo. Se p é nullptr, não há objeto apontado; não faça *p. T& ref = objeto vincula uma referência a um objeto existente. Alterar ref modifica o objeto. Uma referência não é uma cópia; não pode ser redirecionada por atribuição. Para struct Stats, p->hp é uma forma de escrever (*p).hp."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Rastreamento de estados do caso apresentado em Endereços, ponteiros e referências: leitura inicial.",
          "simplified": "Diagrama de estados selecionados para estudo; não representa todo o código de máquina nem a execução interna de um compilador.",
          "wide": true
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Ponteiro e alvo",
          "code": "#include <iostream>\n\nint main() {\n    int hp{100};\n    int* p = &hp;\n    *p = 60;\n    std::cout << hp << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 7,
              "text": "p não é a cópia do valor 100."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada do exemplo",
          "code": "60"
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
          "labId": "cerne-intro-addresses-trace"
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
          "text": "Não pense em ponteiros como números JavaScript nem em referências C++ como referências gerenciadas de JS. Uma referência ou ponteiro não prolonga automaticamente a vida de seu alvo. Nesta aula todos os alvos são locais, inicializados e usados enquanto existem. Lifetime, const em ponteiros, ownership e alocação serão ensinados depois. Não execute exemplos de acesso inválido."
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
          "title": "Referência",
          "code": "#include <iostream>\n\nint main() {\n    int hp{100};\n    int& ref = hp;\n    ref = 90;\n    std::cout << hp << \"\\n\";\n    return 0;\n}",
          "notes": [
            {
              "line": 7,
              "text": "ref não contém uma cópia independente."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "90"
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Ausência segura",
          "code": "#include <iostream>\n\nint main() {\n    int* p = nullptr;\n    if (p == nullptr) { std::cout << \"None\\n\"; }\n    return 0;\n}",
          "notes": [
            {
              "line": 5,
              "text": "A verificação precede qualquer uso do alvo."
            }
          ]
        },
        {
          "type": "code",
          "context": "output",
          "title": "Saída esperada",
          "code": "None"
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
          "text": "Uma referência de objeto exibida no Blueprint não é equivalente ao ponteiro bruto de C++. No editor, use uma variável Object Reference e observe a diferença entre ausência de objeto e referência atribuída. A gestão de UObjects, verificações de validade e ponteiros da Unreal são assuntos futuros."
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "Cópia sem efeito",
      "symptom": "hp não muda.",
      "cause": "Parâmetro ou variável por valor.",
      "fix": "Use retorno ou referência quando apropriado."
    },
    {
      "title": "Acesso nulo",
      "symptom": "Comportamento indefinido.",
      "cause": "Indireção de nullptr.",
      "fix": "Verifique antes de acessar."
    },
    {
      "title": "Operador trocado",
      "symptom": "Erro ao acessar membro.",
      "cause": "Usou ponto em ponteiro.",
      "fix": "Use -> para ponteiro válido."
    },
    {
      "title": "Alvo perdido",
      "symptom": "Ponteiro deixa de representar objeto vivo.",
      "cause": "Lifetime não foi garantido.",
      "fix": "Limite acesso à vida válida; aprofundamento posterior."
    }
  ],
  "comprehension": [
    {
      "id": "q1",
      "concepts": [
        "cerne-intro-addresses-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Qual expressão obtém o endereço de hp?",
      "explanation": "& é o operador de endereço no caso apresentado.",
      "options": [
        {
          "text": "&hp",
          "correct": true,
          "why": "& é o operador de endereço no caso apresentado."
        },
        {
          "text": "*hp",
          "why": "Esta alternativa não corresponde à regra demonstrada. & é o operador de endereço no caso apresentado."
        },
        {
          "text": "hp::",
          "why": "Esta alternativa não corresponde à regra demonstrada. & é o operador de endereço no caso apresentado."
        }
      ]
    },
    {
      "id": "q2",
      "concepts": [
        "cerne-intro-addresses-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "O que int* p = &hp declara?",
      "explanation": "O tipo int* pode apontar para um int.",
      "options": [
        {
          "text": "Outro int com mesmo valor",
          "why": "Esta alternativa não corresponde à regra demonstrada. O tipo int* pode apontar para um int."
        },
        {
          "text": "Uma função",
          "why": "Esta alternativa não corresponde à regra demonstrada. O tipo int* pode apontar para um int."
        },
        {
          "text": "Ponteiro para int",
          "correct": true,
          "why": "O tipo int* pode apontar para um int."
        }
      ]
    },
    {
      "id": "q3",
      "concepts": [
        "cerne-intro-addresses-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "O que *p = 7 modifica se p aponta para hp?",
      "explanation": "A indireção acessa o alvo.",
      "options": [
        {
          "text": "O tipo int",
          "why": "Esta alternativa não corresponde à regra demonstrada. A indireção acessa o alvo."
        },
        {
          "text": "hp",
          "correct": true,
          "why": "A indireção acessa o alvo."
        },
        {
          "text": "O endereço guardado em p",
          "why": "Esta alternativa não corresponde à regra demonstrada. A indireção acessa o alvo."
        }
      ]
    },
    {
      "id": "q4",
      "concepts": [
        "cerne-intro-addresses-c1"
      ],
      "skill": "explain",
      "kind": "choice",
      "prompt": "Qual valor indica ausência de alvo?",
      "explanation": "nullptr representa ponteiro nulo.",
      "options": [
        {
          "text": "nullptr",
          "correct": true,
          "why": "nullptr representa ponteiro nulo."
        },
        {
          "text": "true",
          "why": "Esta alternativa não corresponde à regra demonstrada. nullptr representa ponteiro nulo."
        },
        {
          "text": "std",
          "why": "Esta alternativa não corresponde à regra demonstrada. nullptr representa ponteiro nulo."
        }
      ]
    },
    {
      "id": "q5",
      "concepts": [
        "cerne-intro-addresses-c2"
      ],
      "skill": "trace",
      "kind": "choice",
      "prompt": "O que int& r = hp cria?",
      "explanation": "r é outro nome para hp.",
      "options": [
        {
          "text": "Cópia de hp",
          "why": "Esta alternativa não corresponde à regra demonstrada. r é outro nome para hp."
        },
        {
          "text": "Outro objeto int independente",
          "why": "Esta alternativa não corresponde à regra demonstrada. r é outro nome para hp."
        },
        {
          "text": "Referência a hp",
          "correct": true,
          "why": "r é outro nome para hp."
        }
      ]
    },
    {
      "id": "q6",
      "concepts": [
        "cerne-intro-addresses-c3"
      ],
      "skill": "read",
      "kind": "choice",
      "prompt": "Qual expressão lê hp por ponteiro para Stats?",
      "explanation": "-> acessa membro por ponteiro válido.",
      "options": [
        {
          "text": "p::hp",
          "why": "Esta alternativa não corresponde à regra demonstrada. -> acessa membro por ponteiro válido."
        },
        {
          "text": "p->hp",
          "correct": true,
          "why": "-> acessa membro por ponteiro válido."
        },
        {
          "text": "p.hp",
          "why": "Esta alternativa não corresponde à regra demonstrada. -> acessa membro por ponteiro válido."
        }
      ]
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Atualizar pelo endereço",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cerne-intro-addresses-c1",
        "cerne-intro-addresses-c3"
      ],
      "prompt": "Use p para alterar hp de 100 para 70.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '70\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nint main() {\n    int hp{100};\n    int* p = &hp;\n    // Use o ponteiro para gravar o novo valor no objeto que ele aponta, sem\n    // mencionar o nome hp nessa operação.\n\n    // Confira também o que a saída mostra: o enunciado é sobre o valor de hp.\n    std::cout << *p << \"\\n\";\n    return 0;\n}",
      "expectedStdout": "70\n",
      "hints": [
        "p representa o endereço.",
        "Escreva *p = 70."
      ],
      "solution": {
        "code": "#include <iostream>\n\nint main() {\n    // O objeto que guarda a vida.\n    int hp{100};\n    // &hp é o endereço de hp; p guarda esse endereço. A vida não é copiada: p\n    // só registra onde ela está.\n    int* p = &hp;\n    // *p significa o objeto apontado. A escrita muda o próprio hp, e é segura\n    // porque hp está vivo.\n    *p = 70;\n    // Ler hp pelo nome comprova que a escrita pelo ponteiro atingiu o original.\n    std::cout << hp << \"\\n\";\n    return 0;\n}",
        "explanation": "O operador * em uma expressão dá acesso ao objeto apontado. A alteração modifica hp, não o endereço armazenado em p."
      }
    },
    {
      "id": "ex-2",
      "title": "Atualizar por referência",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cerne-intro-addresses-c2",
        "cerne-intro-addresses-c3"
      ],
      "prompt": "Use ref para atualizar o hp original para 80.",
      "requirements": [
        "Atenda à regra descrita no enunciado sem substituir o cálculo por uma saída fixa.",
        "O programa compila em C++20 e imprime exatamente '80 80\\n'; preserve a responsabilidade de cada operação."
      ],
      "starter": "#include <iostream>\n\nint main() {\n    int hp{100};\n    // Esta declaração cria um segundo número independente. O que a declaração\n    // precisa dizer para ref ser outro nome do mesmo hp?\n    int ref = hp;\n    ref = 80;\n    std::cout << hp << \" \" << ref << \"\\n\";\n    return 0;\n}",
      "expectedStdout": "80 80\n",
      "hints": [
        "O código inicial declara cópia.",
        "Use int& ref = hp."
      ],
      "solution": {
        "code": "#include <iostream>\n\nint main() {\n    // Objeto original.\n    int hp{100};\n    // O & na declaração cria uma referência: um outro nome para hp, ligado na\n    // inicialização e que não pode ser religado depois.\n    int& ref = hp;\n    // Atribuir pela referência grava no próprio hp.\n    ref = 80;\n    // Os dois nomes mostram 80 porque existe um só objeto.\n    std::cout << hp << \" \" << ref << \"\\n\";\n    return 0;\n}",
        "explanation": "A referência se vincula ao objeto hp. Os dois nomes acessam o mesmo valor, por isso ambos imprimem 80 depois da atribuição."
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
      "goal": "Entender &, *, -> e nullptr em exemplos seguros, sem alocação dinâmica.",
      "steps": [
        "Crie uma variável Object Reference no Blueprint.",
        "Observe a referência sem atribuição e use uma verificação de validade adequada ao editor.",
        "Atribua um objeto de teste e registre a diferença; não conclua que é equivalente a int*."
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
      "text": "Compare função por valor, referência e ponteiro opcional para modificar uma vida. Faça uma tabela de entradas e efeitos.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice",
      "concepts": [
        "cerne-intro-addresses-c1"
      ],
      "skill": "design",
      "kind": "choice",
      "prompt": "Qual parâmetro permite modificar int existente sem usar * no corpo?",
      "explanation": "A referência vincula o parâmetro ao objeto do chamador.",
      "options": [
        {
          "text": "int hp",
          "why": "Esta alternativa não corresponde à regra demonstrada. A referência vincula o parâmetro ao objeto do chamador."
        },
        {
          "text": "void hp",
          "why": "Esta alternativa não corresponde à regra demonstrada. A referência vincula o parâmetro ao objeto do chamador."
        },
        {
          "text": "int& hp",
          "correct": true,
          "why": "A referência vincula o parâmetro ao objeto do chamador."
        }
      ]
    },
    {
      "id": "m-predict-1",
      "concepts": [
        "cerne-intro-addresses-c1"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Se hp=12 e p=&hp, depois de *p=5 qual hp?",
      "explanation": "O resultado esperado é 5. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "5"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-2",
      "concepts": [
        "cerne-intro-addresses-c2"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Se hp=30 e int r=hp; r=10, qual hp?",
      "explanation": "O resultado esperado é 30. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "30"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-predict-3",
      "concepts": [
        "cerne-intro-addresses-c3"
      ],
      "skill": "trace",
      "kind": "predict",
      "prompt": "Se hp=30 e int& r=hp; r=10, qual hp?",
      "explanation": "O resultado esperado é 10. Compare com a regra e os exemplos estudados; verifique os operandos e o estado antes da operação.",
      "accept": [
        "10"
      ],
      "placeholder": "resultado"
    },
    {
      "id": "m-order",
      "concepts": [
        "cerne-intro-addresses-c2"
      ],
      "skill": "explain",
      "kind": "order",
      "prompt": "Organize os passos para aplicar o mecanismo de Endereços, ponteiros e referências: leitura inicial no caso estudado.",
      "explanation": "A sequência respeita as dependências entre as operações: Criar um objeto com valor inicial → Obter ponteiro para o objeto → Verificar que o alvo está válido → Acessar o alvo por indireção.",
      "items": [
        "Criar um objeto com valor inicial",
        "Obter ponteiro para o objeto",
        "Verificar que o alvo está válido",
        "Acessar o alvo por indireção"
      ]
    },
    {
      "id": "m-lines",
      "concepts": [
        "cerne-intro-addresses-c3"
      ],
      "skill": "debug",
      "kind": "lines",
      "prompt": "O código deve evitar acesso a objeto quando o ponteiro não tem alvo. Marque a linha que precisa ser corrigida.",
      "explanation": "A linha indicada é responsável pelo problema. O ramo confirma ausência e mesmo assim tenta acessar o alvo; não execute esse trecho.",
      "code": {
        "context": "cpp-standard",
        "title": "Trecho para revisão (não execute se inválido)",
        "code": "int* p = nullptr;\nif (p == nullptr) { *p = 10; }"
      },
      "correctLines": [
        2
      ]
    },
    {
      "id": "m-multi",
      "concepts": [
        "cerne-intro-addresses-c1"
      ],
      "skill": "review",
      "kind": "multi",
      "prompt": "Selecione todas as afirmações tecnicamente corretas sobre Endereços, ponteiros e referências: leitura inicial.",
      "explanation": "Corretas: Um ponteiro pode ser nulo. Uma referência int& vinculada a hp permite modificar hp. As demais não são garantidas pela linguagem ou pelo modelo.",
      "options": [
        {
          "text": "Um ponteiro pode ser nulo.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "nullptr pode ser dereferenciado com segurança.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        },
        {
          "text": "Uma referência int& vinculada a hp permite modificar hp.",
          "correct": true,
          "why": "A afirmação corresponde ao modelo estudado."
        },
        {
          "text": "Um ponteiro prolonga sempre a vida do objeto.",
          "why": "A afirmação generaliza incorretamente ou contradiz a regra explicada nesta aula."
        }
      ]
    },
    {
      "id": "m-open",
      "concepts": [
        "cerne-intro-addresses-c3"
      ],
      "skill": "investigate",
      "kind": "open",
      "prompt": "Escolha uma interface para reduzir vida de um objeto obrigatório e outra para um alvo opcional. Justifique validações.",
      "explanation": "Compare a solução com cada critério da rubrica; a intenção é defender a decisão, não memorizar uma frase.",
      "rubric": [
        "Referência para obrigatório e ponteiro para opcional.",
        "Testar nullptr antes da indireção.",
        "Reconhecer que o chamador deve garantir lifetime."
      ],
      "modelAnswer": "Para obrigatório, void hit(int& hp) permite alteração direta. Para opcional, void hit(int* hp) deve verificar ausência antes de acessar. Em ambos, o alvo deve continuar vivo."
    }
  ],
  "summary": [
    "Ler &objeto e T* como endereço e tipo de ponteiro.",
    "Ler *p e p->member quando o alvo está válido.",
    "Distinguir parâmetro por valor, por referência e ponteiro possivelmente nulo.",
    "p não é a cópia do valor 100.",
    "ref não contém uma cópia independente.",
    "A verificação precede qualquer uso do alvo."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "O que significa Address neste contexto?",
      "back": "Identificação da posição de armazenamento de um objeto, acessível por & no caso simples.",
      "concepts": [
        "cerne-intro-addresses-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "O que significa Pointer neste contexto?",
      "back": "Valor que pode representar um endereço de objeto ou ausência de alvo.",
      "concepts": [
        "cerne-intro-addresses-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "O que significa Dereference neste contexto?",
      "back": "Operação de acessar o objeto apontado por um ponteiro válido.",
      "concepts": [
        "cerne-intro-addresses-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "O que significa Null pointer neste contexto?",
      "back": "Ponteiro que não aponta para um objeto ou função.",
      "concepts": [
        "cerne-intro-addresses-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "O que significa Reference neste contexto?",
      "back": "Vínculo de outro nome a um objeto existente no exemplo T&.",
      "concepts": [
        "cerne-intro-addresses-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "O que significa Alias neste contexto?",
      "back": "Outro caminho para acessar o mesmo objeto.",
      "concepts": [
        "cerne-intro-addresses-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "O que significa Arrow operator neste contexto?",
      "back": "Acesso a membro por ponteiro, escrito -> no caso comum.",
      "concepts": [
        "cerne-intro-addresses-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "O que significa Pointee neste contexto?",
      "back": "Objeto ao qual um ponteiro válido se refere.",
      "concepts": [
        "cerne-intro-addresses-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cerne-intro-addresses-term-1",
      "term": "Address",
      "definition": "Identificação da posição de armazenamento de um objeto, acessível por & no caso simples.",
      "usage": "Take the address of the local object."
    },
    {
      "id": "cerne-intro-addresses-term-2",
      "term": "Pointer",
      "definition": "Valor que pode representar um endereço de objeto ou ausência de alvo.",
      "usage": "The pointer refers to the health value."
    },
    {
      "id": "cerne-intro-addresses-term-3",
      "term": "Dereference",
      "definition": "Operação de acessar o objeto apontado por um ponteiro válido.",
      "usage": "Dereference only a valid pointer."
    },
    {
      "id": "cerne-intro-addresses-term-4",
      "term": "Null pointer",
      "definition": "Ponteiro que não aponta para um objeto ou função.",
      "usage": "Check for a null pointer before access."
    },
    {
      "id": "cerne-intro-addresses-term-5",
      "term": "Reference",
      "definition": "Vínculo de outro nome a um objeto existente no exemplo T&.",
      "usage": "Pass the health by reference."
    },
    {
      "id": "cerne-intro-addresses-term-6",
      "term": "Alias",
      "definition": "Outro caminho para acessar o mesmo objeto.",
      "usage": "Both names are aliases of the same object."
    },
    {
      "id": "cerne-intro-addresses-term-7",
      "term": "Arrow operator",
      "definition": "Acesso a membro por ponteiro, escrito -> no caso comum.",
      "usage": "Use the arrow operator for the stats pointer."
    },
    {
      "id": "cerne-intro-addresses-term-8",
      "term": "Pointee",
      "definition": "Objeto ao qual um ponteiro válido se refere.",
      "usage": "Changing the pointee does not change the pointer itself."
    }
  ],
  "references": [
    {
      "title": "Pointer declaration",
      "url": "https://en.cppreference.com/w/cpp/language/pointer",
      "source": "cppreference"
    },
    {
      "title": "Reference declaration",
      "url": "https://en.cppreference.com/w/cpp/language/reference",
      "source": "cppreference"
    },
    {
      "title": "Reference initialization",
      "url": "https://en.cppreference.com/w/cpp/language/reference_initialization",
      "source": "cppreference"
    },
    {
      "title": "Member access operators",
      "url": "https://en.cppreference.com/w/cpp/language/operator_member_access",
      "source": "cppreference"
    },
    {
      "title": "Blueprint Variables",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/blueprint-variables-in-unreal-engine?application_version=5.8",
      "source": "Epic"
    }
  ]
};
