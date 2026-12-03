import { Link, useLocation } from 'react-router-dom';
import { Page } from '@/app/Shell';

export default function NotFoundPage() {
  const { pathname } = useLocation();
  return (
    <Page>
      <div className="py-16 text-center">
        <p className="label mb-2">Página não encontrada</p>
        <h1 className="text-[1.5rem] font-semibold text-fg">
          Não existe nada em <span className="font-mono text-[1.2rem] text-muted">{pathname}</span>
        </h1>
        <p className="mt-3 text-[0.95rem] text-muted">
          Volte ao{' '}
          <Link to="/" className="link">
            painel
          </Link>{' '}
          ou use a busca (Ctrl + K).
        </p>
      </div>
    </Page>
  );
}
