import { tr } from '../lib/i18n'
import { Component, type ReactNode } from 'react'
import { Button } from './ui/Button'

/** Last resort for unexpected errors, e.g. a page file that no longer exists after an update. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.error(error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
        <div className="text-6xl">🛠️</div>
        <h1 className="mt-4 font-display text-2xl font-extrabold">{tr('Something went wrong')}</h1>
        <p className="mt-2 font-semibold text-ink-soft">{tr('Reload the app. Your progress is saved.')}</p>
        <Button className="mt-6" onClick={() => location.assign('/')}>{tr('Reload')}</Button>
      </div>
    )
  }
}
