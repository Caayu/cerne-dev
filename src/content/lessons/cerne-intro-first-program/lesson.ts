import type { Lesson } from '../../schema';
import { ValueFigure } from './figures';

export const lesson: Lesson = {
  "id": "cerne-intro-first-program",
  "areaId": "cpp-foundations",
  "title": "Seu primeiro programa C++: leia antes de compilar",
  "subtitle": "Aprenda a reconhecer cada parte de um programa pequeno, modificar valores e prever sua saída, sem depender de classes ou da Unreal.",
  "tier": "fundamental",
  "layers": [
    "fundamentos",
    "cpp-padrao",
    "unreal"
  ],
  "duration": 45,
  "objectives": [
    "Identificar o arquivo-fonte, a função main e seu corpo.",
    "Ler uma variável inteira inicializada e uma atribuição simples.",
    "Distinguir texto exibido e código de retorno de main.",
    "Prever a saída de programas sequenciais pequenos e relacioná-la a uma ação visual no Blueprint."
  ],
  "prerequisites": [
    {
      "text": "Conhecer lógica de programação em qualquer linguagem. Nenhuma sintaxe C++ ou conhecimento da Unreal é exigido."
    }
  ],
  "concepts": [
    "intro-program-structure",
    "intro-integer-variable",
    "intro-output-flow"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "O menor experimento de gameplay",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Imagine testar a vida de um personagem sem abrir um mapa, criar uma classe ou carregar a Unreal. Queremos começar com 100 pontos, perder 25 e observar 75. A linguagem permite testar essa regra sozinha, em um programa que escreve no terminal."
        },
        {
          "type": "p",
          "text": "Nesta aula você aprenderá a ler o programa antes de tentar entender como ele vira um executável. Os conceitos de memória, classes, ponteiros e compilação detalhada ficam para aulas posteriores."
        },
        {
          "type": "p",
          "text": "Um arquivo-fonte é um arquivo de texto que contém instruções escritas na linguagem. Para C++, usamos normalmente a extensão `.cpp`. Uma ferramenta chamada compilador participa da transformação dessas instruções em um programa executável. Por enquanto, use o botão de compilar da Cerne; vamos estudar as etapas depois."
        }
      ]
    },
    {
      "id": "intuition",
      "title": "Comece por main, não pelos detalhes da máquina",
      "kind": "intuition",
      "blocks": [
        {
          "type": "p",
          "text": "Uma função é um trecho de código com nome, que pode receber informações e produzir um resultado. Em um programa convencional de console, `main` é a função especial chamada durante a inicialização do programa. Console é a interface textual que recebe a saída."
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "main.cpp",
          "code": "#include <iostream>\n\nint main() {\n    std::cout << \"Ready\\n\";\n    return 0;\n}\n",
          "notes": [
            {
              "line": 1,
              "text": "`#include <iostream>` disponibiliza os recursos de entrada e saída da biblioteca padrão. Um header é um arquivo que disponibiliza declarações e outros elementos; entenderemos a inclusão em detalhe posteriormente."
            },
            {
              "line": 3,
              "text": "`int` é o tipo de número inteiro usado para o resultado de main. `main` é o nome; os parênteses indicam a lista de parâmetros (aqui vazia). A chave abre o corpo da função."
            },
            {
              "line": 4,
              "text": "`std` é um namespace, isto é, um agrupamento de nomes. `::` qualifica o nome `cout`, que representa a saída padrão. Neste contexto, `<<` envia o conteúdo à saída. As aspas delimitam texto, `\\n` significa nova linha e `;` termina a instrução."
            },
            {
              "line": 5,
              "text": "`return 0;` encerra main com status de sucesso; não imprime o número zero."
            },
            {
              "line": 6,
              "text": "A chave fecha o corpo da função."
            }
          ]
        },
        {
          "type": "p",
          "text": "O resultado visível é `Ready` seguido de uma quebra de linha. Os elementos acima são os únicos necessários para ler este primeiro exemplo. Você não precisa saber como `cout` funciona internamente."
        },
        {
          "type": "callout",
          "tone": "bridge",
          "title": "Ponte com TypeScript",
          "text": "`std::cout << \"Ready\\n\";` tem objetivo semelhante a `console.log(\"Ready\")`, mas não é a mesma API. C++ utiliza a biblioteca padrão e um fluxo de saída; `<<` não significa imprimir em todos os contextos."
        }
      ]
    },
    {
      "id": "model",
      "title": "Valor, nome e atualização",
      "kind": "model",
      "blocks": [
        {
          "type": "p",
          "text": "Um tipo determina que valores e operações fazem sentido. `int` representa inteiros; nesta aula usamos apenas valores pequenos, como 100 e 25, para não depender do tamanho exato de int na plataforma."
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Regra de dano",
          "code": "#include <iostream>\n\nint main() {\n    int health = 100;\n    health = health - 25;\n    std::cout << health << \"\\n\";\n    return 0;\n}\n",
          "notes": [
            {
              "line": 4,
              "text": "`int health = 100;` introduz a variável health com valor inicial 100. Uma variável é um nome pelo qual acessamos um valor armazenado."
            },
            {
              "line": 5,
              "text": "O lado direito `health - 25` calcula 75 usando o valor atual. A atribuição `=` atualiza health para esse resultado."
            },
            {
              "line": 6,
              "text": "Aqui enviamos um número a cout, seguido de uma quebra de linha. A saída textual será 75."
            }
          ]
        },
        {
          "type": "p",
          "text": "A inicialização fornece o primeiro valor. A atribuição altera uma variável que já existe. Em `int health = 100;` o sinal `=` faz parte da inicialização; em `health = health - 25;` ele é o operador de atribuição."
        },
        {
          "type": "figure",
          "render": ValueFigure,
          "caption": "O valor muda de 100 para 75; o nome health permanece o mesmo.",
          "simplified": "O diagrama acompanha valores no modelo da linguagem, não endereços de memória nem registradores físicos."
        },
        {
          "type": "p",
          "text": "Um bloco é um conjunto de instruções delimitado por chaves. No corpo de main deste exemplo, as instruções acontecem em sequência. Não precisamos analisar ainda os detalhes de como a máquina executa essa sequência."
        }
      ]
    },
    {
      "id": "lab",
      "title": "Laboratório: acompanhe o valor",
      "kind": "lab",
      "blocks": [
        {
          "type": "p",
          "text": "Escolha a vida inicial e o dano. Antes de avançar para a segunda instrução, preveja o novo valor; depois avance até a saída. O laboratório é uma simulação restrita a este exemplo, não um compilador."
        },
        {
          "type": "lab",
          "labId": "cerne-intro-trace"
        }
      ]
    },
    {
      "id": "cpp",
      "title": "Escreva, altere e confira",
      "kind": "cpp",
      "blocks": [
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Recuperação de stamina",
          "code": "#include <iostream>\n\nint main() {\n    int stamina = 40;\n    stamina = stamina + 10;\n    std::cout << stamina << \"\\n\";\n    return 0;\n}\n",
          "notes": [
            {
              "line": 4,
              "text": "O nome e o tipo aparecem na declaração com inicialização."
            },
            {
              "line": 5,
              "text": "A soma usa a stamina anterior, e o resultado substitui seu valor."
            },
            {
              "line": 6,
              "text": "O número exibido agora é 50."
            }
          ]
        },
        {
          "type": "p",
          "text": "Experimente mudar 40 para 60 e 10 para 5. Preveja 65 antes de executar. A cada alteração, reconstrua o programa usando o editor; a execução anterior não muda automaticamente."
        },
        {
          "type": "p",
          "text": "Erros de escrita como esquecer o ponto e vírgula são diagnosticados pelas ferramentas de compilação. Um programa que executa mas produz um valor errado contém um erro de lógica. Saber distinguir ambos já é útil mesmo antes de aprender a cadeia de build."
        }
      ]
    },
    {
      "id": "stdin",
      "title": "Entrada e saída: um programa que aceita outros valores",
      "kind": "deep",
      "blocks": [
        {
          "type": "p",
          "text": "Até agora, os números estavam escritos no próprio programa. Para testar a mesma regra com outros valores sem editar o código, usamos a entrada padrão. `std::cin` é o objeto de entrada; `>>` neste contexto lê e converte texto para o tipo da variável. `std::cin >> hp >> damage` tenta ler dois inteiros. `if (!(...)) return 1;` é uma verificação de falha que estudaremos na aula de condições; por enquanto mantenha essa linha como fornecida. O código de saída 1 sinaliza falha, enquanto o número impresso representa resultado de gameplay."
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Entrada variável",
          "code": "#include <iostream>\n\nint main() {\n    int hp = 0;\n    int damage = 0;\n    if (!(std::cin >> hp >> damage)) return 1;\n    hp = hp - damage;\n    std::cout << hp << \"\\n\";\n    return 0;\n}\n"
        },
        {
          "type": "p",
          "text": "Entrada 100 25 produz 75; entrada 50 5 produz 45. O programa é o mesmo: o estado muda conforme os dados. Nesta aula não há limite mínimo de vida; a política de clamping será aprendida depois."
        }
      ]
    },
    {
      "id": "unreal",
      "title": "A mesma ideia no Blueprint",
      "kind": "unreal",
      "blocks": [
        {
          "type": "p",
          "text": "Unreal Engine é a ferramenta que coordena os sistemas de um jogo. Blueprint é sua forma de programação visual por nós (blocos conectados). Um nó recebe ou produz informações e pode executar uma ação. Não precisamos criar C++ da Unreal ainda."
        },
        {
          "type": "p",
          "text": "No seu curso externo, observe uma variável Integer, um nó de soma ou subtração e uma ação de exibir texto (Print String). A variável representa um valor, o nó de subtração calcula um resultado, e Set atualiza o valor. Print String ajuda a observar o estado durante o desenvolvimento."
        },
        {
          "type": "callout",
          "tone": "simplification",
          "text": "A equivalência é conceitual: o programa de console começa em main, enquanto a engine chama seu código e seus eventos. Não há equivalência literal entre cout e Print String nem promessa de que a engine usa os mesmos tipos e mecanismos. Criação de projeto, eventos e macros ficam para depois."
        },
        {
          "type": "p",
          "text": "Quando você vir um nó de Blueprint que ainda não conhece, pode anotá-lo sem memorizar. Nesta aula basta reconhecer valor, operação e resultado observável."
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "Esquecer `;`",
      "symptom": "A ferramenta rejeita a instrução.",
      "cause": "A instrução não foi terminada corretamente.",
      "fix": "Confira o ponto e vírgula no fim da instrução."
    },
    {
      "title": "Confundir saída e retorno",
      "symptom": "Aparece Ready, não zero.",
      "cause": "O status de retorno não é texto enviado a cout.",
      "fix": "Use cout para produzir a saída observável."
    },
    {
      "title": "Esquecer a inicialização",
      "symptom": "A variável é lida antes de receber valor.",
      "cause": "O valor inicial de um int local assim declarado não foi estabelecido.",
      "fix": "Inicialize a variável no momento em que ela é criada."
    },
    {
      "title": "Confundir atualização e cálculo",
      "symptom": "A saída continua 100.",
      "cause": "O resultado da subtração não foi atribuído à variável.",
      "fix": "Use `health = health - 25;`."
    }
  ],
  "comprehension": [
    {
      "id": "c1",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "intro-program-structure"
      ],
      "prompt": "Qual nome identifica a função de entrada do exemplo de console?",
      "explanation": "O ambiente chama main ao iniciar o programa convencional.",
      "options": [
        {
          "text": "main",
          "correct": true
        },
        {
          "text": "cout"
        },
        {
          "text": "iostream"
        }
      ]
    },
    {
      "id": "c2",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "intro-program-structure"
      ],
      "prompt": "Para que serve `#include <iostream>` neste programa?",
      "explanation": "O header disponibiliza os elementos usados para a escrita em cout.",
      "options": [
        {
          "text": "Disponibilizar os recursos de saída da biblioteca padrão.",
          "correct": true
        },
        {
          "text": "Imprimir iostream."
        },
        {
          "text": "Encerrar a função main."
        }
      ]
    },
    {
      "id": "c3",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "intro-integer-variable"
      ],
      "prompt": "O que significa `int health = 100;`?",
      "explanation": "O tipo int precede o nome da variável, seguida de sua inicialização.",
      "options": [
        {
          "text": "Introduz uma variável inteira com valor inicial 100.",
          "correct": true
        },
        {
          "text": "Imprime 100."
        },
        {
          "text": "Define a função health."
        }
      ]
    },
    {
      "id": "c4",
      "kind": "predict",
      "skill": "trace",
      "concepts": [
        "intro-integer-variable"
      ],
      "prompt": "Qual número é exibido depois de `int x = 20; x = x + 7;` e `std::cout << x;`?",
      "explanation": "A soma usa 20, produz 27 e atribui o resultado a x.",
      "accept": [
        "27"
      ]
    },
    {
      "id": "c5",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "intro-output-flow"
      ],
      "prompt": "O que acontece ao executar `return 0;` em main?",
      "explanation": "Status de encerramento e saída textual são dois mecanismos diferentes.",
      "options": [
        {
          "text": "A função encerra com status de sucesso.",
          "correct": true
        },
        {
          "text": "O terminal exibe 0 automaticamente."
        },
        {
          "text": "A variável health passa a zero."
        }
      ]
    },
    {
      "id": "c6",
      "kind": "predict",
      "skill": "trace",
      "concepts": [
        "intro-output-flow"
      ],
      "prompt": "Qual texto aparece ao executar o programa abaixo (sem contar a quebra de linha)?",
      "explanation": "O texto dentro das aspas é enviado ao fluxo de saída.",
      "accept": [
        "Ready"
      ],
      "code": {
        "code": "#include <iostream>\n\nint main() {\n    std::cout << \"Ready\\n\";\n    return 0;\n}\n",
        "context": "cpp-standard"
      }
    }
  ],
  "exercises": [
    {
      "id": "e-health",
      "title": "Aplique dano",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "intro-integer-variable",
        "intro-output-flow"
      ],
      "prompt": "Comece com 80 pontos, subtraia 15 e mostre apenas o resultado.",
      "requirements": [
        "Preserve main e a inicialização do valor.",
        "Calcule por atribuições, sem escrever diretamente o número final; a saída deve corresponder ao cálculo."
      ],
      "starter": "#include <iostream>\n\nint main() {\n    int health = 80;\n    // Retire da vida o dano descrito no enunciado e guarde o resultado\n    // na própria variável, antes de mostrá-la.\n\n    std::cout << health << \"\\n\";\n    return 0;\n}\n",
      "expectedStdout": "65\n",
      "hints": [
        "Faça a atualização antes da instrução de saída.",
        "Escreva uma atribuição no formato `nome = nome + valor;` ou `nome = nome - valor;`, conforme a operação."
      ],
      "solution": {
        "code": "#include <iostream>\n\nint main() {\n    // Cria a variável que guarda a vida e coloca nela o valor inicial, 80.\n    int health = 80;\n    // Lê o valor atual, subtrai 15 e grava o resultado de volta na mesma\n    // variável. O valor anterior (80) é substituído.\n    health = health - 15;\n    // Mostra o valor que a variável tem agora. A ordem importa: esta linha vem\n    // depois da atualização.\n    std::cout << health << \"\\n\";\n    // Encerra main informando que o programa terminou sem erro.\n    return 0;\n}\n",
        "explanation": "A variável guarda o estado entre instruções. Cada atribuição usa o valor anterior para calcular o novo, de modo que alterar a entrada muda a saída sem precisar substituir manualmente o resultado."
      }
    },
    {
      "id": "e-stamina",
      "title": "Recupere stamina",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "intro-integer-variable",
        "intro-output-flow"
      ],
      "prompt": "Comece com 30, recupere 12, depois gaste 5. Mostre apenas o resultado.",
      "requirements": [
        "Preserve main e a inicialização do valor.",
        "Calcule por atribuições, sem escrever diretamente o número final; a saída deve corresponder ao cálculo."
      ],
      "starter": "#include <iostream>\n\nint main() {\n    int stamina = 30;\n    // Primeiro evento: o personagem recupera stamina. Atualize a variável.\n\n    // Segundo evento: ele gasta stamina. Parta do valor já recuperado.\n\n    std::cout << stamina << \"\\n\";\n    return 0;\n}\n",
      "expectedStdout": "37\n",
      "hints": [
        "Faça a atualização antes da instrução de saída.",
        "Escreva uma atribuição no formato `nome = nome + valor;` ou `nome = nome - valor;`, conforme a operação."
      ],
      "solution": {
        "code": "#include <iostream>\n\nint main() {\n    // Estado inicial da stamina.\n    int stamina = 30;\n    // Recuperação: o novo valor é o anterior mais 12.\n    stamina = stamina + 12;\n    // Gasto: usa o valor deixado pela linha de cima, porque as instruções são\n    // executadas uma após a outra.\n    stamina = stamina - 5;\n    // Só o estado final é exibido; os valores intermediários não são mostrados.\n    std::cout << stamina << \"\\n\";\n    // Informa término normal do programa.\n    return 0;\n}\n",
        "explanation": "A variável guarda o estado entre instruções. Cada atribuição usa o valor anterior para calcular o novo, de modo que alterar a entrada muda a saída sem precisar substituir manualmente o resultado."
      }
    },
    {
      "id": "e-health-input",
      "title": "Vida com entrada variável",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "intro-program-structure",
        "intro-integer-variable",
        "intro-output-flow"
      ],
      "prompt": "Leia vida inicial e dano (inteiros pequenos, não negativos). Subtraia dano e imprima o resultado, sem impor limite mínimo ainda. O editor fornece entradas por stdin; use std::cin e imprima apenas o resultado exigido.",
      "requirements": [
        "Use as variáveis lidas, não números fixos.",
        "Mantenha a leitura de entrada fornecida."
      ],
      "starter": "#include <iostream>\nint main() {\n    int hp=0,damage=0;\n    // Já pronto: lê a vida e o dano digitados na entrada e encerra o programa\n    // se a leitura falhar. Os dois valores só são conhecidos depois dela.\n    if(!(std::cin>>hp>>damage))return 1;\n    // Aplique o dano que foi lido à vida que foi lida, guardando o resultado.\n    // Não escreva números fixos: cada execução recebe valores diferentes.\n\n    std::cout<<hp<<\"\\n\";\n    return 0;\n}\n",
      "expectedStdout": "75\n",
      "testCases": [
        {
          "label": "Dano normal",
          "stdin": "100 25\n",
          "expectedStdout": "75\n"
        },
        {
          "label": "Sem dano",
          "stdin": "20 0\n",
          "expectedStdout": "20\n"
        },
        {
          "label": "Dano superior",
          "stdin": "5 10\n",
          "expectedStdout": "-5\n"
        },
        {
          "label": "Outra vida",
          "stdin": "80 15\n",
          "expectedStdout": "65\n"
        }
      ],
      "hints": [
        "O lado direito da atribuição usa o valor atual.",
        "hp = hp - damage."
      ],
      "solution": {
        "code": "#include <iostream>\nint main() {\n    // Duas variáveis começam em zero para nunca ficarem sem valor definido.\n    int hp=0,damage=0;\n    // std::cin preenche hp e depois damage com o que chega na entrada. Se isso\n    // falhar, main devolve 1, que sinaliza erro.\n    if(!(std::cin>>hp>>damage))return 1;\n    // Subtrai o dano usando os valores desta execução. Não há limite mínimo, por\n    // isso o resultado pode ser negativo.\n    hp=hp-damage;\n    // Exibe somente a vida resultante, seguida de uma quebra de linha.\n    std::cout<<hp<<\"\\n\";\n    // Devolve zero: a execução deu certo.\n    return 0;\n}\n",
        "explanation": "A variável hp recebe o resultado da subtração usando os dois valores recebidos. O exemplo propositalmente não aplica clamping; os resultados negativos ajudam a separar a regra atual de uma política posterior de vida mínima."
      }
    }
  ],
  "unrealTasks": [
    {
      "id": "task-console",
      "title": "Experimento de console local",
      "env": "toolchain",
      "goal": "Executar um programa mínimo e distinguir saída de status.",
      "steps": [
        "Se tiver Visual Studio com ferramentas C++, crie um aplicativo de console C++ seguindo a referência Microsoft Learn.",
        "Substitua o código pelo exemplo de stamina e execute; anote a saída.",
        "Altere os valores, preveja o resultado e execute novamente. Se ainda não tem o compilador local, instale-o com o guia ou use a Cerne antes de completar esta prática."
      ],
      "evidence": [
        "Registrei o valor original 50.",
        "Registrei a previsão e a nova saída observada."
      ]
    },
    {
      "id": "task-bp",
      "title": "Reconhecer a regra de valor no Blueprint",
      "env": "unreal",
      "goal": "Relacionar leitura, cálculo e atualização sem precisar escrever C++ da engine.",
      "steps": [
        "Abra seu projeto Blueprint do curso externo ou um exemplo da Unreal.",
        "Localize uma variável Integer ou crie uma quando já estiver confortável com o editor; consulte a referência Blueprint Variables.",
        "No exercício do seu curso, observe o valor antes e depois de uma operação de soma ou subtração, usando Print String se já souber conectar eventos. Se ainda não souber, aguarde a introdução ao editor e não marque a tarefa."
      ],
      "evidence": [
        "Identifiquei o nome e o valor inicial da variável.",
        "Observei uma alteração de valor e expliquei o que representa."
      ]
    }
  ],
  "challenges": [
    {
      "id": "challenge1",
      "title": "Dois eventos de dano",
      "text": "Altere o programa para aplicar 12 pontos e depois 8, partindo de 50. Preveja o resultado antes de executar."
    },
    {
      "id": "challenge2",
      "title": "Regra de stamina verificável",
      "open": true,
      "text": "Projete uma sequência pequena de consumo e recuperação de stamina usando inteiros. Escolha três casos com valores pequenos, registre as previsões, execute e explique por que os resultados correspondem à regra. Não use funções adicionais ou IA para resolver."
    }
  ],
  "mastery": [
    {
      "id": "m1",
      "kind": "order",
      "skill": "trace",
      "concepts": [
        "intro-program-structure"
      ],
      "prompt": "Ordene os acontecimentos do programa simples em execução.",
      "explanation": "A chamada de main precede as instruções do seu corpo e seu encerramento.",
      "items": [
        "Início de main",
        "Inicialização de health",
        "Atualização de health",
        "Envio do valor à saída",
        "Retorno de main"
      ]
    },
    {
      "id": "m2",
      "kind": "predict",
      "skill": "trace",
      "concepts": [
        "intro-integer-variable"
      ],
      "prompt": "Com o programa a seguir, qual número chega à saída?",
      "explanation": "A primeira atribuição reduz 70 para 50; a segunda aumenta o valor para 55.",
      "accept": [
        "55"
      ],
      "code": {
        "code": "#include <iostream>\n\nint main() {\n    int hp = 70;\n    hp = hp - 20;\n    hp = hp + 5;\n    std::cout << hp << \"\\n\";\n    return 0;\n}\n",
        "context": "cpp-standard"
      }
    },
    {
      "id": "m3",
      "kind": "lines",
      "skill": "debug",
      "concepts": [
        "intro-output-flow"
      ],
      "prompt": "Aponte a linha da instrução de saída que está sem ponto e vírgula.",
      "explanation": "A instrução com cout termina sem ponto e vírgula, ao contrário das demais.",
      "code": {
        "context": "cpp-standard",
        "code": "#include <iostream>\nint main() {\n    int score = 4;\n    std::cout << score\n    return 0;\n}"
      },
      "correctLines": [
        4
      ]
    },
    {
      "id": "m4",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "intro-program-structure"
      ],
      "prompt": "Em `std::cout`, qual parte identifica o agrupamento de nomes?",
      "explanation": "std é o namespace; :: qualifica o nome cout.",
      "options": [
        {
          "text": "std",
          "correct": true
        },
        {
          "text": "cout"
        },
        {
          "text": "main"
        }
      ]
    },
    {
      "id": "m5",
      "kind": "multi",
      "skill": "review",
      "concepts": [
        "intro-integer-variable"
      ],
      "prompt": "Quais afirmações estão corretas sobre as duas instruções?",
      "explanation": "A primeira estabelece o valor inicial; a segunda calcula e substitui esse valor.",
      "code": {
        "context": "cpp-standard",
        "code": "int gold = 9;\ngold = gold + 4;"
      },
      "options": [
        {
          "text": "A inicialização estabelece 9.",
          "correct": true
        },
        {
          "text": "A atribuição estabelece 13.",
          "correct": true
        },
        {
          "text": "A atribuição cria outra variável gold."
        }
      ]
    },
    {
      "id": "m6",
      "kind": "open",
      "skill": "design",
      "concepts": [
        "intro-output-flow"
      ],
      "prompt": "Explique como testar uma regra de perda de 8 pontos partindo de 20, sem depender da Unreal.",
      "explanation": "Um teste simples separa cálculo, previsão e observação; não precisa de classes ou de engine.",
      "rubric": [
        "Inicializar uma variável inteira com 20.",
        "Subtrair 8 por atribuição e prever 12.",
        "Enviar o resultado à saída e distinguir saída de return 0."
      ],
      "modelAnswer": "No corpo de main escrevo `int hp = 20;`, depois `hp = hp - 8;`. Envio hp a std::cout para comparar a saída com 12. `return 0;` apenas sinaliza sucesso."
    },
    {
      "id": "m7",
      "kind": "predict",
      "skill": "trace",
      "concepts": [
        "intro-output-flow"
      ],
      "prompt": "Qual texto é exibido por este programa, sem contar a quebra de linha?",
      "explanation": "O texto entre aspas é enviado à saída; return não acrescenta texto.",
      "accept": [
        "Start"
      ],
      "code": {
        "code": "#include <iostream>\n\nint main() {\n    std::cout << \"Start\\n\";\n    return 0;\n}\n",
        "context": "cpp-standard"
      }
    },
    {
      "id": "m8",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "intro-integer-variable"
      ],
      "prompt": "Por que é preferível inicializar a variável de vida neste exercício?",
      "explanation": "Inicializar torna o cálculo previsível; não torna a variável imutável.",
      "options": [
        {
          "text": "Estabelece um valor conhecido antes de qualquer leitura.",
          "correct": true
        },
        {
          "text": "Impede toda alteração posterior."
        },
        {
          "text": "Obriga o processador a guardar o valor em disco."
        }
      ]
    }
  ],
  "summary": [
    "Em um aplicativo de console convencional, main é a função especial de entrada.",
    "`int` representa valores inteiros; aqui trabalhamos com valores pequenos e inicializados.",
    "`=` em uma atribuição substitui o valor atual pelo resultado calculado.",
    "`std::cout` envia dados à saída padrão; o retorno de main é separado.",
    "Blueprint e C++ podem expressar a mesma regra de gameplay por mecanismos diferentes."
  ],
  "flashcards": [
    {
      "id": "f0",
      "front": "Explique Source file no contexto desta aula.",
      "back": "Arquivo de texto que contém o código escrito pelo programador.",
      "concepts": [
        "intro-program-structure"
      ]
    },
    {
      "id": "f1",
      "front": "Explique Entry point no contexto desta aula.",
      "back": "Função especial main chamada no início de um programa convencional de console.",
      "concepts": [
        "intro-program-structure"
      ]
    },
    {
      "id": "f2",
      "front": "Explique Function body no contexto desta aula.",
      "back": "Conjunto de instruções delimitado por chaves dentro da definição de uma função.",
      "concepts": [
        "intro-program-structure"
      ]
    },
    {
      "id": "f3",
      "front": "Explique Namespace no contexto desta aula.",
      "back": "Agrupamento de nomes que permite qualificá-los e evitar ambiguidades.",
      "concepts": [
        "intro-program-structure"
      ]
    },
    {
      "id": "f4",
      "front": "Explique Integer no contexto desta aula.",
      "back": "Valor numérico inteiro; int é um dos tipos inteiros de C++.",
      "concepts": [
        "intro-integer-variable"
      ]
    },
    {
      "id": "f5",
      "front": "Explique Initialization no contexto desta aula.",
      "back": "Operação que estabelece o valor inicial de uma variável ao criá-la.",
      "concepts": [
        "intro-integer-variable"
      ]
    },
    {
      "id": "f6",
      "front": "Explique Assignment no contexto desta aula.",
      "back": "Operação que atualiza o valor de uma variável já existente.",
      "concepts": [
        "intro-integer-variable"
      ]
    },
    {
      "id": "f7",
      "front": "Explique Standard output no contexto desta aula.",
      "back": "Fluxo de saída textual padrão ao qual cout envia informações.",
      "concepts": [
        "intro-output-flow"
      ]
    },
    {
      "id": "f8",
      "front": "Explique Exit status no contexto desta aula.",
      "back": "Valor que informa ao ambiente como o programa convencional terminou.",
      "concepts": [
        "intro-output-flow"
      ]
    }
  ],
  "glossary": [
    {
      "id": "intro-source-file",
      "term": "Source file",
      "definition": "Arquivo de texto que contém o código escrito pelo programador.",
      "usage": "Save the source file before building."
    },
    {
      "id": "intro-entry-point",
      "term": "Entry point",
      "definition": "Função especial main chamada no início de um programa convencional de console.",
      "usage": "The entry point is main."
    },
    {
      "id": "intro-function-body",
      "term": "Function body",
      "definition": "Conjunto de instruções delimitado por chaves dentro da definição de uma função.",
      "usage": "Read the function body first."
    },
    {
      "id": "intro-namespace",
      "term": "Namespace",
      "definition": "Agrupamento de nomes que permite qualificá-los e evitar ambiguidades.",
      "usage": "cout belongs to the std namespace."
    },
    {
      "id": "intro-integer",
      "term": "Integer",
      "definition": "Valor numérico inteiro; int é um dos tipos inteiros de C++.",
      "usage": "Health is stored as an integer."
    },
    {
      "id": "intro-initialization",
      "term": "Initialization",
      "definition": "Operação que estabelece o valor inicial de uma variável ao criá-la.",
      "usage": "Initialize health before reading it."
    },
    {
      "id": "intro-assignment",
      "term": "Assignment",
      "definition": "Operação que atualiza o valor de uma variável já existente.",
      "usage": "This assignment updates stamina."
    },
    {
      "id": "intro-standard-output",
      "term": "Standard output",
      "definition": "Fluxo de saída textual padrão ao qual cout envia informações.",
      "usage": "Print the result to standard output."
    },
    {
      "id": "intro-exit-status",
      "term": "Exit status",
      "definition": "Valor que informa ao ambiente como o programa convencional terminou.",
      "usage": "Zero is a successful exit status."
    }
  ],
  "references": [
    {
      "title": "Main function",
      "url": "https://en.cppreference.com/cpp/language/main_function",
      "source": "cppreference"
    },
    {
      "title": "Fundamental types",
      "url": "https://en.cppreference.com/cpp/language/types",
      "source": "cppreference"
    },
    {
      "title": "std::cout",
      "url": "https://en.cppreference.com/cpp/io/cout",
      "source": "cppreference"
    },
    {
      "title": "Namespaces",
      "url": "https://en.cppreference.com/cpp/language/namespace",
      "source": "cppreference"
    },
    {
      "title": "Statements",
      "url": "https://en.cppreference.com/cpp/language/statements",
      "source": "cppreference"
    },
    {
      "title": "Console C++",
      "url": "https://learn.microsoft.com/en-us/cpp/build/vscpp-step-1-create?view=msvc-170",
      "source": "Compilador"
    },
    {
      "title": "Blueprint Variables (5.8)",
      "url": "https://dev.epicgames.com/documentation/pt-br/unreal-engine/blueprint-variables-in-unreal-engine?application_version=5.8",
      "source": "Epic"
    },
    {
      "title": "Blueprint Foundations",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/blueprint-foundations?application_version=5.8",
      "source": "Epic"
    }
  ]
};
