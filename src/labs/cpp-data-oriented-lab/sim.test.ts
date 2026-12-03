import {describe,it,expect} from "vitest";
import {evaluate} from "./sim";
describe("cpp-data-oriented-lab",()=>{
 it("cenário 1",()=>expect(evaluate([
  64,
  32,
  8
]).map(m=>m[1])).toEqual([
  32,
  8,
  512,
  1536
]));
 it("cenário 2",()=>expect(evaluate([
  8,
  8,
  8
]).map(m=>m[1])).toEqual([
  1,
  1,
  64,
  0
]));
 it("cenário 3",()=>expect(evaluate([
  0,
  32,
  4
]).map(m=>m[1])).toEqual([
  0,
  0,
  0,
  0
]));
});
