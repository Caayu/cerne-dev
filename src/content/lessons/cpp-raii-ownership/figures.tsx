import { TraceFigure } from "@/labs/cerne-content-kit/TraceFigure";
export function LessonFigure() { return <TraceFigure title="Vida de um guard" steps={[
  [
    "Acquire",
    "Construtor registra aquisição."
  ],
  [
    "Work",
    "Objeto permanece vivo."
  ],
  [
    "Release; After",
    "Destrutor executa ao sair do bloco."
  ]
]} />; }
