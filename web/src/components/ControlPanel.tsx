import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store/useStore'
import { DownloadIcon, UploadIcon } from './icons'

interface FormState {
  na: number
  seed: number
  tti: number
  kill: number
  interceptors: number
  salvo: number
  wind: number
  sea: number
  mode: 'deterministic' | 'stochastic'
}

const EMPTY: FormState = {
  na: 5,
  seed: 20261126,
  tti: 45,
  kill: 35,
  interceptors: 16,
  salvo: 1,
  wind: 0,
  sea: 0,
  mode: 'stochastic',
}

export function ControlPanel() {
  const config = useStore((state) => state.config)
  const loading = useStore((state) => state.loading)
  const applyAndRun = useStore((state) => state.applyAndRun)
  const restart = useStore((state) => state.restart)
  const saveConfig = useStore((state) => state.saveConfig)
  const loadConfig = useStore((state) => state.loadConfig)

  const [form, setForm] = useState<FormState>(EMPTY)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!config) return
    setForm({
      na: config.threats.n_attackers,
      seed: config.seed,
      tti: config.fire_control.tti_max,
      kill: config.interceptor.kill_radius,
      interceptors: config.interceptor.count,
      salvo: config.fire_control.salvo,
      wind: config.environment.wind_speed,
      sea: config.environment.sea_state,
      mode: config.mode === 'deterministic' ? 'deterministic' : 'stochastic',
    })
  }, [config])

  const update = (patch: Partial<FormState>) => setForm((prev) => ({ ...prev, ...patch }))
  const numberValue = (value: string): number | null => {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }

  const apply = () => {
    void applyAndRun({
      n_attackers: form.na,
      seed: form.seed,
      tti_max: form.tti,
      kill_radius: form.kill,
      interceptors: form.interceptors,
      salvo: form.salvo,
      wind_speed: form.wind,
      sea_state: form.sea,
      mode: form.mode,
    })
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <span className="panel-title">Control de simulación</span>
        <span className="panel-sub">A7</span>
      </div>
      <div className="panel-body">
        <div className="field-row">
          <div className="field">
            <label htmlFor="na">N_a (atacantes)</label>
            <input
              id="na"
              className="input"
              type="number"
              min={1}
              max={60}
              step={1}
              value={form.na}
              onChange={(event) => {
                const value = numberValue(event.target.value)
                if (value !== null) update({ na: Math.round(value) })
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="seed">Semilla</label>
            <input
              id="seed"
              className="input"
              type="number"
              step={1}
              value={form.seed}
              onChange={(event) => {
                const value = numberValue(event.target.value)
                if (value !== null) update({ seed: Math.round(value) })
              }}
            />
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="tti">TTI máx (s)</label>
            <input
              id="tti"
              className="input"
              type="number"
              min={1}
              max={120}
              step={1}
              value={form.tti}
              onChange={(event) => {
                const value = numberValue(event.target.value)
                if (value !== null) update({ tti: value })
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="kill">R_kill (m)</label>
            <input
              id="kill"
              className="input"
              type="number"
              min={5}
              step={5}
              value={form.kill}
              onChange={(event) => {
                const value = numberValue(event.target.value)
                if (value !== null) update({ kill: value })
              }}
            />
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="interceptors">Interceptores</label>
            <input
              id="interceptors"
              className="input"
              type="number"
              min={1}
              max={80}
              step={1}
              value={form.interceptors}
              onChange={(event) => {
                const value = numberValue(event.target.value)
                if (value !== null) update({ interceptors: Math.round(value) })
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="salvo">Salva</label>
            <input
              id="salvo"
              className="input"
              type="number"
              min={1}
              max={4}
              step={1}
              value={form.salvo}
              onChange={(event) => {
                const value = numberValue(event.target.value)
                if (value !== null) update({ salvo: Math.round(value) })
              }}
            />
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="wind">Viento (m/s)</label>
            <input
              id="wind"
              className="input"
              type="number"
              min={0}
              step={1}
              value={form.wind}
              onChange={(event) => {
                const value = numberValue(event.target.value)
                if (value !== null) update({ wind: value })
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="sea">Oleaje (mar)</label>
            <input
              id="sea"
              className="input"
              type="number"
              min={0}
              max={6}
              step={1}
              value={form.sea}
              onChange={(event) => {
                const value = numberValue(event.target.value)
                if (value !== null) update({ sea: value })
              }}
            />
          </div>
        </div>

        <div className="field">
          <label>Modo</label>
          <div className="segmented">
            <button
              type="button"
              className={`segment${form.mode === 'deterministic' ? ' active' : ''}`}
              onClick={() => update({ mode: 'deterministic' })}
            >
              Determinístico
            </button>
            <button
              type="button"
              className={`segment${form.mode === 'stochastic' ? ' active' : ''}`}
              onClick={() => update({ mode: 'stochastic' })}
            >
              Estocástico
            </button>
          </div>
        </div>

        <div className="btn-row" style={{ marginTop: 4 }}>
          <button type="button" className="btn primary" onClick={apply} disabled={loading}>
            {loading ? 'Simulando…' : 'Aplicar y simular'}
          </button>
          <button type="button" className="btn ghost" onClick={() => void restart()} disabled={loading}>
            Reiniciar
          </button>
        </div>

        <div className="btn-row" style={{ marginTop: 8 }}>
          <button type="button" className="btn ghost small" onClick={saveConfig}>
            <DownloadIcon /> Guardar JSON
          </button>
          <button
            type="button"
            className="btn ghost small"
            onClick={() => fileInput.current?.click()}
          >
            <UploadIcon /> Cargar JSON
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void loadConfig(file)
              event.target.value = ''
            }}
          />
        </div>

        <div className="hr" />

        <p className="note" style={{ marginTop: 8 }}>
          Los parámetros se aplican sin recompilar. <strong>Guardar JSON</strong> exporta la
          configuración resuelta y <strong>Cargar JSON</strong> la reutiliza.
        </p>
      </div>
    </section>
  )
}
