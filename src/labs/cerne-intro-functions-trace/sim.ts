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
    "code": "#include <iostream>\n\nvoid reduce(int hp) { hp -= 5; std::cout << hp << \"\\n\"; }\n\nint main() {\n    int hp{20};\n    reduce(hp);\n    std::cout << hp << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "hp=20",
        "Variável no chamador."
      ],
      [
        "hp local=15",
        "A função altera seu parâmetro e imprime 15."
      ],
      [
        "hp=20",
        "O original permanece; main imprime 20."
      ]
    ],
    "output": "15\n20\n"
  },
  {
    "title": "Capturando o retorno",
    "code": "#include <iostream>\n\nint reduce(int hp) { return hp - 5; }\n\nint main() {\n    int hp{20};\n    hp = reduce(hp);\n    std::cout << hp << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "hp=20",
        "Estado inicial."
      ],
      [
        "return 15",
        "A função calcula um novo valor."
      ],
      [
        "hp=15",
        "Atribuição no chamador."
      ]
    ],
    "output": "15\n"
  }
];
