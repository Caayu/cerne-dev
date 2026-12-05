import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Declaração antes do uso",
    "code": "#include <iostream>\n\nint damage(int base);\nint damage(int base) { return base + 5; }\n\nint main() {\n    std::cout << damage(10) << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "int damage(int base);",
        "Contrato disponível."
      ],
      [
        "damage(10)",
        "Chamada usa a declaração."
      ],
      [
        "15",
        "Definição fornece o corpo."
      ]
    ],
    "output": "15\n"
  },
  {
    "title": "Parâmetro e definição",
    "code": "#include <iostream>\n\nint bonus(int);\nint bonus(int value) { return value + 2; }\n\nint main() {\n    std::cout << bonus(7) << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "int bonus(int);",
        "Nome do parâmetro pode faltar na declaração."
      ],
      [
        "int bonus(int value)",
        "Definição dá nome usado no corpo."
      ],
      [
        "9",
        "Chamada utiliza a função correspondente."
      ]
    ],
    "output": "9\n"
  },
  {
    "title": "Duas regras",
    "code": "#include <iostream>\n\nint recharge(int);\nint hit(int);\nint recharge(int shield) { return shield+5; }\nint hit(int shield) { return shield-5; }\n\nint main() {\n    std::cout << recharge(30) << \" \" << hit(30) << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "recharge e hit",
        "Duas declarações."
      ],
      [
        "definições",
        "Cada corpo implementa uma regra."
      ],
      [
        "35 25",
        "Chamadas produzem resultados distintos."
      ]
    ],
    "output": "35 25\n"
  }
];
