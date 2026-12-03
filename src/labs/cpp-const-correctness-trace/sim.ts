import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Consulta const",
    "code": "#include <iostream>\n\nstruct Stats { int hp{100}; int read() const { return hp; } };\n\nint main() {\n    const Stats hero;\n    std::cout << hero.read() << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "const Stats hero",
        "Objeto de leitura."
      ],
      [
        "read() const",
        "Método compatível."
      ],
      [
        "100",
        "Estado lido sem alteração."
      ]
    ],
    "output": "100\n"
  },
  {
    "title": "Alias const",
    "code": "#include <iostream>\n\nint main() {\n    int hp{100};\n    const int& view = hp;\n    hp = 80;\n    std::cout << view << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "hp=100",
        "Objeto original mutável."
      ],
      [
        "view → hp",
        "Acesso const não é cópia."
      ],
      [
        "80",
        "Mudança por hp é observada por view."
      ]
    ],
    "output": "80\n"
  },
  {
    "title": "Consulta por referência",
    "code": "#include <iostream>\n\nstruct Stats { int hp{100}; };\nint inspect(const Stats& s) { return s.hp; }\n\nint main() {\n    Stats hero;\n    std::cout << inspect(hero) << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "hero",
        "Objeto existente."
      ],
      [
        "const Stats&",
        "Acesso sem copiar Stats."
      ],
      [
        "100",
        "Consulta devolve inteiro."
      ]
    ],
    "output": "100\n"
  }
];
