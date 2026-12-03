import { TraceFigure } from "@/labs/cerne-content-kit/TraceFigure";
export function LessonFigure() { return <TraceFigure title="Dois objetos" steps={[
  [
    "hero.hp=100, enemy.hp=100",
    "Duas instâncias inicializadas."
  ],
  [
    "hero.hp=80",
    "Atribuição só ao primeiro."
  ],
  [
    "80 100",
    "O outro objeto não mudou."
  ]
]} />; }
