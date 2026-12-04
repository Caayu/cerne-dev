import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BookOpenText,
  Briefcase,
  Compass,
  Bug,
  FlaskConical,
  Gauge,
  Hammer,
  LayoutDashboard,
  Menu,
  Microscope,
  NotebookPen,
  Repeat,
  Route,
  Search,
  Settings,
  Waypoints,
  X,
  type LucideIcon,
} from 'lucide-react';
import { CommandPalette } from './CommandPalette';
import { availableLessons, EvidencePips, useDueCount } from './progress';
import { baseline } from '@/content/baseline';
import { allStubs } from '@/content/curriculum';
import { formatDuration } from '@/learning/recommend';
import { dayKey, useStore } from '@/storage/store';
import { Kbd } from '@/ui/primitives';

const NAV: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
  { to: '/', label: 'Painel', icon: LayoutDashboard, end: true },
  { to: '/trilha', label: 'Trilha', icon: Route },
  { to: '/aprendizado', label: 'Aprendizado', icon: Compass },
  { to: '/revisao', label: 'Revisão', icon: Repeat },
  { to: '/mapa', label: 'Mapa de conceitos', icon: Waypoints },
  { to: '/laboratorios', label: 'Laboratórios', icon: FlaskConical },
  { to: '/workbenches', label: 'Workbenches', icon: Microscope },
  { to: '/debugger', label: 'Debugger', icon: Bug },
  { to: '/performance', label: 'Performance', icon: Gauge },
  { to: '/glossario', label: 'Glossário', icon: BookOpenText },
  { to: '/projeto', label: 'Projeto', icon: Hammer },
  { to: '/carreira', label: 'Carreira', icon: Briefcase },
  { to: '/caderno', label: 'Caderno', icon: NotebookPen },
];

const navClass = ({ isActive }: { isActive: boolean }) =>
  `group flex h-8 items-center gap-2.5 rounded-sm px-2.5 text-[0.875rem] transition-colors ${
    isActive ? 'bg-hover text-fg' : 'text-muted hover:bg-hover/60 hover:text-fg'
  }`;

function Sidebar({ dueCount, onNavigate }: { dueCount: number; onNavigate?: () => void }) {
  const planned = allStubs.length - availableLessons.length;
  return (
    <div className="flex h-full flex-col">
      <Link to="/" onClick={onNavigate} className="flex h-14 shrink-0 items-center gap-2.5 border-b border-line px-4">
        <img src="/cerne.svg" alt="" className="h-5 w-5" />
        <span className="text-[1.02rem] font-semibold tracking-[-0.01em] text-fg">Cerne</span>
        <span className="label ml-auto">Gameplay Eng.</span>
      </Link>

      <nav aria-label="Principal" className="space-y-px px-2 pt-3">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={navClass} onClick={onNavigate}>
            <Icon size={15} strokeWidth={1.75} className="shrink-0 opacity-80" aria-hidden />
            <span className="flex-1 truncate">{label}</span>
            {to === '/revisao' && dueCount > 0 ? (
              <span className="rounded-full bg-accent px-1.5 font-mono text-[0.65rem] leading-4 font-semibold text-accent-ink tabular" aria-label={`${dueCount} cartões para revisar`}>
                {dueCount}
              </span>
            ) : null}
          </NavLink>
        ))}
      </nav>

      <div className="mt-5 flex min-h-0 flex-1 flex-col">
        <p className="label flex items-center justify-between px-4 pb-1.5">
          <span>Aulas</span>
          <span className="tabular normal-case" title={`${planned} aulas do currículo ainda não foram produzidas`}>
            {availableLessons.length} de {allStubs.length}
          </span>
        </p>
        <nav aria-label="Aulas produzidas" className="min-h-0 flex-1 space-y-px overflow-y-auto px-2 pb-2">
          {availableLessons.map((lesson, i) => (
            <NavLink
              key={lesson.id}
              to={`/aula/${lesson.id}`}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-sm px-2.5 py-1.5 text-[0.84rem] leading-snug transition-colors ${
                  isActive ? 'bg-hover text-fg' : 'text-muted hover:bg-hover/60 hover:text-fg'
                }`
              }
            >
              <span className="w-4 shrink-0 font-mono text-2xs text-faint tabular">{String(i + 1).padStart(2, '0')}</span>
              <span className="min-w-0 flex-1">{lesson.title}</span>
              <EvidencePips lesson={lesson} />
            </NavLink>
          ))}
          <Link to="/trilha" onClick={onNavigate} className="block rounded-sm px-2.5 py-1.5 text-[0.8rem] text-faint hover:text-fg">
            + {planned} aulas planejadas na trilha
          </Link>
        </nav>
      </div>

      <div className="shrink-0 border-t border-line px-2 py-2">
        <NavLink to="/configuracoes" className={navClass} onClick={onNavigate}>
          <Settings size={15} strokeWidth={1.75} className="shrink-0 opacity-80" aria-hidden />
          <span className="flex-1">Configurações</span>
        </NavLink>
        <p className="px-2.5 pt-1.5 font-mono text-2xs text-faint" title={`Baseline verificada em ${baseline.unreal.verifiedOn}`}>
          UE {baseline.unreal.hotfix} · {baseline.cpp.standard}
        </p>
      </div>
    </div>
  );
}

export function Shell() {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const dueCount = useDueCount(now);
  const today = useStore((s) => s.history[dayKey(now)]?.ms ?? 0);
  const storageError = useStore((s) => s.storageError);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Ao trocar de página: fecha a gaveta e volta ao topo (ou à âncora).
  useEffect(() => {
    setDrawerOpen(false);
    if (location.hash) {
      const id = decodeURIComponent(location.hash.slice(1));
      const tryScroll = (attempt: number) => {
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ block: 'start' });
        else if (attempt < 10) window.setTimeout(() => tryScroll(attempt + 1), 80);
      };
      tryScroll(0);
    } else {
      window.scrollTo(0, 0);
    }
  }, [location.pathname, location.hash]);

  return (
    <div className="min-h-screen">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-sm focus:bg-accent focus:px-3 focus:py-1.5 focus:text-accent-ink"
        onClick={(e) => {
          e.preventDefault();
          mainRef.current?.focus();
        }}
      >
        Pular para o conteúdo
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-panel lg:block">
        <Sidebar dueCount={dueCount} />
      </aside>

      {drawerOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Fechar menu" className="absolute inset-0 bg-black/60" onClick={() => setDrawerOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r border-line bg-panel">
            <Sidebar dueCount={dueCount} onNavigate={() => setDrawerOpen(false)} />
          </aside>
          <button type="button" aria-label="Fechar menu" onClick={() => setDrawerOpen(false)} className="absolute top-3 right-3 rounded-sm bg-raised p-2 text-muted">
            <X size={18} />
          </button>
        </div>
      ) : null}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-canvas/95 px-4 backdrop-blur-sm sm:px-6">
          <button type="button" className="rounded-sm p-1.5 text-muted hover:bg-hover hover:text-fg lg:hidden" aria-label="Abrir menu" onClick={() => setDrawerOpen(true)}>
            <Menu size={18} />
          </button>
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="flex h-8 w-full max-w-sm items-center gap-2 rounded-sm border border-line bg-panel px-2.5 text-left text-[0.84rem] text-faint transition-colors hover:border-line-strong hover:text-muted"
          >
            <Search size={14} aria-hidden />
            <span className="flex-1 truncate">Buscar aulas, termos, laboratórios…</span>
            <span className="hidden items-center gap-1 sm:flex">
              <Kbd>Ctrl</Kbd>
              <Kbd>K</Kbd>
            </span>
          </button>
          <p className="ml-auto hidden text-[0.8rem] text-faint sm:block" title="Tempo de estudo ativo registrado hoje">
            Hoje: <span className="text-muted tabular">{formatDuration(today)}</span>
          </p>
        </header>

        {storageError ? (
          <div role="alert" className="border-b border-danger/40 bg-danger-soft px-6 py-2 text-[0.84rem] text-danger">
            O armazenamento local (IndexedDB) não está disponível: {storageError}. O progresso desta sessão não será salvo.
          </div>
        ) : null}

        <main id="conteudo" ref={mainRef} tabIndex={-1} className="outline-none">
          <Outlet />
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}

/** Moldura padrão das páginas que não são aula. */
export function Page({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return <div className={`mx-auto px-4 py-8 sm:px-8 sm:py-10 ${wide ? 'max-w-[84rem]' : 'max-w-5xl'}`}>{children}</div>;
}
