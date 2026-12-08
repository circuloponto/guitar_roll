import { Component } from 'react';

// Catches a crash anywhere in the app so you see what went wrong (and can carry on) instead of a black screen.
// Your work is autosaved, so reloading brings it back.
export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('App crashed:', error, info?.componentStack); }
  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const text = `${error?.stack || error?.message || error}`.slice(0, 1500);
    const btn = { padding: '6px 14px', borderRadius: 6, border: '1px solid #666', background: '#2a2a2a', color: '#eee', cursor: 'pointer', marginRight: 8 };
    return (
      <div style={{ position: 'fixed', inset: 0, background: '#111', color: '#eee', padding: 24, overflow: 'auto', font: '13px system-ui, sans-serif' }}>
        <h3 style={{ margin: '0 0 8px' }}>Something went wrong</h3>
        <p style={{ margin: '0 0 12px', opacity: 0.8 }}>Your session is autosaved. Try going back, or reload.</p>
        <button style={btn} onClick={() => this.setState({ error: null })}>Try to continue</button>
        <button style={btn} onClick={() => window.location.reload()}>Reload</button>
        <pre style={{ marginTop: 16, whiteSpace: 'pre-wrap', opacity: 0.7, fontSize: 11 }}>{text}</pre>
      </div>
    );
  }
}
