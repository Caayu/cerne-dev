import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Orçamento inteiro em microssegundos",
    "code": "#include <iostream>\n\nint main() {\n    int budget = 1000000 / 60;\n    std::cout<<budget<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "1000000 µs",
        "Um segundo em microssegundos."
      ],
      [
        "/60",
        "Divisão inteira trunca para 16666."
      ],
      [
        "16666",
        "A meta real é aproximadamente 16666,67 µs."
      ]
    ],
    "output": "16666\n"
  },
  {
    "title": "Gargalo ideal",
    "code": "#include <iostream>\n\nint main() {\n    int game{11}, render{5}, gpu{8};\n    int slow=game;\n    if(render>slow){slow=render;}\n    if(gpu>slow){slow=gpu;}\n    std::cout<<slow<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "11,5,8 ms",
        "Estágios hipotéticos."
      ],
      [
        "max(11,5,8)=11",
        "Regime ideal sobreposto."
      ],
      [
        "11 ms",
        "Não equivale à latência ponta a ponta."
      ]
    ],
    "output": "11\n"
  },
  {
    "title": "Economia de pixels",
    "code": "#include <iostream>\n\nint main() {\n    int p1080=1920*1080;\n    int p4k=3840*2160;\n    std::cout<<p4k/p1080<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "2073600",
        "Pixels em 1080p."
      ],
      [
        "8294400",
        "Pixels em 4K."
      ],
      [
        "4",
        "Quatro vezes mais pixels, não necessariamente quatro vezes mais tempo."
      ]
    ],
    "output": "4\n"
  }
];
