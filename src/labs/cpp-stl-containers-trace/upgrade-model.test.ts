import {it,expect} from "vitest";
import {evaluate} from "./upgrade-model";
it("Crescimento hipotético de vector 0",()=>expect(evaluate([
  2,
  8,
  0
]).map(m=>m[1])).toEqual([
  8,
  8,
  2,
  6
]));
it("Crescimento hipotético de vector 1",()=>expect(evaluate([
  2,
  8,
  1
]).map(m=>m[1])).toEqual([
  8,
  8,
  0,
  0
]));
it("Crescimento hipotético de vector 2",()=>expect(evaluate([
  0,
  0,
  0
]).map(m=>m[1])).toEqual([
  0,
  0,
  0,
  0
]));
