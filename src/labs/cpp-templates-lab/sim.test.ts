import {describe,it,expect} from "vitest";
import {evaluate} from "./sim";
describe("cpp-templates-lab",()=>{
 it("cenário 1",()=>expect(evaluate([
  4,
  0,
  0
]).map(m=>m[1])).toEqual([
  4,
  1,
  "Bag<int,4>"
]));
 it("cenário 2",()=>expect(evaluate([
  1,
  1,
  1
]).map(m=>m[1])).toEqual([
  3,
  3,
  "Bag<int,4> · Bag<double,4> · Bag<int,8>"
]));
 it("cenário 3",()=>expect(evaluate([
  0,
  0,
  0
]).map(m=>m[1])).toEqual([
  0,
  0,
  "nenhum"
]));
});
