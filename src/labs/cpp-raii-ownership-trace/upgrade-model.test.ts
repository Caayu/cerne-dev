import {it,expect} from "vitest";
import {evaluate} from "./upgrade-model";
it("Recurso: saída antecipada 0",()=>expect(evaluate([
  0,
  1,
  0
]).map(m=>m[1])).toEqual([
  "sucesso",
  "cancelado",
  "vazamento no modelo"
]));
it("Recurso: saída antecipada 1",()=>expect(evaluate([
  0,
  1,
  1
]).map(m=>m[1])).toEqual([
  "sucesso",
  "cancelado",
  "livre"
]));
it("Recurso: saída antecipada 2",()=>expect(evaluate([
  1,
  0,
  1
]).map(m=>m[1])).toEqual([
  "recusada",
  "ocupado por outro"
]));
