import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** Rótulo do que falhou, para a mensagem. */
  what?: string;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-[0.875rem]">
        <p className="font-medium text-danger">Falha ao renderizar {this.props.what ?? 'este conteúdo'}.</p>
        <p className="mt-1 font-mono text-[0.75rem] text-muted">{this.state.error.message}</p>
        <button
          type="button"
          className="mt-2 text-[0.8rem] text-fg underline underline-offset-2"
          onClick={() => this.setState({ error: null })}
        >
          Tentar novamente
        </button>
      </div>
    );
  }
}
