import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Vida positiva",
    "code": "#include <iostream>\n\nint main() {\n    int hp{10};\n    if (hp > 0) { std::cout << \"Alive\\n\"; }\n    else { std::cout << \"Dead\\n\"; }\n    return 0;\n}\n",
    "steps": [
      [
        "hp = 10",
        "Estado inicial."
      ],
      [
        "true",
        "10 é maior que zero."
      ],
      [
        "Alive",
        "Somente o primeiro ramo executa."
      ]
    ],
    "output": "Alive\n"
  },
  {
    "title": "Porta com chave",
    "code": "#include <iostream>\n\nint main() {\n    bool key{true};\n    bool combat{true};\n    if (key && !combat) { std::cout << \"Open\\n\"; }\n    else { std::cout << \"Closed\\n\"; }\n    return 0;\n}\n",
    "steps": [
      [
        "key = true",
        "A primeira condição é satisfeita."
      ],
      [
        "!combat = false",
        "O jogador está em combate."
      ],
      [
        "Closed",
        "A conjunção é falsa."
      ]
    ],
    "output": "Closed\n"
  },
  {
    "title": "Escolha alternativa",
    "code": "#include <iostream>\n\nint main() {\n    bool gold{false};\n    bool quest{true};\n    if (gold || quest) { std::cout << \"Enter\\n\"; }\n    else { std::cout << \"Wait\\n\"; }\n    return 0;\n}\n",
    "steps": [
      [
        "false",
        "O ouro não libera a entrada."
      ],
      [
        "true",
        "A missão libera."
      ],
      [
        "Enter",
        "Uma das duas condições basta."
      ]
    ],
    "output": "Enter\n"
  }
];
