import { TraceFigure } from "@/labs/cerne-content-kit/TraceFigure";
export function LessonFigure() { return <TraceFigure title="Owner exclusivo" steps={[
  [
    "a → 7",
    "auto deduz unique_ptr<int>; make_unique cria owner."
  ],
  [
    "b recebe a por move",
    "Ownership é transferido; a fica vazio neste tipo."
  ],
  [
    "7 1",
    "b aponta para 7; comparação verdadeira imprime 1 por padrão."
  ]
]} />; }
