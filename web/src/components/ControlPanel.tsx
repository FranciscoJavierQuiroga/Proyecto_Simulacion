import { useRef, useState } from 'react'
import type { SimConfig } from '../api/types'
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
  windDirection: number
  mode: 'deterministic' | 'stochastic'
  arrival: number
  ballistic: number
  radarRange: number
  radarSweep: number
  latency: number
  killProb: number
  speed: number
}

const EMPTY: FormState = {
  na: 5,
  seed: 20261126,
  tti: 45,
  kill: 150,
  interceptors: 16,
  salvo: 1,
  wind: 0,
  sea: 0,
  windDirection: 0,
  mode: 'stochastic',
  arrival: 6,
  ballistic: 0.5,
  radarRange: 40,
  radarSweep: 1,
  latency: 2,
  killProb: 0.85,
  speed: 900,
}

function formFromConfig(config: SimConfig): FormState {
  return {
    na: config.threats.n_attackers,
    seed: config.seed,
    tti: config.fire_control.tti_max,
    kill: config.interceptor.kill_radius,
    interceptors: config.interceptor.count,
    salvo: config.fire_control.salvo,
    wind: config.environment.wind_speed,
    sea: config.environment.sea_state,
    windDirection: config.environment.wind_direction_deg,
    mode: config.mode === 'deterministic' ? 'deterministic' : 'stochastic',
    arrival: config.threats.arrival_interval,
    ballistic: config.threats.ballistic_fraction,
    radarRange: config.radar.max_range / 1000,
    radarSweep: config.radar.sweep_period,
    latency: config.fire_control.latency,
    killProb: config.interceptor.kill_probability,
    speed: config.interceptor.speed,
  }
}

function NumberField({
  id,
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  id: string
  label: string
  value: number
  min?: number
  max?: number
  step?: number
  onChange: (value: number) => void
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="input"
        type="number"
        min={min}
        max={max}
        step={step ?? 1}
        value={value}
        onChange={(event) => {
          const parsed = Number(event.target.value)
          if (Number.isFinite(parsed)) onChange(parsed)
        }}
      />
    </div>
  )
}

export function ControlPanel() {
  const config = useStore((state) => state.config)
  const loading = useStore((state) => state.loading)
  const applyAndRun = useStore((state) => state.applyAndRun)
  const restart = useStore((state) => state.restart)
  const saveConfig = useStore((state) => state.saveConfig)
  const loadConfig = useStore((state) => state.loadConfig)

  const [form, setForm] = useState<FormState>(() => (config ? formFromConfig(config) : EMPTY))
  const [syncedConfig, setSyncedConfig] = useState(config)
  const fileInput = useRef<HTMLInputElement>(null)

  // Al cambiar la configuración resuelta (carga, aplicar o reinicio) se refresca el formulario.
  if (config && config !== syncedConfig) {
    setSyncedConfig(config)
    setForm(formFromConfig(config))
  }

  const update = (patch: Partial<FormState>) => setForm((prev) => ({ ...prev, ...patch }))

  const apply = () => {
    void applyAndRun({
      n_attackers: form.na,
      seed: form.seed,
      tti_max: form.tti,
      kill_radius: form.kill,
      interceptors: form.interceptors,
      salvo: form.salvo,
      wind_speed: form.wind,
      wind_direction: form.windDirection,
      sea_state: form.sea,
      mode: form.mode,
      'threats.arrival_interval': form.arrival,
      'threats.ballistic_fraction': form.ballistic,
      'radar.max_range': form.radarRange * 1000,
      'radar.sweep_period': form.radarSweep,
      'fire_control.latency': form.latency,
      'interceptor.kill_probability': form.killProb,
      'interceptor.speed': form.speed,
    })
  }

  return (
    <section className="panel control-panel">
      <div className="panel-head">
        <span className="panel-title">Control de simulación</span>
        <div className="panel-head-actions">
          <button
            type="button"
            className="icon-btn tiny"
            onClick={saveConfig}
            title="Guardar configuración JSON"
            aria-label="Guardar configuración JSON"
          >
            <DownloadIcon />
          </button>
          <button
            type="button"
            className="icon-btn tiny"
            onClick={() => fileInput.current?.click()}
            title="Cargar configuración JSON"
            aria-label="Cargar configuración JSON"
          >
            <UploadIcon />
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
          <span className="panel-sub">A7</span>
        </div>
      </div>
      <div className="panel-body">
        <details className="section" open>
          <summary>Escenario</summary>
          <div className="section-body">
            <div className="field-row">
              <NumberField
                id="na"
                label="N_a (atacantes)"
                value={form.na}
                min={1}
                max={60}
                onChange={(value) => update({ na: Math.round(value) })}
              />
              <NumberField
                id="seed"
                label="Semilla"
                value={form.seed}
                onChange={(value) => update({ seed: Math.round(value) })}
              />
            </div>
            <div className="field-row">
              <NumberField
                id="arrival"
                label="Intervalo llegada (s)"
                value={form.arrival}
                min={0.5}
                step={0.5}
                onChange={(value) => update({ arrival: value })}
              />
              <NumberField
                id="ballistic"
                label="Fracción balística"
                value={form.ballistic}
                min={0}
                max={1}
                step={0.05}
                onChange={(value) => update({ ballistic: value })}
              />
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
          </div>
        </details>

        <details className="section">
          <summary>Defensa</summary>
          <div className="section-body">
            <div className="field-row">
              <NumberField
                id="tti"
                label="TTI máx (s)"
                value={form.tti}
                min={1}
                max={120}
                onChange={(value) => update({ tti: value })}
              />
              <NumberField
                id="kill"
                label="R_kill (m)"
                value={form.kill}
                min={5}
                step={5}
                onChange={(value) => update({ kill: value })}
              />
            </div>
            <div className="field-row">
              <NumberField
                id="interceptors"
                label="Interceptores"
                value={form.interceptors}
                min={1}
                max={80}
                onChange={(value) => update({ interceptors: Math.round(value) })}
              />
              <NumberField
                id="salvo"
                label="Salva"
                value={form.salvo}
                min={1}
                max={4}
                onChange={(value) => update({ salvo: Math.round(value) })}
              />
            </div>
            <div className="field-row">
              <NumberField
                id="latency"
                label="Latencia (s)"
                value={form.latency}
                min={0}
                step={0.5}
                onChange={(value) => update({ latency: value })}
              />
              <NumberField
                id="killProb"
                label="P_kill"
                value={form.killProb}
                min={0}
                max={1}
                step={0.05}
                onChange={(value) => update({ killProb: value })}
              />
            </div>
            <NumberField
              id="speed"
              label="Velocidad interceptor (m/s)"
              value={form.speed}
              min={100}
              step={50}
              onChange={(value) => update({ speed: value })}
            />
          </div>
        </details>

        <details className="section">
          <summary>Ambiente y radar</summary>
          <div className="section-body">
            <div className="field-row">
              <NumberField
                id="wind"
                label="Viento (m/s)"
                value={form.wind}
                min={0}
                onChange={(value) => update({ wind: value })}
              />
              <NumberField
                id="sea"
                label="Oleaje (mar)"
                value={form.sea}
                min={0}
                max={6}
                onChange={(value) => update({ sea: value })}
              />
            </div>
            <NumberField
              id="windDirection"
              label="Dirección del viento (°)"
              value={form.windDirection}
              min={0}
              max={360}
              onChange={(value) => update({ windDirection: value % 360 })}
            />
            <div className="field-row">
              <NumberField
                id="radarRange"
                label="Alcance radar (km)"
                value={form.radarRange}
                min={5}
                max={120}
                step={5}
                onChange={(value) => update({ radarRange: value })}
              />
              <NumberField
                id="radarSweep"
                label="Barrido radar (s)"
                value={form.radarSweep}
                min={0.2}
                max={5}
                step={0.1}
                onChange={(value) => update({ radarSweep: value })}
              />
            </div>
            <p className="note">
              El oleaje y el viento se reflejan en la escena: altura de olas, humo y estelas.
            </p>
          </div>
        </details>

        <div className="btn-row control-actions">
          <button type="button" className="btn primary" onClick={apply} disabled={loading}>
            {loading ? 'Simulando…' : 'Aplicar y simular'}
          </button>
          <button type="button" className="btn ghost" onClick={() => void restart()} disabled={loading}>
            Reiniciar
          </button>
        </div>

        <details className="section" style={{ marginTop: 8, marginBottom: 0 }}>
          <summary>Configuración JSON</summary>
          <div className="section-body">
            <p className="note" style={{ margin: 0 }}>
              Usa los iconos de la cabecera del panel para guardar o cargar la configuración
              resuelta y reutilizarla sin recompilar.
            </p>
          </div>
        </details>
      </div>
    </section>
  )
}
