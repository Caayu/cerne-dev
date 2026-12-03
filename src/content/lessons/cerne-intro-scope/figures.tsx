import { TraceFigure } from "@/labs/cerne-content-kit/TraceFigure";
export function LessonFigure() { return <TraceFigure title="Escopo interno" steps={[
  [
    "hp=100",
    "Nome externo disponível."
  ],
  [
    "bonus=5",
    "Nome local ao bloco."
  ],
  [
    "hp=100",
    "Fora do bloco bonus não está visível."
  ]
]} />; }
