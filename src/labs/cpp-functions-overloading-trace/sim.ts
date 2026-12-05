import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Correspondência exata",
    "code": "#include <iostream>\n\nint staminaGain(int points) { return points+5; }\ndouble staminaGain(double restSeconds) { return restSeconds*0.25; }\n\nint main() {\n    std::cout << staminaGain(7) << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "staminaGain(int), staminaGain(double)",
        "Duas candidatas."
      ],
      [
        "7 tem tipo int",
        "Correspondência exata com int."
      ],
      [
        "12",
        "O corpo int executa."
      ]
    ],
    "output": "12\n"
  },
  {
    "title": "Argumento double",
    "code": "#include <iostream>\n\nint staminaGain(int points) { return points+5; }\ndouble staminaGain(double restSeconds) { return restSeconds*0.25; }\n\nint main() {\n    std::cout << staminaGain(6.0) << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "6.0",
        "Literal double."
      ],
      [
        "staminaGain(double)",
        "Melhor correspondência."
      ],
      [
        "1.5",
        "Resultado da outra fórmula."
      ]
    ],
    "output": "1.5\n"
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
