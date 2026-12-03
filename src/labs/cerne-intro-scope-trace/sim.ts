import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Escopo interno",
    "code": "#include <iostream>\n\nint main() {\n    int hp{100};\n    { int bonus{5}; std::cout << hp+bonus << \"\\n\"; }\n    std::cout << hp << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "hp=100",
        "Nome externo disponível."
      ],
      [
        "bonus=5",
        "Nome local ao bloco."
      ],
      [
        "hp=100",
        "Fora do bloco bonus não está visível."
      ]
    ],
    "output": "105\n100\n"
  },
  {
    "title": "Dois sistemas",
    "code": "#include <iostream>\n\nnamespace combat { int points() { return 10; } }\nnamespace quest { int points() { return 30; } }\n\nint main() {\n    std::cout << combat::points() << \"\\n\";\n    std::cout << quest::points() << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "combat::points",
        "Busca em combat."
      ],
      [
        "10",
        "Resultado do primeiro sistema."
      ],
      [
        "30",
        "quest::points seleciona o outro."
      ]
    ],
    "output": "10\n30\n"
  },
  {
    "title": "Nome ocultado",
    "code": "#include <iostream>\n\nint main() {\n    int hp{100};\n    { int hp{20}; std::cout << hp << \"\\n\"; }\n    std::cout << hp << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "hp externo=100",
        "Primeiro nome."
      ],
      [
        "hp interno=20",
        "Nome mais próximo oculta o externo."
      ],
      [
        "100",
        "Depois do bloco, o externo volta a ser encontrado."
      ]
    ],
    "output": "20\n100\n"
  }
];
