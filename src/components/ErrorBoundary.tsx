import { Component, ErrorInfo, ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

// Without a boundary, one render error in any page unmounts the whole app and
// leaves a blank screen, nav bar included. PageContainer keys this by route,
// so moving to another page clears the error.
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[garnish] page crashed:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="container mx-auto px-4 py-16 max-w-xl text-center">
        <h1 className="text-2xl mb-3">Something went wrong</h1>
        <p className="mb-6" style={{ color: 'var(--g-muted)' }}>
          This page hit an error. Try reloading, or head back to the feed.
        </p>
        <Link to="/" style={{ color: 'var(--g-primary)' }}>← Back to the feed</Link>
      </div>
    );
  }
}
