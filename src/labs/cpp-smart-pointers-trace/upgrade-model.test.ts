import {it,expect} from "vitest";
import {evaluate} from "./upgrade-model";
it("Proprietários fortes e observação fraca 0",()=>expect(evaluate([
  3,
  2,
  1
]).map(m=>m[1])).toEqual([
  1,
  "vivo",
  "shared_ptr válido",
  2
]));
it("Proprietários fortes e observação fraca 1",()=>expect(evaluate([
  1,
  1,
  1
]).map(m=>m[1])).toEqual([
  0,
  "destruído",
  "shared_ptr vazio",
  0
]));
it("Proprietários fortes e observação fraca 2",()=>expect(evaluate([
  2,
  0,
  0
]).map(m=>m[1])).toEqual([
  2,
  "vivo",
  "não chamado",
  2
]));
