import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Regra correta",
    "code": "#include <iostream>\n\nint fire(int ammo,int rounds){return ammo-rounds;}\n\nint main() {\n    int ammo=48;\n    ammo=fire(ammo,7);\n    std::cout<<ammo<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "main ammo=48",
        "Breakpoint antes da chamada."
      ],
      [
        "fire(48,7)",
        "Step into observa parâmetros."
      ],
      [
        "41",
        "Retorno atribuído uma vez."
      ]
    ],
    "output": "41\n"
  },
  {
    "title": "Chamada duplicada",
    "code": "#include <iostream>\n\nint fire(int ammo,int rounds){return ammo-rounds;}\n\nint main() {\n    int ammo=48;\n    ammo=fire(ammo,7);\n    ammo=fire(ammo,7);\n    std::cout<<ammo<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "48",
        "Estado inicial."
      ],
      [
        "41",
        "Primeira chamada."
      ],
      [
        "34",
        "Segunda chamada consome munição novamente."
      ]
    ],
    "output": "34\n"
  },
  {
    "title": "Correção com evidência",
    "code": "#include <iostream>\n\nint fire(int ammo,int rounds){return ammo-rounds;}\n\nint main() {\n    int ammo=48;\n    ammo=fire(ammo,7);\n    if(ammo==41){std::cout<<\"PASS\\n\";}else{std::cout<<\"FAIL\\n\";}\n    return 0;\n}\n",
    "steps": [
      [
        "48",
        "Entrada de regressão."
      ],
      [
        "41",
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
