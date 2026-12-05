import { TraceFigure } from "@/labs/cerne-content-kit/TraceFigure";
export function LessonFigure() { return <TraceFigure title="Vector e capacidade" steps={[
  [
    "reserve(3)",
    "Capacidade de pelo menos três."
  ],
  [
    "push_back(1.5)",
    "Um elemento passa a existir."
  ],
  [
    "1 1.5",
    "size é 1, não 3."
  ]
]} />; }
