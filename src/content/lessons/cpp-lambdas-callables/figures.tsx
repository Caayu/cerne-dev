import { ModelFigure } from "../../../labs/cerne-modern-kit/ModelLab";
import { controls, evaluate } from "../../../labs/cpp-lambdas-callables-lab/sim";
export function LessonFigure() { return <ModelFigure controls={controls} evaluate={evaluate} />; }
