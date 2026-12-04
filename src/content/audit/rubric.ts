/**
 * Rubrica estrutural de 100 pontos para a revisão pedagógica das aulas produzidas. Pura e determinística: cada ponto
 * vem de algo que se pode apontar na aula (um bloco, uma questão, um campo). Ela NÃO julga correção técnica, clareza nem
 * adequação ao nível; esses itens ficam listados como revisão humana pendente, sem nota, para que um número alto não
 * passe por aprovação de mérito.
 */
import type { Block, CodeSample, Lesson, Question, SectionKind } from '../schema.ts';

export interface CriterionResult {
  id: string;
  title: string;
  max: number;
  score: number;
  /** O que faltou, em frases que apontam o lugar. Vazio quando a nota é máxima. */
  findings: string[];
}

export interface LessonAudit {
  id: string;
  areaId: string;
  title: string;
  tier: string;
  score: number;
  criteria: CriterionResult[];
  /** Conceito → onde ele é exercitado. */
  concepts: ConceptMatrixRow[];
  humanReview: string[];
}

export interface ConceptMatrixRow {
  id: string;
  check: number;
  comprehension: number;
  mastery: number;
  exercise: number;
  flashcard: number;
}

/** Sempre de revisão humana: nenhuma contagem substitui. */
export const HUMAN_REVIEW = [
  'correção técnica de cada afirmação contra a fonte citada',
  'clareza e progressão para quem vem de TypeScript sem C++',
  'dificuldade compatível com o nível declarado',
  'exercícios e desafios defendíveis sem IA',
];

/**
 * Comentário de starter proibido pelo contrato de comentários (CLAUDE.md): frase genérica, `TODO` sem instrução, ou rótulo
 * numerado (`TODO 1: …`) que o enunciado não cita.
 */
const GENERIC_PHRASE = /\/\/\s*(coloque seu código aqui|acrescente aqui o necessário|seu código aqui)/i;
const BARE_TODO = /\/\/\s*TODO\b(?!\s*\d+\s*:\s*\S)/i;
const NUMBERED_TODO = /\/\/\s*TODO\s*\d+\s*:/i;
const genericStarter = (e: { starter: string; prompt: string }) => GENERIC_PHRASE.test(e.starter) || BARE_TODO.test(e.starter) || (NUMBERED_TODO.test(e.starter) && !/\bTODO\b/.test(e.prompt));

const ORDER: SectionKind[] = ['problem', 'intuition', 'model', 'lab', 'deep', 'cpp', 'unreal', 'blueprint', 'cost', 'debug', 'industry'];

/** Solução explicada: notas por linha ou, como pede o contrato de comentários, ao menos três linhas comentadas no código. */
const explained = (e: Lesson['exercises'][number]) => !!e.solution.notes?.length || e.solution.code.split('\n').filter((line) => /^\s*\/\/|\S\s+\/\/\s/.test(line)).length >= 3;

/** O programa lê a entrada padrão (o critério dos casos de teste só vale para ele). */
const readsInput = (e: Lesson['exercises'][number]) => /std::cin\b|\bgetline\s*\(|\bscanf\s*\(/.test(e.solution.code);

const blocksOf = (l: Lesson): Block[] => l.sections.flatMap((s) => s.blocks);
const samplesOf = (b: Block[]): CodeSample[] => b.flatMap((x): CodeSample[] => (x.type === 'code' ? [x] : x.type === 'compare' ? [x.left, x.right] : []));

function criterion(id: string, title: string, parts: [number, boolean, string][]): CriterionResult {
  const max = parts.reduce((n, [p]) => n + p, 0);
  return { id, title, max, score: parts.reduce((n, [p, ok]) => n + (ok ? p : 0), 0), findings: parts.filter(([, ok]) => !ok).map(([, , why]) => why) };
}

function graded(id: string, title: string, max: number, value: number, steps: [number, number][], finding: string): CriterionResult {
  // steps: [mínimo, pontos], do maior para o menor.
  const score = steps.find(([min]) => value >= min)?.[1] ?? 0;
  return { id, title, max, score, findings: score < max ? [finding] : [] };
}

export function auditLesson(l: Lesson): LessonAudit {
  const blocks = blocksOf(l);
  const kinds = l.sections.map((s) => s.kind);
  const callouts = new Set(blocks.flatMap((b) => (b.type === 'callout' ? [b.tone] : [])));
  const figures = blocks.filter((b) => b.type === 'figure');
  const checks = blocks.flatMap((b) => (b.type === 'check' ? [b.question] : []));
  const samples = samplesOf(blocks);
  const cpp = l.exercises.filter((e) => e.target === 'cpp');
  const epic = l.references.filter((r) => r.source === 'Epic' || /dev\.epicgames\.com/.test(r.url));
  const unreal = l.unrealTasks.filter((t) => (t.env ?? 'unreal') === 'unreal');
  const ordered = kinds.every((k, i) => i === 0 || ORDER.indexOf(k) >= ORDER.indexOf(kinds[i - 1]) || k === 'lab' || kinds[i - 1] === 'lab');
  const masteryKinds = new Set(l.mastery.map((q) => q.kind));
  const masterySkills = new Set(l.mastery.map((q) => q.skill));
  const covered = (qs: { concepts: string[] }[], c: string) => qs.filter((q) => q.concepts.includes(c)).length;

  const criteria: CriterionResult[] = [
    criterion('progressao', 'Progressão: problema → modelo → laboratório → Unreal', [
      [3, kinds[0] === 'problem', 'a primeira seção não é `problem`'],
      [2, kinds.includes('intuition') || kinds.includes('model'), 'sem seção `intuition` ou `model`'],
      [2, kinds.includes('lab'), 'sem seção `lab`'],
      [2, kinds.includes('unreal'), 'sem seção `unreal`'],
      [1, ordered, `ordem das seções fora da progressão: ${kinds.join(' → ')}`],
    ]),
    graded('verificacao', 'Verificação rápida dentro das seções', 10, checks.length, [[3, 10], [2, 7], [1, 4]], `${checks.length} verificação(ões) rápida(s) dentro das seções (meta: 3)`),
    criterion('visual', 'Visualização e experimentação', [
      [4, figures.length > 0, 'sem figura'],
      [4, blocks.some((b) => b.type === 'lab'), 'sem laboratório'],
      [2, blocks.some((b) => b.type === 'activity'), 'sem atividade ligada (Workbench, Debugger ou Performance Lab)'],
    ]),
    criterion('ponte', 'Ponte com TypeScript e vocabulário em inglês', [
      [4, callouts.has('bridge'), 'sem callout `bridge` (onde a analogia com TypeScript quebra)'],
      [3, callouts.has('english'), 'sem callout `english`'],
      [3, l.glossary.length > 0 && l.glossary.every((g) => !!g.usage), `${l.glossary.filter((g) => !g.usage).length} termo(s) do glossário sem frase de uso`],
    ]),
    criterion('precisao', 'Precisão declarada', [
      [4, callouts.has('simplification') || figures.some((f) => f.type === 'figure' && !!f.simplified), 'nenhuma simplificação declarada (callout `simplification` ou `simplified` de figura)'],
      [3, l.references.length >= 5, `${l.references.length} referência(s) (mínimo 5)`],
      [3, epic.every((r) => r.url.includes('application_version=5.8')), `${epic.filter((r) => !r.url.includes('application_version=5.8')).length} link(s) da Epic sem application_version=5.8`],
    ]),
    criterion('codigo', 'Código explicado (porquê, não o quê)', [
      [4, samples.length === 0 || samples.filter((s) => s.notes?.length).length * 2 >= samples.length, `${samples.filter((s) => !s.notes?.length).length} de ${samples.length} trecho(s) de código sem notas`],
      [4, l.exercises.every(explained), `${l.exercises.filter((e) => !explained(e)).length} solução(ões) sem notas por linha nem comentários no código`],
      [2, !l.exercises.some(genericStarter), 'código inicial com comentário genérico (contrato de comentários)'],
    ]),
    criterion('pratica', 'Prática verificável', [
      [4, cpp.some((e) => !!e.expectedStdout), 'nenhum exercício `cpp` com saída esperada'],
      // Revisão 02: exercício com entrada variável declara casos de teste (ao menos dois). Sem leitura de entrada, não se aplica.
      [3, cpp.filter(readsInput).every((e) => (e.testCases?.length ?? 0) >= 2), `exercício(s) que leem entrada sem dois casos de teste: ${cpp.filter((e) => readsInput(e) && (e.testCases?.length ?? 0) < 2).map((e) => e.id).join(', ')}`],
      [3, new Set(l.exercises.map((e) => e.kind)).size >= 2, `exercícios de um só tipo (${[...new Set(l.exercises.map((e) => e.kind))].join(', ') || 'nenhum'})`],
    ]),
    criterion('unreal', 'Prática na Unreal com evidência', [
      [5, unreal.length > 0, 'sem prática de campo na Unreal'],
      [3, unreal.length > 0 && unreal.every((t) => t.evidence.length >= 2), 'prática na Unreal com menos de duas evidências observáveis'],
      [2, samples.some((s) => s.context === 'unreal') || l.sections.some((s) => s.kind === 'unreal' && s.blocks.some((b) => b.type === 'code' || b.type === 'compare')), 'nenhum código no contexto da Unreal'],
    ]),
    criterion('dominio', 'Avaliação de domínio', [
      [3, l.mastery.length >= 8, `${l.mastery.length} questões de domínio (mínimo 8)`],
      [2, masteryKinds.size >= 4, `${masteryKinds.size} formato(s) de questão`],
      [2, masterySkills.size >= 4, `${masterySkills.size} habilidade(s) avaliada(s)`],
      [1, l.mastery.some((q: Question) => q.kind === 'open'), 'sem questão aberta'],
      [2, l.concepts.every((c) => covered(l.mastery, c) >= 2), `conceito(s) com menos de duas questões de domínio: ${l.concepts.filter((c) => covered(l.mastery, c) < 2).join(', ')}`],
    ]),
    criterion('retencao', 'Retenção e transferência', [
      [3, l.flashcards.length >= 8, `${l.flashcards.length} flashcards (mínimo 8)`],
      [3, l.concepts.every((c) => covered(l.flashcards, c) >= 1), `conceito(s) sem flashcard: ${l.concepts.filter((c) => covered(l.flashcards, c) < 1).join(', ')}`],
      [2, l.challenges.some((c) => c.open), 'sem desafio aberto'],
      [2, l.mistakes.length >= 3, `${l.mistakes.length} erro(s) comum(ns) (meta: 3)`],
    ]),
  ];

  return {
    id: l.id,
    areaId: l.areaId,
    title: l.title,
    tier: l.tier,
    score: criteria.reduce((n, c) => n + c.score, 0),
    criteria,
    concepts: l.concepts.map((id) => ({
      id,
      check: covered(checks, id),
      comprehension: covered(l.comprehension, id),
      mastery: covered(l.mastery, id),
      exercise: covered(l.exercises, id),
      flashcard: covered(l.flashcards, id),
    })),
    humanReview: HUMAN_REVIEW,
  };
}

export interface PedagogicalAudit {
  format: 'cerne-pedagogical-audit';
  version: 1;
  generatedAt: string;
  rubric: { id: string; title: string; max: number }[];
  lessons: LessonAudit[];
  summary: { lessons: number; mean: number; min: number; max: number; byCriterion: { id: string; mean: number; max: number; full: number }[] };
}

export function auditLessons(lessons: Lesson[], now: string): PedagogicalAudit {
  const audits = lessons.map(auditLesson);
  const scores = audits.map((a) => a.score);
  const first = audits[0]?.criteria ?? [];
  const mean = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : 0);
  return {
    format: 'cerne-pedagogical-audit',
    version: 1,
    generatedAt: now,
    rubric: first.map((c) => ({ id: c.id, title: c.title, max: c.max })),
    lessons: audits,
    summary: {
      lessons: audits.length,
      mean: mean(scores),
      min: Math.min(...scores),
      max: Math.max(...scores),
      byCriterion: first.map((c, i) => ({ id: c.id, mean: mean(audits.map((a) => a.criteria[i].score)), max: c.max, full: audits.filter((a) => a.criteria[i].score === c.max).length })),
    },
  };
}

/** Relatório legível: uma tabela-resumo e, por aula, o que faltou. */
export function auditMarkdown(audit: PedagogicalAudit): string {
  const lines: string[] = [];
  lines.push(`| Aula | Área | Nível | ${audit.rubric.map((r) => r.id).join(' | ')} | Total |`);
  lines.push(`| --- | --- | --- | ${audit.rubric.map(() => '---:').join(' | ')} | ---: |`);
  for (const a of audit.lessons) lines.push(`| \`${a.id}\` | ${a.areaId} | ${a.tier} | ${a.criteria.map((c) => c.score).join(' | ')} | **${a.score}** |`);
  lines.push('', '## Por aula', '');
  for (const a of audit.lessons) {
    lines.push(`### ${a.title} (\`${a.id}\`) — ${a.score}/100`, '');
    const findings = a.criteria.flatMap((c) => c.findings.map((f) => `- **${c.title}** (${c.score}/${c.max}): ${f}`));
    lines.push(...(findings.length ? findings : ['- Nenhuma falta estrutural.']));
    const weak = a.concepts.filter((c) => c.check === 0 || c.exercise === 0);
    if (weak.length) lines.push(`- Matriz de conceitos: ${weak.map((c) => `\`${c.id}\` (${[c.check === 0 ? 'sem verificação rápida' : '', c.exercise === 0 ? 'sem exercício' : ''].filter(Boolean).join(', ')})`).join('; ')}`);
    lines.push('');
  }
  return `${lines.join('\n')}\n`;
}
