import { useMemo } from 'react'
import { fmtTime } from '../lib/format'
import { eventLabel } from '../lib/theme'
import { useStore } from '../store/useStore'

export function EventLog() {
  const events = useStore((state) => state.events)
  const time = useStore((state) => state.time)
  const seek = useStore((state) => state.seek)

  const visible = useMemo(
    () =>
      events
        .filter((event) => event.t <= time + 1e-6)
        .slice(-40)
        .reverse(),
    [events, time],
  )

  return (
    <div className="event-log">
      {visible.length === 0 && (
        <span className="note">Aún no hay eventos en este instante de la simulación.</span>
      )}
      {visible.map((event, index) => (
        <button
          type="button"
          className="event-item"
          key={`${event.type}-${event.threat}-${event.t}-${index}`}
          data-kind={event.type}
          onClick={() => seek(event.t)}
          title="Saltar a este instante"
        >
          <span className="event-time">{fmtTime(event.t)}</span>
          <span className="event-type">{eventLabel(event.type)}</span>
          <span className="event-detail">
            amenaza #{event.threat}
            {event.detail ? ` · ${event.detail}` : ''}
          </span>
        </button>
      ))}
    </div>
  )
}
