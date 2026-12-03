import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Dois objetos",
    "code": "#include <iostream>\n\nstruct Stats { int hp{100}; };\n\nint main() {\n    Stats hero;\n    Stats enemy;\n    hero.hp = 80;\n    std::cout << hero.hp << \" \" << enemy.hp << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "hero.hp=100, enemy.hp=100",
        "Duas instâncias inicializadas."
      ],
      [
        "hero.hp=80",
        "Atribuição só ao primeiro."
      ],
      [
        "80 100",
        "O outro objeto não mudou."
      ]
    ],
    "output": "80 100\n"
  },
  {
    "title": "Acesso público",
    "code": "#include <iostream>\n\nstruct Stats { int armor{5}; };\n\nint main() {\n    Stats hero;\n    hero.armor = 9;\n    std::cout << hero.armor << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "armor=5",
        "Inicializador de membro."
      ],
      [
        "hero.armor=9",
        "Campo público acessível."
      ],
      [
        "9",
        "Leitura do campo."
      ]
    ],
    "output": "9\n"
  },
  {
    "title": "Método protege estado",
    "code": "#include <iostream>\n\nclass Health { int hp{100}; public: void hit(int amount) { hp -= amount; if(hp < 0) { hp=0; } } int read() { return hp; } };\n\nint main() {\n    Health hero;\n    hero.hit(120);\n    std::cout << hero.read() << \"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "hp=100",
        "Estado privado inicial."
      ],
      [
        "hit(120)",
        "Método calcula e limita a zero."
      ],
      [
        "read()=0",
        "Interface pública devolve vida."
      ]
    ],
    "output": "0\n"
  }
];
