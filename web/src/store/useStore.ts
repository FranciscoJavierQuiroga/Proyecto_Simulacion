import { create } from 'zustand'
import { api } from '../api/client'
import type {
  JobView,
  MonteCarloResult,
  Outcome,
  SimConfig,
  SimEvent,
  ValidationResponse,
} from '../api/types'
import { prepareSim, type PreparedSim } from '../lib/sim'

export type View = 'scenario' | 'montecarlo' | 'validation' | 'help'
export type Quality = 'high' | 'medium' | 'low'
export type CameraPreset = 'cinematic' | 'top' | 'chase' | 'follow'
export type SideTab = 'events' | 'legend' | 'inspector'

export interface ImpactSignal {
  id: number
  pos: [number, number, number]
  magnitude: number
  kind: 'kill' | 'hit'
}

export function initialView(): View {
  if (typeof window === 'undefined') return 'scenario'
  const hash = window.location.hash.replace('#', '')
  return hash === 'montecarlo' || hash === 'validation' || hash === 'help'
    ? (hash as View)
    : 'scenario'
}

interface AppStore {
  view: View
  config: SimConfig | null
  prepared: PreparedSim | null
  outcome: Outcome | null
  events: SimEvent[]
  loading: boolean
  error: string | null
  connected: boolean
  playing: boolean
  speed: number
  time: number
  duration: number
  seekToken: number
  targetTime: number
  quality: Quality
  cameraPreset: CameraPreset
  selectedThreatId: number | null
  sideTab: SideTab
  impactCam: boolean
  impact: ImpactSignal | null
  job: JobView | null
  mc: MonteCarloResult | null
  mcCached: boolean
  validation: ValidationResponse | null
  validationLoading: boolean
  init: () => Promise<void>
  setView: (view: View) => void
  clearError: () => void
  runSimulation: (overrides?: Record<string, unknown>) => Promise<void>
  applyAndRun: (overrides: Record<string, unknown>) => Promise<void>
  restart: () => Promise<void>
  setPlaying: (playing: boolean) => void
  setSpeed: (speed: number) => void
  seek: (time: number) => void
  setTime: (time: number) => void
  setQuality: (quality: Quality) => void
  setCameraPreset: (preset: CameraPreset) => void
  setSelectedThreat: (id: number | null) => void
  setSideTab: (tab: SideTab) => void
  setImpactCam: (enabled: boolean) => void
  triggerImpact: (pos: [number, number, number], magnitude: number, kind: 'kill' | 'hit') => void
  runMonteCarlo: (runs: number) => Promise<void>
  loadCachedMonteCarlo: () => Promise<void>
  loadValidation: () => Promise<void>
  saveConfig: () => void
  loadConfig: (file: File) => Promise<void>
}

function deepMerge<T>(base: T, patch: unknown): T {
  if (base === null || typeof base !== 'object' || Array.isArray(base)) {
    return (patch === undefined ? base : patch) as T
  }
  if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) {
    return base
  }
  const result = { ...(base as Record<string, unknown>) }
  for (const [key, value] of Object.entries(patch as Record<string, unknown>)) {
    result[key] =
      key in (base as Record<string, unknown>)
        ? deepMerge((base as Record<string, unknown>)[key], value)
        : value
  }
  return result as T
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return String(error)
}

export const useStore = create<AppStore>()((set, get) => ({
  view: initialView(),
  config: null,
  prepared: null,
  outcome: null,
  events: [],
  loading: false,
  error: null,
  connected: false,
  playing: true,
  speed: 1,
  time: 0,
  duration: 0,
  seekToken: 0,
  targetTime: 0,
  quality: 'high',
  cameraPreset: 'cinematic',
  selectedThreatId: null,
  sideTab: 'events',
  impactCam: true,
  impact: null,
  job: null,
  mc: null,
  mcCached: false,
  validation: null,
  validationLoading: false,

  init: async () => {
    set({ loading: true, error: null })
    try {
      await api.health()
      const config = await api.defaultConfig()
      set({ config, connected: true })
      await get().runSimulation()
    } catch (error) {
      set({
        error:
          `No se pudo conectar con la API (${errorMessage(error)}). ` +
          'Inicia el backend con "uvicorn server.main:app --port 8000".',
        connected: false,
        loading: false,
      })
    }
  },

  setView: (view) => {
    set({ view })
    if (typeof window !== 'undefined') {
      const hash = view === 'scenario' ? '' : `#${view}`
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${hash}`)
    }
    if (view === 'validation' && !get().validation) void get().loadValidation()
  },

  clearError: () => set({ error: null }),

  runSimulation: async (overrides) => {
    const config = get().config
    if (!config) return
    set({ loading: true, error: null })
    try {
      const response = await api.simulate({
        config,
        overrides: overrides ?? null,
        frame_interval: config.frame_interval,
      })
      const prepared = prepareSim(response)
      set({
        prepared,
        config: response.meta.config,
        outcome: response.outcome,
        events: response.events,
        duration: prepared.duration,
        time: 0,
        targetTime: 0,
        seekToken: get().seekToken + 1,
        playing: true,
        loading: false,
        connected: true,
        selectedThreatId: null,
        impact: null,
      })
    } catch (error) {
      console.error('Error al preparar la simulación', error)
      set({ error: errorMessage(error), loading: false })
    }
  },

  applyAndRun: async (overrides) => {
    await get().runSimulation(overrides)
  },

  restart: async () => {
    await get().runSimulation()
  },

  setPlaying: (playing) => set({ playing }),

  setSpeed: (speed) => set({ speed }),

  seek: (time) => {
    const duration = get().duration
    const clamped = Math.min(Math.max(0, time), duration)
    set({
      time: clamped,
      targetTime: clamped,
      seekToken: get().seekToken + 1,
    })
  },

  setTime: (time) => set({ time }),

  setQuality: (quality) => set({ quality }),

  setCameraPreset: (cameraPreset) => set({ cameraPreset }),

  setSelectedThreat: (selectedThreatId) =>
    set((state) => ({
      selectedThreatId,
      sideTab: selectedThreatId !== null ? 'inspector' : state.sideTab,
    })),

  setSideTab: (sideTab) => set({ sideTab }),

  setImpactCam: (impactCam) => set({ impactCam }),

  triggerImpact: (pos, magnitude, kind) =>
    set((state) => ({
      impact: { id: (state.impact?.id ?? 0) + 1, pos, magnitude, kind },
    })),

  runMonteCarlo: async (runs) => {
    const config = get().config
    if (!config) return
    const current = get().job
    if (current && (current.status === 'queued' || current.status === 'running')) return

    set({ error: null })
    try {
      const { job_id } = await api.createJob({
        type: 'montecarlo',
        config,
        runs,
        levels: [5, 10, 20],
        sensitivity: {
          parameter: 'interceptor.count',
          values: [8, 12, 16, 20, 24],
          n_attackers: 20,
          runs: 40,
        },
      })
      const placeholder: JobView = {
        id: job_id,
        kind: 'montecarlo',
        status: 'queued',
        progress: 0,
        message: 'En cola...',
        result: null,
        error: null,
      }
      set({ job: placeholder, mc: null, mcCached: false })

      const tick = async () => {
        if (get().job?.id !== job_id) return
        try {
          const job = await api.getJob(job_id)
          if (get().job?.id !== job_id) return
          if (job.status === 'done') {
            set({
              job,
              mc: (job.result as MonteCarloResult | null) ?? null,
              mcCached: false,
              connected: true,
            })
            return
          }
          if (job.status === 'error') {
            set({ job, error: job.error ?? 'Error en Monte Carlo' })
            return
          }
          set({ job, connected: true })
          window.setTimeout(() => void tick(), 500)
        } catch (error) {
          set({ error: errorMessage(error) })
        }
      }
      window.setTimeout(() => void tick(), 400)
    } catch (error) {
      set({ error: errorMessage(error) })
    }
  },

  loadCachedMonteCarlo: async () => {
    if (get().mc) return
    try {
      const mc = await api.cachedMonteCarlo()
      if (!get().mc && !get().job) set({ mc, mcCached: true })
    } catch {
      /* sin cache disponible */
    }
  },

  loadValidation: async () => {
    set({ validationLoading: true, error: null })
    try {
      const validation = await api.validation()
      set({ validation, validationLoading: false, connected: true })
    } catch (error) {
      set({ error: errorMessage(error), validationLoading: false })
    }
  },

  saveConfig: () => {
    const config = get().config
    if (!config) return
    const blob = new Blob([JSON.stringify(config, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `cupula-config-${config.seed}.json`
    anchor.click()
    URL.revokeObjectURL(url)
  },

  loadConfig: async (file) => {
    try {
      const text = await file.text()
      const parsed = JSON.parse(text) as Partial<SimConfig>
      const merged = deepMerge(get().config ?? ({} as SimConfig), parsed)
      set({ config: merged, error: null })
      await get().runSimulation()
    } catch (error) {
      set({ error: `Configuracion invalida: ${errorMessage(error)}` })
    }
  },
}))
