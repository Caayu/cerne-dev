import { GuidedTrace } from '../cerne-content-kit/GuidedTrace';
import { cases } from './sim';
import { BudgetLab } from './BudgetLab';
export default function Lab(){return <div className="space-y-6"><BudgetLab/><GuidedTrace cases={cases}/></div>;}
