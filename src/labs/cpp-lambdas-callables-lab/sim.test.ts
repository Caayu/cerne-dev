import {describe,it,expect} from "vitest";
import {evaluate} from "./sim";
describe("cpp-lambdas-callables-lab",()=>{
 it("cenário 1",()=>expect(evaluate([
  10,
  20,
  5
]).map(m=>m[1])).toEqual([
  15,
  25,
  10
]));
 it("cenário 2",()=>expect(evaluate([
  3,
  3,
  2
]).map(m=>m[1])).toEqual([
  5,
  5,
  0
]));
 it("cenário 3",()=>expect(evaluate([
  9,
  0,
  1
]).map(m=>m[1])).toEqual([
  10,
  1,
  -9
]));
});
