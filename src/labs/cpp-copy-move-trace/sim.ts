import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Cópia de vector",
    "code": "#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<int> a{10,20};\n    std::vector<int> b=a;\n    b[0]=99;\n    std::cout<<a[0]<<\" \"<<b[0]<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "a=[10,20]",
        "Vector é sequência de elementos; [0] seleciona primeiro."
      ],
      [
        "b=a",
        "Cópia cria sequência independente."
      ],
      [
        "10 99",
        "Alteração de b não afeta a."
      ]
    ],
    "output": "10 99\n"
  },
  {
    "title": "Transferir conteúdo",
    "code": "#include <iostream>\n#include <vector>\n#include <utility>\n\nint main() {\n    std::vector<int> a{7,8};\n    std::vector<int> b=std::move(a);\n    std::cout<<b[0]<<\" \"<<b[1]<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "a=[7,8]",
        "Origem."
      ],
      [
        "std::move(a)",
        "Expressão permite construtor de movimento."
      ],
      [
        "b=[7,8]",
        "Não fazemos hipótese sobre tamanho de a."
      ]
    ],
    "output": "7 8\n"
  },
  {
    "title": "Reutilizar origem",
    "code": "#include <iostream>\n#include <vector>\n#include <utility>\n\nint main() {\n    std::vector<int> a{7};\n    std::vector<int> b=std::move(a);\n    a={9};\n    std::cout<<a[0]<<\" \"<<b[0]<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "a=[7]",
        "Estado inicial."
      ],
      [
        "b=[7]",
        "Destino construído por movimento."
      ],
      [
        "a=[9]",
        "Atribuição estabelece estado novo e conhecido."
      ]
    ],
    "output": "9 7\n"
  }
];
