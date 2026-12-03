import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Índice validado",
    "code": "#include <iostream>\n\nint main() {\n    int a[3]{10,20,30};\n    int index{3};\n    if(index>=0 && index<3){std::cout<<a[index]<<\"\\n\";}else{std::cout<<\"Invalid\\n\";}\n    return 0;\n}\n",
    "steps": [
      [
        "índice=3",
        "Limites válidos 0..2."
      ],
      [
        "false",
        "A condição rejeita 3."
      ],
      [
        "Invalid",
        "Nenhum acesso indevido ocorre."
      ]
    ],
    "output": "Invalid\n"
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
