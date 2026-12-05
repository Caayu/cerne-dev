import { TraceFigure } from "@/labs/cerne-content-kit/TraceFigure";
export function LessonFigure() { return <TraceFigure title="Índice validado" steps={[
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
]} />; }
