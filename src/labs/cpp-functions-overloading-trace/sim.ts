import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Correspondência exata",
    "code": "#include <iostream>\n\nint damage(int v) { return v*2; }\ndouble damage(double v) { return v*1.5; }\n\nint main() {\n    std::cout << damage(4) << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "damage(int), damage(double)",
        "Duas candidatas."
      ],
      [
        "4 tem tipo int",
        "Correspondência exata com int."
      ],
      [
        "8",
        "O corpo int executa."
      ]
    ],
    "output": "8\n"
  },
  {
    "title": "Argumento double",
    "code": "#include <iostream>\n\nint damage(int v) { return v*2; }\ndouble damage(double v) { return v*1.5; }\n\nint main() {\n    std::cout << damage(4.0) << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "4.0",
        "Literal double."
      ],
      [
        "damage(double)",
        "Melhor correspondência."
      ],
      [
        "6",
        "Resultado da outra fórmula."
      ]
    ],
    "output": "6\n"
  },
  {
    "title": "Constante verificada",
    "code": "#include <iostream>\n\nconstexpr int twice(int x) { return x*2; }\n\nint main() {\n    constexpr int maxHp = twice(50);\n    static_assert(maxHp == 100);\n    std::cout << maxHp << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "twice(50)",
        "Argumento constante."
      ],
      [
        "maxHp=100",
        "Inicialização constexpr."
      ],
      [
        "static_assert",
        "Verificação em tradução; impressão em runtime."
      ]
    ],
    "output": "100\n"
  }
];
