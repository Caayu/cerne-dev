import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Despacho por referência",
    "code": "#include <iostream>\n\nstruct Enemy { virtual ~Enemy()=default; virtual int damage() const {return 10;} };\nstruct Boss : Enemy { int damage() const override {return 30;} };\n\nint main() {\n    Boss b;\n    const Enemy& view=b;\n    std::cout<<view.damage()<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "Boss b",
        "Objeto derivado."
      ],
      [
        "Enemy& view",
        "Referência de base preserva identidade."
      ],
      [
        "30",
        "A virtual seleciona Boss."
      ]
    ],
    "output": "30\n"
  },
  {
    "title": "Cópia por valor",
    "code": "#include <iostream>\n\nstruct Enemy { virtual ~Enemy()=default; virtual int damage() const {return 10;} };\nstruct Boss : Enemy { int damage() const override {return 30;} };\n\nint main() {\n    Boss b;\n    Enemy e=b;\n    std::cout<<e.damage()<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "Boss",
        "Objeto original."
      ],
      [
        "Enemy e=b",
        "Cópia somente da parte base."
      ],
      [
        "10",
        "e é objeto Enemy, não Boss."
      ]
    ],
    "output": "10\n"
  },
  {
    "title": "Interface reutilizável",
    "code": "#include <iostream>\n\nstruct Enemy { virtual ~Enemy()=default; virtual int damage() const {return 10;} };\nstruct Boss : Enemy { int damage() const override {return 30;} };\nint attack(const Enemy& e){return e.damage();}\n\nint main() {\n    Boss b;\n    std::cout<<attack(b)<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "attack(const Enemy&)",
        "Contrato de leitura polimórfica."
      ],
      [
        "b",
        "Identidade derivada preservada."
      ],
      [
        "30",
        "Método virtual de Boss."
      ]
    ],
    "output": "30\n"
  }
];
