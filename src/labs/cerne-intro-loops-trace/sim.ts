import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Cinco recompensas",
    "code": "#include <iostream>\n\nint main() {\n    int xp{0};\n    for (int i = 0; i < 5; ++i) { xp += 10; }\n    std::cout << xp << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "xp = 0",
        "Antes do laço."
      ],
      [
        "xp = 10 após i=0",
        "Primeira recompensa."
      ],
      [
        "xp = 50",
        "Cinco iterações; i=5 encerra."
      ]
    ],
    "output": "50\n"
  },
  {
    "title": "Consumir poções",
    "code": "#include <iostream>\n\nint main() {\n    int potions{3};\n    while (potions > 0) { --potions; }\n    std::cout << potions << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "3",
        "Condição verdadeira."
      ],
      [
        "2, 1",
        "Cada iteração decrementa com --."
      ],
      [
        "0",
        "O próximo teste é falso."
      ]
    ],
    "output": "0\n"
  },
  {
    "title": "Nenhum inimigo",
    "code": "#include <iostream>\n\nint main() {\n    int xp{0};\n    for (int i = 0; i < 0; ++i) { xp += 10; }\n    std::cout << xp << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "i = 0",
        "Inicialização."
      ],
      [
        "0 < 0 é false",
        "Nenhuma iteração."
      ],
      [
        "xp = 0",
        "Acumulador não mudou."
      ]
    ],
    "output": "0\n"
  }
];
