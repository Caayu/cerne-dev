import {describe,it,expect} from "vitest";
import {evaluate} from "./sim";
describe("cpp-value-categories-lab",()=>{
 it("cenário 1",()=>expect(evaluate([
  0,
  1
]).map(m=>m[1])).toEqual([
  "int&",
  "int&",
  "L"
]));
 it("cenário 2",()=>expect(evaluate([
  1,
  0
]).map(m=>m[1])).toEqual([
  "int",
  "int&&",
  "L"
]));
 it("cenário 3",()=>expect(evaluate([
  0,
  2
]).map(m=>m[1])).toEqual([
  "int&",
  "int&",
  "R"
]));
});
