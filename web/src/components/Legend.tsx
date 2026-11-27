import { STATE_COLORS, STATE_ORDER } from '../lib/theme'

export function Legend() {
  return (
    <div className="legend-grid">
      {STATE_ORDER.map((state) => (
        <span className="legend-item" key={state}>
          <span
            className="state-dot"
            style={{ color: STATE_COLORS[state], width: 7, height: 7 }}
          />
          {state}
        </span>
      ))}
      <span className="legend-sep" />
      <span className="legend-item">
        <span className="legend-swatch" style={{ background: '#22d3ee' }} />
        interceptor
      </span>
      <span className="legend-item">
        <span className="legend-swatch" style={{ background: '#fb923c' }} />
        estela de amenaza
      </span>
    </div>
  )
}
