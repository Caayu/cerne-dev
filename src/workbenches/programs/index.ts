import { suggestedLine, type SuggestedBreakpoint } from '@/content/debugDemos';
import { concurrencyPrograms } from './concurrency';
import { cpuPrograms } from './cpu';
import { memoryPrograms } from './memory';
import { renderingPrograms } from './rendering';
import type { LabProgram, ProgramSource } from './types';

export type { LabProgram, ProgramSource } from './types';

export const labPrograms: LabProgram[] = [...memoryPrograms, ...cpuPrograms, ...concurrencyPrograms, ...renderingPrograms];
export const getProgram = (id: string | undefined): LabProgram | undefined => labPrograms.find((p) => p.id === id);

/** Linha sugerida, achada pelo trecho (único no arquivo). */
export const breakpointLine = (source: ProgramSource, b: SuggestedBreakpoint): number => suggestedLine({ files: source.files, id: 'programa' }, b);

/** Assunto da sessão ou do manifesto: identifica o programa, e não o parâmetro. */
export const programSubject = (p: LabProgram) => ({ id: `workbench/${p.id}`, title: p.title });
export const programPath = (id: string, param: string, defaultParam: string): string => `/debugger/lab/${id}${param === defaultParam ? '' : `?p=${encodeURIComponent(param)}`}`;
