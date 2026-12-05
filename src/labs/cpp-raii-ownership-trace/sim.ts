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
    "code": "#include <iostream>\n\nstruct ChannelGuard { int channel; ChannelGuard(int n):channel(n){std::cout<<channel<<\"\\n\";} ~ChannelGuard(){std::cout<<-channel<<\"\\n\";} };\n\nint main() {\n    { ChannelGuard music{7}; ChannelGuard voice{4}; }\n    return 0;\n}\n",
    "steps": [
      [
        "7",
        "Primeiro guard construído."
      ],
      [
        "4",
        "Segundo guard construído."
      ],
      [
        "-4, -7",
        "Destruição em ordem inversa."
      ]
    ],
    "output": "7\n4\n-4\n-7\n"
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
