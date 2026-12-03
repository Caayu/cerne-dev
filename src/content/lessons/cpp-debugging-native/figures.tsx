import { TraceFigure } from "@/labs/cerne-content-kit/TraceFigure";
export function LessonFigure() { return <TraceFigure title="Regra correta" steps={[
  [
    "main hp=100",
    "Breakpoint antes da chamada."
  ],
  [
    "hit(100,30)",
    "Step into observa parâmetros."
  ],
  [
    "70",
    "Retorno atribuído uma vez."
  ]
]} />; }
