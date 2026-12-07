import { Component } from 'react'

export default class ErrorBoundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="glass max-w-md rounded-2xl p-8 text-center">
          <h1 className="font-display text-xl font-semibold">Something went wrong</h1>
          <p className="mt-2 text-sm text-ink-dim">{this.state.error.message}</p>
          <button className="btn-violet mt-6" onClick={() => window.location.reload()}>Reload Markus</button>
        </div>
      </div>
    )
  }
}
