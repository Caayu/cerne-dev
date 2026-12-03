import {describe,it,expect} from "vitest";
import {evaluate} from "./sim";
describe("cpp-memory-layout-lab",()=>{
 it("cenário 1",()=>expect(evaluate([
  16,
  32,
  64
]).map(m=>m[1])).toEqual([
  8,
  512,
  16
]));
 it("cenário 2",()=>expect(evaluate([
  8,
  128,
  64
]).map(m=>m[1])).toEqual([
  8,
  512,
  8
]));
 it("cenário 3",()=>expect(evaluate([
  0,
  1,
  64
]).map(m=>m[1])).toEqual([
  0,
  0,
  0
]));
});
