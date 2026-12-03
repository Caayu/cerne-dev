import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Owner exclusivo",
    "code": "#include <iostream>\n#include <memory>\n#include <utility>\n\nint main() {\n    auto a=std::make_unique<int>(7);\n    auto b=std::move(a);\n    std::cout<<*b<<\" \"<<(a==nullptr)<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "a → 7",
        "auto deduz unique_ptr<int>; make_unique cria owner."
      ],
      [
        "b recebe a por move",
        "Ownership é transferido; a fica vazio neste tipo."
      ],
      [
        "7 1",
        "b aponta para 7; comparação verdadeira imprime 1 por padrão."
      ]
    ],
    "output": "7 1\n"
  },
  {
    "title": "Dois owners fortes",
    "code": "#include <iostream>\n#include <memory>\n\nint main() {\n    auto a=std::make_shared<int>(9);\n    auto b=a;\n    a.reset();\n    std::cout<<*b<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "a → 9",
        "Primeiro owner."
      ],
      [
        "a e b → 9",
        "b copia posse compartilhada."
      ],
      [
        "b → 9",
        "reset de a não destrói objeto enquanto b possui."
      ]
    ],
    "output": "9\n"
  },
  {
    "title": "Observador expira",
    "code": "#include <iostream>\n#include <memory>\n\nint main() {\n    auto a=std::make_shared<int>(9);\n    std::weak_ptr<int> w=a;\n    a.reset();\n    if (w.lock()) { std::cout<<\"Live\\n\"; } else { std::cout<<\"Expired\\n\"; }\n    return 0;\n}\n",
    "steps": [
      [
        "a forte, w fraco",
        "Observador não mantém objeto vivo."
      ],
      [
        "a.reset()",
        "Último owner forte liberado."
      ],
      [
        "Expired",
        "lock retorna shared_ptr vazio."
      ]
    ],
    "output": "Expired\n"
  }
];
