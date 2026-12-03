import { TraceFigure } from "@/labs/cerne-content-kit/TraceFigure";
export function LessonFigure() { return <TraceFigure title="Vector e capacidade" steps={[
  [
    "reserve(5)",
    "Capacidade de pelo menos cinco."
  ],
  [
    "push_back(7)",
    "Um elemento passa a existir."
  ],
  [
    "1 7",
    "size é 1, não 5."
  ]
]} />; }
