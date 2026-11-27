import type { JobView } from '../api/types'

export function JobProgress({ job }: { job: JobView }) {
  const pct = Math.round(Math.max(0, Math.min(1, job.progress)) * 100)
  const label =
    job.status === 'done'
      ? 'Monte Carlo completado'
      : job.status === 'error'
        ? 'Error en Monte Carlo'
        : 'Monte Carlo en ejecución'

  return (
    <section className="card">
      <div className="card-head">
        <span className="card-title">{label}</span>
        <span className="mono" style={{ color: 'var(--cyan)' }}>
          {pct}%
        </span>
      </div>
      <div className="card-body">
        <div className="progress">
          <span style={{ width: `${pct}%` }} />
        </div>
        <div className="job-message">
          <span className={job.status === 'running' ? 'pulse' : undefined}>{job.message}</span>
          <span>{job.kind}</span>
        </div>
      </div>
    </section>
  )
}

