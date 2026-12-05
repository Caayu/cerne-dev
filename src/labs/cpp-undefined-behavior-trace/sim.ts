import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Índice validado",
    "code": "#include <iostream>\n\nint main() {\n    int patrol[6]{12,18,25,31,44,52};\n    int next{6};\n    if(next>=0 && next<6){std::cout<<patrol[next]<<\"\\n\";}else{std::cout<<\"No waypoint\\n\";}\n    return 0;\n}\n",
    "steps": [
      [
        "índice=6",
        "Limites válidos 0..5."
      ],
      [
        "false",
        "A condição rejeita 6."
      ],
      [
        "No waypoint",
        "Nenhum acesso indevido ocorre."
      ]
    ],
    "output": "No waypoint\n"
  },
  {
    "title": "Ponteiro nulo",
    "code": "#include <iostream>\n\nint main() {\n    int* p=nullptr;\n    if(p!=nullptr){std::cout<<*p<<\"\\n\";}else{std::cout<<\"None\\n\";}\n    return 0;\n}\n",
    "steps": [
      [
        "p=nullptr",
        "Não existe alvo."
      ],
      [
        "false",
        "A condição evita indireção."
      ],
      [
        "None",
        "Execução definida para esse caso."
      ]
    ],
    "output": "None\n"
  },
  {
    "title": "Limite de soma",
    "code": "#include <iostream>\n\nint main() {\n    int hp{90};\n    int amount{20};\n    if(amount>100-hp){hp=100;}else{hp+=amount;}\n    std::cout<<hp<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "90,20",
        "Entradas válidas em 0..100."
      ],
      [
        "20>10",
        "Limite antes de somar."
      ],
      [
        "100",
        "Resultado limitado."
      ]
    ],
    "output": "100\n"
  }
];
