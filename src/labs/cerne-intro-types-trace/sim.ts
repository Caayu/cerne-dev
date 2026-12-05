import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Divisão inteira",
    "code": "#include <iostream>\n\nint main() {\n    int collected{3};\n    int required{8};\n    std::cout << collected / required << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "collected = 3",
        "Inicializa o inteiro com 3."
      ],
      [
        "required = 8",
        "Inicializa o total necessário."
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
    "code": "#include <iostream>\n\nint main() {\n    int collected{3};\n    std::cout << collected / 8.0 << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "collected = 3",
        "O valor inicial é inteiro."
      ],
      [
        "8.0",
        "O literal com ponto tem tipo double."
      ],
      [
        "0.375",
        "A divisão é fracionária."
      ]
    ],
    "output": "0.375\n"
  },
  {
    "title": "Resto de munição",
    "code": "#include <iostream>\n\nint main() {\n    int rounds{44};\n    std::cout << rounds % 9 << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "44",
        "Munição total."
      ],
      [
        "9",
        "Capacidade por grupo."
      ],
      [
        "8",
        "Sobram oito após quatro grupos completos."
      ]
    ],
    "output": "8\n"
  }
];
