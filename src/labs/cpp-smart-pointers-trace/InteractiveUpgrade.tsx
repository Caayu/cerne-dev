import { ModelLab } from "../cerne-modern-kit/ModelLab";
import { controls,evaluate } from "./upgrade-model";
export function InteractiveUpgrade(){return <section className="space-y-3 border-t border-line pt-4"><h3 className="font-semibold">Proprietários fortes e observação fraca</h3><ModelLab controls={controls} evaluate={evaluate}/><p className="text-sm text-muted">Modelo pedagógico de estados finitos e parâmetros, não simulação da implementação de uma biblioteca C++ nem medição de custo real.</p></section>;}
