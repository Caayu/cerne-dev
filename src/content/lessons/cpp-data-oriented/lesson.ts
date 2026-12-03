import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cpp-data-oriented",
  "areaId": "modern-cpp",
  "title": "Programação orientada a dados",
  "subtitle": "Transformar armazenamento de entidades mantendo identidade e resultados. Comparar layouts com testes equivalentes e medições controladas.",
  "tier": "profissional",
  "layers": [
    "fundamentos",
    "algoritmos",
    "cpp-padrao",
    "custos",
    "tradeoffs"
  ],
  "duration": 120,
  "objectives": [
    "Transformar armazenamento de entidades mantendo identidade e resultados.",
    "Estimar bytes úteis e linhas tocadas por um pass.",
    "Comparar layouts com testes equivalentes e medições controladas.",
    "Defender uma decisão técnica e verificar o comportamento em exemplos reais."
  ],
  "prerequisites": [
    {
      "lessonId": "cpp-memory-layout",
      "text": "Concluir cpp-memory-layout antes desta aula."
    }
  ],
  "concepts": [
    "cpp-data-oriented-c1",
    "cpp-data-oriented-c2",
    "cpp-data-oriented-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "Problema de gameplay",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "Um sistema atualiza posição X de NPCs todo frame, mas cada NPC também contém nome, facção, inventário e atributos. A CPU pode carregar dados que o pass nem usa. Em vez de discutir herança, primeiro desenhe o acesso: o que lê, o que escreve e em que ordem."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Competência",
          "text": "Transformar armazenamento de entidades mantendo identidade e resultados."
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
          "text": "Array of Structures (AoS) organiza dados como `Entity entities[N]`, cada entidade contém x, velocity e outros campos. Structure of Arrays (SoA) organiza `x[N]`, `velocity[N]` e demais campos separadamente. A transformação não muda por si só a regra física: x[i] += v[i]. A indexação deve continuar associando campos à mesma entidade."
        },
        {
          "type": "p",
          "text": "No modelo simplificado: N entidades, stride AoS 32, dois campos quentes de 4 bytes. Em linhas de 64 bytes, percorrer todas as entidades toca cerca de N/2 linhas por AoS; dois arrays contíguos cobrem cerca de 2*ceil(4N/64) linhas se bases alinhadas. O ganho não é 4x em FPS: cobertura não é tempo. Se pass usa todos os campos de uma entidade, AoS pode ser apropriado."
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
          "text": "Ao remover por swap-and-pop, mova todos os campos sincronizados e atualize o mapa de identidade. Índices não são handles estáveis por padrão. Um handle com índice em tabela e geração pode detectar reutilização, mas precisa de política de overflow e validade. O laboratório desta aula não implementa ECS completo."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Representação dos parâmetros e resultados do modelo de Programação orientada a dados.",
          "simplified": "Modelo de linhas 64 B, base alinhada, campos quentes contíguos e no início de cada registro; SoA é um único array quente agregado, não mede tempo."
        }
      ]
    },
    {
      "id": "lab",
      "title": "AoS × SoA: cobertura de bytes",
      "kind": "lab",
      "blocks": [
        {
          "type": "p",
          "text": "Comparar cobertura de linhas ao variar quantidade, stride e bytes quentes por entidade."
        },
        {
          "type": "lab",
          "labId": "cpp-data-oriented-lab"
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
          "text": "Data-oriented design começa por padrões de acesso e dependências. Separe hot/cold quando o pass não usa metadados, agrupe operações e evite acessos indiretos desnecessários. Um layout híbrido AoSoA agrupa blocos de elementos; pode facilitar vetorização sem transformar todos os acessos em gather. Não force SoA se a maioria das tarefas usa todos os campos de um registro."
        },
        {
          "type": "p",
          "text": "Prove equivalência com fixtures: inicialize os mesmos estados e velocidades, execute passos idênticos, compare cada posição e identidade. Depois meça throughput em conjunto representativo, com compilação otimizada, resultado observável e repetições. Alocação, inicialização e renderização são outros custos: isole o pass. Não invente ganho de performance antes de medir."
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
          "title": "AoS",
          "code": "#include <iostream>\nstruct Entity {\n    int x,v;\n};\nint main() {\n    Entity a[]={{1,2},{10,-1}};\n    for(auto& e:a)e.x+=e.v;\n    std::cout<<a[0].x<<\" \"<<a[1].x<<\"\\n\";\n}\n",
          "notes": [
            {
              "line": 8,
              "text": "Saída 3 9."
            }
          ]
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "SoA equivalente",
          "code": "#include <iostream>\nint main() {\n    int x[]={1,10};\n    int v[]={2,-1};\n    for(int i=0;i<2;++i)x[i]+=v[i];\n    std::cout<<x[0]<<\" \"<<x[1]<<\"\\n\";\n}\n",
          "notes": [
            {
              "line": 6,
              "text": "Saída 3 9. Campos precisam conservar associação por índice."
            }
          ]
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Compactação sincronizada",
          "code": "#include <iostream>\nint main() {\n    int id[]={10,20,30},hp[]={1,2,3};\n    int n=3;\n    id[0]=id[n-1];\n    hp[0]=hp[n-1];\n    --n;\n    std::cout<<id[0]<<\" \"<<hp[0]<<\" \"<<n<<\"\\n\";\n}\n",
          "notes": [
            {
              "line": 8,
              "text": "Saída 30 3 2. Se esquecer hp, a entidade 30 herda vida errada."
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
          "text": "Mass Entity é um contexto futuro para processamento orientado a dados na Unreal. Leia a arquitetura instalada e observe como entidades e fragmentos agrupam dados. Não presuma que todo Actor deva migrar para Mass; escolha baseada no volume, operações e interação com sistemas existentes."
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
          "text": "É preciso mapear identidade e geração quando necessário."
        },
        {
          "type": "callout",
          "tone": "pitfall",
          "title": "Verifique o contrato",
          "text": "Agrupo posição/velocidade em arrays quentes e mantenho metadados por id separado. Compacto todos os arrays quentes de forma coerente, atualizando mapa de id. Testo remoções e passos de simulação equivalentes; meço o pass com mesmo conjunto de NPCs."
        },
        {
          "type": "table",
          "head": [
            "Termo",
            "Definição"
          ],
          "rows": [
            [
              "AoS",
              "Array de estruturas que agrupa campos de uma entidade em cada elemento."
            ],
            [
              "SoA",
              "Estrutura de arrays que agrupa valores de um campo por sequência."
            ],
            [
              "Hot data",
              "Dados acessados frequentemente no caminho de execução estudado."
            ],
            [
              "Cold data",
              "Dados pouco usados naquele workload."
            ],
            [
              "Data-oriented design",
              "Projeto guiado pelos dados e pelas transformações que o trabalho executa."
            ],
            [
              "Gather",
              "Operação de coletar dados de posições dispersas."
            ],
            [
              "Stable handle",
              "Identificador que pode permanecer válido apesar de movimentação física, se houver protocolo."
            ],
            [
              "Batch",
              "Grupo de operações semelhantes processadas em conjunto."
            ]
          ]
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "Endereço físico sempre",
      "symptom": "O que deve ser preservado após compactar SoA?",
      "cause": "A interpretação “Endereço físico sempre” não corresponde ao contrato.",
      "fix": "Mover só um campo corrompe identidade."
    },
    {
      "title": "Sim",
      "symptom": "Bytes cobertos equivalem a tempo?",
      "cause": "A interpretação “Sim” não corresponde ao contrato.",
      "fix": "São estimativas, não medições."
    },
    {
      "title": "Comparar apenas FPS",
      "symptom": "Como validar transformação?",
      "cause": "A interpretação “Comparar apenas FPS” não corresponde ao contrato.",
      "fix": "Correção vem antes da medição."
    },
    {
      "title": "Índices nunca mudam",
      "symptom": "Qual risco de usar índice como handle estável?",
      "cause": "A interpretação “Índices nunca mudam” não corresponde ao contrato.",
      "fix": "É preciso mapear identidade e geração quando necessário."
    }
  ],
  "comprehension": [
    {
      "id": "c-1",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "cpp-data-oriented-c1"
      ],
      "prompt": "Qual pergunta vem antes de escolher layout?",
      "options": [
        {
          "text": "Qual nome é mais moderno?"
        },
        {
          "text": "Quais campos cada pass lê e escreve?",
          "correct": true,
          "why": "O padrão de trabalho determina localidade."
        },
        {
          "text": "Qual classe tem mais métodos?"
        }
      ],
      "explanation": "O padrão de trabalho determina localidade."
    },
    {
      "id": "c-2",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "cpp-data-oriented-c2"
      ],
      "prompt": "SoA organiza dados por?",
      "options": [
        {
          "text": "Campo",
          "correct": true,
          "why": "Campos homogêneos ficam em sequências separadas."
        },
        {
          "text": "Método virtual"
        },
        {
          "text": "Arquivo de código"
        }
      ],
      "explanation": "Campos homogêneos ficam em sequências separadas."
    },
    {
      "id": "c-3",
      "kind": "choice",
      "skill": "trace",
      "concepts": [
        "cpp-data-oriented-c3"
      ],
      "prompt": "O que deve ser preservado após compactar SoA?",
      "options": [
        {
          "text": "Endereço físico sempre"
        },
        {
          "text": "Ordem original obrigatória"
        },
        {
          "text": "Associação de todos os campos à entidade",
          "correct": true,
          "why": "Mover só um campo corrompe identidade."
        }
      ],
      "explanation": "Mover só um campo corrompe identidade."
    },
    {
      "id": "c-4",
      "kind": "choice",
      "skill": "design",
      "concepts": [
        "cpp-data-oriented-c1"
      ],
      "prompt": "Qual pass tende a beneficiar SoA?",
      "options": [
        {
          "text": "Apenas carregamento de UI"
        },
        {
          "text": "Percurso de um pequeno subconjunto de campos",
          "correct": true,
          "why": "Dados quentes contíguos podem reduzir tráfego."
        },
        {
          "text": "Qualquer pass de qualquer tamanho"
        }
      ],
      "explanation": "Dados quentes contíguos podem reduzir tráfego."
    },
    {
      "id": "c-5",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "cpp-data-oriented-c2"
      ],
      "prompt": "Bytes cobertos equivalem a tempo?",
      "options": [
        {
          "text": "Não",
          "correct": true,
          "why": "São estimativas, não medições."
        },
        {
          "text": "Sim"
        },
        {
          "text": "Apenas em C++20"
        }
      ],
      "explanation": "São estimativas, não medições."
    },
    {
      "id": "c-6",
      "kind": "choice",
      "skill": "investigate",
      "concepts": [
        "cpp-data-oriented-c3"
      ],
      "prompt": "O que é hot data?",
      "options": [
        {
          "text": "Dados sempre em GPU"
        },
        {
          "text": "Todos os objetos maiores"
        },
        {
          "text": "Campos acessados frequentemente naquele workload",
          "correct": true,
          "why": "Hot/cold depende do pass."
        }
      ],
      "explanation": "Hot/cold depende do pass."
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Atualização em SoA",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-data-oriented-c1",
        "cpp-data-oriented-c3"
      ],
      "prompt": "Leia duas posições e duas velocidades; aplique dois passos de x+=v a cada entidade. Imprima posições finais. As entradas são fornecidas pela entrada padrão (stdin); use std::cin como no código inicial e escreva somente a saída pedida.",
      "requirements": [
        "Mantenha arrays separados.",
        "Atualize cada índice duas vezes."
      ],
      "starter": "#include <iostream>\nint main() {\n    int x[2]{},v[2]{};\n    if(!(std::cin>>x[0]>>x[1]>>v[0]>>v[1]))return 1;\n    // O laço atual simula um único passo para cada entidade. Organize a repetição\n    // para o número de passos pedido, mantendo os arrays separados.\n    for(int i=0;i<2;++i)x[i]+=v[i];\n    std::cout<<x[0]<<\" \"<<x[1]<<\"\\n\";\n}\n",
      "expectedStdout": "5 8\n",
      "testCases": [
        {
          "label": "Movimento oposto",
          "stdin": "1 10 2 -1\n",
          "expectedStdout": "5 8\n"
        },
        {
          "label": "Parados",
          "stdin": "3 8 0 0\n",
          "expectedStdout": "3 8\n"
        },
        {
          "label": "Negativos",
          "stdin": "-1 -5 1 2\n",
          "expectedStdout": "1 -1\n"
        }
      ],
      "hints": [
        "Laço externo de passos, interno de índices.",
        "Não troque velocidades entre entidades."
      ],
      "solution": {
        "code": "#include <iostream>\nint main() {\n    // Structure of arrays: posições contíguas em um array, velocidades em outro.\n    int x[2]{},v[2]{};\n    if(!(std::cin>>x[0]>>x[1]>>v[0]>>v[1]))return 1;\n    // O laço externo é o tempo e o interno percorre as entidades em ordem, o que\n    // mantém acesso sequencial e favorece cache e vetorização.\n    for(int step=0;step<2;++step)for(int i=0;i<2;++i)x[i]+=v[i];\n    // O mesmo índice identifica a mesma entidade nos dois arrays.\n    std::cout<<x[0]<<\" \"<<x[1]<<\"\\n\";\n}\n",
        "explanation": "Os dados de posição e velocidade usam o mesmo índice. O passo de atualização não precisa acessar dados frios. Os testes incluem sinais diferentes e zero para demonstrar equivalência."
      }
    },
    {
      "id": "ex-2",
      "title": "Remoção coerente",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cpp-data-oriented-c2",
        "cpp-data-oriented-c3"
      ],
      "prompt": "Leia três ids e três valores hp; remova o índice recebido (0,1,2) por troca com último. Imprima dois pares restantes no formato id:hp. As entradas são fornecidas pela entrada padrão (stdin); use std::cin como no código inicial e escreva somente a saída pedida.",
      "requirements": [
        "Mova todos os campos.",
        "Remova um elemento lógico, sem acesso fora do array."
      ],
      "starter": "#include <iostream>\nint main() {\n    int id[3]{},hp[3]{},r{};\n    for(int& x:id)if(!(std::cin>>x))return 1;\n    for(int& x:hp)if(!(std::cin>>x))return 1;\n    if(!(std::cin>>r)||r<0||r>2)return 1;\n    // Uma entidade é descrita por mais de um array. Mantenha todos os campos dela\n    // juntos na troca.\n\n    id[r]=id[2];\n    std::cout<<id[0]<<\":\"<<hp[0]<<\" \"<<id[1]<<\":\"<<hp[1]<<\"\\n\";\n}\n",
      "expectedStdout": "30:3 20:2\n",
      "testCases": [
        {
          "label": "Primeiro",
          "stdin": "10 20 30 1 2 3 0\n",
          "expectedStdout": "30:3 20:2\n"
        },
        {
          "label": "Meio",
          "stdin": "1 2 3 7 8 9 1\n",
          "expectedStdout": "1:7 3:9\n"
        },
        {
          "label": "Último",
          "stdin": "1 2 3 7 8 9 2\n",
          "expectedStdout": "1:7 2:8\n"
        }
      ],
      "hints": [
        "O último índice é 2.",
        "Copie id e hp para a posição removida."
      ],
      "solution": {
        "code": "#include <iostream>\nint main() {\n    int id[3]{},hp[3]{},r{};\n    // Lê o array de identificadores.\n    for(int& x:id)if(!(std::cin>>x))return 1;\n    // Lê o array paralelo de vida.\n    for(int& x:hp)if(!(std::cin>>x))return 1;\n    // Valida o índice antes de escrever.\n    if(!(std::cin>>r)||r<0||r>2)return 1;\n    // Traz o último para a posição removida: O(1), mas a ordem não é preservada.\n    id[r]=id[2];\n    // Move o campo correspondente; esquecer isto associaria a vida a outro id.\n    hp[r]=hp[2];\n    // Só as duas primeiras posições fazem parte do conjunto lógico.\n    std::cout<<id[0]<<\":\"<<hp[0]<<\" \"<<id[1]<<\":\"<<hp[1]<<\"\\n\";\n}\n",
        "explanation": "O swap-and-pop preserva correspondência entre arrays; remover o último não altera os dois primeiros. Um sistema real também atualizaria mapas de identidade e validaria handles existentes."
      }
    }
  ],
  "unrealTasks": [
    {
      "id": "field-ue",
      "title": "Inspeção de uso na Unreal",
      "env": "unreal",
      "goal": "Mass Entity é um contexto futuro para processamento orientado a dados na Unreal. Leia a arquitetura instalada e observe como entidades e fragmentos agrupam dados. Não presuma que todo Actor deva migrar para Mass; escolha baseada no volume, operações e interação com sistemas existentes.",
      "steps": [
        "Abra um projeto descartável e identifique a versão e a configuração de build.",
        "Mass Entity é um contexto futuro para processamento orientado a dados na Unreal. Leia a arquitetura instalada e observe como entidades e fragmentos agrupam dados. Não presuma que todo Actor deva migrar para Mass; escolha baseada no volume, operações e interação com sistemas existentes.",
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
      "goal": "Implemente duas versões da atualização de 2D positions em AoS e SoA. Valide igualdade de resultado e benchmark em Release, variando N. Documente quando AoS pode ser melhor.",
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
      "text": "Implemente duas versões da atualização de 2D positions em AoS e SoA. Valide igualdade de resultado e benchmark em Release, variando N. Documente quando AoS pode ser melhor.",
      "open": true
    },
    {
      "id": "investigate",
      "title": "Defesa de engenharia",
      "text": "Projete dados para 100 mil NPCs: posição e velocidade atualizadas a cada frame, nome e inventário raramente lidos. Justifique layout e remoção.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice-1",
      "kind": "choice",
      "skill": "design",
      "concepts": [
        "cpp-data-oriented-c1"
      ],
      "prompt": "Qual caso pode favorecer AoS?",
      "options": [
        {
          "text": "Nenhum"
        },
        {
          "text": "Uso frequente de todos os campos por entidade",
          "correct": true,
          "why": "Localidade de todos os campos pode ser útil."
        },
        {
          "text": "Sempre acesso a um byte"
        }
      ],
      "explanation": "Localidade de todos os campos pode ser útil."
    },
    {
      "id": "m-choice-2",
      "kind": "choice",
      "skill": "review",
      "concepts": [
        "cpp-data-oriented-c2"
      ],
      "prompt": "Como validar transformação?",
      "options": [
        {
          "text": "Comparar estados e identidades em entradas equivalentes",
          "correct": true,
          "why": "Correção vem antes da medição."
        },
        {
          "text": "Comparar apenas FPS"
        },
        {
          "text": "Comparar nomes de classes"
        }
      ],
      "explanation": "Correção vem antes da medição."
    },
    {
      "id": "m-choice-3",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "cpp-data-oriented-c3"
      ],
      "prompt": "Qual risco de usar índice como handle estável?",
      "options": [
        {
          "text": "Índices nunca mudam"
        },
        {
          "text": "O compilador proíbe índices"
        },
        {
          "text": "Remoção pode mudar qual entidade ocupa índice",
          "correct": true,
          "why": "É preciso mapear identidade e geração quando necessário."
        }
      ],
      "explanation": "É preciso mapear identidade e geração quando necessário."
    },
    {
      "id": "m-predict",
      "kind": "predict",
      "skill": "trace",
      "concepts": [
        "cpp-data-oriented-c1"
      ],
      "prompt": "x=3, v=-2, após dois passos qual x?",
      "accept": [
        "-1"
      ],
      "explanation": "Cada passo soma a velocidade -2 à posição, portanto 3 - 2 - 2 = -1.",
      "placeholder": "resposta"
    },
    {
      "id": "m-multi",
      "kind": "multi",
      "skill": "review",
      "concepts": [
        "cpp-data-oriented-c2"
      ],
      "prompt": "Selecione as afirmações corretas: Programação orientada a dados.",
      "options": [
        {
          "text": "Um layout híbrido pode equilibrar acessos",
          "correct": true,
          "why": "Escolha depende de workload e hardware."
        },
        {
          "text": "SoA sempre ganha"
        },
        {
          "text": "O índice de uma entidade pode mudar após compactação.",
          "correct": true,
          "why": "O índice de uma entidade pode mudar após compactação. Esse contrato está explicado no modelo mental."
        },
        {
          "text": "AoS sempre aloca por entidade"
        }
      ],
      "explanation": "Escolha depende de workload e hardware. O índice de uma entidade pode mudar após compactação."
    },
    {
      "id": "m-order",
      "kind": "order",
      "skill": "trace",
      "concepts": [
        "cpp-data-oriented-c3"
      ],
      "prompt": "Organize a sequência de trabalho para Programação orientada a dados conforme o procedimento praticado.",
      "items": [
        "Mapear passes e campos acessados",
        "Escolher layout e contrato de identidade",
        "Testar equivalência e remoção",
        "Medir throughput com dados representativos"
      ],
      "explanation": "A sequência começa por mapear passes e campos acessados e termina por medir throughput com dados representativos."
    },
    {
      "id": "m-debug",
      "kind": "lines",
      "skill": "debug",
      "concepts": [
        "cpp-data-oriented-c2"
      ],
      "prompt": "Ao remover a entidade i, todos os campos quentes devem seguir o id do último elemento. Marque a operação que deixa hp incoerente.",
      "code": {
        "context": "cpp-standard",
        "title": "Revisão independente — trecho, não programa completo",
        "code": "void remove(int* id, int* hp, int i, int last) {\n    id[i] = id[last];\n    hp[i] = hp[i];\n}"
      },
      "correctLines": [
        3
      ],
      "explanation": "O campo hp também deve receber hp[last]. Mover apenas id cria uma combinação inválida de identidade e dados."
    },
    {
      "id": "m-open",
      "kind": "open",
      "skill": "investigate",
      "concepts": [
        "cpp-data-oriented-c3"
      ],
      "prompt": "Projete dados para 100 mil NPCs: posição e velocidade atualizadas a cada frame, nome e inventário raramente lidos. Justifique layout e remoção.",
      "rubric": [
        "Separa campos por padrão de acesso",
        "Preserva identidade e sincroniza remoção",
        "Define teste de equivalência e benchmark"
      ],
      "modelAnswer": "Agrupo posição/velocidade em arrays quentes e mantenho metadados por id separado. Compacto todos os arrays quentes de forma coerente, atualizando mapa de id. Testo remoções e passos de simulação equivalentes; meço o pass com mesmo conjunto de NPCs.",
      "explanation": "Agrupo posição/velocidade em arrays quentes e mantenho metadados por id separado. Compacto todos os arrays quentes de forma coerente, atualizando mapa de id. Testo remoções e passos de simulação equivalentes; meço o pass com mesmo conjunto de NPCs."
    }
  ],
  "summary": [
    "Transformar armazenamento de entidades mantendo identidade e resultados.",
    "Estimar bytes úteis e linhas tocadas por um pass.",
    "Comparar layouts com testes equivalentes e medições controladas.",
    "Localidade de todos os campos pode ser útil.",
    "Correção vem antes da medição."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "Explique AoS.",
      "back": "Array de estruturas que agrupa campos de uma entidade em cada elemento.",
      "concepts": [
        "cpp-data-oriented-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "Explique SoA.",
      "back": "Estrutura de arrays que agrupa valores de um campo por sequência.",
      "concepts": [
        "cpp-data-oriented-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "Explique Hot data.",
      "back": "Dados acessados frequentemente no caminho de execução estudado.",
      "concepts": [
        "cpp-data-oriented-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "Explique Cold data.",
      "back": "Dados pouco usados naquele workload.",
      "concepts": [
        "cpp-data-oriented-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "Explique Data-oriented design.",
      "back": "Projeto guiado pelos dados e pelas transformações que o trabalho executa.",
      "concepts": [
        "cpp-data-oriented-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "Explique Gather.",
      "back": "Operação de coletar dados de posições dispersas.",
      "concepts": [
        "cpp-data-oriented-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "Explique Stable handle.",
      "back": "Identificador que pode permanecer válido apesar de movimentação física, se houver protocolo.",
      "concepts": [
        "cpp-data-oriented-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "Explique Batch.",
      "back": "Grupo de operações semelhantes processadas em conjunto.",
      "concepts": [
        "cpp-data-oriented-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cpp-data-oriented-term-1",
      "term": "AoS",
      "definition": "Array de estruturas que agrupa campos de uma entidade em cada elemento.",
      "usage": "AoS keeps all fields of one entity together."
    },
    {
      "id": "cpp-data-oriented-term-2",
      "term": "SoA",
      "definition": "Estrutura de arrays que agrupa valores de um campo por sequência.",
      "usage": "SoA makes a single-field pass contiguous."
    },
    {
      "id": "cpp-data-oriented-term-3",
      "term": "Hot data",
      "definition": "Dados acessados frequentemente no caminho de execução estudado.",
      "usage": "Separate hot data from rarely used metadata."
    },
    {
      "id": "cpp-data-oriented-term-4",
      "term": "Cold data",
      "definition": "Dados pouco usados naquele workload.",
      "usage": "Move cold data out of the update pass."
    },
    {
      "id": "cpp-data-oriented-term-5",
      "term": "Data-oriented design",
      "definition": "Projeto guiado pelos dados e pelas transformações que o trabalho executa.",
      "usage": "Start with the access pattern, not a class hierarchy."
    },
    {
      "id": "cpp-data-oriented-term-6",
      "term": "Gather",
      "definition": "Operação de coletar dados de posições dispersas.",
      "usage": "A gather can reduce locality."
    },
    {
      "id": "cpp-data-oriented-term-7",
      "term": "Stable handle",
      "definition": "Identificador que pode permanecer válido apesar de movimentação física, se houver protocolo.",
      "usage": "Use a stable handle instead of an index that moves."
    },
    {
      "id": "cpp-data-oriented-term-8",
      "term": "Batch",
      "definition": "Grupo de operações semelhantes processadas em conjunto.",
      "usage": "Update the positions in a batch."
    }
  ],
  "references": [
    {
      "title": "std::vector",
      "url": "https://en.cppreference.com/w/cpp/container/vector",
      "source": "cppreference"
    },
    {
      "title": "std::array",
      "url": "https://en.cppreference.com/w/cpp/container/array",
      "source": "cppreference"
    },
    {
      "title": "alignof",
      "url": "https://en.cppreference.com/w/cpp/language/alignof",
      "source": "cppreference"
    },
    {
      "title": "Object",
      "url": "https://en.cppreference.com/w/cpp/language/object",
      "source": "cppreference"
    },
    {
      "title": "GCC optimization options",
      "url": "https://gcc.gnu.org/onlinedocs/gcc/Optimize-Options.html",
      "source": "Compilador"
    },
    {
      "title": "C++ Core Guidelines",
      "url": "https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines",
      "source": "Core Guidelines"
    },
    {
      "title": "Mass Entity overview",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/overview-of-mass-entity-in-unreal-engine?application_version=5.8",
      "source": "Epic"
    }
  ]
};
