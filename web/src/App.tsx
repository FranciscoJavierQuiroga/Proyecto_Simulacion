import { useEffect } from 'react'
import { TopBar } from './components/TopBar'
import { useStore } from './store/useStore'
import { HelpView } from './views/HelpView'
import { MonteCarloView } from './views/MonteCarloView'
import { ScenarioView } from './views/ScenarioView'
import { ValidationView } from './views/ValidationView'

export default function App() {
  const view = useStore((state) => state.view)
  const init = useStore((state) => state.init)
  const error = useStore((state) => state.error)
  const clearError = useStore((state) => state.clearError)

  useEffect(() => {
    void init()
  }, [init])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const tag = target?.tagName ?? ''
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      const state = useStore.getState()
      if (event.code === 'Space') {
        event.preventDefault()
        state.setPlaying(!state.playing)
      } else if (event.key === 'r' || event.key === 'R') {
        event.preventDefault()
        void state.restart()
      } else if (event.key === 'f' || event.key === 'F') {
        if (state.selectedThreatId !== null) {
          event.preventDefault()
          state.setCameraPreset('follow')
        }
      } else if (event.key === 'c' || event.key === 'C') {
        state.setCameraPreset('cinematic')
      } else if (event.key === 'Escape') {
        state.setSelectedThreat(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div className="app">
      <TopBar />
      <main className="main">
        {view === 'scenario' && <ScenarioView />}
        {view === 'montecarlo' && <MonteCarloView />}
        {view === 'validation' && <ValidationView />}
        {view === 'help' && <HelpView />}
      </main>
      {error && (
        <div className="error-banner">
          <span>{error}</span>
          <button type="button" onClick={clearError}>
            cerrar
          </button>
        </div>
      )}
    </div>
  )
}
