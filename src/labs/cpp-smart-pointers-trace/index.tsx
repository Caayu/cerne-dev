import { GuidedTrace } from "../cerne-content-kit/GuidedTrace";
import { cases } from "./sim";
import { InteractiveUpgrade } from "./InteractiveUpgrade";
export default function Lab() { return <div className="space-y-5"><GuidedTrace cases={cases} /><InteractiveUpgrade /></div>; }
