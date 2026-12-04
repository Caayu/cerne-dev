/**
 * Validação de um pacote editorial — pura, sem rede, sem disco, sem React. Usada pelo CLI antes de qualquer escrita e
 * pelos testes.
 *
 * Duas camadas:
 *  1. forma: cada objeto tem exatamente as chaves do formato (chave desconhecida é erro: nada passa escondido), cada
 *     campo tem o tipo certo;
 *  2. sentido: identificadores existem, nada de outro dono é sobrescrito, e cada aula cumpre o MESMO portão estrutural
 *     de `src/content/content.test.ts`. O teste continua sendo o portão final: depois do import ele roda de verdade.
 *
 * Avisos editoriais não bloqueiam: apontam o que um revisor deve olhar (figura sem simplificação declarada, referência
 * da Epic sem a versão da baseline, aula sem ponte com TypeScript…).
 */
import type { Concept, Question, Tier } from '../schema.ts';
import { termRefs } from '../../ui/inline.ts';
import { DIAGRAM_TONES, KEBAB, PACKAGE_FORMAT, PACKAGE_VERSION, SEMVER, type ContentPackage, type PackageBlock, type PackageLesson } from './format.ts';

export interface Issue {
  severity: 'error' | 'warning';
  path: string;
  message: string;
}

export interface ValidationContext {
  stubs: Map<string, { areaId: string; title: string; tier: Tier; requires: string[] }>;
  /** Aula produzida → dono: 'authored' (TypeScript) ou o id do pacote. */
  lessonOwner: Map<string, string>;
  /** Conceitos na ordem de definição. */
  concepts: { id: string; lessonId: string; owner: string }[];
  /** Laboratório → dono. */
  labOwner: Map<string, string>;
  /** Termo do glossário → dono. */
  termOwner: Map<string, string>;
  /** Pergunta de entrevista → dono. */
  interviewOwner: Map<string, string>;
  /** Atividades existentes, como `<kind>:<id>` (src/content/activities.ts). */
  activities: Set<string>;
  /** Versão da Unreal da baseline, para conferir links da documentação da Epic. */
  unrealVersion: string;
}

export interface ValidationResult {
  ok: boolean;
  issues: Issue[];
  /** Só presente quando a forma é válida. */
  pkg?: ContentPackage;
}

/* ------------------------------------------------------------------ */
/* Forma                                                               */
/* ------------------------------------------------------------------ */

type Shape = Record<string, Check>;
type Check = (v: unknown, path: string, out: Issue[]) => void;

const err = (out: Issue[], path: string, message: string) => out.push({ severity: 'error', path, message });
const warn = (out: Issue[], path: string, message: string) => out.push({ severity: 'warning', path, message });

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const str: Check = (v, p, o) => {
  if (typeof v !== 'string') err(o, p, 'deveria ser texto');
  else if (!v.trim()) err(o, p, 'texto vazio');
};
const anyStr: Check = (v, p, o) => {
  if (typeof v !== 'string') err(o, p, 'deveria ser texto');
};
const num: Check = (v, p, o) => {
  if (typeof v !== 'number' || !Number.isFinite(v)) err(o, p, 'deveria ser um número finito');
};
const bool: Check = (v, p, o) => {
  if (typeof v !== 'boolean') err(o, p, 'deveria ser verdadeiro ou falso');
};
const oneOf = (...values: string[]): Check => (v, p, o) => {
  if (typeof v !== 'string' || !values.includes(v)) err(o, p, `deveria ser um de: ${values.join(', ')}`);
};
const literal = (value: unknown): Check => (v, p, o) => {
  if (v !== value) err(o, p, `deveria ser ${JSON.stringify(value)}`);
};
const pattern = (re: RegExp, what: string): Check => (v, p, o) => {
  if (typeof v !== 'string' || !re.test(v)) err(o, p, `deveria ser ${what}`);
};
const arr = (item: Check): Check => (v, p, o) => {
  if (!Array.isArray(v)) return err(o, p, 'deveria ser uma lista');
  v.forEach((x, i) => item(x, `${p}[${i}]`, o));
};
const tuple = (...items: Check[]): Check => (v, p, o) => {
  if (!Array.isArray(v) || v.length !== items.length) return err(o, p, `deveria ser uma lista de ${items.length} itens`);
  items.forEach((c, i) => c(v[i], `${p}[${i}]`, o));
};
const opt = (c: Check): Check & { optional: true } => Object.assign((v: unknown, p: string, o: Issue[]) => c(v, p, o), { optional: true as const });

/** Exatamente as chaves do formato: obrigatórias presentes, nenhuma desconhecida. */
const obj = (shape: Shape): Check => (v, p, o) => {
  if (!isObj(v)) return err(o, p, 'deveria ser um objeto');
  for (const key of Object.keys(v)) if (!(key in shape)) err(o, `${p}.${key}`, 'chave desconhecida no formato 1');
  for (const [key, check] of Object.entries(shape)) {
    if (v[key] === undefined) {
      if (!('optional' in check)) err(o, `${p}.${key}`, 'campo obrigatório ausente');
    } else check(v[key], `${p}.${key}`, o);
  }
};
/** União discriminada por um campo. */
const union = (field: string, variants: Record<string, Shape>): Check => (v, p, o) => {
  if (!isObj(v)) return err(o, p, 'deveria ser um objeto');
  const tag = v[field];
  if (typeof tag !== 'string' || !(tag in variants)) return err(o, `${p}.${field}`, `deveria ser um de: ${Object.keys(variants).join(', ')}`);
  obj({ [field]: literal(tag), ...variants[tag] })(v, p, o);
};

const LANGS = ['cpp', 'ts', 'csharp', 'json', 'ini', 'asm', 'text'];
const CONTEXTS = ['cpp-standard', 'unreal', 'typescript', 'pseudo', 'output', 'build', 'config'];
const codeSample: Shape = {
  code: anyStr,
  lang: opt(oneOf(...LANGS)),
  title: opt(str),
  context: opt(oneOf(...CONTEXTS)),
  highlight: opt(arr((v, p, o) => (Array.isArray(v) ? tuple(num, num)(v, p, o) : num(v, p, o)))),
  notes: opt(arr(obj({ line: num, text: str }))),
};
const SKILLS = ['explain', 'trace', 'read', 'debug', 'review', 'design', 'investigate'];
const option = obj({ text: str, correct: opt(bool), why: opt(str) });
const qBase: Shape = { id: str, concepts: arr(str), skill: oneOf(...SKILLS), prompt: str, code: opt(obj(codeSample)), explanation: str };
const question = union('kind', {
  choice: { ...qBase, options: arr(option) },
  multi: { ...qBase, options: arr(option) },
  predict: { ...qBase, accept: arr(anyStr), placeholder: opt(str) },
  order: { ...qBase, items: arr(str) },
  lines: { ...qBase, code: obj(codeSample), correctLines: arr(num) },
  open: { ...qBase, rubric: arr(str), modelAnswer: str },
});
const TONES = ['note', 'insight', 'pitfall', 'warning', 'bridge', 'unreal', 'cost', 'industry', 'english', 'simplification'];
const tone = opt(oneOf(...DIAGRAM_TONES));
const point = tuple(num, num);
const figure = union('kind', {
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
const block = union('type', {
  p: { text: str },
  h: { text: str },
  list: { ordered: opt(bool), items: arr(str) },
  code: codeSample,
  compare: { left: labelled, right: labelled, note: opt(str) },
  callout: { tone: oneOf(...TONES), title: opt(str), text: str, items: opt(arr(str)) },
  figure: { figure, caption: str, simplified: opt(str), wide: opt(bool) },
  lab: { labId: str },
  check: { question },
  table: { head: arr(str), rows: arr(arr(anyStr)), caption: opt(str) },
  steps: { items: arr(obj({ title: str, text: str })) },
  define: { termId: str },
  activity: { kind: oneOf('workbench', 'debugger', 'performance'), id: str, text: str },
});
const SECTION_KINDS = ['problem', 'intuition', 'model', 'lab', 'deep', 'cpp', 'unreal', 'blueprint', 'cost', 'debug', 'industry'];
const TIERS = ['fundamental', 'intermediario', 'avancado', 'profissional', 'especialista'];
const LAYERS = ['fundamentos', 'algoritmos', 'cpp-padrao', 'unreal', 'internals', 'tradeoffs', 'custos', 'diagnostico', 'producao', 'qualidade'];
const SOURCES = ['Epic', 'cppreference', 'Core Guidelines', 'ISO C++', 'Compilador', 'Palestra', 'Livro', 'Outro'];
const KINDS = ['implement', 'debug', 'review', 'read', 'refactor', 'design'];
const lessonShape = obj({
  id: str,
  areaId: str,
  title: str,
  subtitle: str,
  tier: oneOf(...TIERS),
  layers: arr(oneOf(...LAYERS)),
  duration: num,
  objectives: arr(str),
  prerequisites: arr(obj({ lessonId: opt(str), text: str })),
  concepts: arr(str),
  sections: arr(obj({ id: str, title: str, kind: oneOf(...SECTION_KINDS), blocks: arr(block) })),
  mistakes: arr(obj({ title: str, symptom: str, cause: str, fix: str, code: opt(obj(codeSample)) })),
  comprehension: arr(question),
  exercises: arr(
    obj({
      id: str,
      title: str,
      kind: oneOf(...KINDS),
      target: oneOf('cpp', 'unreal'),
      concepts: arr(str),
      prompt: str,
      requirements: arr(str),
      starter: anyStr,
      expectedStdout: opt(anyStr),
      testCases: opt(arr(obj({ label: str, stdin: anyStr, expectedStdout: anyStr }))),
      hints: arr(str),
      solution: obj({ code: str, explanation: str, notes: opt(arr(obj({ line: num, text: str }))) }),
    }),
  ),
  unrealTasks: arr(obj({ id: str, title: str, env: opt(oneOf('unreal', 'toolchain')), goal: str, steps: arr(str), code: opt(arr(obj(codeSample))), evidence: arr(str), optional: opt(bool) })),
  challenges: arr(obj({ id: str, title: str, text: str, open: opt(bool) })),
  mastery: arr(question),
  summary: arr(str),
  flashcards: arr(obj({ id: str, front: str, back: str, concepts: arr(str) })),
  glossary: arr(obj({ id: str, term: str, pt: opt(str), definition: str, usage: opt(str), aliases: opt(arr(str)), see: opt(arr(str)) })),
  references: arr(obj({ title: str, url: str, source: oneOf(...SOURCES), note: opt(str) })),
});
const packageShape = obj({
  format: literal(PACKAGE_FORMAT),
  version: literal(PACKAGE_VERSION),
  id: pattern(KEBAB, 'kebab-case'),
  release: pattern(SEMVER, 'uma versão X.Y.Z'),
  title: str,
  summary: str,
  authors: arr(str),
  concepts: arr(obj({ id: pattern(KEBAB, 'kebab-case'), name: str, summary: str, lessonId: str, requires: arr(str) })),
  lessons: arr(lessonShape),
  labs: arr(
    obj({
      kind: literal('guided-trace'),
      id: pattern(KEBAB, 'kebab-case'),
      title: str,
      lessonId: str,
      objective: str,
      simplification: str,
      experiments: arr(obj({ do: str, observe: str })),
      cases: arr(obj({ title: str, code: str, steps: arr(tuple(str, str)), output: anyStr })),
    }),
  ),
  interview: arr(
    obj({
      id: pattern(KEBAB, 'kebab-case'),
      category: oneOf('build', 'memory', 'lifetime', 'oop', 'ue-project', 'ue-framework', 'performance', 'math'),
      question: str,
      concepts: arr(str),
      lessonId: str,
      outline: arr(str),
      modelAnswer: str,
      sayIt: str,
      followUps: arr(str),
    }),
  ),
  removals: arr(obj({ kind: oneOf('lesson', 'concept', 'lab'), id: str, reason: str })),
});

/* ------------------------------------------------------------------ */
/* Sentido                                                             */
/* ------------------------------------------------------------------ */

const NON_PROSE = new Set(['code', 'starter', 'expectedStdout', 'id', 'url', 'labId', 'termId', 'accept', 'kind', 'type', 'figure']);
function prose(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => prose(v, out));
  else if (isObj(value)) for (const [k, v] of Object.entries(value)) if (!NON_PROSE.has(k)) prose(v, out);
  return out;
}
const unique = (items: string[]) => new Set(items).size === items.length;
const dupes = (items: string[]) => [...new Set(items.filter((x, i) => items.indexOf(x) !== i))];
const blocksOf = (l: PackageLesson): PackageBlock[] => l.sections.flatMap((s) => s.blocks);

function questionIssues(q: Question, path: string, conceptExists: (id: string) => boolean, out: Issue[]) {
  if (q.prompt.length <= 10) err(out, `${path}.prompt`, 'enunciado curto demais (o portão pede mais de 10 caracteres)');
  if (q.explanation.length <= 20) err(out, `${path}.explanation`, 'explicação curta demais (mais de 20 caracteres)');
  if (!q.concepts.length) err(out, `${path}.concepts`, 'toda questão evidencia ao menos um conceito');
  for (const c of q.concepts) if (!conceptExists(c)) err(out, `${path}.concepts`, `conceito inexistente "${c}"`);
  switch (q.kind) {
    case 'choice':
      if (q.options.length < 3) err(out, `${path}.options`, 'ao menos 3 alternativas');
      if (q.options.filter((o) => o.correct).length !== 1) err(out, `${path}.options`, 'exatamente uma alternativa correta');
      break;
    case 'multi':
      if (!q.options.some((o) => o.correct)) err(out, `${path}.options`, 'ao menos uma alternativa correta');
      if (!q.options.some((o) => !o.correct)) err(out, `${path}.options`, 'ao menos uma alternativa incorreta');
      break;
    case 'predict':
      if (!q.accept.length) err(out, `${path}.accept`, 'ao menos uma resposta aceita');
      break;
    case 'order':
      if (q.items.length < 3) err(out, `${path}.items`, 'ao menos 3 itens');
      if (!unique(q.items)) err(out, `${path}.items`, 'itens repetidos');
      break;
    case 'lines': {
      const total = q.code.code.split('\n').length;
      if (!q.correctLines.length) err(out, `${path}.correctLines`, 'ao menos uma linha');
      for (const n of q.correctLines) if (!(n >= 1 && n <= total)) err(out, `${path}.correctLines`, `linha ${n} fora do código`);
      break;
    }
    case 'open':
      if (q.rubric.length < 3) err(out, `${path}.rubric`, 'rubrica com ao menos 3 critérios');
      if (q.modelAnswer.length <= 40) err(out, `${path}.modelAnswer`, 'resposta de referência curta demais');
      break;
  }
}

const AT_LEAST: [keyof PackageLesson, number, string][] = [
  ['objectives', 4, 'objetivos'],
  ['prerequisites', 1, 'pré-requisitos'],
  ['sections', 6, 'seções'],
  ['mistakes', 4, 'erros comuns'],
  ['comprehension', 6, 'questões de compreensão'],
  ['exercises', 2, 'exercícios de programação'],
  ['unrealTasks', 2, 'práticas de campo'],
  ['challenges', 2, 'desafios'],
  ['mastery', 8, 'questões de domínio'],
  ['summary', 5, 'itens de resumo'],
  ['flashcards', 8, 'flashcards'],
  ['glossary', 8, 'termos de glossário'],
  ['references', 5, 'referências'],
];

/** O portão estrutural de `content.test.ts`, aplicado a uma aula do pacote. */
function lessonIssues(l: PackageLesson, path: string, env: { conceptExists: (id: string) => boolean; conceptOwnerLesson: (id: string) => string | undefined; ownedConcepts: string[]; labExists: (id: string) => boolean; activityExists: (key: string) => boolean; termExists: (id: string) => boolean; stubExists: (id: string) => boolean; unrealVersion: string }, out: Issue[]) {
  if (l.duration < 30) err(out, `${path}.duration`, 'ao menos 30 minutos de estudo ativo');
  for (const [key, min, label] of AT_LEAST) {
    const n = (l[key] as unknown[]).length;
    if (n < min) err(out, `${path}.${key}`, `${label}: ${n}, o mínimo é ${min}`);
  }
  const kinds = new Set(l.sections.map((s) => s.kind));
  if (l.sections[0]?.kind !== 'problem') err(out, `${path}.sections[0]`, 'a aula começa pelo problema (kind "problem")');
  if (!kinds.has('model') && !kinds.has('intuition')) err(out, `${path}.sections`, 'falta uma seção de modelo mental ou intuição');
  if (!kinds.has('unreal')) err(out, `${path}.sections`, 'falta a aplicação na Unreal (kind "unreal")');
  const blocks = blocksOf(l);
  if (!blocks.some((b) => b.type === 'lab')) err(out, `${path}.sections`, 'falta um laboratório');
  if (!blocks.some((b) => b.type === 'figure')) err(out, `${path}.sections`, 'falta uma figura');
  if (blocks.filter((b) => b.type === 'code' || b.type === 'compare').length < 3) err(out, `${path}.sections`, 'ao menos 3 exemplos de código');
  if (!l.unrealTasks.some((t) => (t.env ?? 'unreal') === 'unreal')) err(out, `${path}.unrealTasks`, 'ao menos uma prática na Unreal');
  if (!l.challenges.some((c) => c.open)) err(out, `${path}.challenges`, 'ao menos um problema aberto');

  // Conceitos: pertencem à aula, e compreensão e domínio cobrem todos.
  if (l.concepts.length < 3) err(out, `${path}.concepts`, 'ao menos 3 conceitos');
  for (const id of l.concepts) if (env.conceptOwnerLesson(id) !== l.id) err(out, `${path}.concepts`, `"${id}" não é um conceito desta aula`);
  const declared = [...l.concepts].sort().join(',');
  if (declared !== [...env.ownedConcepts].sort().join(',')) err(out, `${path}.concepts`, `a aula precisa declarar exatamente os conceitos que lhe pertencem (${env.ownedConcepts.join(', ') || 'nenhum'})`);
  for (const id of l.concepts) {
    if (!l.mastery.some((q) => q.concepts.includes(id))) err(out, `${path}.mastery`, `a avaliação de domínio não cobre "${id}"`);
    if (!l.comprehension.some((q) => q.concepts.includes(id))) err(out, `${path}.comprehension`, `a compreensão não cobre "${id}"`);
  }

  // Ids únicos.
  const checks = blocks.flatMap((b) => (b.type === 'check' ? [b.question] : []));
  const questions: [Question, string][] = [
    ...checks.map((q): [Question, string] => [q, `${path}.sections(check ${q.id})`]),
    ...l.comprehension.map((q, i): [Question, string] => [q, `${path}.comprehension[${i}]`]),
    ...l.mastery.map((q, i): [Question, string] => [q, `${path}.mastery[${i}]`]),
  ];
  const idSets: [string, string[]][] = [
    ['seções', l.sections.map((s) => s.id)],
    ['questões', questions.map(([q]) => q.id)],
    ['exercícios', l.exercises.map((e) => e.id)],
    ['práticas', l.unrealTasks.map((t) => t.id)],
    ['flashcards', l.flashcards.map((f) => f.id)],
    ['desafios', l.challenges.map((c) => c.id)],
  ];
  for (const [label, ids] of idSets) if (!unique(ids)) err(out, path, `${label} com ids repetidos: ${dupes(ids).join(', ')}`);

  // Questões e avaliação variada.
  for (const [q, p] of questions) questionIssues(q, p, env.conceptExists, out);
  if (new Set(l.mastery.map((q) => q.skill)).size < 4) err(out, `${path}.mastery`, 'ao menos 4 habilidades distintas');
  if (new Set(l.mastery.map((q) => q.kind)).size < 4) err(out, `${path}.mastery`, 'ao menos 4 formatos distintos');
  if (!l.mastery.some((q) => q.kind === 'open')) err(out, `${path}.mastery`, 'ao menos uma questão aberta');
  if (l.mastery.length && l.mastery.filter((q) => q.kind === 'choice').length / l.mastery.length > 0.5) err(out, `${path}.mastery`, 'no máximo metade de múltipla escolha simples');
  const prompts = new Set(l.comprehension.map((q) => q.prompt));
  l.mastery.forEach((q, i) => prompts.has(q.prompt) && err(out, `${path}.mastery[${i}]`, 'repete um enunciado da compreensão'));

  // Exercícios verificáveis.
  l.exercises.forEach((ex, i) => {
    const p = `${path}.exercises[${i}]`;
    if (ex.requirements.length < 2) err(out, `${p}.requirements`, 'ao menos 2 requisitos');
    if (ex.hints.length < 2) err(out, `${p}.hints`, 'ao menos 2 dicas progressivas');
    if (ex.solution.code.trim() === ex.starter.trim()) err(out, `${p}.solution`, 'a solução não pode ser igual ao código inicial');
    if (ex.solution.explanation.length <= 80) err(out, `${p}.solution.explanation`, 'explicação da solução curta demais');
    for (const c of ex.concepts) if (!env.conceptExists(c)) err(out, `${p}.concepts`, `conceito inexistente "${c}"`);
    if (ex.target === 'cpp') {
      if (!ex.expectedStdout) err(out, `${p}.expectedStdout`, 'exercício cpp precisa de saída esperada');
      if (!ex.solution.code.includes('main')) err(out, `${p}.solution`, 'a solução precisa de main');
      if (ex.testCases) {
        if (ex.testCases.length < 2) err(out, `${p}.testCases`, 'ao menos 2 casos');
        if (!unique(ex.testCases.map((c) => c.label))) err(out, `${p}.testCases`, 'rótulos repetidos');
        if (!unique(ex.testCases.map((c) => c.stdin))) err(out, `${p}.testCases`, 'entradas repetidas');
        if (ex.testCases[0]?.expectedStdout !== ex.expectedStdout) err(out, `${p}.testCases`, 'expectedStdout precisa refletir o primeiro caso');
        if (ex.testCases.some((c) => !c.expectedStdout)) err(out, `${p}.testCases`, 'todo caso tem saída esperada');
      }
    } else if (ex.expectedStdout !== undefined) err(out, `${p}.expectedStdout`, 'exercício de Unreal não tem saída verificável aqui');
  });
  if (!l.exercises.some((e) => e.target === 'cpp')) err(out, `${path}.exercises`, 'ao menos um exercício compilável (target cpp)');
  l.unrealTasks.forEach((t, i) => {
    if (t.steps.length < 3) err(out, `${path}.unrealTasks[${i}].steps`, 'ao menos 3 passos');
    if (t.evidence.length < 2) err(out, `${path}.unrealTasks[${i}].evidence`, 'ao menos 2 evidências observáveis');
  });

  // Referências a laboratórios, termos, aulas e figuras.
  l.sections.forEach((s, si) =>
    s.blocks.forEach((b, bi) => {
      const p = `${path}.sections[${si}].blocks[${bi}]`;
      if (b.type === 'lab' && !env.labExists(b.labId)) err(out, p, `laboratório inexistente "${b.labId}"`);
      if (b.type === 'define' && !env.termExists(b.termId)) err(out, p, `termo inexistente "${b.termId}"`);
      if (b.type === 'activity' && !env.activityExists(`${b.kind}:${b.id}`)) err(out, p, `atividade inexistente "${b.kind}:${b.id}"`);
      if (b.type === 'figure') {
        if (b.caption.length <= 20) err(out, `${p}.caption`, 'legenda curta demais (mais de 20 caracteres)');
        if (!b.simplified) warn(out, p, 'figura sem `simplified`: diga o que ela abstrai, se abstrai algo do funcionamento real');
        if (b.figure.kind === 'diagram' && (b.figure.width <= 0 || b.figure.height <= 0)) err(out, `${p}.figure`, 'largura e altura positivas');
        if (b.figure.kind === 'trace' && !b.figure.steps.length) err(out, `${p}.figure.steps`, 'ao menos um estado');
      }
    }),
  );
  for (const text of prose(l)) for (const id of termRefs(text)) if (!env.termExists(id)) err(out, path, `[[${id}]] não existe no glossário — em: "${text.slice(0, 60)}…"`);
  l.prerequisites.forEach((pre, i) => pre.lessonId && !env.stubExists(pre.lessonId) && err(out, `${path}.prerequisites[${i}]`, `aula inexistente "${pre.lessonId}"`));
  l.references.forEach((r, i) => {
    if (!/^https:\/\//.test(r.url)) err(out, `${path}.references[${i}].url`, 'referências usam https');
    else if (r.source === 'Epic' && r.url.includes('dev.epicgames.com/documentation') && !r.url.includes(`application_version=${env.unrealVersion}`))
      warn(out, `${path}.references[${i}].url`, `documentação da Epic sem ?application_version=${env.unrealVersion}: a URL sem versão serve a documentação mais nova`);
  });
  l.glossary.forEach((t, i) => {
    if (t.definition.length <= 30) err(out, `${path}.glossary[${i}].definition`, 'definição curta demais');
    for (const see of t.see ?? []) if (!env.termExists(see)) err(out, `${path}.glossary[${i}].see`, `termo inexistente "${see}"`);
  });
  if (l.glossary.filter((t) => t.usage).length < 6) err(out, `${path}.glossary`, 'ao menos 6 termos com frase de uso em inglês');

  // Avisos editoriais (CLAUDE.md, princípios pedagógicos).
  const tones = new Set(blocks.flatMap((b) => (b.type === 'callout' ? [b.tone] : [])));
  if (!tones.has('bridge')) warn(out, path, 'nenhum callout `bridge`: a ponte com TypeScript e onde ela quebra');
  if (!tones.has('english')) warn(out, path, 'nenhum callout `english` de vocabulário técnico');
  l.exercises.forEach((ex, i) => {
    if (/\/\/\s*(TODO|Coloque seu código|Acrescente aqui)/i.test(ex.starter)) warn(out, `${path}.exercises[${i}].starter`, 'comentário genérico no código inicial (contrato de comentários)');
  });
}

/**
 * Valida um pacote contra a plataforma. O contexto traz tudo, com dono; o que pertence ao próprio pacote (de uma
 * release anterior) é tratado como inexistente, porque será substituído.
 */
export function validatePackage(raw: unknown, ctx: ValidationContext): ValidationResult {
  const issues: Issue[] = [];
  packageShape(raw, '$', issues);
  if (issues.some((i) => i.severity === 'error')) return { ok: false, issues };
  const pkg = raw as ContentPackage;
  const own = pkg.id;
  const foreign = (owner: string | undefined) => owner !== undefined && owner !== own;

  if (!pkg.authors.length) err(issues, '$.authors', 'registre ao menos um autor');
  if (!pkg.lessons.length && !pkg.removals.length) err(issues, '$.lessons', 'um pacote sem aulas e sem remoções não tem o que instalar');

  // Aulas: só aulas planejadas, nunca as de outro dono, na ordem dos pré-requisitos do currículo.
  const lessonIds = pkg.lessons.map((l) => l.id);
  if (!unique(lessonIds)) err(issues, '$.lessons', `aulas repetidas: ${dupes(lessonIds).join(', ')}`);
  const produced = new Set([...ctx.lessonOwner].filter(([, o]) => o !== own).map(([id]) => id));
  pkg.lessons.forEach((l, i) => {
    const p = `$.lessons[${i}]`;
    const stub = ctx.stubs.get(l.id);
    if (!stub) return err(issues, `${p}.id`, `"${l.id}" não está no currículo: um pacote só produz aulas planejadas em curriculum.ts`);
    const owner = ctx.lessonOwner.get(l.id);
    if (owner === 'authored') err(issues, `${p}.id`, `"${l.id}" é uma aula escrita em TypeScript: um pacote nunca a sobrescreve`);
    else if (foreign(owner)) err(issues, `${p}.id`, `"${l.id}" pertence ao pacote "${owner}"`);
    if (l.areaId !== stub.areaId) err(issues, `${p}.areaId`, `o currículo diz "${stub.areaId}"`);
    if (l.title !== stub.title) err(issues, `${p}.title`, `o currículo diz "${stub.title}"`);
    if (l.tier !== stub.tier) err(issues, `${p}.tier`, `o currículo diz "${stub.tier}"`);
    for (const req of stub.requires) if (!produced.has(req)) err(issues, `${p}.id`, `o pré-requisito "${req}" do currículo ainda não está produzido (nem antes, neste pacote)`);
    produced.add(l.id);
  });

  // Conceitos: novos, de aulas do pacote, requisitos já definidos.
  const known = new Map(ctx.concepts.filter((c) => c.owner !== own).map((c) => [c.id, c]));
  const defined = new Set(known.keys());
  pkg.concepts.forEach((c: Concept, i) => {
    const p = `$.concepts[${i}]`;
    if (known.has(c.id)) err(issues, `${p}.id`, `o conceito "${c.id}" já existe (dono: ${known.get(c.id)?.owner})`);
    if (!lessonIds.includes(c.lessonId)) err(issues, `${p}.lessonId`, 'um pacote só cria conceitos das próprias aulas');
    for (const r of c.requires) if (!defined.has(r)) err(issues, `${p}.requires`, `"${r}" não foi definido antes (o grafo precisa ser acíclico e em ordem)`);
    if (defined.has(c.id) && !known.has(c.id)) err(issues, `${p}.id`, 'conceito repetido no pacote');
    defined.add(c.id);
  });
  const ownedBy = (lessonId: string) => pkg.concepts.filter((c) => c.lessonId === lessonId).map((c) => c.id);

  // Laboratórios: só rastreamentos guiados, usados pela própria aula.
  const pkgLabs = new Set<string>();
  pkg.labs.forEach((lab, i) => {
    const p = `$.labs[${i}]`;
    if (foreign(ctx.labOwner.get(lab.id))) err(issues, `${p}.id`, `o laboratório "${lab.id}" já existe (dono: ${ctx.labOwner.get(lab.id)})`);
    if (pkgLabs.has(lab.id)) err(issues, `${p}.id`, 'laboratório repetido no pacote');
    pkgLabs.add(lab.id);
    const lesson = pkg.lessons.find((l) => l.id === lab.lessonId);
    if (!lesson) err(issues, `${p}.lessonId`, 'o laboratório precisa pertencer a uma aula do pacote');
    else if (!blocksOf(lesson).some((b) => b.type === 'lab' && b.labId === lab.id)) err(issues, `${p}.lessonId`, `a aula ${lab.lessonId} não usa este laboratório`);
    if (lab.objective.length <= 40) err(issues, `${p}.objective`, 'objetivo curto demais (mais de 40 caracteres)');
    if (lab.simplification.length <= 60) err(issues, `${p}.simplification`, 'diga o que o laboratório simplifica (mais de 60 caracteres)');
    if (lab.experiments.length < 3) err(issues, `${p}.experiments`, 'ao menos 3 experimentos prever → fazer → observar');
    if (!lab.cases.length) err(issues, `${p}.cases`, 'ao menos um caso');
    lab.cases.forEach((c, ci) => {
      if (!c.steps.length) err(issues, `${p}.cases[${ci}].steps`, 'ao menos um estado');
      if (!c.code.includes('main')) err(issues, `${p}.cases[${ci}].code`, 'o caso é um programa completo (com main), conferido por compilação');
    });
  });

  // Glossário: ids únicos em toda a plataforma.
  const pkgTerms = pkg.lessons.flatMap((l) => l.glossary.map((t) => t.id));
  if (!unique(pkgTerms)) err(issues, '$.lessons', `termos repetidos no pacote: ${dupes(pkgTerms).join(', ')}`);
  for (const id of pkgTerms) if (foreign(ctx.termOwner.get(id))) err(issues, '$.lessons', `o termo "${id}" já existe (dono: ${ctx.termOwner.get(id)})`);
  const termSet = new Set(pkgTerms);
  const termExists = (id: string) => termSet.has(id) || (ctx.termOwner.has(id) && ctx.termOwner.get(id) !== own);

  pkg.lessons.forEach((l, i) =>
    lessonIssues(
      l,
      `$.lessons[${i}]`,
      {
        conceptExists: (id) => defined.has(id),
        conceptOwnerLesson: (id) => pkg.concepts.find((c) => c.id === id)?.lessonId ?? known.get(id)?.lessonId,
        ownedConcepts: ownedBy(l.id),
        labExists: (id) => pkgLabs.has(id) || foreign(ctx.labOwner.get(id)),
        activityExists: (key) => ctx.activities.has(key),
        termExists,
        stubExists: (id) => ctx.stubs.has(id),
        unrealVersion: ctx.unrealVersion,
      },
      issues,
    ),
  );

  // Entrevista: as regras de src/content/career.test.ts; toda aula do pacote precisa de ao menos uma pergunta.
  const interviewIds = pkg.interview.map((q) => q.id);
  if (!unique(interviewIds)) err(issues, '$.interview', `perguntas repetidas: ${dupes(interviewIds).join(', ')}`);
  for (const id of interviewIds) if (ctx.interviewOwner.has(id) && ctx.interviewOwner.get(id) !== own) err(issues, '$.interview', `a pergunta "${id}" já existe (dono: ${ctx.interviewOwner.get(id)})`);
  pkg.interview.forEach((q, i) => {
    const p = `$.interview[${i}]`;
    if (!lessonIds.includes(q.lessonId)) err(issues, `${p}.lessonId`, 'a pergunta precisa ser de uma aula do pacote');
    if (!q.concepts.length) err(issues, `${p}.concepts`, 'ao menos um conceito');
    for (const c of q.concepts) if (!defined.has(c)) err(issues, `${p}.concepts`, `conceito inexistente "${c}"`);
    if (!q.concepts.some((c) => pkg.concepts.find((x) => x.id === c)?.lessonId === q.lessonId)) err(issues, `${p}.concepts`, 'nenhum conceito pertence à aula');
    if (q.outline.length < 3) err(issues, `${p}.outline`, 'ao menos 3 pontos');
    if (q.modelAnswer.length <= 200) err(issues, `${p}.modelAnswer`, 'resposta de referência com mais de 200 caracteres');
    if (q.sayIt.length <= 20) err(issues, `${p}.sayIt`, 'frase em inglês com mais de 20 caracteres');
    if (q.followUps.length < 1 || q.followUps.length > 2) err(issues, `${p}.followUps`, 'uma ou duas perguntas de seguimento');
    if (!/[?.]$/.test(q.question.trim())) err(issues, `${p}.question`, 'termina em ? ou .');
  });
  for (const id of lessonIds) if (!pkg.interview.some((q) => q.lessonId === id)) err(issues, '$.interview', `a aula "${id}" precisa de ao menos uma pergunta de entrevista (banco de carreira)`);

  // Remoções: forma e coerência interna. O que é removível depende do que está instalado (plan.ts).
  pkg.removals.forEach((r, i) => {
    const p = `$.removals[${i}]`;
    if (r.reason.trim().length < 15) err(issues, `${p}.reason`, 'explique o motivo da remoção');
    const present = r.kind === 'lesson' ? lessonIds.includes(r.id) : r.kind === 'concept' ? pkg.concepts.some((c) => c.id === r.id) : pkgLabs.has(r.id);
    if (present) err(issues, p, `"${r.id}" está ao mesmo tempo no pacote e nas remoções`);
  });

  return { ok: !issues.some((x) => x.severity === 'error'), issues, pkg };
}
