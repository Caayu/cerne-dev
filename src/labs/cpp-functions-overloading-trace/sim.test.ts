import { describe, expect, it } from "vitest";
import { visibleTrace } from "../cerne-content-kit/model";
import { cases } from "./sim";
describe("cpp-functions-overloading-trace",()=>{
  it("revela estados somente quando o aluno avança",()=>{ for(const c of cases){expect(visibleTrace(c,0).steps).toEqual([]); expect(visibleTrace(c,0).output).toBeNull(); expect(visibleTrace(c,c.steps.length).output).toBe(c.output);}});
  it("permite voltar sem expor a saída final",()=>{for(const c of cases){expect(visibleTrace(c,1).steps).toEqual(c.steps.slice(0,1));expect(visibleTrace(c,1).output).toBeNull();}});
  it("contém casos distintos e completos",()=>{expect(new Set(cases.map(c=>c.code)).size).toBe(3);expect(cases.every(c=>c.steps.length>=3 && c.output.length>0)).toBe(true);});
});
