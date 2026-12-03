import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Vida de um guard",
    "code": "#include <iostream>\n\nstruct Scope { Scope(){std::cout << \"Acquire\\n\";} ~Scope(){std::cout << \"Release\\n\";} };\n\nint main() {\n    { Scope guard; std::cout << \"Work\\n\"; }\n    std::cout << \"After\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "Acquire",
        "Construtor registra aquisição."
      ],
      [
        "Work",
        "Objeto permanece vivo."
      ],
      [
        "Release; After",
        "Destrutor executa ao sair do bloco."
      ]
    ],
    "output": "Acquire\nWork\nRelease\nAfter\n"
  },
  {
    "title": "Ordem de liberação",
    "code": "#include <iostream>\n\nstruct Guard { int id; Guard(int n):id(n){std::cout<<id<<\"\\n\";} ~Guard(){std::cout<<-id<<\"\\n\";} };\n\nint main() {\n    { Guard a{1}; Guard b{2}; }\n    return 0;\n}\n",
    "steps": [
      [
        "1",
        "Primeiro guard construído."
      ],
      [
        "2",
        "Segundo guard construído."
      ],
      [
        "-2, -1",
        "Destruição em ordem inversa."
      ]
    ],
    "output": "1\n2\n-2\n-1\n"
  },
  {
    "title": "Retorno antecipado",
    "code": "#include <iostream>\n\nstruct Scope { Scope(){std::cout << \"Acquire\\n\";} ~Scope(){std::cout << \"Release\\n\";} };\nvoid work(){Scope guard; return;}\n\nint main() {\n    work();\n    std::cout << \"After\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "Acquire",
        "work cria guard local."
      ],
      [
        "return",
        "A função sai antecipadamente."
      ],
      [
        "Release; After",
        "O guard é destruído antes de continuar no chamador."
      ]
    ],
    "output": "Acquire\nRelease\nAfter\n"
  }
];
