import {describe,it,expect} from "vitest";
import {evaluate} from "./sim";
describe("cpp-metaprogramming-lab",()=>{
 it("cenário 1",()=>expect(evaluate([
  0,
  3
]).map(m=>m[1])).toEqual([
  1,
  "integral",
  7
]));
 it("cenário 2",()=>expect(evaluate([
  1,
  0
]).map(m=>m[1])).toEqual([
  0,
  "fracionário",
  1
]));
 it("cenário 3",()=>expect(evaluate([
  2,
  7
]).map(m=>m[1])).toEqual([
  1,
  "integral",
  15
]));
});
