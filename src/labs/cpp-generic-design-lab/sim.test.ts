import {describe,it,expect} from "vitest";
import {evaluate} from "./sim";
describe("cpp-generic-design-lab",()=>{
 it("cenário 1",()=>expect(evaluate([
  1,
  1,
  0
]).map(m=>m[1])).toEqual([
  1,
  0,
  "fallback"
]));
 it("cenário 2",()=>expect(evaluate([
  1,
  1,
  1
]).map(m=>m[1])).toEqual([
  1,
  1,
  "selecionado"
]));
 it("cenário 3",()=>expect(evaluate([
  1,
  0,
  1
]).map(m=>m[1])).toEqual([
  0,
  0,
  "fallback"
]));
});
