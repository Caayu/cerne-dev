import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Ponteiro e alvo",
    "code": "#include <iostream>\n\nint main() {\n    int hp{100};\n    int* p = &hp;\n    *p = 60;\n    std::cout << hp << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "hp=100",
        "Objeto original."
      ],
      [
        "p → hp",
        "p aponta para o objeto."
      ],
      [
        "hp=60",
        "A escrita por *p altera o alvo."
      ]
    ],
    "output": "60\n"
  },
  {
    "title": "Referência",
    "code": "#include <iostream>\n\nint main() {\n    int hp{100};\n    int& ref = hp;\n    ref = 90;\n    std::cout << hp << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "hp=100",
        "Objeto original."
      ],
      [
        "ref → hp",
        "Outro nome para o objeto."
      ],
      [
        "90",
        "Atribuir por ref altera hp."
      ]
    ],
    "output": "90\n"
  },
  {
    "title": "Ausência segura",
    "code": "#include <iostream>\n\nint main() {\n    int* p = nullptr;\n    if (p == nullptr) { std::cout << \"None\\n\"; }\n    return 0;\n}\n",
    "steps": [
      [
        "p = nullptr",
        "Sem alvo."
      ],
      [
        "true",
        "A comparação reconhece ausência."
      ],
      [
        "None",
        "Nenhuma indireção é feita."
      ]
    ],
    "output": "None\n"
  }
];
