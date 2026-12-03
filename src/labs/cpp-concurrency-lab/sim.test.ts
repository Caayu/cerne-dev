import {describe,it,expect} from "vitest";
import {evaluate} from "./sim";
describe("cpp-concurrency-lab",()=>{
 it("cenário 1",()=>expect(evaluate([
  0,
  0,
  0
]).map(m=>m[1])).toEqual([
  2,
  1,
  1,
  "ler A · ler B · gravar A · gravar B"
]));
 it("cenário 2",()=>expect(evaluate([
  4,
  1,
  0
]).map(m=>m[1])).toEqual([
  6,
  6,
  0,
  "RMW A · RMW B"
]));
 it("cenário 3",()=>expect(evaluate([
  2,
  0,
  1
]).map(m=>m[1])).toEqual([
  4,
  4,
  0,
  "ler A · gravar A · ler B · gravar B"
]));
});
