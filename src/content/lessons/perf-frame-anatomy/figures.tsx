import { TraceFigure } from "@/labs/cerne-content-kit/TraceFigure";
export function LessonFigure() { return <TraceFigure title="Orçamento inteiro em microssegundos" steps={[
  [
    "1000000 µs",
    "Um segundo em microssegundos."
  ],
  [
    "/60",
    "Divisão inteira trunca para 16666."
  ],
  [
    "16666",
    "A meta real é aproximadamente 16666,67 µs."
  ]
]} />; }
