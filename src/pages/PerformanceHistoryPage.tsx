import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useEffect } from 'react';
import { Page } from '@/app/Shell';
import { ExportAll, HistoryList, ImportButton } from '@/features/performance/HistoryPanel';
import { HISTORY_LIMITS } from '@/features/performance/history';
import { size } from '@/features/performance/format';
import { usePerf } from '@/features/performance/store';
import { PageHeader } from '@/ui/primitives';

export default function PerformanceHistoryPage() {
  const history = usePerf((s) => s.history);
  const problem = usePerf((s) => s.historyProblem);
  const refresh = usePerf((s) => s.refreshHistory);
  useEffect(() => void refresh(), [refresh]);
  return (
    <Page>
      <p className="mb-3 text-[0.84rem]">
        <Link to="/performance" className="inline-flex items-center gap-1.5 text-muted hover:text-fg">
          <ArrowLeft size={13} aria-hidden /> Performance Lab
        </Link>
      </p>
      <PageHeader eyebrow="Performance Lab" title="Histórico de medições" actions={<ExportAll disabled={!history.length} />}>
        Até {HISTORY_LIMITS.results} resultados e {size(HISTORY_LIMITS.bytes)}, neste navegador; passando disso, os mais antigos saem. Resultados de outra máquina entram como importados e nunca viram speedup contra os daqui.
      </PageHeader>
      <div className="mb-4">
        <ImportButton />
      </div>
      {problem ? (
        <p role="status" className="mb-3 text-[0.84rem] text-warn">
          {problem}
        </p>
      ) : null}
      <HistoryList entries={history} />
    </Page>
  );
}
