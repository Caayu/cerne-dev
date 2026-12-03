import { TraceFigure } from "@/labs/cerne-content-kit/TraceFigure";
export function LessonFigure() { return <TraceFigure title="Declaração antes do uso" steps={[
  [
    "int damage(int base);",
    "Contrato disponível."
  ],
  [
    "damage(10)",
    "Chamada usa a declaração."
  ],
  [
    "15",
    "Definição fornece o corpo."
  ]
]} />; }
