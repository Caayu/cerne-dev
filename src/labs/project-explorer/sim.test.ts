import { describe, expect, it } from 'vitest';
import {
  ancestorsOf,
  findNode,
  flatten,
  gradeScenario,
  gradeVcs,
  navigate,
  project,
  scenarios,
  stageLabels,
  stageOrder,
  vcsItems,
  visibleRows,
} from './sim';

const all = flatten();

describe('project-explorer: a árvore do projeto', () => {
  it('todo item tem id único e os textos que o painel de detalhes mostra', () => {
    expect(new Set(all.map((n) => n.id)).size).toBe(all.length);
    for (const node of all) {
      expect(node.role.length, node.id).toBeGreaterThan(20);
      expect(node.writtenBy.length, node.id).toBeGreaterThan(3);
      expect(node.readBy.length, node.id).toBeGreaterThan(3);
      expect(node.ifDeleted.length, node.id).toBeGreaterThan(10);
    }
  });

  it('o id de um item é o caminho dele a partir da raiz', () => {
    expect(findNode('Source/MyGame/Public/Enemy.h')?.name).toBe('Enemy.h');
    expect(findNode('Source/MyGame/')?.kind).toBe('dir');
    expect(findNode('MyGame.uproject')?.kind).toBe('file');
    expect(findNode('nao-existe')).toBeUndefined();
  });

  it('fonte é versionada e não pode ser apagada; derivado e estado local são o oposto', () => {
    for (const node of all) {
      if (node.nature === 'source') {
        expect(node.versioned, node.id).toBe(true);
        expect(node.deletable, node.id).toBe(false);
      } else {
        expect(node.versioned, node.id).toBe(false);
        expect(node.deletable, node.id).toBe(true);
      }
    }
  });

  it('filhos herdam a natureza do diretório', () => {
    expect(findNode('Intermediate/Build/…/Enemy.generated.h')?.nature).toBe('derived');
    expect(findNode('Binaries/Win64/UnrealEditor-MyGame.dll')?.nature).toBe('derived');
    expect(findNode('Saved/Logs/MyGame.log')?.nature).toBe('local');
    expect(findNode('Source/MyGame/MyGame.Build.cs')?.nature).toBe('source');
  });

  it('as três naturezas aparecem no primeiro nível', () => {
    expect(new Set(project.map((n) => n.nature))).toEqual(new Set(['source', 'derived', 'local']));
  });

  it('os arquivos de projeto da IDE são derivados, não fonte', () => {
    expect(findNode('MyGame.sln')?.nature).toBe('derived');
    expect(findNode('Intermediate/ProjectFiles/MyGame.vcxproj')?.nature).toBe('derived');
  });
});

describe('project-explorer: navegação por teclado', () => {
  const none = new Set<string>();

  it('com tudo recolhido, só o primeiro nível é visível', () => {
    const rows = visibleRows(none);
    expect(rows.map((r) => r.node.id)).toEqual(project.map((n) => n.id));
    expect(rows.every((r) => r.depth === 0)).toBe(true);
  });

  it('expandir um diretório insere os filhos logo abaixo, um nível mais fundo', () => {
    const rows = visibleRows(new Set(['Source/']));
    const i = rows.findIndex((r) => r.node.id === 'Source/');
    expect(rows[i + 1].node.id).toBe('Source/MyGame.Target.cs');
    expect(rows[i + 1].depth).toBe(1);
    expect(rows[i + 1].parentId).toBe('Source/');
  });

  it('seta para baixo e para cima percorrem as linhas visíveis e param nas pontas', () => {
    expect(navigate(none, 'MyGame.uproject', 'ArrowDown').focusId).toBe('Source/');
    expect(navigate(none, 'Source/', 'ArrowUp').focusId).toBe('MyGame.uproject');
    expect(navigate(none, 'MyGame.uproject', 'ArrowUp').focusId).toBe('MyGame.uproject');
    expect(navigate(none, '.gitignore', 'ArrowDown').focusId).toBe('.gitignore');
  });

  it('Home e End vão à primeira e à última linha', () => {
    expect(navigate(none, 'Config/', 'Home').focusId).toBe('MyGame.uproject');
    expect(navigate(none, 'Config/', 'End').focusId).toBe('.gitignore');
  });

  it('seta para a direita expande; de novo, entra no primeiro filho', () => {
    const first = navigate(none, 'Source/', 'ArrowRight');
    expect(first.focusId).toBe('Source/');
    expect(first.expanded.has('Source/')).toBe(true);
    const second = navigate(first.expanded, 'Source/', 'ArrowRight');
    expect(second.focusId).toBe('Source/MyGame.Target.cs');
  });

  it('seta para a esquerda recolhe um diretório aberto; em um filho, sobe para o pai', () => {
    const open = new Set(['Source/']);
    const collapsed = navigate(open, 'Source/', 'ArrowLeft');
    expect(collapsed.expanded.has('Source/')).toBe(false);
    expect(collapsed.focusId).toBe('Source/');
    expect(navigate(open, 'Source/MyGame.Target.cs', 'ArrowLeft').focusId).toBe('Source/');
  });

  it('setas horizontais não fazem nada em um arquivo do primeiro nível', () => {
    expect(navigate(none, 'MyGame.uproject', 'ArrowRight')).toEqual({ focusId: 'MyGame.uproject', expanded: none });
    expect(navigate(none, 'MyGame.uproject', 'ArrowLeft').focusId).toBe('MyGame.uproject');
  });

  it('não altera o conjunto recebido', () => {
    navigate(none, 'Source/', 'ArrowRight');
    expect(none.size).toBe(0);
  });

  it('ancestorsOf lista os diretórios a expandir para revelar um item', () => {
    expect(ancestorsOf('Source/MyGame/Public/Enemy.h')).toEqual(['Source/', 'Source/MyGame/', 'Source/MyGame/Public/']);
    expect(ancestorsOf('MyGame.uproject')).toEqual([]);
    expect(ancestorsOf('nao-existe')).toEqual([]);
    const rows = visibleRows(new Set(ancestorsOf('Intermediate/Build/…/Enemy.cpp.obj')));
    expect(rows.some((r) => r.node.id === 'Intermediate/Build/…/Enemy.cpp.obj')).toBe(true);
  });

  it('foco em uma linha que deixou de ser visível volta para a primeira', () => {
    expect(navigate(none, 'Source/MyGame/', 'ArrowDown').focusId).toBe('MyGame.uproject');
  });
});

describe('project-explorer: o que versionar', () => {
  const right = Object.fromEntries(vcsItems.map((id) => [id, findNode(id)!.versioned]));

  it('todo item do exercício existe na árvore, no primeiro nível', () => {
    for (const id of vcsItems) expect(project.some((n) => n.id === id), id).toBe(true);
  });

  it('o gabarito versiona a fonte e ignora o que é derivado ou local', () => {
    const versioned = vcsItems.filter((id) => right[id]);
    expect(versioned).toEqual(['MyGame.uproject', 'Source/', 'Config/', 'Content/', 'Plugins/', '.gitignore']);
  });

  it('resposta toda correta pontua o total', () => {
    const { score, total, feedback } = gradeVcs(right);
    expect(score).toBe(total);
    expect(total).toBe(vcsItems.length);
    expect(feedback.every((f) => f.correct && f.reason.length > 20)).toBe(true);
  });

  it('versionar tudo erra exatamente os itens derivados e locais', () => {
    const { feedback } = gradeVcs(Object.fromEntries(vcsItems.map((id) => [id, true])));
    expect(feedback.filter((f) => !f.correct).map((f) => f.id)).toEqual(['Binaries/', 'Intermediate/', 'DerivedDataCache/', 'Saved/', 'MyGame.sln', '.vs/']);
  });

  it('item sem resposta conta como erro', () => {
    const { score, feedback } = gradeVcs({});
    expect(score).toBe(0);
    expect(feedback).toHaveLength(vcsItems.length);
  });
});

describe('project-explorer: cenários “E se…?”', () => {
  it('cada cenário é consistente: gabarito dentro das opções e arquivos existentes', () => {
    expect(new Set(scenarios.map((s) => s.id)).size).toBe(scenarios.length);
    for (const s of scenarios) {
      expect(s.outcomes.length, s.id).toBeGreaterThanOrEqual(3);
      expect(s.correctOutcome, s.id).toBeGreaterThanOrEqual(0);
      expect(s.correctOutcome, s.id).toBeLessThan(s.outcomes.length);
      expect(s.stages.length, s.id).toBeGreaterThan(0);
      for (const stage of [...s.stages, ...(s.optional ?? [])]) expect(stageOrder, s.id).toContain(stage);
      for (const stage of s.optional ?? []) expect(s.stages, s.id).not.toContain(stage);
      for (const id of s.touches) expect(findNode(id), `${s.id}: ${id}`).toBeDefined();
    }
  });

  it('toda etapa tem rótulo', () => {
    for (const stage of stageOrder) expect(stageLabels[stage].length).toBeGreaterThan(10);
  });

  it('resposta exata é aceita', () => {
    for (const s of scenarios) {
      expect(gradeScenario(s.id, s.stages, s.correctOutcome)).toEqual({ stagesCorrect: true, missing: [], extra: [], outcomeCorrect: true });
    }
  });

  it('etapa obrigatória esquecida é apontada', () => {
    const grade = gradeScenario('add-member', ['compile', 'link'], 1);
    expect(grade.stagesCorrect).toBe(false);
    expect(grade.missing).toEqual(['uht']);
    expect(grade.extra).toEqual([]);
  });

  it('etapa que não acontece é apontada', () => {
    const grade = gradeScenario('remove-dependency', ['compile', 'link'], 0);
    expect(grade.stagesCorrect).toBe(false);
    expect(grade.extra).toEqual(['link']);
  });

  it('etapa opcional não conta como erro, marcada ou não', () => {
    expect(gradeScenario('delete-derived', ['projectfiles', 'uht', 'compile', 'link'], 1).stagesCorrect).toBe(true);
    expect(gradeScenario('delete-derived', ['uht', 'compile', 'link'], 1).stagesCorrect).toBe(true);
  });

  it('desfecho errado ou não escolhido é reprovado, independentemente das etapas', () => {
    expect(gradeScenario('edit-ini', ['restart'], 0).outcomeCorrect).toBe(false);
    expect(gradeScenario('edit-ini', ['restart'], null).outcomeCorrect).toBe(false);
    expect(gradeScenario('edit-ini', ['restart'], 0).stagesCorrect).toBe(true);
  });

  it('editar um .ini não aciona nenhuma etapa de build', () => {
    const grade = gradeScenario('edit-ini', ['compile', 'link', 'restart'], 1);
    expect(grade.extra).toEqual(['compile', 'link']);
  });

  it('cenário desconhecido é erro de programação, não resposta errada', () => {
    expect(() => gradeScenario('inexistente', [], null)).toThrow();
  });
});
