import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Shell } from '@/app/Shell';
import { useStore } from '@/storage/store';
import { ErrorBoundary } from '@/ui/ErrorBoundary';

const Dashboard = lazy(() => import('@/pages/DashboardPage'));
const Roadmap = lazy(() => import('@/pages/RoadmapPage'));
const Lesson = lazy(() => import('@/features/lesson/LessonPage'));
const Review = lazy(() => import('@/pages/ReviewPage'));
const Learning = lazy(() => import('@/pages/LearningPage'));
const KnowledgeMap = lazy(() => import('@/pages/KnowledgeMapPage'));
const Glossary = lazy(() => import('@/pages/GlossaryPage'));
const Labs = lazy(() => import('@/pages/LabsPage'));
const Lab = lazy(() => import('@/pages/LabPage'));
const Debugger = lazy(() => import('@/pages/DebuggerPage'));
const DebuggerDemo = lazy(() => import('@/pages/DebuggerDemoPage'));
const DebuggerExercise = lazy(() => import('@/pages/DebuggerExercisePage'));
const DebuggerLab = lazy(() => import('@/pages/DebuggerLabPage'));
const DebuggerPerformance = lazy(() => import('@/pages/DebuggerPerformancePage'));
const Performance = lazy(() => import('@/pages/PerformancePage'));
const PerformanceHistory = lazy(() => import('@/pages/PerformanceHistoryPage'));
const PerformanceExperiment = lazy(() => import('@/pages/PerformanceExperimentPage'));
const Workbenches = lazy(() => import('@/pages/WorkbenchesPage'));
const Experiment = lazy(() => import('@/pages/ExperimentPage'));
const Projects = lazy(() => import('@/pages/ProjectsPage'));
const Career = lazy(() => import('@/pages/CareerPage'));
const Notebook = lazy(() => import('@/pages/NotebookPage'));
const Settings = lazy(() => import('@/pages/SettingsPage'));
const NotFound = lazy(() => import('@/pages/NotFoundPage'));

function PageFallback() {
  return (
    <div className="flex h-64 items-center justify-center text-[0.85rem] text-faint" role="status">
      Carregando…
    </div>
  );
}

export function App() {
  const ready = useStore((s) => s.ready);
  const init = useStore((s) => s.init);
  const flush = useStore((s) => s.flush);

  useEffect(() => {
    void init();
  }, [init]);

  // Grava o que estiver pendente quando a aba perde o foco ou é fechada.
  useEffect(() => {
    const save = () => void flush();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') save();
    };
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [flush]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center text-[0.85rem] text-faint" role="status">
        Carregando seu progresso…
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Shell />}>
          {[
            ['/', <Dashboard />],
            ['/trilha', <Roadmap />],
            ['/aula/:lessonId', <Lesson />],
            ['/revisao', <Review />],
            ['/aprendizado', <Learning />],
            ['/mapa', <KnowledgeMap />],
            ['/glossario', <Glossary />],
            ['/laboratorios', <Labs />],
            ['/laboratorios/:labId', <Lab />],
            ['/debugger', <Debugger />],
            ['/debugger/:demoId', <DebuggerDemo />],
            ['/debugger/exercicio/:lessonId/:exerciseId', <DebuggerExercise />],
            ['/debugger/lab/:programId', <DebuggerLab />],
            ['/debugger/performance/:experimentId/:variantId', <DebuggerPerformance />],
            ['/performance', <Performance />],
            ['/performance/historico', <PerformanceHistory />],
            ['/performance/:labId/:experimentId', <PerformanceExperiment />],
            ['/workbenches', <Workbenches />],
            ['/workbenches/:benchId/:experimentId', <Experiment />],
            ['/projeto', <Projects />],
            ['/carreira', <Career />],
            ['/caderno', <Notebook />],
            ['/configuracoes', <Settings />],
            ['*', <NotFound />],
          ].map(([path, element]) => (
            <Route
              key={path as string}
              path={path as string}
              element={
                <ErrorBoundary what="esta página">
                  <Suspense fallback={<PageFallback />}>{element}</Suspense>
                </ErrorBoundary>
              }
            />
          ))}
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
