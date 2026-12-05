import { TraceFigure } from "@/labs/cerne-content-kit/TraceFigure";
export function LessonFigure() { return <TraceFigure title="Regra correta" steps={[
  [
    "main ammo=48",
    "Breakpoint antes da chamada."
  ],
  [
    "fire(48,7)",
    "Step into observa parâmetros."
  ],
  [
    "41",
    "Retorno atribuído uma vez."
  ]
]} />; }
