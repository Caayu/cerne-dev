import { allStubs, areas } from '@/content/curriculum';
import { concepts } from '@/content/concepts';
import { glossaryTerms } from '@/content/glossary';
import { lessons } from '@/content/lessons';
import { labs } from '@/labs/registry';
import { plainText } from '@/ui/inline';
import { allEntries, experimentPath } from '@/workbenches/catalog';

export type SearchKind = 'página' | 'experimento' | 'aula' | 'seção' | 'termo' | 'laboratório' | 'conceito' | 'planejada' | 'área';

export interface SearchEntry {
  kind: SearchKind;
  title: string;
  detail?: string;
  to: string;
  /** Texto normalizado usado na busca. */
  haystack: string;
  /** Prioridade base do tipo (maior = aparece antes em empate). */
  rank: number;
}

export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

export const pages: { title: string; to: string; detail: string }[] = [
  { title: 'Painel', to: '/', detail: 'Próximos passos, domínio e tempo de estudo' },
  { title: 'Trilha', to: '/trilha', detail: 'As 14 áreas da formação e sua profundidade' },
  { title: 'Revisão', to: '/revisao', detail: 'Flashcards com repetição espaçada e prática cumulativa' },
  { title: 'Mapa de conceitos', to: '/mapa', detail: 'Conceitos, pré-requisitos e sua força em cada um' },
  { title: 'Laboratórios', to: '/laboratorios', detail: 'Simulações interativas das aulas' },
  { title: 'Workbenches', to: '/workbenches', detail: 'Experimentos de memória, CPU, concorrência e rendering' },
  { title: 'Debugger Workbench', to: '/debugger', detail: 'Programas C++ reais com GDB: variáveis, pilha, memória, registradores e Assembly' },
  { title: 'Performance Lab', to: '/performance', detail: 'Benchmarks reais de C++: estatística, memória, paralelismo, compilador e Assembly' },
  { title: 'Histórico de medições', to: '/performance/historico', detail: 'Resultados de benchmark guardados e importados' },
  { title: 'Glossário', to: '/glossario', detail: 'Vocabulário técnico em inglês, com uso em contexto' },
  { title: 'Projeto', to: '/projeto', detail: 'Vertical slice de RPG 3D — marcos e portfólio' },
  { title: 'Carreira', to: '/carreira', detail: 'Competências de vagas AAA, entrevistas e code review' },
  { title: 'Caderno', to: '/caderno', detail: 'Anotações, favoritos e histórico de estudo' },
  { title: 'Aprendizado adaptativo', to: '/aprendizado', detail: 'Competências demonstradas, lacunas, revisões vencidas e sessões de estudo' },
  { title: 'Configurações', to: '/configuracoes', detail: 'Exportar, importar e baseline técnica' },
];

let cache: SearchEntry[] | null = null;

const entry = (e: Omit<SearchEntry, 'haystack'>): SearchEntry => ({ ...e, haystack: normalize(`${e.title} ${e.detail ?? ''}`) });

/** Os experimentos de performance trazem programas inteiros: carregam à parte, na primeira busca. */
async function addPerformance(list: SearchEntry[]): Promise<void> {
  const { labs: performance } = await import('@/performance/experiments');
  for (const l of performance) for (const e of l.experiments) list.push(entry({ kind: 'experimento', title: e.title, detail: `${l.title} · ${plainText(e.summary)}`, to: `/performance/${l.id}/${e.id}`, rank: 5 }));
}

export function searchIndex(): SearchEntry[] {
  if (cache) return cache;
  const entries: Omit<SearchEntry, 'haystack'>[] = [];
  const produced = lessons.filter((l) => l.sections.length > 0);
  const producedIds = new Set(produced.map((l) => l.id));

  pages.forEach((p) => entries.push({ kind: 'página', title: p.title, detail: p.detail, to: p.to, rank: 6 }));
  produced.forEach((l) => {
    entries.push({ kind: 'aula', title: l.title, detail: l.subtitle, to: `/aula/${l.id}`, rank: 7 });
    l.sections.forEach((s) => entries.push({ kind: 'seção', title: s.title, detail: l.title, to: `/aula/${l.id}#${s.id}`, rank: 3 }));
  });
  glossaryTerms().forEach((t) =>
    entries.push({
      kind: 'termo',
      title: t.term,
      detail: [t.pt, ...(t.aliases ?? []), plainText(t.definition)].filter(Boolean).join(' · '),
      to: `/glossario#${t.id}`,
      rank: 5,
    }),
  );
  labs
    .filter((lab) => producedIds.has(lab.lessonId))
    .forEach((lab) => entries.push({ kind: 'laboratório', title: lab.title, detail: lab.objective, to: `/laboratorios/${lab.id}`, rank: 5 }));
  allEntries().forEach(({ bench, entry }) => entries.push({ kind: 'experimento', title: entry.title, detail: `${bench.title} · ${plainText(entry.summary)}`, to: experimentPath(bench.id, entry.id), rank: 5 }));
  concepts
    .filter((c) => producedIds.has(c.lessonId))
    .forEach((c) => entries.push({ kind: 'conceito', title: c.name, detail: c.summary, to: `/mapa?conceito=${c.id}`, rank: 4 }));
  areas.forEach((a) => entries.push({ kind: 'área', title: `${a.number}. ${a.title}`, detail: a.subtitle, to: `/trilha#${a.id}`, rank: 4 }));
  allStubs
    .filter((s) => !producedIds.has(s.id))
    .forEach((s) => entries.push({ kind: 'planejada', title: s.title, detail: s.outcome, to: `/aula/${s.id}`, rank: 1 }));

  cache = entries.map(entry);
  void addPerformance(cache).catch(() => {});
  return cache;
}

export function search(query: string, limit = 24): SearchEntry[] {
  const q = normalize(query.trim());
  if (!q) return [];
  const words = q.split(/\s+/);
  const scored: { entry: SearchEntry; score: number }[] = [];
  for (const entry of searchIndex()) {
    if (!words.every((w) => entry.haystack.includes(w))) continue;
    const title = normalize(entry.title);
    let score = entry.rank;
    if (title === q) score += 100;
    else if (title.startsWith(q)) score += 60;
    else if (title.includes(q)) score += 30;
    else if (words.every((w) => title.includes(w))) score += 20;
    scored.push({ entry, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title, 'pt-BR'))
    .slice(0, limit)
    .map((s) => s.entry);
}
