import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cpp-templates",
  "areaId": "modern-cpp",
  "title": "Templates e instanciação",
  "subtitle": "Deduzir T a partir de argumentos sem confundir dedução com conversão. Projetar tipos genéricos e parâmetros de valor sem duplicação manual.",
  "tier": "intermediario",
  "layers": [
    "fundamentos",
    "cpp-padrao",
    "custos",
    "internals"
  ],
  "duration": 90,
  "objectives": [
    "Deduzir T a partir de argumentos sem confundir dedução com conversão.",
    "Relacionar especializações concretas à compilação e ao linking.",
    "Projetar tipos genéricos e parâmetros de valor sem duplicação manual.",
    "Defender uma decisão técnica e verificar o comportamento em exemplos reais."
  ],
  "prerequisites": [
    {
      "lessonId": "cpp-stl-containers",
      "text": "Concluir cpp-stl-containers antes desta aula."
    }
  ],
  "concepts": [
    "cpp-templates-c1",
    "cpp-templates-c2",
    "cpp-templates-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "Problema de gameplay",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Seu RPG tem vida inteira para inimigos simples e vida fracionária para efeitos contínuos. Você quer a mesma regra de limite para ambos, sem manter duas funções quase idênticas. Não é preciso sacrificar tipos nem recorrer a uma classe base."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Competência",
          "text": "Deduzir T a partir de argumentos sem confundir dedução com conversão."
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
          "text": "Em TypeScript, o tipo genérico geralmente desaparece no JavaScript emitido. Em C++, um template parametriza uma declaração da linguagem. O compilador pode instanciar especializações para argumentos concretos. Isso permite escolher operações conforme o tipo em tempo de compilação. Não é um macro de texto: o compilador verifica semântica e tipos."
        },
        {
          "type": "p",
          "text": "`template<class T>` introduz um parâmetro de tipo T; `class` e `typename` são equivalentes nesta posição. Em `T limit(T value, T max)`, T aparece no retorno e nos parâmetros. `limit(7, 10)` deduz int; `limit(7.0, 10.0)` deduz double. `limit(7, 10.0)` tenta deduzir o mesmo T de dois argumentos conflitantes e não funciona dessa forma. Uma chamada explícita `limit<double>(7, 10.0)` escolhe double e permite conversão do 7. Não significa que todos os templates exigem tipos iguais: podemos declarar dois parâmetros."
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
          "text": "Templates de classe geram tipos: `Bag<int, 4>` e `Bag<int, 8>` são tipos distintos. O segundo argumento pode ser um valor conhecido na compilação. Um membro `T items[N]` usa esse valor na definição; neste exemplo N deve ser positivo. Não suponha que todo template exige alocação dinâmica."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Representação dos parâmetros e resultados do modelo de Templates e instanciação.",
          "simplified": "Modelo de chaves de especialização de Bag<T,N>; não executa compilador nem estima código de máquina."
        }
      ]
    },
    {
      "id": "lab",
      "title": "Bancada de instanciação",
      "kind": "lab",
      "blocks": [
        {
          "type": "p",
          "text": "Diferenciar número de chamadas e especializações por tipo e capacidade."
        },
        {
          "type": "lab",
          "labId": "cpp-templates-lab"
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
          "text": "A instanciação acontece quando a definição é necessária segundo as regras da linguagem. Para templates usados em diversos arquivos, a definição costuma ficar em header, porque o compilador precisa vê-la para instanciar. Uma alternativa para conjunto fechado de tipos é instanciação explícita numa TU e declarações correspondentes. `inline` não é requisito geral para templates. Nomes dependentes são analisados segundo regras específicas; por exemplo `typename T::value_type` informa que o nome dependente representa um tipo. Não memorize exceções agora: procure o primeiro diagnóstico relevante e a cadeia de instanciação."
        },
        {
          "type": "p",
          "text": "Há custo potencial de build e de tamanho do código quando muitas especializações geram trabalho distinto. O linker pode combinar algumas cópias ou o otimizador pode eliminar código; número de especializações não é contagem garantida de funções no binário. Para avaliar, compile um arquivo com usos diferentes, compare símbolos e tamanho com a mesma configuração. Não use templates só para substituir uma função simples."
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
          "title": "Uma regra, dois tipos",
          "code": "#include <iostream>\ntemplate<class T>\nT limit(T value, T max) {\n    return value > max ? max : value;\n}\nint main() {\n    std::cout << limit(7, 5) << \" \" << limit(7.5, 5.0) << \"\\n\";\n}\n",
          "notes": [
            {
              "line": 7,
              "text": "A expressão condicional `condição ? sim : não` seleciona o resultado; cada chamada tem um T concreto. Saída: 5 5."
            }
          ]
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Capacidade no tipo",
          "code": "#include <iostream>\ntemplate<class T, int N>\nstruct Bag {\n    T items[N] {\n    };\n};\nint main() {\n    Bag<int, 3> bag;\n    bag.items[1] = 9;\n    std::cout << bag.items[1] << \"\\n\";\n}\n",
          "notes": [
            {
              "line": 10,
              "text": "N é conhecido na compilação; as chaves vazias inicializam os elementos. Não escreva além de N. Saída: 9."
            }
          ]
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Argumento explícito",
          "code": "#include <iostream>\ntemplate<class T> T twice(T x) {\n    return x+x;\n}\nint main() {\n    std::cout << twice<double>(3) << \"\\n\";\n}\n",
          "notes": [
            {
              "line": 6,
              "text": "O argumento int 3 converte para double após a seleção explícita do template. Saída: 6."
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
          "text": "TArray<int32> é um exemplo de tipo parametrizado na Unreal; a escolha do elemento afeta o código e o armazenamento. Não tente expor templates arbitrários diretamente ao Blueprint: reflexão tem suas regras. Abra um header de container da engine e identifique parâmetros de tipo e de allocator; confirme na versão instalada antes de usar."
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
          "text": "O conjunto fechado pode permitir centralizar instanciações."
        },
        {
          "type": "callout",
          "tone": "pitfall",
          "title": "Verifique o contrato",
          "text": "Um Bag<T,N> usa N positivo e verifica índice menor que N; testa as capacidades 1 e 4 com dois tipos. A definição fica no header ou as especializações permitidas são instanciadas explicitamente. Testo a chamada em duas TUs e o binário sem inferir tamanho pelo número de chamadas."
        },
        {
          "type": "table",
          "head": [
            "Termo",
            "Definição"
          ],
          "rows": [
            [
              "Template parameter",
              "Nome que parametriza uma declaração de template, como T em template<class T>."
            ],
            [
              "Template argument",
              "Tipo ou valor fornecido para um parâmetro de template."
            ],
            [
              "Type deduction",
              "Determinação de argumentos de template a partir da chamada conforme regras de dedução."
            ],
            [
              "Instantiation",
              "Formação de uma especialização a partir de um template quando exigida."
            ],
            [
              "Specialization",
              "Entidade obtida para uma lista concreta de argumentos de template."
            ],
            [
              "Non-type parameter",
              "Parâmetro de template que recebe valor permitido, como um tamanho inteiro."
            ],
            [
              "Dependent name",
              "Nome cujo significado depende de argumento de template."
            ],
            [
              "Explicit instantiation",
              "Pedido explícito de instanciação para argumentos determinados."
            ]
          ]
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "Double não pode aparecer em templates",
      "symptom": "Por que limit(2, 4.0) falha no exemplo?",
      "cause": "A interpretação “Double não pode aparecer em templates” não corresponde ao contrato.",
      "fix": "Cada argumento fornece um T diferente."
    },
    {
      "title": "Para forçar runtime dinâmico",
      "symptom": "Por que definições costumam estar em headers?",
      "cause": "A interpretação “Para forçar runtime dinâmico” não corresponde ao contrato.",
      "fix": "A TU que precisa instanciar geralmente precisa da definição."
    },
    {
      "title": "Uma função virtual",
      "symptom": "O que typename T::value_type indica?",
      "cause": "A interpretação “Uma função virtual” não corresponde ao contrato.",
      "fix": "O compilador precisa distinguir categorias de nomes dependentes."
    },
    {
      "title": "Instanciar todo tipo existente",
      "symptom": "Qual estratégia para só int e float em biblioteca fechada?",
      "cause": "A interpretação “Instanciar todo tipo existente” não corresponde ao contrato.",
      "fix": "O conjunto fechado pode permitir centralizar instanciações."
    }
  ],
  "comprehension": [
    {
      "id": "c-1",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "cpp-templates-c1"
      ],
      "prompt": "O que template<class T> introduz?",
      "options": [
        {
          "text": "Um objeto alocado"
        },
        {
          "text": "Uma classe base"
        },
        {
          "text": "Um parâmetro de tipo",
          "correct": true,
          "why": "T descreve um tipo que será determinado na especialização."
        }
      ],
      "explanation": "T descreve um tipo que será determinado na especialização."
    },
    {
      "id": "c-2",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "cpp-templates-c2"
      ],
      "prompt": "limit(2, 4) deduz qual T?",
      "options": [
        {
          "text": "void"
        },
        {
          "text": "int",
          "correct": true,
          "why": "Os dois literais têm tipo int."
        },
        {
          "text": "double"
        }
      ],
      "explanation": "Os dois literais têm tipo int."
    },
    {
      "id": "c-3",
      "kind": "choice",
      "skill": "trace",
      "concepts": [
        "cpp-templates-c3"
      ],
      "prompt": "Por que limit(2, 4.0) falha no exemplo?",
      "options": [
        {
          "text": "Dedução conflitante para T",
          "correct": true,
          "why": "Cada argumento fornece um T diferente."
        },
        {
          "text": "Double não pode aparecer em templates"
        },
        {
          "text": "Falta namespace"
        }
      ],
      "explanation": "Cada argumento fornece um T diferente."
    },
    {
      "id": "c-4",
      "kind": "choice",
      "skill": "design",
      "concepts": [
        "cpp-templates-c1"
      ],
      "prompt": "Bag<int,3> e Bag<int,4> são?",
      "options": [
        {
          "text": "O mesmo tipo com valor distinto"
        },
        {
          "text": "Duas instâncias do mesmo objeto"
        },
        {
          "text": "Tipos diferentes",
          "correct": true,
          "why": "N é argumento de template e faz parte da especialização."
        }
      ],
      "explanation": "N é argumento de template e faz parte da especialização."
    },
    {
      "id": "c-5",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "cpp-templates-c2"
      ],
      "prompt": "Por que definições costumam estar em headers?",
      "options": [
        {
          "text": "Porque templates são macros"
        },
        {
          "text": "Para que a definição esteja disponível na instanciação",
          "correct": true,
          "why": "A TU que precisa instanciar geralmente precisa da definição."
        },
        {
          "text": "Para forçar runtime dinâmico"
        }
      ],
      "explanation": "A TU que precisa instanciar geralmente precisa da definição."
    },
    {
      "id": "c-6",
      "kind": "choice",
      "skill": "investigate",
      "concepts": [
        "cpp-templates-c3"
      ],
      "prompt": "Qual custo potencial aumenta com especializações?",
      "options": [
        {
          "text": "Tempo de build e tamanho de código",
          "correct": true,
          "why": "Código e trabalho de compilação podem se repetir, sem garantia linear."
        },
        {
          "text": "Apenas RAM do aluno"
        },
        {
          "text": "Sempre latência de rede"
        }
      ],
      "explanation": "Código e trabalho de compilação podem se repetir, sem garantia linear."
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Regra genérica de cura",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-templates-c1",
        "cpp-templates-c3"
      ],
      "prompt": "Implemente limit<T> para retornar o menor entre valor e máximo; main lê dois inteiros e dois doubles e usa a mesma função para os dois tipos. As entradas são fornecidas pela entrada padrão (stdin); use std::cin como no código inicial e escreva somente a saída pedida.",
      "requirements": [
        "Não converta o double para int.",
        "Use um único template de função e imprima os dois resultados."
      ],
      "starter": "#include <iostream>\ntemplate<class T> T limit(T v, T m) {\n    // (void)m só silencia o aviso enquanto o máximo não é usado.\n    (void)m;\n    // Decida qual dos dois valores deve sair, de um modo que sirva a qualquer tipo\n    // comparável.\n    return v;\n}\nint main() {\n    int a{},b{};\n    double c{},d{};\n    if(!(std::cin>>a>>b>>c>>d))return 1;\n    std::cout<<limit(a,b)<<\" \"<<limit(c,d)<<\"\\n\";\n}\n",
      "expectedStdout": "10 2\n",
      "testCases": [
        {
          "label": "Acima do limite",
          "stdin": "12 10 2.5 2\n",
          "expectedStdout": "10 2\n"
        },
        {
          "label": "Abaixo",
          "stdin": "-3 0 1.5 4\n",
          "expectedStdout": "-3 1.5\n"
        },
        {
          "label": "Igual",
          "stdin": "4 4 0.5 0.5\n",
          "expectedStdout": "4 0.5\n"
        }
      ],
      "hints": [
        "T aparece em ambos os parâmetros.",
        "Compare os valores e devolva o menor."
      ],
      "solution": {
        "code": "#include <iostream>\n// O compilador gera uma versão concreta para cada T usado; aqui, int e double.\n// Os dois argumentos precisam deduzir o mesmo tipo.\ntemplate<class T> T limit(T v, T m) {\n    // Devolve o menor. Exige apenas operator> de T e não converte double em int.\n    return v>m?m:v;\n}\nint main() {\n    int a{},b{};\n    double c{},d{};\n    // Lê um par de cada tipo.\n    if(!(std::cin>>a>>b>>c>>d))return 1;\n    // Duas instanciações a partir da mesma definição, sem custo de despacho em\n    // execução.\n    std::cout<<limit(a,b)<<\" \"<<limit(c,d)<<\"\\n\";\n}\n",
        "explanation": "A função mantém o tipo escolhido e não duplica a lógica. Comparar antes de retornar conserva tanto inteiros quanto frações. O contrato é limitado aos valores comparáveis e finitos dos testes."
      }
    },
    {
      "id": "ex-2",
      "title": "Capacidade fixa",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cpp-templates-c2",
        "cpp-templates-c3"
      ],
      "prompt": "Implemente Bag<T,N>::sum() para somar N elementos; main preenche uma bolsa de três inteiros com a entrada. As entradas são fornecidas pela entrada padrão (stdin); use std::cin como no código inicial e escreva somente a saída pedida.",
      "requirements": [
        "Itere apenas pelos N elementos.",
        "Retorne um T inicializado, sem tamanho fixado em 3 dentro do método."
      ],
      "starter": "#include <iostream>\ntemplate<class T,int N> struct Bag {\n    T items[N] {\n    };\n    T sum()const{\n        // Prepare um acumulador do mesmo tipo dos itens, com valor inicial.\n\n        // Percorra os elementos, usando o tamanho que o próprio template conhece.\n\n        // Entregue o total; o return deste ponto precisa refletir o acumulado.\n        return T{};\n    }\n};\nint main() {\n    Bag<int,3> b;\n    for(int& x:b.items)if(!(std::cin>>x))return 1;\n    std::cout<<b.sum()<<\"\\n\";\n}\n",
      "expectedStdout": "6\n",
      "testCases": [
        {
          "label": "Valores mistos",
          "stdin": "1 2 3\n",
          "expectedStdout": "6\n"
        },
        {
          "label": "Negativos",
          "stdin": "-3 1 0\n",
          "expectedStdout": "-2\n"
        },
        {
          "label": "Zeros",
          "stdin": "0 0 5\n",
          "expectedStdout": "5\n"
        }
      ],
      "hints": [
        "T{} inicializa o acumulador.",
        "Use i < N."
      ],
      "solution": {
        "code": "#include <iostream>\n// T é o tipo dos itens e N é um valor conhecido na compilação.\ntemplate<class T,int N> struct Bag {\n    // Armazenamento embutido no objeto, sem heap; as chaves zeram os elementos.\n    T items[N] {\n    };\n    // total{} inicializa por valor, o que para números significa zero.\n    T sum()const{T total{};\n    // N delimita o laço, então a função serve a qualquer capacidade.\n    for(int i=0;i<N;++i)total+=items[i];\n    // Devolve por valor; sum const não altera a bolsa.\n    return total;\n    }\n};\nint main() {\n    Bag<int,3> b;\n    // Referências permitem preencher o array original.\n    for(int& x:b.items)if(!(std::cin>>x))return 1;\n    std::cout<<b.sum()<<\"\\n\";\n}\n",
        "explanation": "N é parte do tipo, portanto sum funciona para outras capacidades positivas sem reescrever o laço. O acumulador começa em T{}; os testes usam inteiros pequenos para evitar overflow."
      }
    }
  ],
  "unrealTasks": [
    {
      "id": "field-ue",
      "title": "Inspeção de uso na Unreal",
      "env": "unreal",
      "goal": "TArray<int32> é um exemplo de tipo parametrizado na Unreal; a escolha do elemento afeta o código e o armazenamento. Não tente expor templates arbitrários diretamente ao Blueprint: reflexão tem suas regras. Abra um header de container da engine e identifique parâmetros de tipo e de allocator; confirme na versão instalada antes de usar.",
      "steps": [
        "Abra um projeto descartável e identifique a versão e a configuração de build.",
        "TArray<int32> é um exemplo de tipo parametrizado na Unreal; a escolha do elemento afeta o código e o armazenamento. Não tente expor templates arbitrários diretamente ao Blueprint: reflexão tem suas regras. Abra um header de container da engine e identifique parâmetros de tipo e de allocator; confirme na versão instalada antes de usar.",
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
      "goal": "Implemente uma bolsa de tamanho fixo com inserção que retorna sucesso ou falha. Teste zero itens, cheio, tentativa extra e dois tipos. Defenda por que não alocar por inserção.",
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
      "text": "Implemente uma bolsa de tamanho fixo com inserção que retorna sucesso ou falha. Teste zero itens, cheio, tentativa extra e dois tipos. Defenda por que não alocar por inserção.",
      "open": true
    },
    {
      "id": "investigate",
      "title": "Defesa de engenharia",
      "text": "Projete um template de inventário com capacidade fixa e tipos diferentes. Explique como testar N=1, N=4 e a separação em arquivos.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice-1",
      "kind": "choice",
      "skill": "design",
      "concepts": [
        "cpp-templates-c1"
      ],
      "prompt": "Como escolher double explicitamente em twice(3)?",
      "options": [
        {
          "text": "twice(3)::double"
        },
        {
          "text": "double::twice(3)"
        },
        {
          "text": "twice<double>(3)",
          "correct": true,
          "why": "Argumentos de template podem ser escritos entre < e >."
        }
      ],
      "explanation": "Argumentos de template podem ser escritos entre < e >."
    },
    {
      "id": "m-choice-2",
      "kind": "choice",
      "skill": "review",
      "concepts": [
        "cpp-templates-c2"
      ],
      "prompt": "O que typename T::value_type indica?",
      "options": [
        {
          "text": "Uma referência nula"
        },
        {
          "text": "O nome dependente representa um tipo",
          "correct": true,
          "why": "O compilador precisa distinguir categorias de nomes dependentes."
        },
        {
          "text": "Uma função virtual"
        }
      ],
      "explanation": "O compilador precisa distinguir categorias de nomes dependentes."
    },
    {
      "id": "m-choice-3",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "cpp-templates-c3"
      ],
      "prompt": "Qual estratégia para só int e float em biblioteca fechada?",
      "options": [
        {
          "text": "Considerar instanciação explícita e testar linking",
          "correct": true,
          "why": "O conjunto fechado pode permitir centralizar instanciações."
        },
        {
          "text": "Instanciar todo tipo existente"
        },
        {
          "text": "Usar reinterpret_cast"
        }
      ],
      "explanation": "O conjunto fechado pode permitir centralizar instanciações."
    },
    {
      "id": "m-predict",
      "kind": "predict",
      "skill": "trace",
      "concepts": [
        "cpp-templates-c1"
      ],
      "prompt": "Quantos elementos tem Bag<int,7> com items[N]?",
      "accept": [
        "7"
      ],
      "explanation": "N determina a extensão do array.",
      "placeholder": "resposta"
    },
    {
      "id": "m-multi",
      "kind": "multi",
      "skill": "review",
      "concepts": [
        "cpp-templates-c2"
      ],
      "prompt": "Selecione as afirmações corretas: Templates e instanciação.",
      "options": [
        {
          "text": "Especializações podem ser otimizadas ou combinadas",
          "correct": true,
          "why": "O número de chamadas não corresponde diretamente ao código emitido."
        },
        {
          "text": "Cada chamada sempre gera nova função"
        },
        {
          "text": "Um parâmetro de valor N pode distinguir tipos de classe template.",
          "correct": true,
          "why": "Um parâmetro de valor N pode distinguir tipos de classe template. Esse contrato está explicado no modelo mental."
        },
        {
          "text": "Template sempre executa mais rápido"
        }
      ],
      "explanation": "O número de chamadas não corresponde diretamente ao código emitido. Um parâmetro de valor N pode distinguir tipos de classe template."
    },
    {
      "id": "m-order",
      "kind": "order",
      "skill": "trace",
      "concepts": [
        "cpp-templates-c3"
      ],
      "prompt": "Organize a sequência de trabalho para Templates e instanciação conforme o procedimento praticado.",
      "items": [
        "Deduzir ou fornecer argumentos de template",
        "Substituir parâmetros na declaração candidata",
        "Verificar viabilidade e escolher especialização",
        "Instanciar definição quando exigido"
      ],
      "explanation": "A sequência começa por deduzir ou fornecer argumentos de template e termina por instanciar definição quando exigido."
    },
    {
      "id": "m-debug",
      "kind": "lines",
      "skill": "debug",
      "concepts": [
        "cpp-templates-c2"
      ],
      "prompt": "A chamada deve aceitar dois doubles sem truncamento. A dedução conflitante é o defeito; marque a linha da chamada.",
      "code": {
        "context": "cpp-standard",
        "title": "Revisão independente — trecho, não programa completo",
        "code": "template<class T> T minOf(T a, T b) { return a < b ? a : b; }\nint main() {\n    double x = minOf(2, 3.5);\n    (void)x;\n}"
      },
      "correctLines": [
        3
      ],
      "explanation": "A chamada fornece int e double para o mesmo T. Use argumentos coerentes ou minOf<double>(2, 3.5) para selecionar double explicitamente."
    },
    {
      "id": "m-open",
      "kind": "open",
      "skill": "investigate",
      "concepts": [
        "cpp-templates-c3"
      ],
      "prompt": "Projete um template de inventário com capacidade fixa e tipos diferentes. Explique como testar N=1, N=4 e a separação em arquivos.",
      "rubric": [
        "Justifica parâmetro de tipo e de valor",
        "Define limites e acesso seguro",
        "Explica visibilidade da definição e teste de linking"
      ],
      "modelAnswer": "Um Bag<T,N> usa N positivo e verifica índice menor que N; testa as capacidades 1 e 4 com dois tipos. A definição fica no header ou as especializações permitidas são instanciadas explicitamente. Testo a chamada em duas TUs e o binário sem inferir tamanho pelo número de chamadas.",
      "explanation": "Um Bag<T,N> usa N positivo e verifica índice menor que N; testa as capacidades 1 e 4 com dois tipos. A definição fica no header ou as especializações permitidas são instanciadas explicitamente. Testo a chamada em duas TUs e o binário sem inferir tamanho pelo número de chamadas."
    }
  ],
  "summary": [
    "Deduzir T a partir de argumentos sem confundir dedução com conversão.",
    "Relacionar especializações concretas à compilação e ao linking.",
    "Projetar tipos genéricos e parâmetros de valor sem duplicação manual.",
    "Argumentos de template podem ser escritos entre < e >.",
    "O compilador precisa distinguir categorias de nomes dependentes."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "Explique Template parameter.",
      "back": "Nome que parametriza uma declaração de template, como T em template<class T>.",
      "concepts": [
        "cpp-templates-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "Explique Template argument.",
      "back": "Tipo ou valor fornecido para um parâmetro de template.",
      "concepts": [
        "cpp-templates-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "Explique Type deduction.",
      "back": "Determinação de argumentos de template a partir da chamada conforme regras de dedução.",
      "concepts": [
        "cpp-templates-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "Explique Instantiation.",
      "back": "Formação de uma especialização a partir de um template quando exigida.",
      "concepts": [
        "cpp-templates-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "Explique Specialization.",
      "back": "Entidade obtida para uma lista concreta de argumentos de template.",
      "concepts": [
        "cpp-templates-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "Explique Non-type parameter.",
      "back": "Parâmetro de template que recebe valor permitido, como um tamanho inteiro.",
      "concepts": [
        "cpp-templates-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "Explique Dependent name.",
      "back": "Nome cujo significado depende de argumento de template.",
      "concepts": [
        "cpp-templates-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "Explique Explicit instantiation.",
      "back": "Pedido explícito de instanciação para argumentos determinados.",
      "concepts": [
        "cpp-templates-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cpp-templates-term-1",
      "term": "Template parameter",
      "definition": "Nome que parametriza uma declaração de template, como T em template<class T>.",
      "usage": "The template parameter determines the element type."
    },
    {
      "id": "cpp-templates-term-2",
      "term": "Template argument",
      "definition": "Tipo ou valor fornecido para um parâmetro de template.",
      "usage": "Pass int as the template argument."
    },
    {
      "id": "cpp-templates-term-3",
      "term": "Type deduction",
      "definition": "Determinação de argumentos de template a partir da chamada conforme regras de dedução.",
      "usage": "Type deduction fails for conflicting arguments."
    },
    {
      "id": "cpp-templates-term-4",
      "term": "Instantiation",
      "definition": "Formação de uma especialização a partir de um template quando exigida.",
      "usage": "Instantiation happens when the definition is needed."
    },
    {
      "id": "cpp-templates-term-5",
      "term": "Specialization",
      "definition": "Entidade obtida para uma lista concreta de argumentos de template.",
      "usage": "The int specialization has a separate type."
    },
    {
      "id": "cpp-templates-term-6",
      "term": "Non-type parameter",
      "definition": "Parâmetro de template que recebe valor permitido, como um tamanho inteiro.",
      "usage": "Make the capacity a non-type template parameter."
    },
    {
      "id": "cpp-templates-term-7",
      "term": "Dependent name",
      "definition": "Nome cujo significado depende de argumento de template.",
      "usage": "A dependent name may require typename."
    },
    {
      "id": "cpp-templates-term-8",
      "term": "Explicit instantiation",
      "definition": "Pedido explícito de instanciação para argumentos determinados.",
      "usage": "Explicit instantiation can centralize code generation."
    }
  ],
  "references": [
    {
      "title": "C++20 — implicit instantiation",
      "url": "https://timsong-cpp.github.io/cppwp/n4861/temp.inst",
      "source": "ISO C++"
    },
    {
      "title": "C++20 — template argument deduction",
      "url": "https://timsong-cpp.github.io/cppwp/n4861/temp.deduct",
      "source": "ISO C++"
    },
    {
      "title": "Class template",
      "url": "https://en.cppreference.com/w/cpp/language/class_template",
      "source": "cppreference"
    },
    {
      "title": "Function template",
      "url": "https://en.cppreference.com/w/cpp/language/function_template",
      "source": "cppreference"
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
