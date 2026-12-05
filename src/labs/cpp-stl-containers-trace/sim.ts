import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Vector e capacidade",
    "code": "#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<double> cooldowns;\n    cooldowns.reserve(3);\n    cooldowns.push_back(1.5);\n    std::cout<<cooldowns.size()<<\" \"<<cooldowns[0]<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "reserve(3)",
        "Capacidade de pelo menos três."
      ],
      [
        "push_back(1.5)",
        "Um elemento passa a existir."
      ],
      [
        "1 1.5",
        "size é 1, não 3."
      ]
    ],
    "output": "1 1.5\n"
  },
  {
    "title": "Ordenar intervalo",
    "code": "#include <iostream>\n#include <vector>\n#include <algorithm>\n\nint main() {\n    std::vector<int> v{9,2,4};\n    std::sort(v.begin(),v.end());\n    std::cout<<v[0]<<\" \"<<v[2]<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "[9,2,4]",
        "Estado inicial."
      ],
      [
        "sort(begin,end)",
        "Ordena o intervalo semiaberto."
      ],
      [
        "2 9",
        "Primeiro e último elementos."
      ]
    ],
    "output": "2 9\n"
  },
  {
    "title": "Consulta sem inserção",
    "code": "#include <iostream>\n#include <map>\n\nint main() {\n    std::map<int,int> item{{7,50}};\n    if(item.find(8)==item.end()){std::cout<<\"Missing\\n\";}\n    std::cout<<item.size()<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "7→50",
        "Uma chave existente."
      ],
      [
        "find(8)==end",
        "Consulta não encontra 8."
      ],
      [
        "size=1",
        "Nenhuma inserção aconteceu."
      ]
    ],
    "output": "Missing\n1\n"
  }
];
