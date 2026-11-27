import type { CSSProperties } from 'react'
import { fmtTime } from '../lib/format'
import { eventLabel } from '../lib/theme'
import { useStore } from '../store/useStore'
import { PauseIcon, PlayIcon, RestartIcon } from './icons'

export function Timeline() {
  const playing = useStore((state) => state.playing)
  const setPlaying = useStore((state) => state.setPlaying)
  const time = useStore((state) => state.time)
  const duration = useStore((state) => state.duration)
  const seek = useStore((state) => state.seek)
  const restart = useStore((state) => state.restart)
  const speed = useStore((state) => state.speed)
  const events = useStore((state) => state.events)

  const pct = duration > 0 ? Math.min(100, Math.max(0, (time / duration) * 100)) : 0
  const style: CSSProperties = {
    background: `linear-gradient(90deg, var(--cyan) 0%, var(--cyan) ${pct}%, rgba(56,189,248,0.14) ${pct}%)`,
  }

  return (
    <div className="timeline">
      <div className="timeline-row">
        <button
          type="button"
          className="icon-btn"
          onClick={() => setPlaying(!playing)}
          aria-label={playing ? 'Pausar' : 'Reproducir'}
        >
          {playing ? <PauseIcon /> : <PlayIcon />}
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={() => void restart()}
          aria-label="Reiniciar"
        >
          <RestartIcon />
        </button>
        <div className="timeline-slider">
          <input
            className="timeline-range"
            type="range"
            min={0}
            max={Math.max(duration, 0.1)}
            step={0.1}
            value={Math.min(time, duration)}
            style={style}
            onChange={(event) => seek(Number(event.target.value))}
            aria-label="Linea de tiempo"
          />
          <div className="timeline-markers">
            {duration > 0 &&
              events.map((event) => (
                <button
                  key={`${event.type}-${event.threat}-${event.t}`}
                  type="button"
                  className="timeline-marker"
                  data-kind={event.type}
                  style={{ left: `${Math.min(100, (event.t / duration) * 100)}%` }}
                  title={`${eventLabel(event.type)} · amenaza #${event.threat} · ${fmtTime(event.t)}`}
                  onClick={() => seek(event.t)}
                />
              ))}
          </div>
        </div>
        <span className="timeline-time">
          {fmtTime(time)} / {fmtTime(duration)}
        </span>
        <span className="chip">{speed}x</span>
      </div>
    </div>
  )
}
