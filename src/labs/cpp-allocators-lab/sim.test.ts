import {describe,it,expect} from "vitest";
import {evaluate} from "./sim";
describe("cpp-allocators-lab",()=>{
 it("cenário 1",()=>expect(evaluate([
  32,
  5,
  4,
  8
]).map(m=>m[1])).toEqual([
  "OK",
  8,
  12,
  3
]));
 it("cenário 2",()=>expect(evaluate([
  10,
  5,
  4,
  8
]).map(m=>m[1])).toEqual([
  "FAIL",
  "—",
  5,
  3
]));
 it("cenário 3",()=>expect(evaluate([
  16,
  8,
  8,
  8
]).map(m=>m[1])).toEqual([
  "OK",
  8,
  16,
  0
]));
});
