import type { Lesson } from "../../schema";
import { LessonFigure } from "./figures";

export const lesson: Lesson = {
  "id": "cpp-error-handling",
  "areaId": "modern-cpp",
  "title": "Tratamento de erros",
  "subtitle": "Distinguir falha esperada, violação de contrato e impossibilidade de continuar. Explicar RAII no desenrolar da pilha e preservar invariantes em falhas.",
  "tier": "avancado",
  "layers": [
    "cpp-padrao",
    "tradeoffs",
    "producao",
    "unreal"
  ],
  "duration": 90,
  "objectives": [
    "Distinguir falha esperada, violação de contrato e impossibilidade de continuar.",
    "Usar resultado explícito e std::optional sem esconder motivos importantes.",
    "Explicar RAII no desenrolar da pilha e preservar invariantes em falhas.",
    "Defender uma decisão técnica e verificar o comportamento em exemplos reais."
  ],
  "prerequisites": [
    {
      "lessonId": "cpp-raii-ownership",
      "text": "Concluir cpp-raii-ownership antes desta aula."
    }
  ],
  "concepts": [
    "cpp-error-handling-c1",
    "cpp-error-handling-c2",
    "cpp-error-handling-c3"
  ],
  "sections": [
    {
      "id": "problem",
      "title": "Problema de gameplay",
      "kind": "problem",
      "blocks": [
        {
          "type": "p",
          "text": "O jogador tenta conjurar sem stamina; isso não é defeito de programação, é uma situação normal de gameplay. Mas um inventário cuja contagem fica negativa viola invariante. Um único bool ou uma exceção para tudo esconde diferenças importantes."
        },
        {
          "type": "callout",
          "tone": "insight",
          "title": "Competência",
          "text": "Distinguir falha esperada, violação de contrato e impossibilidade de continuar."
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
          "text": "Falha esperada faz parte do domínio: item inexistente, custo insuficiente, alvo fora de alcance. Um `enum class` declara conjunto de valores nomeados com escopo; use `CastResult::NoStamina`. O chamador pode exibir feedback adequado sem interpretar texto. `std::optional<T>` representa ausência ou presença de T; `if (value)` verifica presença e `*value` acessa quando presente. Se precisa distinguir causas, optional sozinho não basta. `std::expected` é C++23, não baseline C++20; aqui use struct com status e valor ou variant quando apropriado."
        },
        {
          "type": "p",
          "text": "Exceções: `throw std::runtime_error(\"...\")` sinaliza falha, `try { ... } catch(const std::exception& e)` captura pela referência. Durante propagação até handler, objetos automáticos já construídos nos escopos abandonados são destruídos. Nem toda configuração usa exceções, e `noexcept` violado pode causar terminate. Destrutores não devem lançar ao liberar recursos. Não use exceção para controle normal de cada NPC por frame sem avaliar design e custo."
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
          "text": "Assert documenta e verifica uma suposição de programador; pode ser desativado em determinada build. Validação de entrada de usuário ou dados externos deve continuar na versão final. Garanta invariantes antes de mutar: verificar custo e alvo, preparar mudança, aplicar uma vez. Se operação puder falhar após mudança parcial, defina garantia básica ou forte."
        },
        {
          "type": "figure",
          "render": LessonFigure,
          "caption": "Representação dos parâmetros e resultados do modelo de Tratamento de erros.",
          "simplified": "Modelo de inteiros e alvo booleano; não executa exceções reais nem simula a Unreal."
        }
      ]
    },
    {
      "id": "lab",
      "title": "Validação e confirmação de ação",
      "kind": "lab",
      "blocks": [
        {
          "type": "p",
          "text": "Comparar mutação antecipada e validação antes de confirmar uma conjuração."
        },
        {
          "type": "lab",
          "labId": "cpp-error-handling-lab"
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
          "text": "Garantia básica: sem vazamentos e objeto válido, mas estado pode mudar. Garantia forte: falha não deixa efeitos observáveis da operação, dentro do contrato. Exemplo: adquirir recursos em objeto temporário, validar e só então confirmar mudança; isso não reverte automaticamente I/O externo. Garantia de não lançar exige que todo caminho relevante respeite contrato, não é obtida escrevendo noexcept por decoração."
        },
        {
          "type": "p",
          "text": "Em engine, exceções podem ser desabilitadas por política de projeto, por compatibilidade e custo de infraestrutura. Isso varia por módulo e toolchain; não presuma que todo projeto Unreal usa mesma configuração. Retorno explícito, RAII e validação funcionam independentemente dessa decisão."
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
          "title": "Resultado explícito",
          "code": "#include <iostream>\n#include <optional>\n#include <stdexcept>\nenum class Result {\n    Ok,NoMana\n};\nResult cast(int& mana,int cost) {\n    if(mana<cost)return Result::NoMana;\n    mana-=cost;\n    return Result::Ok;\n}\nint main() {\n    int mana=3;\n    std::cout<<(cast(mana,5)==Result::NoMana)<<\" \"<<mana<<\"\\n\";\n}\n",
          "notes": [
            {
              "line": 14,
              "text": "Saída 1 3: rejeição sem alterar estado. Contrato: custo não negativo."
            }
          ]
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Ausência de alvo",
          "code": "#include <iostream>\n#include <optional>\n#include <stdexcept>\nstd::optional<int> find(bool found) {\n    if(found)return 7;\n    return std::nullopt;\n}\nint main() {\n    auto id=find(false);\n    std::cout<<id.value_or(-1)<<\"\\n\";\n}\n",
          "notes": [
            {
              "line": 10,
              "text": "Inclua <optional>. value_or escolhe fallback se vazio. Saída -1."
            }
          ]
        },
        {
          "type": "code",
          "context": "cpp-standard",
          "title": "Desenrolar de escopo",
          "code": "#include <iostream>\n#include <optional>\n#include <stdexcept>\nstruct Guard {\n    ~Guard() {\n        std::cout<<\"release\\n\";\n    }\n};\nint main() {\n    try {\n        Guard g;\n        throw std::runtime_error(\"failure\");\n    }catch(const std::exception&) {\n        std::cout<<\"caught\\n\";\n    }\n}\n",
          "notes": [
            {
              "line": 6,
              "text": "Inclua <stdexcept>. Guard é destruído durante propagação até catch. Saída release, caught."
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
          "text": "Leia a referência de Asserts e as propriedades de módulo no projeto Unreal instalado. Compare assert de invariante interna e status de falha esperada. Escreva uma função de gameplay C++ comum que devolve enum de resultado; faça binding para Blueprint apenas depois de escolher representação compatível com reflexão."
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
          "text": "Status pode representar cada causa."
        },
        {
          "type": "callout",
          "tone": "pitfall",
          "title": "Verifique o contrato",
          "text": "Uso enum de erro para saldo insuficiente e inventário cheio. Preparo inserção em estado temporário ou garanto capacidade antes de debitar; se falhar, preservo saldo e itens. Testo fronteiras e erro de alocação conforme política de projeto."
        },
        {
          "type": "table",
          "head": [
            "Termo",
            "Definição"
          ],
          "rows": [
            [
              "Error code",
              "Valor que comunica sucesso ou categoria de falha por contrato."
            ],
            [
              "Optional",
              "Wrapper que representa presença ou ausência de valor."
            ],
            [
              "Exception",
              "Objeto lançado que transfere controle a um handler compatível."
            ],
            [
              "Stack unwinding",
              "Destruição de objetos automáticos construídos durante propagação de exceção até handler."
            ],
            [
              "Basic guarantee",
              "Após falha, invariantes preservadas e sem vazamento, mesmo com estado alterado."
            ],
            [
              "Strong guarantee",
              "Em falha, efeito observável da operação é revertido conforme contrato."
            ],
            [
              "Precondition",
              "Condição exigida para chamar uma operação validamente."
            ],
            [
              "Assertion",
              "Verificação de suposição/invariante, com comportamento dependente da configuração."
            ]
          ]
        }
      ]
    }
  ],
  "mistakes": [
    {
      "title": "Variável global",
      "symptom": "Qual recurso preserva liberação durante unwinding?",
      "cause": "A interpretação “Variável global” não corresponde ao contrato.",
      "fix": "Destrutores de objetos automáticos construídos são chamados."
    },
    {
      "title": "Sim, desde C++11",
      "symptom": "std::expected pertence à baseline C++20?",
      "cause": "A interpretação “Sim, desde C++11” não corresponde ao contrato.",
      "fix": "Escolha representação compatível com baseline."
    },
    {
      "title": "Retorno automático false",
      "symptom": "Qual efeito de violar noexcept por exceção que escapa?",
      "cause": "A interpretação “Retorno automático false” não corresponde ao contrato.",
      "fix": "O contrato noexcept não permite propagação."
    },
    {
      "title": "Optional sozinho sem contexto",
      "symptom": "Qual interface distingue múltiplas falhas?",
      "cause": "A interpretação “Optional sozinho sem contexto” não corresponde ao contrato.",
      "fix": "Status pode representar cada causa."
    }
  ],
  "comprehension": [
    {
      "id": "c-1",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "cpp-error-handling-c1"
      ],
      "prompt": "Qual é falha esperada?",
      "options": [
        {
          "text": "Mana insuficiente numa tentativa de conjuração",
          "correct": true,
          "why": "O domínio prevê tentativas rejeitadas."
        },
        {
          "text": "Contador interno negativo por bug"
        },
        {
          "text": "Objeto destruído acessado"
        }
      ],
      "explanation": "O domínio prevê tentativas rejeitadas."
    },
    {
      "id": "c-2",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "cpp-error-handling-c2"
      ],
      "prompt": "optional vazio significa?",
      "options": [
        {
          "text": "Valor inteiro zero"
        },
        {
          "text": "Exceção obrigatória"
        },
        {
          "text": "Ausência de valor",
          "correct": true,
          "why": "Presença é distinta do conteúdo."
        }
      ],
      "explanation": "Presença é distinta do conteúdo."
    },
    {
      "id": "c-3",
      "kind": "choice",
      "skill": "trace",
      "concepts": [
        "cpp-error-handling-c3"
      ],
      "prompt": "Qual recurso preserva liberação durante unwinding?",
      "options": [
        {
          "text": "printf"
        },
        {
          "text": "RAII",
          "correct": true,
          "why": "Destrutores de objetos automáticos construídos são chamados."
        },
        {
          "text": "Variável global"
        }
      ],
      "explanation": "Destrutores de objetos automáticos construídos são chamados."
    },
    {
      "id": "c-4",
      "kind": "choice",
      "skill": "design",
      "concepts": [
        "cpp-error-handling-c1"
      ],
      "prompt": "Por que não usar assert para validar input externo?",
      "options": [
        {
          "text": "Pode estar desativado",
          "correct": true,
          "why": "A validação precisa existir na configuração final."
        },
        {
          "text": "Sempre cria thread"
        },
        {
          "text": "Sempre consome memória"
        }
      ],
      "explanation": "A validação precisa existir na configuração final."
    },
    {
      "id": "c-5",
      "kind": "choice",
      "skill": "read",
      "concepts": [
        "cpp-error-handling-c2"
      ],
      "prompt": "std::expected pertence à baseline C++20?",
      "options": [
        {
          "text": "Sim, desde C++11"
        },
        {
          "text": "É macro Unreal"
        },
        {
          "text": "Não, é C++23",
          "correct": true,
          "why": "Escolha representação compatível com baseline."
        }
      ],
      "explanation": "Escolha representação compatível com baseline."
    },
    {
      "id": "c-6",
      "kind": "choice",
      "skill": "investigate",
      "concepts": [
        "cpp-error-handling-c3"
      ],
      "prompt": "Qual estratégia evita cobrança em falha?",
      "options": [
        {
          "text": "Ignorar status"
        },
        {
          "text": "Validar antes de confirmar mutação",
          "correct": true,
          "why": "Garanta contrato de estado em falha."
        },
        {
          "text": "Subtrair sempre"
        }
      ],
      "explanation": "Garanta contrato de estado em falha."
    }
  ],
  "exercises": [
    {
      "id": "ex-1",
      "title": "Conjuração transacional",
      "kind": "implement",
      "target": "cpp",
      "concepts": [
        "cpp-error-handling-c1",
        "cpp-error-handling-c3"
      ],
      "prompt": "Leia mana, custo e alvo válido (0/1). Para entradas não negativas, retorne INVALID se alvo inválido, NO_MANA se insuficiente, OK se aplicar. Imprima status e mana final. As entradas são fornecidas pela entrada padrão (stdin); use std::cin como no código inicial e escreva somente a saída pedida.",
      "requirements": [
        "Priorize alvo inválido.",
        "Em falha preserve mana original."
      ],
      "starter": "#include <iostream>\nint main() {\n    int mana{},cost{},target{};\n    if(!(std::cin>>mana>>cost>>target)||mana<0||cost<0)return 1;\n    // Antes de gastar qualquer coisa, trate a falha de maior prioridade.\n\n    // Depois verifique se o recurso é suficiente.\n\n    // Só quando nada impedir, aplique o custo; nos outros casos o estado não muda.\n    mana-=cost;\n    std::cout<<\"OK \"<<mana<<\"\\n\";\n}\n",
      "expectedStdout": "NO_MANA 3\n",
      "testCases": [
        {
          "label": "Sem mana",
          "stdin": "3 5 1\n",
          "expectedStdout": "NO_MANA 3\n"
        },
        {
          "label": "Inválido",
          "stdin": "10 4 0\n",
          "expectedStdout": "INVALID 10\n"
        },
        {
          "label": "Exato",
          "stdin": "5 5 1\n",
          "expectedStdout": "OK 0\n"
        },
        {
          "label": "Sucesso",
          "stdin": "10 2 1\n",
          "expectedStdout": "OK 8\n"
        }
      ],
      "hints": [
        "Valide antes de subtrair.",
        "Separe status de mutação."
      ],
      "solution": {
        "code": "#include <iostream>\nint main() {\n    int mana{},cost{},target{};\n    // Entradas fora do contrato encerram antes de qualquer regra.\n    if(!(std::cin>>mana>>cost>>target)||mana<0||cost<0)return 1;\n    // Primeira prioridade: alvo inválido, mesmo que também falte mana.\n    if(!target)std::cout<<\"INVALID \";\n    // Falha esperada, relatada como resultado em vez de exceção.\n    else if(mana<cost)std::cout<<\"NO_MANA \";\n    else {\n        // Única mutação, feita depois de todas as validações: é isso que torna a\n        // operação tudo ou nada.\n        mana-=cost;\n        std::cout<<\"OK \";\n    }\n    // Mostra o estado final em qualquer ramo.\n    std::cout<<mana<<\"\\n\";\n}\n",
        "explanation": "A prioridade dos erros é parte do contrato; a mutação só ocorre quando ambas as validações passam. Assim o jogador não perde mana por ação rejeitada, e o resultado é observável."
      }
    },
    {
      "id": "ex-2",
      "title": "Resultado opcional",
      "kind": "debug",
      "target": "cpp",
      "concepts": [
        "cpp-error-handling-c2",
        "cpp-error-handling-c3"
      ],
      "prompt": "Leia id procurado; ids válidos são 1 e 3, com hp 40 e 70. Complete find para retornar optional de vida; imprima vida ou -1. As entradas são fornecidas pela entrada padrão (stdin); use std::cin como no código inicial e escreva somente a saída pedida.",
      "requirements": [
        "Não invente valor de objeto ausente.",
        "Use nullopt e value_or."
      ],
      "starter": "#include <iostream>\n#include <optional>\nstd::optional<int> find(int id) {\n    if(id==1)return 40;\n    // Falta atender a outro id válido.\n\n    // E, quando o id não existir, represente a ausência de valor em vez de inventar\n    // um número (adapte o return abaixo).\n    return 0;\n}\nint main() {\n    int id{};\n    if(!(std::cin>>id))return 1;\n    std::cout<<find(id).value_or(-1)<<\"\\n\";\n}\n",
      "expectedStdout": "40\n",
      "testCases": [
        {
          "label": "Encontrado",
          "stdin": "1\n",
          "expectedStdout": "40\n"
        },
        {
          "label": "Outro",
          "stdin": "3\n",
          "expectedStdout": "70\n"
        },
        {
          "label": "Ausente",
          "stdin": "2\n",
          "expectedStdout": "-1\n"
        },
        {
          "label": "Inválido",
          "stdin": "-2\n",
          "expectedStdout": "-1\n"
        }
      ],
      "hints": [
        "Return 40 ou 70 cria optional presente.",
        "Ausência: std::nullopt."
      ],
      "solution": {
        "code": "#include <iostream>\n#include <optional>\n// O tipo de retorno diz que pode não haver vida para devolver.\nstd::optional<int> find(int id) {\n    // O int é guardado dentro do optional, sem alocação dinâmica.\n    if(id==1)return 40;\n    // Segundo registro conhecido.\n    if(id==3)return 70;\n    // Ausência explícita, distinta de uma vida igual a zero.\n    return std::nullopt;\n}\nint main() {\n    int id{};\n    if(!(std::cin>>id))return 1;\n    // Quem chama decide o substituto; -1 é uma escolha de apresentação.\n    std::cout<<find(id).value_or(-1)<<\"\\n\";\n}\n",
        "explanation": "Zero pode ser valor de vida legítimo, então não o confunda com ausência. optional distingue os estados; o fallback é escolha do chamador e não é armazenado como se fosse entidade real."
      }
    }
  ],
  "unrealTasks": [
    {
      "id": "field-ue",
      "title": "Inspeção de uso na Unreal",
      "env": "unreal",
      "goal": "Leia a referência de Asserts e as propriedades de módulo no projeto Unreal instalado. Compare assert de invariante interna e status de falha esperada. Escreva uma função de gameplay C++ comum que devolve enum de resultado; faça binding para Blueprint apenas depois de escolher representação compatível com reflexão.",
      "steps": [
        "Abra um projeto descartável e identifique a versão e a configuração de build.",
        "Leia a referência de Asserts e as propriedades de módulo no projeto Unreal instalado. Compare assert de invariante interna e status de falha esperada. Escreva uma função de gameplay C++ comum que devolve enum de resultado; faça binding para Blueprint apenas depois de escolher representação compatível com reflexão.",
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
      "goal": "Implemente uma compra com enum de resultado e estado consistente, separando validação de confirmação. Teste falhas e documente garantia de estado. Compare com optional e exceções apenas quando fizer sentido.",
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
      "text": "Implemente uma compra com enum de resultado e estado consistente, separando validação de confirmação. Teste falhas e documente garantia de estado. Compare com optional e exceções apenas quando fizer sentido.",
      "open": true
    },
    {
      "id": "investigate",
      "title": "Defesa de engenharia",
      "text": "Projete compra de item com saldo e espaço no inventário. Descreva falhas esperadas e garantia de estado.",
      "open": true
    }
  ],
  "mastery": [
    {
      "id": "m-choice-1",
      "kind": "choice",
      "skill": "design",
      "concepts": [
        "cpp-error-handling-c1"
      ],
      "prompt": "Garantia básica promete o quê?",
      "options": [
        {
          "text": "Estado válido e sem vazamento",
          "correct": true,
          "why": "Pode haver alteração de estado conforme contrato."
        },
        {
          "text": "Estado necessariamente idêntico"
        },
        {
          "text": "Nunca falhar"
        }
      ],
      "explanation": "Pode haver alteração de estado conforme contrato."
    },
    {
      "id": "m-choice-2",
      "kind": "choice",
      "skill": "review",
      "concepts": [
        "cpp-error-handling-c2"
      ],
      "prompt": "Qual efeito de violar noexcept por exceção que escapa?",
      "options": [
        {
          "text": "Retorno automático false"
        },
        {
          "text": "Conversão em warning"
        },
        {
          "text": "Terminate",
          "correct": true,
          "why": "O contrato noexcept não permite propagação."
        }
      ],
      "explanation": "O contrato noexcept não permite propagação."
    },
    {
      "id": "m-choice-3",
      "kind": "choice",
      "skill": "explain",
      "concepts": [
        "cpp-error-handling-c3"
      ],
      "prompt": "Qual interface distingue múltiplas falhas?",
      "options": [
        {
          "text": "Um print"
        },
        {
          "text": "Status enum explícito",
          "correct": true,
          "why": "Status pode representar cada causa."
        },
        {
          "text": "Optional sozinho sem contexto"
        }
      ],
      "explanation": "Status pode representar cada causa."
    },
    {
      "id": "m-predict",
      "kind": "predict",
      "skill": "trace",
      "concepts": [
        "cpp-error-handling-c1"
      ],
      "prompt": "Mana 8, custo 10, alvo válido. Mana final?",
      "accept": [
        "8"
      ],
      "explanation": "Falha preserva estado.",
      "placeholder": "resposta"
    },
    {
      "id": "m-multi",
      "kind": "multi",
      "skill": "review",
      "concepts": [
        "cpp-error-handling-c2"
      ],
      "prompt": "Selecione as afirmações corretas: Tratamento de erros.",
      "options": [
        {
          "text": "RAII não depende de exceções para liberação normal",
          "correct": true,
          "why": "Destruição por saída normal também é fundamental."
        },
        {
          "text": "RAII só funciona com throw"
        },
        {
          "text": "Falhas esperadas podem ser representadas por enum de resultado.",
          "correct": true,
          "why": "Falhas esperadas podem ser representadas por enum de resultado. Esse contrato está explicado no modelo mental."
        },
        {
          "text": "noexcept prova ausência de erro"
        }
      ],
      "explanation": "Destruição por saída normal também é fundamental. Falhas esperadas podem ser representadas por enum de resultado."
    },
    {
      "id": "m-order",
      "kind": "order",
      "skill": "trace",
      "concepts": [
        "cpp-error-handling-c3"
      ],
      "prompt": "Organize a sequência de trabalho para Tratamento de erros conforme o procedimento praticado.",
      "items": [
        "Definir falhas esperadas e invariantes",
        "Validar entrada e preparar alteração",
        "Confirmar mudança só quando permitido",
        "Retornar status e testar todos os caminhos"
      ],
      "explanation": "A sequência começa por definir falhas esperadas e invariantes e termina por retornar status e testar todos os caminhos."
    },
    {
      "id": "m-debug",
      "kind": "lines",
      "skill": "debug",
      "concepts": [
        "cpp-error-handling-c2"
      ],
      "prompt": "A regra é não cobrar mana se o alvo estiver inválido. Marque a mutação que ocorre cedo demais.",
      "code": {
        "context": "cpp-standard",
        "title": "Revisão independente — trecho, não programa completo",
        "code": "bool cast(int& mana, int cost, bool targetValid) {\n    if (mana < cost) return false;\n    mana -= cost;\n    if (!targetValid) return false;\n    return true;\n}"
      },
      "correctLines": [
        3
      ],
      "explanation": "A mutação precisa vir depois de todas as validações. Caso contrário, rejeitar por alvo inválido deixa o jogador com menos mana."
    },
    {
      "id": "m-open",
      "kind": "open",
      "skill": "investigate",
      "concepts": [
        "cpp-error-handling-c3"
      ],
      "prompt": "Projete compra de item com saldo e espaço no inventário. Descreva falhas esperadas e garantia de estado.",
      "rubric": [
        "Define resultados distintos",
        "Valida antes de mutar ou define rollback",
        "Testa saldo exato, inventário cheio e falha de inserção"
      ],
      "modelAnswer": "Uso enum de erro para saldo insuficiente e inventário cheio. Preparo inserção em estado temporário ou garanto capacidade antes de debitar; se falhar, preservo saldo e itens. Testo fronteiras e erro de alocação conforme política de projeto.",
      "explanation": "Uso enum de erro para saldo insuficiente e inventário cheio. Preparo inserção em estado temporário ou garanto capacidade antes de debitar; se falhar, preservo saldo e itens. Testo fronteiras e erro de alocação conforme política de projeto."
    }
  ],
  "summary": [
    "Distinguir falha esperada, violação de contrato e impossibilidade de continuar.",
    "Usar resultado explícito e std::optional sem esconder motivos importantes.",
    "Explicar RAII no desenrolar da pilha e preservar invariantes em falhas.",
    "Pode haver alteração de estado conforme contrato.",
    "O contrato noexcept não permite propagação."
  ],
  "flashcards": [
    {
      "id": "f-1",
      "front": "Explique Error code.",
      "back": "Valor que comunica sucesso ou categoria de falha por contrato.",
      "concepts": [
        "cpp-error-handling-c1"
      ]
    },
    {
      "id": "f-2",
      "front": "Explique Optional.",
      "back": "Wrapper que representa presença ou ausência de valor.",
      "concepts": [
        "cpp-error-handling-c2"
      ]
    },
    {
      "id": "f-3",
      "front": "Explique Exception.",
      "back": "Objeto lançado que transfere controle a um handler compatível.",
      "concepts": [
        "cpp-error-handling-c3"
      ]
    },
    {
      "id": "f-4",
      "front": "Explique Stack unwinding.",
      "back": "Destruição de objetos automáticos construídos durante propagação de exceção até handler.",
      "concepts": [
        "cpp-error-handling-c1"
      ]
    },
    {
      "id": "f-5",
      "front": "Explique Basic guarantee.",
      "back": "Após falha, invariantes preservadas e sem vazamento, mesmo com estado alterado.",
      "concepts": [
        "cpp-error-handling-c2"
      ]
    },
    {
      "id": "f-6",
      "front": "Explique Strong guarantee.",
      "back": "Em falha, efeito observável da operação é revertido conforme contrato.",
      "concepts": [
        "cpp-error-handling-c3"
      ]
    },
    {
      "id": "f-7",
      "front": "Explique Precondition.",
      "back": "Condição exigida para chamar uma operação validamente.",
      "concepts": [
        "cpp-error-handling-c1"
      ]
    },
    {
      "id": "f-8",
      "front": "Explique Assertion.",
      "back": "Verificação de suposição/invariante, com comportamento dependente da configuração.",
      "concepts": [
        "cpp-error-handling-c2"
      ]
    }
  ],
  "glossary": [
    {
      "id": "cpp-error-handling-term-1",
      "term": "Error code",
      "definition": "Valor que comunica sucesso ou categoria de falha por contrato.",
      "usage": "Return an error code for insufficient stamina."
    },
    {
      "id": "cpp-error-handling-term-2",
      "term": "Optional",
      "definition": "Wrapper que representa presença ou ausência de valor.",
      "usage": "An empty optional indicates no target."
    },
    {
      "id": "cpp-error-handling-term-3",
      "term": "Exception",
      "definition": "Objeto lançado que transfere controle a um handler compatível.",
      "usage": "Catch exceptions at the appropriate boundary."
    },
    {
      "id": "cpp-error-handling-term-4",
      "term": "Stack unwinding",
      "definition": "Destruição de objetos automáticos construídos durante propagação de exceção até handler.",
      "usage": "RAII cleans up during stack unwinding."
    },
    {
      "id": "cpp-error-handling-term-5",
      "term": "Basic guarantee",
      "definition": "Após falha, invariantes preservadas e sem vazamento, mesmo com estado alterado.",
      "usage": "The operation preserves the basic exception guarantee."
    },
    {
      "id": "cpp-error-handling-term-6",
      "term": "Strong guarantee",
      "definition": "Em falha, efeito observável da operação é revertido conforme contrato.",
      "usage": "Prepare the new state before committing it."
    },
    {
      "id": "cpp-error-handling-term-7",
      "term": "Precondition",
      "definition": "Condição exigida para chamar uma operação validamente.",
      "usage": "Check the precondition at the external boundary."
    },
    {
      "id": "cpp-error-handling-term-8",
      "term": "Assertion",
      "definition": "Verificação de suposição/invariante, com comportamento dependente da configuração.",
      "usage": "Do not use assertions as the only input validation."
    }
  ],
  "references": [
    {
      "title": "Exceptions",
      "url": "https://en.cppreference.com/w/cpp/language/exceptions",
      "source": "cppreference"
    },
    {
      "title": "std::optional",
      "url": "https://en.cppreference.com/w/cpp/utility/optional",
      "source": "cppreference"
    },
    {
      "title": "noexcept specifier",
      "url": "https://en.cppreference.com/w/cpp/language/noexcept_spec",
      "source": "cppreference"
    },
    {
      "title": "assert",
      "url": "https://en.cppreference.com/w/cpp/error/assert",
      "source": "cppreference"
    },
    {
      "title": "Enumeration",
      "url": "https://en.cppreference.com/w/cpp/language/enum",
      "source": "cppreference"
    },
    {
      "title": "C++ Core Guidelines",
      "url": "https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines",
      "source": "Core Guidelines"
    },
    {
      "title": "Unreal asserts",
      "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/asserts-in-unreal-engine?application_version=5.8",
      "source": "Epic"
    }
  ]
};
