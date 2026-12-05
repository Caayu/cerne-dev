import type { TraceCase } from "../cerne-content-kit/model";
export const cases: TraceCase[] = [
  {
    "title": "Despacho por referência",
    "code": "#include <iostream>\n\nstruct Trap { virtual ~Trap()=default; virtual int trigger() const {return 5;} };\nstruct SpikeTrap : Trap { int trigger() const override {return 18;} };\n\nint main() {\n    SpikeTrap spikes;\n    const Trap& view=spikes;\n    std::cout<<view.trigger()<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "SpikeTrap spikes",
        "Objeto derivado."
      ],
      [
        "Trap& view",
        "Referência de base preserva identidade."
      ],
      [
        "18",
        "A virtual seleciona SpikeTrap."
      ]
    ],
    "output": "18\n"
  },
  {
    "title": "Cópia por valor",
    "code": "#include <iostream>\n\nstruct Trap { virtual ~Trap()=default; virtual int trigger() const {return 5;} };\nstruct SpikeTrap : Trap { int trigger() const override {return 18;} };\n\nint main() {\n    SpikeTrap spikes;\n    Trap plain=spikes;\n    std::cout<<plain.trigger()<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "SpikeTrap",
        "Objeto original."
      ],
      [
        "Trap plain=spikes",
        "Cópia somente da parte base."
      ],
      [
        "5",
        "plain é objeto Trap, não SpikeTrap."
      ]
    ],
    "output": "5\n"
  },
  {
    "title": "Interface reutilizável",
    "code": "#include <iostream>\n\nstruct Trap { virtual ~Trap()=default; virtual int trigger() const {return 5;} };\nstruct SpikeTrap : Trap { int trigger() const override {return 18;} };\nint stepOn(const Trap& trap){return trap.trigger();}\n\nint main() {\n    SpikeTrap spikes;\n    std::cout<<stepOn(spikes)<<\"\\n\";\n    return 0;\n}\n",
    "steps": [
      [
        "stepOn(const Trap&)",
        "Contrato de leitura polimórfica."
      ],
      [
        "spikes",
        "Identidade derivada preservada."
      ],
      [
        "18",
        "Método virtual de SpikeTrap."
      ]
    ],
    "output": "18\n"
  }
];
