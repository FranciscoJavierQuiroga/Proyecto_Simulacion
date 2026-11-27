import { useMemo } from 'react'
import { fmtTime } from '../lib/format'
import { eventLabel } from '../lib/theme'
import { useStore } from '../store/useStore'

export function EventLog() {
  const events = useStore((state) => state.events)
  const time = useStore((state) => state.time)

  const visible = useMemo(
    () =>
      events
        .filter((event) => event.t <= time + 1e-6)
        .slice(-14)
        .reverse(),
    [events, time],
  )

  return (
    <section className="panel">
      <div className="panel-head">
        <span className="panel-title">Registro de eventos</span>
        <span className="panel-sub">{visible.length} visibles</span>
      </div>
      <div className="panel-body">
        <div className="event-log">
          {visible.length === 0 && (
            <span className="note">Aún no hay eventos en este instante de la simulación.</span>
          )}
          {visible.map((event, index) => (
            <div
              className="event-item"
              key={`${event.type}-${event.threat}-${event.t}-${index}`}
              data-kind={event.type}
            >
              <span className="event-time">{fmtTime(event.t)}</span>
              <span className="event-type">{eventLabel(event.type)}</span>
              <span className="event-detail">
                amenaza #{event.threat}
                {event.detail ? ` · ${event.detail}` : ''}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
