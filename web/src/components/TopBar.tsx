import type { View } from '../store/useStore'
import { useStore } from '../store/useStore'
import { RadarIcon } from './icons'

const TABS: { id: View; label: string }[] = [
  { id: 'scenario', label: 'Escenario' },
  { id: 'montecarlo', label: 'Monte Carlo' },
  { id: 'validation', label: 'Validación' },
  { id: 'help', label: 'Ayuda' },
]

export function TopBar() {
  const view = useStore((state) => state.view)
  const setView = useStore((state) => state.setView)
  const connected = useStore((state) => state.connected)
  const config = useStore((state) => state.config)

  return (
    <header className="topbar">
      <div className="brand">
        <div className="brand-mark">
          <RadarIcon />
        </div>
        <div>
          <div className="brand-title">Cúpula de Hierro Naval</div>
          <div className="brand-sub">Simulación · Defensa · Ataque · Ambiente</div>
        </div>
      </div>

      <nav className="tabs" aria-label="Secciones">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`tab${view === tab.id ? ' active' : ''}`}
            onClick={() => setView(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <div className="top-status">
        <span className="status-chip">
          <span className={`status-dot ${connected ? 'ok' : 'err'}`} />
          {connected ? 'API conectada' : 'Sin conexión'}
        </span>
        {config && (
          <>
            <span className="status-chip">
              N_a <b style={{ color: 'var(--text)' }}>{config.threats.n_attackers}</b>
            </span>
            <span className="status-chip">
              {config.mode === 'deterministic' ? 'DET' : 'ESTOC'}
            </span>
          </>
        )}
      </div>
    </header>
  )
}
