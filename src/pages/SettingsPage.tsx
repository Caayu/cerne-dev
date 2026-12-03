import { useRef, useState, type ReactNode } from 'react';
import { Download, ExternalLink, Trash2, Upload } from 'lucide-react';
import { Page } from '@/app/Shell';
import { baseline, epicDocs } from '@/content/baseline';
import { COMPILER_FLAGS } from '@/features/editor/compilerExplorer';
import { backupFileName, createBackup, parseBackup, summarizeBackup, type Backup } from '@/storage/backup';
import { emptyPersisted, persistedSnapshot, useStore } from '@/storage/store';
import { Button, PageHeader } from '@/ui/primitives';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 border-b border-line py-2.5 last:border-0 sm:grid-cols-[12rem_1fr] sm:gap-4">
      <dt className="label pt-0.5">{label}</dt>
      <dd className="text-[0.9rem] leading-relaxed text-fg/90">{children}</dd>
    </div>
  );
}

export default function SettingsPage() {
  const storageError = useStore((s) => s.storageError);
  // Um seletor por valor primitivo: um seletor que devolve objeto novo a cada chamada faria o componente renderizar em laço.
  const counts = {
    lessons: useStore((s) => Object.keys(s.lessons).length),
    attempts: useStore((s) => s.attempts.length),
    cards: useStore((s) => Object.keys(s.cards).length),
    notes: useStore((s) => Object.keys(s.notes).length),
  };
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ backup: Backup; name: string } | null>(null);
  const [message, setMessage] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null);
  const [resetText, setResetText] = useState('');

  const exportData = async () => {
    await useStore.getState().flush();
    const state = useStore.getState();
    const backup = createBackup(persistedSnapshot(state), state.attempts);
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = backupFileName();
    a.click();
    URL.revokeObjectURL(url);
    setMessage({ tone: 'ok', text: `Exportado como ${a.download}.` });
  };

  const readFile = async (file: File) => {
    setMessage(null);
    try {
      setPending({ backup: parseBackup(await file.text()), name: file.name });
    } catch (err) {
      setPending(null);
      setMessage({ tone: 'danger', text: err instanceof Error ? err.message : 'Arquivo inválido.' });
    }
  };

  const confirmImport = async () => {
    if (!pending) return;
    try {
      await useStore.getState().replaceEverything(pending.backup.data, pending.backup.attempts);
      setMessage({ tone: 'ok', text: `Progresso de ${pending.name} importado.` });
    } catch (err) {
      setMessage({ tone: 'danger', text: `Falha ao gravar: ${err instanceof Error ? err.message : String(err)}` });
    }
    setPending(null);
  };

  const reset = async () => {
    await useStore.getState().replaceEverything(emptyPersisted(), []);
    setResetText('');
    setMessage({ tone: 'ok', text: 'Todo o progresso foi apagado deste navegador.' });
  };

  return (
    <Page>
      <PageHeader eyebrow="Dados e versões" title="Configurações">
        Seu progresso fica somente no IndexedDB deste navegador. Não há conta, servidor nem telemetria.
      </PageHeader>

      {message ? (
        <p role="status" className={`mb-6 rounded-md border px-4 py-2.5 text-[0.9rem] ${message.tone === 'ok' ? 'border-ok/40 bg-ok-soft text-ok' : 'border-danger/40 bg-danger-soft text-danger'}`}>
          {message.text}
        </p>
      ) : null}

      <section aria-labelledby="dados-h" className="mb-12">
        <h2 id="dados-h" className="mb-1 text-[1.05rem] font-semibold text-fg">
          Progresso
        </h2>
        <p className="mb-4 text-[0.88rem] text-muted tabular">
          Neste navegador: {counts.lessons} {counts.lessons === 1 ? 'aula com registro' : 'aulas com registro'} · {counts.attempts} respostas · {counts.cards} cartões · {counts.notes} anotações.
          {storageError ? <span className="ml-2 text-danger">Armazenamento indisponível: {storageError}</span> : null}
        </p>

        <div className="divide-y divide-line rounded-lg border border-line bg-panel">
          <div className="flex flex-wrap items-center gap-4 px-4 py-4">
            <div className="min-w-0 flex-1">
              <p className="font-medium text-fg">Exportar</p>
              <p className="text-[0.86rem] text-muted">Baixa um arquivo JSON com tudo: evidências, respostas, cartões, anotações, favoritos, histórico e rascunhos de código.</p>
            </div>
            <Button onClick={exportData}>
              <Download size={14} aria-hidden /> Exportar progresso
            </Button>
          </div>

          <div className="px-4 py-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-fg">Importar</p>
                <p className="text-[0.86rem] text-muted">Substitui o progresso atual pelo conteúdo de um arquivo exportado. O arquivo é validado antes; nada é gravado até você confirmar.</p>
              </div>
              <input
                ref={fileInput}
                type="file"
                accept="application/json,.json"
                className="sr-only"
                aria-label="Arquivo de backup"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void readFile(file);
                  e.target.value = '';
                }}
              />
              <Button onClick={() => fileInput.current?.click()}>
                <Upload size={14} aria-hidden /> Escolher arquivo…
              </Button>
            </div>
            {pending ? (
              <div className="mt-4 rounded-md border border-warn/40 bg-warn-soft px-4 py-3" role="alertdialog" aria-label="Confirmar importação">
                <p className="text-[0.9rem] text-fg">
                  <span className="font-mono">{pending.name}</span>
                  {pending.backup.exportedAt ? ` — exportado em ${new Date(pending.backup.exportedAt).toLocaleString('pt-BR')}` : ''}
                </p>
                <p className="mt-1 text-[0.86rem] text-muted tabular">
                  Contém {Object.entries(summarizeBackup(pending.backup)).map(([k, v]) => `${v} ${({ lessons: 'aulas', attempts: 'respostas', cards: 'cartões', notes: 'anotações' } as Record<string, string>)[k]}`).join(' · ')}. Importar apaga o progresso atual deste navegador.
                </p>
                <div className="mt-3 flex gap-2">
                  <Button variant="primary" size="sm" onClick={confirmImport}>
                    Substituir pelo arquivo
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setPending(null)}>
                    Cancelar
                  </Button>
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-4 px-4 py-4">
            <div className="min-w-0 flex-1">
              <p className="font-medium text-fg">Apagar tudo</p>
              <p className="text-[0.86rem] text-muted">
                Remove todo o progresso deste navegador, sem como desfazer. Exporte antes se quiser uma cópia. Digite <span className="font-mono text-fg">apagar</span> para liberar o botão.
              </p>
            </div>
            <input
              value={resetText}
              onChange={(e) => setResetText(e.target.value)}
              aria-label="Digite apagar para confirmar"
              placeholder="apagar"
              className="h-9 w-28 rounded-sm border border-line-strong bg-canvas px-2.5 font-mono text-[0.86rem] text-fg outline-none placeholder:text-faint focus:border-danger"
            />
            <Button variant="danger" disabled={resetText.trim().toLowerCase() !== 'apagar'} onClick={reset}>
              <Trash2 size={14} aria-hidden /> Apagar progresso
            </Button>
          </div>
        </div>
      </section>

      <section aria-labelledby="baseline-h" className="mb-12">
        <h2 id="baseline-h" className="mb-1 text-[1.05rem] font-semibold text-fg">
          Baseline técnica
        </h2>
        <p className="mb-3 max-w-[46rem] text-[0.88rem] text-muted">As versões contra as quais as aulas foram escritas e verificadas. Em outra versão da engine, nomes de menus, defaults e APIs podem diferir — confira a documentação da sua versão.</p>
        <dl className="rounded-lg border border-line bg-panel px-4">
          <Row label="Unreal Engine">
            {baseline.unreal.version} (hotfix {baseline.unreal.hotfix}), lançada em {baseline.unreal.releasedOn}. {baseline.unreal.note}{' '}
            <a href={epicDocs.releaseNotes} target="_blank" rel="noreferrer noopener" className="link inline-flex items-center gap-1">
              Release notes <ExternalLink size={11} aria-hidden />
            </a>
          </Row>
          <Row label="Verificada em">{baseline.unreal.verifiedOn}, na documentação oficial da Epic. Os links das aulas são fixados nesta versão.</Row>
          <Row label="C++">
            {baseline.cpp.standard}. {baseline.cpp.note}
          </Row>
          <Row label="IDE">{baseline.toolchain.ide}</Row>
          <Row label="Compilador (Windows)">{baseline.toolchain.msvc}</Row>
          <Row label="Windows SDK">{baseline.toolchain.windowsSdk}</Row>
          <Row label=".NET">{baseline.toolchain.dotnet}</Row>
          <Row label="Workloads do VS">{baseline.toolchain.workloads.join(' · ')}</Row>
        </dl>
      </section>

      <section aria-labelledby="exec-h">
        <h2 id="exec-h" className="mb-1 text-[1.05rem] font-semibold text-fg">
          O que é executado, e onde
        </h2>
        <dl className="mt-3 rounded-lg border border-line bg-panel px-4">
          <Row label="Questões e simulações">Rodam no navegador. Os laboratórios são modelos simplificados; cada um declara o que omite.</Row>
          <Row label="Compilação real de C++">
            Somente ao clicar em “Compilar e executar”: o código do editor é enviado ao Compiler Explorer (godbolt.org), que o compila com GCC x86-64 (<span className="font-mono text-[0.82rem]">{COMPILER_FLAGS}</span>) e o executa no sandbox do próprio serviço, com limite de tempo e sem acesso à sua
            máquina. Sem rede, nada é compilado e o exercício cai para autoavaliação — nunca se exibe um resultado que não veio de um compilador.
          </Row>
          <Row label="Execução local">
            Opcional, pelo Cerne Runtime: você exporta o exercício, roda o CLI no terminal e importa o relatório. O navegador não se comunica com a sua máquina. O programa roda com o compilador instalado, sem isolamento e com as suas permissões; o relatório
            importado é um arquivo seu, mostrado com origem e compilador, e não altera o progresso.
          </Row>
          <Row label="Unreal Engine">Não é executada nem simulada aqui. Exercícios e práticas que dependem da engine são feitos na sua instalação e registrados por evidência.</Row>
        </dl>
      </section>
    </Page>
  );
}
