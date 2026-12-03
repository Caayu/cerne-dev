import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Regra correta",
    "code": "#include <iostream>\n\nint hit(int hp,int amount){return hp-amount;}\n\nint main() {\n    int hp=100;\n    hp=hit(hp,30);\n    std::cout<<hp<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "main hp=100",
        "Breakpoint antes da chamada."
      ],
      [
        "hit(100,30)",
        "Step into observa parâmetros."
      ],
      [
        "70",
        "Retorno atribuído uma vez."
      ]
    ],
    "output": "70\n"
  },
  {
    "title": "Chamada duplicada",
    "code": "#include <iostream>\n\nint hit(int hp,int amount){return hp-amount;}\n\nint main() {\n    int hp=100;\n    hp=hit(hp,30);\n    hp=hit(hp,30);\n    std::cout<<hp<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "100",
        "Estado inicial."
      ],
      [
        "70",
        "Primeira chamada."
      ],
      [
        "40",
        "Segunda chamada aplica dano novamente."
      ]
    ],
    "output": "40\n"
  },
  {
    "title": "Correção com evidência",
    "code": "#include <iostream>\n\nint hit(int hp,int amount){return hp-amount;}\n\nint main() {\n    int hp=100;\n    hp=hit(hp,30);\n    if(hp==70){std::cout<<\"PASS\\n\";}else{std::cout<<\"FAIL\\n\";}\n    return 0;\n}\n",
    "steps": [
      [
        "100",
        "Entrada de regressão."
      ],
      [
        "70",
        "Uma chamada."
      ],
      [
        "PASS",
        "Verificação explícita da expectativa."
      ]
    ],
    "output": "PASS\n"
  }
];
