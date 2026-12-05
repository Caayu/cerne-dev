import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Dano reutilizável",
    "code": "#include <iostream>\n\nint damage(int base, int bonus) { return base + bonus; }\n\nint main() {\n    std::cout << damage(10,3) << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "10, 3",
        "Argumentos enviados à função."
      ],
      [
        "base=10, bonus=3",
        "Os parâmetros recebem os valores."
      ],
      [
        "13",
        "return devolve o resultado a cout."
      ]
    ],
    "output": "13\n"
  },
  {
    "title": "Cópia do inteiro",
    "code": "#include <iostream>\n\nvoid spend(int mana) { mana -= 8; std::cout << mana << \"\\n\"; }\n\nint main() {\n    int mana{45};\n    spend(mana);\n    std::cout << mana << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "mana=45",
        "Variável no chamador."
      ],
      [
        "mana local=37",
        "A função altera seu parâmetro e imprime 37."
      ],
      [
        "mana=45",
        "O original permanece; main imprime 45."
      ]
    ],
    "output": "37\n45\n"
  },
  {
    "title": "Capturando o retorno",
    "code": "#include <iostream>\n\nint spend(int mana) { return mana - 8; }\n\nint main() {\n    int mana{45};\n    mana = spend(mana);\n    std::cout << mana << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "mana=45",
        "Estado inicial."
      ],
      [
        "return 37",
        "A função calcula um novo valor."
      ],
      [
        "mana=37",
        "Atribuição no chamador."
      ]
    ],
    "output": "37\n"
  }
];
