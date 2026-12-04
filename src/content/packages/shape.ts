/**
 * Forma dos formatos editoriais: combinadores que ao mesmo tempo VALIDAM e DESCREVEM. Cada verificador carrega o JSON
 * Schema do que aceita, então o esquema publicado em docs/editorial/ é gerado daqui e não pode divergir do importador
 * (`node cli/cerne.mjs content schema`). Chave desconhecida é erro em qualquer nível: nada passa escondido.
 *
 * O esquema descreve só a FORMA. Sentido (ids existentes, hashes, portão da aula, compilação) é conferido pelo importador.
 */
import { DIAGRAM_TONES, KEBAB, SEMVER } from './format.ts';

export interface Issue {
  severity: 'error' | 'warning';
  path: string;
  message: string;
}

export type JsonSchema = Record<string, unknown>;
export type Check = ((v: unknown, path: string, out: Issue[]) => void) & { schema: JsonSchema; optional?: true };
export type Shape = Record<string, Check>;

export const err = (out: Issue[], path: string, message: string) => out.push({ severity: 'error', path, message });
export const warn = (out: Issue[], path: string, message: string) => out.push({ severity: 'warning', path, message });

export const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const check = (schema: JsonSchema, run: (v: unknown, path: string, out: Issue[]) => void): Check => Object.assign(run, { schema });

export const str = check({ type: 'string', pattern: '\\S' }, (v, p, o) => {
  if (typeof v !== 'string') err(o, p, 'deveria ser texto');
  else if (!v.trim()) err(o, p, 'texto vazio');
});
export const anyStr = check({ type: 'string' }, (v, p, o) => {
  if (typeof v !== 'string') err(o, p, 'deveria ser texto');
});
export const num = check({ type: 'number' }, (v, p, o) => {
  if (typeof v !== 'number' || !Number.isFinite(v)) err(o, p, 'deveria ser um número finito');
});
export const bool = check({ type: 'boolean' }, (v, p, o) => {
  if (typeof v !== 'boolean') err(o, p, 'deveria ser verdadeiro ou falso');
});
export const oneOf = (...values: string[]): Check =>
  check({ enum: values }, (v, p, o) => {
    if (typeof v !== 'string' || !values.includes(v)) err(o, p, `deveria ser um de: ${values.join(', ')}`);
  });
export const literal = (value: string | number): Check =>
  check({ const: value }, (v, p, o) => {
    if (v !== value) err(o, p, `deveria ser ${JSON.stringify(value)}`);
  });
export const pattern = (re: RegExp, what: string): Check =>
  check({ type: 'string', pattern: re.source }, (v, p, o) => {
    if (typeof v !== 'string' || !re.test(v)) err(o, p, `deveria ser ${what}`);
  });
export const arr = (item: Check): Check =>
  check({ type: 'array', items: item.schema }, (v, p, o) => {
    if (!Array.isArray(v)) return void err(o, p, 'deveria ser uma lista');
    v.forEach((x, i) => item(x, `${p}[${i}]`, o));
  });
export const tuple = (...items: Check[]): Check =>
  check({ type: 'array', prefixItems: items.map((c) => c.schema), minItems: items.length, maxItems: items.length }, (v, p, o) => {
    if (!Array.isArray(v) || v.length !== items.length) return void err(o, p, `deveria ser uma lista de ${items.length} itens`);
    items.forEach((c, i) => c(v[i], `${p}[${i}]`, o));
  });
export const opt = (c: Check): Check => Object.assign(check(c.schema, (v, p, o) => c(v, p, o)), { optional: true as const });

/** Objeto cujas chaves são livres (restritas por padrão) e os valores têm todos a mesma forma. */
export const record = (key: RegExp, what: string, value: Check): Check =>
  check({ type: 'object', propertyNames: { pattern: key.source }, additionalProperties: value.schema }, (v, p, o) => {
    if (!isObj(v)) return void err(o, p, 'deveria ser um objeto');
    for (const [k, x] of Object.entries(v)) {
      if (!key.test(k)) err(o, `${p}.${k}`, `a chave deveria ser ${what}`);
      value(x, `${p}.${k}`, o);
    }
  });

/** Exatamente as chaves do formato: obrigatórias presentes, nenhuma desconhecida. */
export const obj = (shape: Shape): Check =>
  check(
    {
      type: 'object',
      properties: Object.fromEntries(Object.entries(shape).map(([k, c]) => [k, c.schema])),
      required: Object.entries(shape).filter(([, c]) => !c.optional).map(([k]) => k),
      additionalProperties: false,
    },
    (v, p, o) => {
      if (!isObj(v)) return void err(o, p, 'deveria ser um objeto');
      // `hasOwn`, não `in`: "constructor" ou "toString" não são chaves do formato.
      for (const key of Object.keys(v)) if (!Object.hasOwn(shape, key)) err(o, `${p}.${key}`, 'chave desconhecida no formato 1');
      for (const [key, c] of Object.entries(shape)) {
        if (v[key] === undefined) {
          if (!c.optional) err(o, `${p}.${key}`, 'campo obrigatório ausente');
        } else c(v[key], `${p}.${key}`, o);
      }
    },
  );

/** União discriminada por um campo. */
export const union = (field: string, variants: Record<string, Shape>): Check => {
  const built = Object.fromEntries(Object.entries(variants).map(([tag, shape]) => [tag, obj({ [field]: literal(tag), ...shape })]));
  return check({ oneOf: Object.values(built).map((c) => c.schema) }, (v, p, o) => {
    if (!isObj(v)) return void err(o, p, 'deveria ser um objeto');
    const tag = v[field];
    if (typeof tag !== 'string' || !Object.hasOwn(built, tag)) return void err(o, `${p}.${field}`, `deveria ser um de: ${Object.keys(built).join(', ')}`);
    built[tag](v, p, o);
  });
};

/** Uma de duas formas, escolhida pela presença de um campo. */
export const either = (field: string, withField: Check, without: Check): Check =>
  check({ anyOf: [withField.schema, without.schema] }, (v, p, o) => (isObj(v) && field in v ? withField : without)(v, p, o));

export const LANGS = ['cpp', 'ts', 'csharp', 'json', 'ini', 'asm', 'text'];
export const CONTEXTS = ['cpp-standard', 'unreal', 'typescript', 'pseudo', 'output', 'build', 'config'];
const highlightItem = check({ anyOf: [num.schema, tuple(num, num).schema] }, (v, p, o) => (Array.isArray(v) ? tuple(num, num) : num)(v, p, o));
export const codeSample: Shape = {
  code: anyStr,
  lang: opt(oneOf(...LANGS)),
  title: opt(str),
  context: opt(oneOf(...CONTEXTS)),
  highlight: opt(arr(highlightItem)),
  notes: opt(arr(obj({ line: num, text: str }))),
};
export const SKILLS = ['explain', 'trace', 'read', 'debug', 'review', 'design', 'investigate'];
const option = obj({ text: str, correct: opt(bool), why: opt(str) });
const qBase: Shape = { id: str, concepts: arr(str), skill: oneOf(...SKILLS), prompt: str, code: opt(obj(codeSample)), explanation: str };
export const question = union('kind', {
  choice: { ...qBase, options: arr(option) },
  multi: { ...qBase, options: arr(option) },
  predict: { ...qBase, accept: arr(anyStr), placeholder: opt(str) },
  order: { ...qBase, items: arr(str) },
  lines: { ...qBase, code: obj(codeSample), correctLines: arr(num) },
  open: { ...qBase, rubric: arr(str), modelAnswer: str },
});
export const TONES = ['note', 'insight', 'pitfall', 'warning', 'bridge', 'unreal', 'cost', 'industry', 'english', 'simplification'];
const tone = opt(oneOf(...DIAGRAM_TONES));
const point = tuple(num, num);
export const figureSpec = union('kind', {
  diagram: {
    width: num,
    height: num,
    label: str,
    boxes: opt(arr(obj({ x: num, y: num, w: num, h: num, title: opt(str), sub: opt(str), tone, mono: opt(bool), dashed: opt(bool) }))),
    arrows: opt(arr(obj({ from: point, to: point, tone, label: opt(str), dashed: opt(bool), curve: opt(num) }))),
    labels: opt(arr(obj({ x: num, y: num, text: str, size: opt(num), anchor: opt(oneOf('start', 'middle', 'end')), mono: opt(bool) }))),
  },
  trace: { title: str, steps: arr(tuple(str, str)) },
});
const labelled = obj({ ...codeSample, label: str });

/** Variantes de bloco comuns aos dois formatos; a figura é de cada um (o pacote desenha, a revisão também mantém). */
export const blockVariants: Record<string, Shape> = {
  p: { text: str },
  h: { text: str },
  list: { ordered: opt(bool), items: arr(str) },
  code: codeSample,
  compare: { left: labelled, right: labelled, note: opt(str) },
  callout: { tone: oneOf(...TONES), title: opt(str), text: str, items: opt(arr(str)) },
  figure: { figure: figureSpec, caption: str, simplified: opt(str), wide: opt(bool) },
  lab: { labId: str },
  check: { question },
  // A primeira célula do cabeçalho pode ser vazia (coluna de rótulos), como nas aulas em TypeScript.
  table: { head: arr(anyStr), rows: arr(arr(anyStr)), caption: opt(str) },
  steps: { items: arr(obj({ title: str, text: str })) },
  define: { termId: str },
  activity: { kind: oneOf('workbench', 'debugger', 'performance'), id: str, text: str },
};
export const block = union('type', blockVariants);

export const SECTION_KINDS = ['problem', 'intuition', 'model', 'lab', 'deep', 'cpp', 'unreal', 'blueprint', 'cost', 'debug', 'industry'];
export const TIERS = ['fundamental', 'intermediario', 'avancado', 'profissional', 'especialista'];
export const LAYERS = ['fundamentos', 'algoritmos', 'cpp-padrao', 'unreal', 'internals', 'tradeoffs', 'custos', 'diagnostico', 'producao', 'qualidade'];
export const SOURCES = ['Epic', 'cppreference', 'Core Guidelines', 'ISO C++', 'Compilador', 'Palestra', 'Livro', 'Outro'];
export const EXERCISE_KINDS = ['implement', 'debug', 'review', 'read', 'refactor', 'design'];

export const prerequisite = obj({ lessonId: opt(str), text: str });
export const mistake = obj({ title: str, symptom: str, cause: str, fix: str, code: opt(obj(codeSample)) });
export const exercise = obj({
  id: str,
  title: str,
  kind: oneOf(...EXERCISE_KINDS),
  target: oneOf('cpp', 'unreal'),
  concepts: arr(str),
  prompt: str,
  requirements: arr(str),
  starter: anyStr,
  expectedStdout: opt(anyStr),
  testCases: opt(arr(obj({ label: str, stdin: anyStr, expectedStdout: anyStr }))),
  hints: arr(str),
  solution: obj({ code: str, explanation: str, notes: opt(arr(obj({ line: num, text: str }))) }),
});
export const unrealTask = obj({ id: str, title: str, env: opt(oneOf('unreal', 'toolchain')), goal: str, steps: arr(str), code: opt(arr(obj(codeSample))), evidence: arr(str), optional: opt(bool) });
export const challenge = obj({ id: str, title: str, text: str, open: opt(bool) });
export const flashcard = obj({ id: str, front: str, back: str, concepts: arr(str) });
export const glossaryTerm = obj({ id: str, term: str, pt: opt(str), definition: str, usage: opt(str), aliases: opt(arr(str)), see: opt(arr(str)) });
export const reference = obj({ title: str, url: str, source: oneOf(...SOURCES), note: opt(str) });

export const kebab = pattern(KEBAB, 'kebab-case');
export const semver = pattern(SEMVER, 'uma versão X.Y.Z');
