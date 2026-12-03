import { TraceFigure } from "@/labs/cerne-content-kit/TraceFigure";
export function LessonFigure() { return <TraceFigure title="Cópia de vector" steps={[
  [
    "a=[10,20]",
    "Vector é sequência de elementos; [0] seleciona primeiro."
  ],
  [
    "b=a",
    "Cópia cria sequência independente."
  ],
  [
    "10 99",
    "Alteração de b não afeta a."
  ]
]} />; }
