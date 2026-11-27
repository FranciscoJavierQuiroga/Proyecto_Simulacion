import { fmtInt, fmtNum, fmtTime } from '../lib/format'
import { interceptorAt, interceptorUsage, threatAt } from '../lib/sim'
import { stateColor } from '../lib/theme'
import { useStore } from '../store/useStore'
import { FocusIcon, CloseIcon } from './icons'

export function ThreatInspector() {
  const prepared = useStore((state) => state.prepared)
  const time = useStore((state) => state.time)
  const selected = useStore((state) => state.selectedThreatId)
  const setSelected = useStore((state) => state.setSelectedThreat)
  const setCameraPreset = useStore((state) => state.setCameraPreset)

  if (!prepared || selected === null) {
    return (
      <p className="note inspector-empty">
        Haz clic en una amenaza en la escena 3D o en el radar 2D para ver su estado, su TTI y el
        interceptor asignado. No se muestran etiquetas sobre la escena para no tapar la simulación.
      </p>
    )
  }

  const threat = threatAt(prepared, time, selected)
  if (!threat) {
    return <p className="note inspector-empty">La amenaza #{selected} todavía no ha entrado en escena.</p>
  }
  const interceptor = threat.engaged_by >= 0 ? interceptorAt(prepared, time, threat.engaged_by) : null
  const usage = interceptorUsage(prepared, time)
  const color = stateColor(threat.state)
  const speedKmh = threat.speed * 3.6

  return (
    <div className="inspector">
      <div className="inspector-head">
        <span className="inspector-id">Amenaza #{threat.id}</span>
        <span className="inspector-kind">{threat.kind === 'skimmer' ? 'rasante' : 'balística'}</span>
      </div>

      <div className="inspector-state" style={{ color }}>
        <span className="state-dot" />
        {threat.state}
        {threat.lethal && <span className="chip chip-danger">letal</span>}
      </div>

      <div className="inspector-grid">
        <div>
          <span className="k">Velocidad</span>
          <span className="v">{fmtInt(speedKmh)} km/h</span>
          <span className="s">{fmtNum(threat.speed, 0)} m/s</span>
        </div>
        <div>
          <span className="k">Altitud</span>
          <span className="v">{fmtNum(threat.pos[2] / 1000, 2)} km</span>
          <span className="s">{fmtInt(threat.pos[2])} m</span>
        </div>
        <div>
          <span className="k">Distancia</span>
          <span className="v">{fmtNum(threat.range_m / 1000, 2)} km</span>
          <span className="s">al buque</span>
        </div>
        <div>
          <span className="k">TTI</span>
          <span className="v">{threat.tti === null ? '—' : fmtTime(threat.tti)}</span>
          <span className="s">{threat.tti === null ? 'sin rumbo de impacto' : 'tiempo al impacto'}</span>
        </div>
      </div>

      <div className="inspector-block">
        <span className="k">Interceptor asignado</span>
        {threat.engaged_by >= 0 ? (
          <span className="inspector-line">
            #{threat.engaged_by}
            {interceptor
              ? interceptor.active
                ? ` · en vuelo hacia la amenaza`
                : interceptor.launched
                  ? ' · detonado o perdido'
                  : ' · en cola de lanzamiento'
              : ' · sin datos en este instante'}
          </span>
        ) : (
          <span className="inspector-line faint">ninguno</span>
        )}
      </div>

      <div className="inspector-block">
        <span className="k">Inventario</span>
        <span className="inspector-line">
          {usage.remaining} restantes · {usage.inFlight} en vuelo · {usage.launched} lanzados
        </span>
      </div>

      <div className="btn-row" style={{ marginTop: 10 }}>
        <button
          type="button"
          className="btn small"
          onClick={() => setCameraPreset('follow')}
        >
          <FocusIcon /> Seguir
        </button>
        <button type="button" className="btn small ghost" onClick={() => setSelected(null)}>
          <CloseIcon /> Quitar
        </button>
      </div>
    </div>
  )
}
