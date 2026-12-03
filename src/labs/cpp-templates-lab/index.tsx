import { ModelLab } from "../cerne-modern-kit/ModelLab";
import { controls, evaluate } from "./sim";
export default function Lab(){return <ModelLab controls={controls} evaluate={evaluate} />;}
