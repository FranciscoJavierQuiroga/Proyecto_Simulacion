import { STATE_COLORS, STATE_ORDER } from '../lib/theme'

export function Legend() {
  return (
    <section className="panel">
      <div className="panel-head">
        <span className="panel-title">Leyenda de estados</span>
        <span className="panel-sub">A4</span>
      </div>
      <div className="legend">
        {STATE_ORDER.map((state) => (
          <span className="legend-item" key={state}>
            <span
              className="state-dot"
              style={{ color: STATE_COLORS[state], width: 7, height: 7 }}
            />
            {state}
          </span>
        ))}
      </div>
    </section>
  )
}
