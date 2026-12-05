import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Mediana ímpar",
    "code": "#include <iostream>\n#include <vector>\n#include <algorithm>\n\nint main() {\n    std::vector<int> t{27,6,19,11,13};\n    std::sort(t.begin(),t.end());\n    std::cout<<t[2]<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "27,6,19,11,13",
        "Cinco amostras em ms."
      ],
      [
        "6,11,13,19,27",
        "Ordenação crescente."
      ],
      [
        "13",
        "Posição central."
      ]
    ],
    "output": "13\n"
  },
  {
    "title": "P95 nearest-rank",
    "code": "#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<int> t{6,11,13,19,27};\n    int n=5; int rank=(95*n+99)/100;\n    std::cout<<t[rank-1]<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "n=5",
        "Amostra muito pequena."
      ],
      [
        "rank=ceil(4.75)=5",
        "Posição de nearest-rank."
      ],
      [
        "27",
        "P95 é máximo neste conjunto."
      ]
    ],
    "output": "27\n"
  },
  {
    "title": "Redução de tempo",
    "code": "#include <iostream>\n\nint main() {\n    int before{20},after{15};\n    std::cout<<100*(before-after)/before<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "20,15 ms",
        "Tempos de referência e depois."
      ],
      [
        "redução=5 ms",
        "Diferença."
      ],
      [
        "25%",
        "5/20; não significa aumento de 25% em FPS."
      ]
    ],
    "output": "25\n"
  }
];
