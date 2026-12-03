import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Divisão inteira",
    "code": "#include <iostream>\n\nint main() {\n    int hp{75};\n    int maxHp{100};\n    std::cout << hp / maxHp << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "hp = 75",
        "Inicializa o inteiro com 75."
      ],
      [
        "maxHp = 100",
        "Inicializa o máximo."
      ],
      [
        "0",
        "A divisão inteira é avaliada antes da impressão."
      ]
    ],
    "output": "0\n"
  },
  {
    "title": "Divisão fracionária",
    "code": "#include <iostream>\n\nint main() {\n    int hp{75};\n    std::cout << hp / 100.0 << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "hp = 75",
        "O valor inicial é inteiro."
      ],
      [
        "100.0",
        "O literal com ponto tem tipo double."
      ],
      [
        "0.75",
        "A divisão é fracionária."
      ]
    ],
    "output": "0.75\n"
  },
  {
    "title": "Resto de munição",
    "code": "#include <iostream>\n\nint main() {\n    int rounds{17};\n    std::cout << rounds % 5 << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "17",
        "Munição total."
      ],
      [
        "5",
        "Capacidade por grupo."
      ],
      [
        "2",
        "Sobram dois após três grupos completos."
      ]
    ],
    "output": "2\n"
  }
];
