import { TraceFigure } from "@/labs/cerne-content-kit/TraceFigure";
export function LessonFigure() { return <TraceFigure title="Índice validado" steps={[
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
]} />; }
