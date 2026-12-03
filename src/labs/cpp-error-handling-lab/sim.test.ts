import {describe,it,expect} from "vitest";
import {evaluate} from "./sim";
describe("cpp-error-handling-lab",()=>{
 it("cenário 1",()=>expect(evaluate([
  10,
  12,
  1,
  1
]).map(m=>m[1])).toEqual([
  "NO_MANA",
  10,
  "OK"
]));
 it("cenário 2",()=>expect(evaluate([
  10,
  3,
  0,
  0
]).map(m=>m[1])).toEqual([
  "INVALID",
  7,
  "violada"
]));
 it("cenário 3",()=>expect(evaluate([
  5,
  5,
  1,
  1
]).map(m=>m[1])).toEqual([
  "OK",
  0,
  "OK"
]));
});
