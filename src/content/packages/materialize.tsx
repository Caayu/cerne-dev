/**
 * Converte pacotes instalados em conteúdo da plataforma: a especificação de cada figura vira um componente feito com as
 * peças que já existem (`@/ui/diagram`, `TraceFigure`). Nenhum código vem do pacote.
 */
import type { ComponentType } from 'react';
import type { Block, FigureProps, Lesson } from '../schema';
import { Arrow, Box, Diagram, Label } from '@/ui/diagram';
import { TraceFigure } from '@/labs/cerne-content-kit/TraceFigure';
import type { ContentPackage, FigureSpec, PackageBlock, PackageLesson } from './format';

export function figureComponent(spec: FigureSpec): ComponentType<FigureProps> {
  if (spec.kind === 'trace') {
    const Trace = () => <TraceFigure title={spec.title} steps={spec.steps} />;
    return Trace;
  }
  const Figure = () => (
    <Diagram width={spec.width} height={spec.height} label={spec.label}>
      {(spec.boxes ?? []).map((b, i) => (
        <Box key={`b${i}`} {...b} />
      ))}
      {(spec.arrows ?? []).map((a, i) => (
        <Arrow key={`a${i}`} {...a} />
      ))}
      {(spec.labels ?? []).map(({ text, ...rest }, i) => (
        <Label key={`l${i}`} {...rest}>
          {text}
        </Label>
      ))}
    </Diagram>
  );
  return Figure;
}

function block(b: PackageBlock): Block {
  if (b.type !== 'figure') return b;
  const { figure, ...rest } = b;
  return { ...rest, render: figureComponent(figure) };
}

export function materializeLesson(l: PackageLesson): Lesson {
  return { ...l, sections: l.sections.map((s) => ({ ...s, blocks: s.blocks.map(block) })) };
}

/** Aula produzida → pacote que a instalou (`id@release`). */
export function lessonOrigins(packages: ContentPackage[]): Map<string, string> {
  return new Map(packages.flatMap((p) => p.lessons.map((l) => [l.id, `${p.id}@${p.release}`] as const)));
}
