import { TraceFigure } from "@/labs/cerne-content-kit/TraceFigure";
export function LessonFigure() { return <TraceFigure title="Ponteiro e alvo" steps={[
  [
    "hp=100",
    "Objeto original."
  ],
  [
    "p → hp",
    "p aponta para o objeto."
  ],
  [
    "hp=60",
    "A escrita por *p altera o alvo."
  ]
]} />; }
