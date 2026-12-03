import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cpp-memory-layout",
  "areaId": "modern-cpp",
  "title": "Layout de memória e cache",
  "subtitle": "Calcular alinhamento e padding num modelo e medir sizeof/alignof reais. Explicar interferência entre threads e distinguir modelo de medição.",
  "tier": "avancado",
  "layers": [
    "fundamentos",
    "custos",
    "cpp-padrao",
    "internals"
  ],
  "duration": 90,
  "objectives": [
    "Calcular alinhamento e padding num modelo e medir sizeof/alignof reais.",
    "Relacionar padrão de acesso a linhas de cache e tráfego estimado.",
    "Explicar interferência entre threads e distinguir modelo de medição.",
    "Defender uma decisão técnica e verificar o comportamento em exemplos reais."
  ],
  "prerequisites": [
    {
      "lessonId": "cpp-types-memory",
      "text": "Concluir cpp-types-memory antes desta aula."
    }
  ],
  "concepts": [
    "cpp-memory-layout-c1",
    "cpp-memory-layout-c2",
    "cpp-memory-layout-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "Problema de gameplay",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Uma atualização de NPCs percorre 50 mil entidades. O cálculo é simples, mas a CPU fica esperando dados. Antes de tentar otimizar a expressão aritmética, descubra o que está sendo carregado e quais bytes realmente são usados."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Competência",
          "text": "Calcular alinhamento e padding num modelo e medir sizeof/alignof reais."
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
          "text": "Bytes são endereçados; alinhamento é a condição sobre o endereço inicial de um objeto. No modelo de campos com tamanho e alinhamento 1,4,8, cada membro começa no menor endereço disponível que satisfaz seu alinhamento. O tamanho total é arredondado para respeitar alinhamento da estrutura em arrays. `sizeof` mede o tamanho em bytes C++; `alignof` a exigência de alinhamento. A fórmula pedagógica roundUp(x,a) = ((x+a-1)/a)*a usa divisão inteira para valores não negativos e alinhamento positivo; cuidado com overflow em código real."
        },
        {
          "type": "p",
          "text": "Exemplo hipotético: char (1), double (8), char (1). Offsets 0,8,16, tamanho 24 em ABI com double alinhado a 8. Reordenando double,char,char: offsets 0,8,9, tamanho 16. O layout real deve ser medido no compilador e configuração usados. `offsetof` é indicado para tipos standard-layout; não presuma layout de classe polimórfica. `alignas` pode aumentar exigência de alinhamento, não ignorar alinhamento natural."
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
          "text": "Caches mantêm dados próximos aos núcleos e transferem blocos (linhas). Modelo: linhas de 64 bytes, base alinhada, entidades com stride 32, leitura de 4 bytes no início de cada entidade. Dois objetos cabem por linha; percorrer 64 entidades toca 32 linhas (2048 bytes de cobertura). Isso não mede misses nem bandwidth real: prefetch, cache já quente, associatividade, hierarquia e acessos cruzando linha alteram resultado. Temporal locality é reutilizar dado; spatial locality é acessar vizinhos."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Representação dos parâmetros e resultados do modelo de Layout de memória e cache.",
          "simplified": "Base alinhada, leitura de um byte por elemento em percurso crescente; não representa caches reais, misses, prefetch ou tempo."
        }
      ]
    },
    {
      "id": "lab",
      "title": "Inspetor de cobertura de cache",
      "kind": "lab",
      "blocks": [
        {
          "type": "p",
          "text": "Observar linhas e bytes cobertos quando stride e quantidade mudam."
        },
        {
          "type": "lab",
          "labId": "cpp-memory-layout-lab"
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
          "text": "Em false sharing, threads escrevem em objetos distintos que compartilham linha coerente. Mesmo sem data race entre objetos separados, transferência/invalidação de linha pode custar caro. Separação via padding/alinhamento ou acumulação local pode ajudar. `std::hardware_destructive_interference_size` é uma constante de implementação quando disponível, não leitura universal do hardware em runtime. Não ensine 64 bytes como lei do C++."
        },
        {
          "type": "p",
          "text": "Para medir, mantenha mesmo conjunto de dados e operações, varie layout ou stride isoladamente, compare tempo e eventos de hardware disponíveis. Controle aquecimento e otimizador: resultado deve ser observável. Reduzir sizeof pode melhorar localidade, mas alinhar tudo a 64 pode aumentar working set e piorar cache. Preserve contratos de serialização: nunca mude layout binário externo por acidente."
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
          "title": "Medir, não adivinhar",
          "code": "#include <iostream>\nstruct A {\n    char a;\n    double b;\n    char c;\n};\nstruct B {\n    double b;\n    char a,c;\n};\nint main() {\n    std::cout<<sizeof(A)<<\" \"<<sizeof(B)<<\"\\n\";\n}\n",
          "notes": [
            {
              "line": 12,
              "text": "Em x64 comum, 24 16; confirme na máquina. O padrão não impõe esses números."
            }
          ]
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Alinhamento explícito",
          "code": "#include <iostream>\nstruct alignas(32) Block {int v;\n};\nint main() {\n    std::cout<<(alignof(Block)>=32)<<\" \"<<(sizeof(Block)%alignof(Block)==0)<<\"\\n\";\n}\n",
          "notes": [
            {
              "line": 5,
              "text": "Saída 1 1 se alinhamento 32 for suportado. Tamanho de array deve preservar alinhamento dos elementos."
            }
          ]
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Linhas hipotéticas",
          "code": "#include <iostream>\nint main() {\n    int touched=0,previous=-1;\n    for(int i=0;i<8;++i) {\n        int line=i*16/64;\n        if(line!=previous) {\n            ++touched;\n            previous=line;\n        }\n    }\n    std::cout<<touched<<\"\\n\";\n}\n",
          "notes": [
            {
              "line": 11,
              "text": "Saída 2 no modelo de leitura de um byte por elemento. Não é contador de cache miss."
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
          "text": "Inspecione tamanho e alinhamento de uma struct C++ comum em módulo Unreal instalado. Use sizeof/alignof no debugger e compare dois layouts. Para propriedades refletidas e dados persistentes, não altere ordem como otimização automática; verifique compatibilidade e profiling."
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
          "text": "Mudanças de layout podem quebrar dados externos."
        },
        {
          "type": "callout",
          "tone": "pitfall",
          "title": "Verifique o contrato",
          "text": "Primeiro garanto que cada contador possui escritor único e leitura sincronizada. Comparo layout junto com layout separado e acumulação local, usando mesmas operações, threads, afinidade quando viável e repetição. Só atribuo ganho a false sharing com evidências adicionais, não ao tamanho isolado."
        },
        {
          "type": "table",
          "head": [
            "Termo",
            "Definição"
          ],
          "rows": [
            [
              "Alignment",
              "Restrição de endereço de armazenamento para um tipo ou objeto."
            ],
            [
              "Padding",
              "Bytes de preenchimento entre membros ou ao final do objeto."
            ],
            [
              "Stride",
              "Distância em bytes entre posições consecutivas de um percurso."
            ],
            [
              "Cache line",
              "Unidade de transferência ou armazenamento típica do cache, dependente da arquitetura."
            ],
            [
              "Spatial locality",
              "Tendência de acessar endereços próximos."
            ],
            [
              "Temporal locality",
              "Tendência de reutilizar dados em intervalo curto."
            ],
            [
              "False sharing",
              "Interferência de coerência entre núcleos que modificam dados distintos na mesma linha."
            ],
            [
              "Working set",
              "Conjunto de dados ativos durante intervalo de processamento."
            ]
          ]
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "Tamanho de VRAM",
      "symptom": "O que alignof informa?",
      "cause": "A interpretação “Tamanho de VRAM” não corresponde ao contrato.",
      "fix": "Alinhamento restringe posição inicial."
    },
    {
      "title": "Dois ponteiros iguais",
      "symptom": "O que é false sharing?",
      "cause": "A interpretação “Dois ponteiros iguais” não corresponde ao contrato.",
      "fix": "Coerência opera em granularidade de linha, não só em objetos."
    },
    {
      "title": "Mudar CPU e cena simultaneamente",
      "symptom": "Qual experimento isola layout?",
      "cause": "A interpretação “Mudar CPU e cena simultaneamente” não corresponde ao contrato.",
      "fix": "Controle outras variáveis e meça."
    },
    {
      "title": "Sempre gravar bytes crus",
      "symptom": "Qual cuidado ao reordenar estrutura persistida?",
      "cause": "A interpretação “Sempre gravar bytes crus” não corresponde ao contrato.",
      "fix": "Mudanças de layout podem quebrar dados externos."
    }
  ],
  "comprehension": [
    {
      "id": "c-1",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "cpp-memory-layout-c1"
      ],
      "prompt": "Qual operador mede bytes de um tipo?",
      "options": [
        {
          "text": "decltype"
        },
        {
          "text": "sizeof",
          "correct": true,
          "why": "sizeof mede tamanho, que pode incluir padding."
        },
        {
          "text": "alignof"
        }
      ],
      "explanation": "sizeof mede tamanho, que pode incluir padding."
    },
    {
      "id": "c-2",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "cpp-memory-layout-c2"
      ],
      "prompt": "Por que há padding final?",
      "options": [
        {
          "text": "Preservar alinhamento dos elementos em array",
          "correct": true,
          "why": "O stride de objetos em array deve respeitar alinhamento."
        },
        {
          "text": "Guardar automaticamente um ponteiro"
        },
        {
          "text": "Eliminar cache misses"
        }
      ],
      "explanation": "O stride de objetos em array deve respeitar alinhamento."
    },
    {
      "id": "c-3",
      "kind": "choice",
      "skill": "trace",
      "concepts": [
        "cpp-memory-layout-c3"
      ],
      "prompt": "O que alignof informa?",
      "options": [
        {
          "text": "Tamanho de VRAM"
        },
        {
          "text": "Contagem de membros"
        },
        {
          "text": "Exigência de alinhamento",
          "correct": true,
          "why": "Alinhamento restringe posição inicial."
        }
      ],
      "explanation": "Alinhamento restringe posição inicial."
    },
    {
      "id": "c-4",
      "kind": "choice",
      "skill": "design",
      "concepts": [
        "cpp-memory-layout-c1"
      ],
      "prompt": "Por que stride alto pode desperdiçar cobertura?",
      "options": [
        {
          "text": "Toda linha fica vazia"
        },
        {
          "text": "Linhas carregadas incluem bytes não usados",
          "correct": true,
          "why": "O acesso usa apenas parte das linhas cobertas."
        },
        {
          "text": "O C++ deixa de compilar"
        }
      ],
      "explanation": "O acesso usa apenas parte das linhas cobertas."
    },
    {
      "id": "c-5",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "cpp-memory-layout-c2"
      ],
      "prompt": "O que é false sharing?",
      "options": [
        {
          "text": "Escritas em dados distintos na mesma linha coerente",
          "correct": true,
          "why": "Coerência opera em granularidade de linha, não só em objetos."
        },
        {
          "text": "Dois ponteiros iguais"
        },
        {
          "text": "Leitura do mesmo const int"
        }
      ],
      "explanation": "Coerência opera em granularidade de linha, não só em objetos."
    },
    {
      "id": "c-6",
      "kind": "choice",
      "skill": "investigate",
      "concepts": [
        "cpp-memory-layout-c3"
      ],
      "prompt": "Linhas tocadas equivalem a cache misses?",
      "options": [
        {
          "text": "Sim em todo processador"
        },
        {
          "text": "Apenas no PS5"
        },
        {
          "text": "Não",
          "correct": true,
          "why": "Cache quente, prefetch e reutilização afetam misses."
        }
      ],
      "explanation": "Cache quente, prefetch e reutilização afetam misses."
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Arredondar offset",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-memory-layout-c1",
        "cpp-memory-layout-c3"
      ],
      "prompt": "Leia offset não negativo e alinhamento positivo; implemente roundUp com a menor posição múltipla de a que não seja menor que x. Entradas pequenas. As entradas são fornecidas pela entrada padrão (stdin); use std::cin como no código inicial e escreva somente a saída pedida.",
      "requirements": [
        "Preserve offset já alinhado.",
        "Não arredonde para baixo."
      ],
      "starter": "#include <iostream>\nint roundUp(int x,int a) {\n    // Descubra se x já está em um múltiplo de a.\n\n    // Se não estiver, avance até o próximo múltiplo; o cálculo abaixo recua.\n    return x/a*a;\n}\nint main() {\n    int x{},a{};\n    if(!(std::cin>>x>>a)||x<0||a<=0)return 1;\n    std::cout<<roundUp(x,a)<<\"\\n\";\n}\n",
      "expectedStdout": "8\n",
      "testCases": [
        {
          "label": "Desalinhado",
          "stdin": "5 8\n",
          "expectedStdout": "8\n"
        },
        {
          "label": "Já alinhado",
          "stdin": "16 8\n",
          "expectedStdout": "16\n"
        },
        {
          "label": "Zero",
          "stdin": "0 4\n",
          "expectedStdout": "0\n"
        }
      ],
      "hints": [
        "Calcule o resto com %.",
        "Se resto é zero, não some nada."
      ],
      "solution": {
        "code": "#include <iostream>\nint roundUp(int x,int a) {\n    // O resto é a distância desde o múltiplo anterior.\n    int r=x%a;\n    // Alinhado fica como está; senão, soma o que falta. Em alocadores, é este passo\n    // que cria o padding antes de um objeto.\n    return r==0?x:x+a-r;\n}\nint main() {\n    int x{},a{};\n    // Rejeita alinhamento zero, que causaria divisão por zero.\n    if(!(std::cin>>x>>a)||x<0||a<=0)return 1;\n    // Exibe o offset alinhado.\n    std::cout<<roundUp(x,a)<<\"\\n\";\n}\n",
        "explanation": "O resto informa o quanto já avançamos dentro do múltiplo. Somar a diferença somente quando necessária preserva alinhamento e evita padding extra; domínio de entrada limita overflow."
      }
    },
    {
      "id": "ex-2",
      "title": "Cobertura de linhas",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cpp-memory-layout-c2",
        "cpp-memory-layout-c3"
      ],
      "prompt": "Leia n, stride e lineSize positivos (n pode ser zero). Modelo de um byte por elemento a partir de endereço zero. Conte linhas distintas no percurso crescente. As entradas são fornecidas pela entrada padrão (stdin); use std::cin como no código inicial e escreva somente a saída pedida.",
      "requirements": [
        "Retorne zero para n=0.",
        "Conte mudança de índice de linha, não cada elemento."
      ],
      "starter": "#include <iostream>\nint main() {\n    int n{},s{},l{};\n    if(!(std::cin>>n>>s>>l)||n<0||s<=0||l<=0)return 1;\n    // Prepare o que precisa ser lembrado entre um elemento e o próximo.\n\n    // Para cada elemento, descubra em qual linha de cache o endereço dele cai.\n\n    // Conte uma linha apenas quando ela ainda não tiver sido contada.\n\n    // Exiba a contagem no lugar do valor abaixo.\n    std::cout<<n<<\"\\n\";\n}\n",
      "expectedStdout": "2\n",
      "testCases": [
        {
          "label": "Contíguo",
          "stdin": "8 16 64\n",
          "expectedStdout": "2\n"
        },
        {
          "label": "Esparso",
          "stdin": "4 128 64\n",
          "expectedStdout": "4\n"
        },
        {
          "label": "Vazio",
          "stdin": "0 4 64\n",
          "expectedStdout": "0\n"
        },
        {
          "label": "Cruza limite",
          "stdin": "5 20 64\n",
          "expectedStdout": "2\n"
        }
      ],
      "hints": [
        "Endereço do elemento i = i*stride.",
        "Compare line com previous iniciado em -1."
      ],
      "solution": {
        "code": "#include <iostream>\nint main() {\n    int n{},s{},l{};\n    if(!(std::cin>>n>>s>>l)||n<0||s<=0||l<=0)return 1;\n    // previous começa com um índice impossível, para a primeira linha ser contada.\n    int count=0,previous=-1;\n    // Percorre os elementos em endereços crescentes; com n zero, não executa.\n    for(int i=0;i<n;++i) {\n        // i*s é o endereço no modelo; a divisão inteira dá o índice da linha.\n        int line=i*s/l;\n        // Como os endereços só crescem, basta comparar com a linha anterior.\n        if(line!=previous) {\n            // Nova linha tocada.\n            ++count;\n            // Memoriza para os próximos elementos da mesma linha, que não somam.\n            previous=line;\n        }\n    }\n    // Estimativa do modelo, não uma medição de cache real.\n    std::cout<<count<<\"\\n\";\n}\n",
        "explanation": "A divisão inteira mapeia cada endereço para índice de linha. Como o acesso cresce monotonamente, contar mudanças basta. A métrica é cobertura, não quantidade de faltas de cache."
      }
    }
  ],
  "unrealTasks": [
    {
      "id": "field-ue",
      "title": "Inspeção de uso na Unreal",
      "env": "unreal",
      "goal": "Inspecione tamanho e alinhamento de uma struct C++ comum em módulo Unreal instalado. Use sizeof/alignof no debugger e compare dois layouts. Para propriedades refletidas e dados persistentes, não altere ordem como otimização automática; verifique compatibilidade e profiling.",
      "steps": [
        "Abra um projeto descartável e identifique a versão e a configuração de build.",
        "Inspecione tamanho e alinhamento de uma struct C++ comum em módulo Unreal instalado. Use sizeof/alignof no debugger e compare dois layouts. Para propriedades refletidas e dados persistentes, não altere ordem como otimização automática; verifique compatibilidade e profiling.",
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
      "goal": "Construa duas representações de NPC com mesmo estado lógico, compare sizeof e cobertura de cache estimada. Depois faça benchmark real no seu hardware e documente dados, flags e variabilidade.",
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
      "text": "Construa duas representações de NPC com mesmo estado lógico, compare sizeof e cobertura de cache estimada. Depois faça benchmark real no seu hardware e documente dados, flags e variabilidade.",
      "open": true
    },
    {
      "id": "investigate",
      "title": "Defesa de engenharia",
      "text": "Duas threads atualizam contadores diferentes no mesmo cache line. Proponha duas soluções e um benchmark que não confunda false sharing com data race.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice-1",
      "kind": "choice",
      "skill": "design",
      "concepts": [
        "cpp-memory-layout-c1"
      ],
      "prompt": "Qual problema de alignas(64) em todas as entidades?",
      "options": [
        {
          "text": "Impede construção"
        },
        {
          "text": "Pode aumentar working set",
          "correct": true,
          "why": "Mais padding pode prejudicar localidade."
        },
        {
          "text": "Sempre reduz memória"
        }
      ],
      "explanation": "Mais padding pode prejudicar localidade."
    },
    {
      "id": "m-choice-2",
      "kind": "choice",
      "skill": "review",
      "concepts": [
        "cpp-memory-layout-c2"
      ],
      "prompt": "Qual experimento isola layout?",
      "options": [
        {
          "text": "Mesmo workload e configuração, variar layout",
          "correct": true,
          "why": "Controle outras variáveis e meça."
        },
        {
          "text": "Mudar CPU e cena simultaneamente"
        },
        {
          "text": "Comparar apenas sizeof"
        }
      ],
      "explanation": "Controle outras variáveis e meça."
    },
    {
      "id": "m-choice-3",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "cpp-memory-layout-c3"
      ],
      "prompt": "Qual cuidado ao reordenar estrutura persistida?",
      "options": [
        {
          "text": "Sempre gravar bytes crus"
        },
        {
          "text": "Ignorar versões"
        },
        {
          "text": "Verificar contrato de serialização",
          "correct": true,
          "why": "Mudanças de layout podem quebrar dados externos."
        }
      ],
      "explanation": "Mudanças de layout podem quebrar dados externos."
    },
    {
      "id": "m-predict",
      "kind": "predict",
      "skill": "trace",
      "concepts": [
        "cpp-memory-layout-c1"
      ],
      "prompt": "roundUp(17,8) retorna quanto?",
      "accept": [
        "24"
      ],
      "explanation": "Próximo múltiplo de oito é 24.",
      "placeholder": "resposta"
    },
    {
      "id": "m-multi",
      "kind": "multi",
      "skill": "review",
      "concepts": [
        "cpp-memory-layout-c2"
      ],
      "prompt": "Selecione as afirmações corretas: Layout de memória e cache.",
      "options": [
        {
          "text": "É hipótese útil, não garantia do padrão",
          "correct": true,
          "why": "Arquitetura e implementação determinam o valor real."
        },
        {
          "text": "É garantido pelo C++"
        },
        {
          "text": "sizeof de uma struct pode incluir padding.",
          "correct": true,
          "why": "sizeof de uma struct pode incluir padding. Esse contrato está explicado no modelo mental."
        },
        {
          "text": "Toda GPU usa igual"
        }
      ],
      "explanation": "Arquitetura e implementação determinam o valor real. sizeof de uma struct pode incluir padding."
    },
    {
      "id": "m-order",
      "kind": "order",
      "skill": "trace",
      "concepts": [
        "cpp-memory-layout-c3"
      ],
      "prompt": "Organize a sequência de trabalho para Layout de memória e cache conforme o procedimento praticado.",
      "items": [
        "Identificar tamanho e alinhamento de cada campo",
        "Calcular offsets e padding no modelo",
        "Medir sizeof/alignof no alvo",
        "Comparar tráfego e desempenho em workload controlado"
      ],
      "explanation": "A sequência começa por identificar tamanho e alinhamento de cada campo e termina por comparar tráfego e desempenho em workload controlado."
    },
    {
      "id": "m-debug",
      "kind": "lines",
      "skill": "debug",
      "concepts": [
        "cpp-memory-layout-c2"
      ],
      "prompt": "A função deve arredondar 5 para alinhamento 8, nunca para baixo. Marque a linha de cálculo incorreta.",
      "code": {
        "context": "cpp-standard",
        "title": "Revisão independente — trecho, não programa completo",
        "code": "int alignUp(int offset, int alignment) {\n    return offset / alignment * alignment;\n}"
      },
      "correctLines": [
        2
      ],
      "explanation": "A expressão trunca para baixo. Calcule o resto e some alignment-resto se necessário; domínio deve garantir alinhamento positivo e ausência de overflow."
    },
    {
      "id": "m-open",
      "kind": "open",
      "skill": "investigate",
      "concepts": [
        "cpp-memory-layout-c3"
      ],
      "prompt": "Duas threads atualizam contadores diferentes no mesmo cache line. Proponha duas soluções e um benchmark que não confunda false sharing com data race.",
      "rubric": [
        "Distingue objetos separados de linha compartilhada",
        "Propõe acumulação local e/ou separação",
        "Controla workload e mede repetidamente"
      ],
      "modelAnswer": "Primeiro garanto que cada contador possui escritor único e leitura sincronizada. Comparo layout junto com layout separado e acumulação local, usando mesmas operações, threads, afinidade quando viável e repetição. Só atribuo ganho a false sharing com evidências adicionais, não ao tamanho isolado.",
      "explanation": "Primeiro garanto que cada contador possui escritor único e leitura sincronizada. Comparo layout junto com layout separado e acumulação local, usando mesmas operações, threads, afinidade quando viável e repetição. Só atribuo ganho a false sharing com evidências adicionais, não ao tamanho isolado."
    }
  ],
  "summary": [
    "Calcular alinhamento e padding num modelo e medir sizeof/alignof reais.",
    "Relacionar padrão de acesso a linhas de cache e tráfego estimado.",
    "Explicar interferência entre threads e distinguir modelo de medição.",
    "Mais padding pode prejudicar localidade.",
    "Controle outras variáveis e meça."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "Explique Alignment.",
      "back": "Restrição de endereço de armazenamento para um tipo ou objeto.",
      "concepts": [
        "cpp-memory-layout-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "Explique Padding.",
      "back": "Bytes de preenchimento entre membros ou ao final do objeto.",
      "concepts": [
        "cpp-memory-layout-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "Explique Stride.",
      "back": "Distância em bytes entre posições consecutivas de um percurso.",
      "concepts": [
        "cpp-memory-layout-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "Explique Cache line.",
      "back": "Unidade de transferência ou armazenamento típica do cache, dependente da arquitetura.",
      "concepts": [
        "cpp-memory-layout-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "Explique Spatial locality.",
      "back": "Tendência de acessar endereços próximos.",
      "concepts": [
        "cpp-memory-layout-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "Explique Temporal locality.",
      "back": "Tendência de reutilizar dados em intervalo curto.",
      "concepts": [
        "cpp-memory-layout-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "Explique False sharing.",
      "back": "Interferência de coerência entre núcleos que modificam dados distintos na mesma linha.",
      "concepts": [
        "cpp-memory-layout-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "Explique Working set.",
      "back": "Conjunto de dados ativos durante intervalo de processamento.",
      "concepts": [
        "cpp-memory-layout-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cpp-memory-layout-term-1",
      "term": "Alignment",
      "definition": "Restrição de endereço de armazenamento para um tipo ou objeto.",
      "usage": "The object must satisfy its alignment requirement."
    },
    {
      "id": "cpp-memory-layout-term-2",
      "term": "Padding",
      "definition": "Bytes de preenchimento entre membros ou ao final do objeto.",
      "usage": "Reordering members may reduce padding."
    },
    {
      "id": "cpp-memory-layout-term-3",
      "term": "Stride",
      "definition": "Distância em bytes entre posições consecutivas de um percurso.",
      "usage": "A large stride may reduce spatial locality."
    },
    {
      "id": "cpp-memory-layout-term-4",
      "term": "Cache line",
      "definition": "Unidade de transferência ou armazenamento típica do cache, dependente da arquitetura.",
      "usage": "Several elements can share a cache line."
    },
    {
      "id": "cpp-memory-layout-term-5",
      "term": "Spatial locality",
      "definition": "Tendência de acessar endereços próximos.",
      "usage": "Sequential traversal improves spatial locality."
    },
    {
      "id": "cpp-memory-layout-term-6",
      "term": "Temporal locality",
      "definition": "Tendência de reutilizar dados em intervalo curto.",
      "usage": "Repeated access may benefit from temporal locality."
    },
    {
      "id": "cpp-memory-layout-term-7",
      "term": "False sharing",
      "definition": "Interferência de coerência entre núcleos que modificam dados distintos na mesma linha.",
      "usage": "Separate hot counters to reduce false sharing."
    },
    {
      "id": "cpp-memory-layout-term-8",
      "term": "Working set",
      "definition": "Conjunto de dados ativos durante intervalo de processamento.",
      "usage": "Measure the working set of the update pass."
    }
  ],
  "references": [
    {
      "title": "alignas",
      "url": "https://en.cppreference.com/w/cpp/language/alignas",
      "source": "cppreference"
    },
    {
      "title": "alignof",
      "url": "https://en.cppreference.com/w/cpp/language/alignof",
      "source": "cppreference"
    },
    {
      "title": "sizeof",
      "url": "https://en.cppreference.com/w/cpp/language/sizeof",
      "source": "cppreference"
    },
    {
      "title": "offsetof",
      "url": "https://en.cppreference.com/w/cpp/types/offsetof",
      "source": "cppreference"
    },
    {
      "title": "Interference sizes",
      "url": "https://en.cppreference.com/w/cpp/thread/hardware_destructive_interference_size",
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
