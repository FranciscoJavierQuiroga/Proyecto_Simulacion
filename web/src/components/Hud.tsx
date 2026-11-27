import { fmtInt, fmtPct, fmtTime } from '../lib/format'
import { interceptorUsage, stateCounts } from '../lib/sim'
import { STATE_COLORS, STATE_ORDER } from '../lib/theme'
import { useStore } from '../store/useStore'

export function Hud() {
  const prepared = useStore((state) => state.prepared)
  const outcome = useStore((state) => state.outcome)
  const config = useStore((state) => state.config)
  const time = useStore((state) => state.time)

  if (!prepared || !outcome || !config) return null

  const { counts, active, inFlight } = stateCounts(prepared, time)
  const usage = interceptorUsage(prepared, time)
  const visibleStates = STATE_ORDER.filter((state) => (counts[state] ?? 0) > 0)
  const total = Math.max(1, outcome.n_attackers)

  return (
    <section className="panel hud-panel">
      <div className="panel-head">
        <span className="panel-title">Estado de la amenaza</span>
        <span className="panel-sub">{active} activas</span>
      </div>
      <div className="panel-body">
        <div className="metrics">
          <div className="metric">
            <div className="metric-value info">{active}</div>
            <div className="metric-label">Activas ahora</div>
          </div>
          <div className="metric">
            <div className="metric-value warn">{inFlight}</div>
            <div className="metric-label">En vuelo</div>
          </div>
          <div className="metric">
            <div className="metric-value good">{counts['Neutralizada'] ?? 0}</div>
            <div className="metric-label">Neutralizadas</div>
          </div>
          <div className="metric">
            <div className={`metric-value${(counts['Impacto'] ?? 0) > 0 ? ' bad' : ' info'}`}>
              {counts['Impacto'] ?? 0}
            </div>
            <div className="metric-label">Impactos</div>
          </div>
          <div className="metric wide">
            <div
              className="metric-value"
              style={{ color: outcome.survival > 0 ? 'var(--green)' : 'var(--red)' }}
            >
              {fmtPct(outcome.survival, 0)}
            </div>
            <div className="metric-label">
              Supervivencia final · {outcome.neutralized}/{outcome.lethal} neutralizadas ·{' '}
              {outcome.impacts} impactos
            </div>
          </div>
        </div>

        <div className="chip-row">
          <span className="chip">
            t <b>{fmtTime(time)}</b>
          </span>
          <span className="chip">
            N_a <b>{config.threats.n_attackers}</b>
          </span>
          <span className="chip">
            semilla <b>{config.seed}</b>
          </span>
          <span className="chip">{config.mode === 'deterministic' ? 'DET' : 'ESTOC'}</span>
        </div>
        <div className="chip-row">
          <span className="chip">
            interceptores <b>{usage.remaining}</b>/{config.interceptor.count}
          </span>
          <span className="chip">
            radar <b>{fmtInt(config.radar.max_range / 1000)} km</b>
          </span>
          <span className="chip">
            TTI máx <b>{fmtTime(config.fire_control.tti_max)}</b>
          </span>
        </div>

        <div className="hr" />

        <div className="state-list">
          {visibleStates.length === 0 && (
            <span className="note">Sin amenazas en vuelo en este instante.</span>
          )}
          {visibleStates.map((state) => {
            const count = counts[state] ?? 0
            const color = STATE_COLORS[state]
            return (
              <div className="state-row" key={state} style={{ color }}>
                <span className="state-dot" />
                <span className="state-name">{state}</span>
                <span className="state-count">{count}</span>
                <span className="state-bar">
                  <span style={{ width: `${(count / total) * 100}%` }} />
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
