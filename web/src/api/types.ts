export interface EnvironmentConfig {
  gravity: number
  air_density: number
  earth_radius: number
  radar_height: number
  wind_speed: number
  wind_direction_deg: number
  sea_state: number
  wave_height: number
}

export interface RadarConfig {
  max_range: number
  sweep_period: number
  capacity: number
  detection_probability: number
  clutter_rate: number
}

export interface FireControlConfig {
  latency: number
  tti_min: number
  tti_max: number
  salvo: number
  evaluation_time: number
}

export interface InterceptorConfig {
  count: number
  speed: number
  max_accel: number
  kill_radius: number
  kill_probability: number
  max_flight_time: number
}

export interface ThreatConfig {
  n_attackers: number
  arrival_interval: number
  ballistic_fraction: number
  ballistic_speed: number
  skimmer_speed: number
  skimmer_altitude: number
  launch_range: number
  launch_range_jitter: number
  azimuth_deg: number
  azimuth_spread_deg: number
  mass: number
  drag_coefficient: number
  cross_section: number
  lethal_radius: number
  ship_hit_radius: number
  aim_offset_std: number
}

export interface SimConfig {
  dt: number
  t_end: number
  seed: number
  mode: string
  frame_interval: number
  montecarlo_runs: number
  confidence: number
  environment: EnvironmentConfig
  radar: RadarConfig
  fire_control: FireControlConfig
  interceptor: InterceptorConfig
  threats: ThreatConfig
}

export type ThreatState =
  | 'No detectada'
  | 'Rastreada'
  | 'Evaluada (inocua)'
  | 'Evaluada (letal)'
  | 'Enganchada'
  | 'Neutralizada'
  | 'Impacto'
  | 'Pasada'

export interface ThreatFrame {
  id: number
  kind: string
  pos: [number, number, number]
  vel: [number, number, number]
  state: ThreatState
  lethal: boolean
  active: boolean
  tti: number | null
  engaged_by: number
  range_m: number
  speed: number
}

export interface InterceptorFrame {
  id: number
  target: number
  pos: [number, number, number]
  vel: [number, number, number]
  active: boolean
  launched: boolean
}

export interface Frame {
  t: number
  threats: ThreatFrame[]
  interceptors: InterceptorFrame[]
}

export interface Outcome {
  n_attackers: number
  lethal: number
  innocuous: number
  neutralized: number
  impacts: number
  passed: number
  ship_survived: boolean
  survival: number
  neutralization_rate: number
  interceptors_fired: number
  interceptors_remaining: number
  duration: number
}

export interface SimEvent {
  t: number
  type: string
  threat: number
  detail: string
}

export interface SimMeta {
  dt: number
  frame_interval: number
  duration: number
  n_frames: number
  elapsed_ms: number
  config: SimConfig
  environment: EnvironmentConfig
}

export interface SimResponse {
  outcome: Outcome
  events: SimEvent[]
  frames: Frame[]
  meta: SimMeta
}

export interface SimulatePayload {
  config?: SimConfig | null
  overrides?: Record<string, unknown> | null
  frame_interval?: number
  include_frames?: boolean
}

export interface LevelResult {
  n_attackers: number
  runs: number
  survivals: number
  survival_rate: number
  ci_low: number
  ci_high: number
  mean_neutralized: number
  mean_impacts: number
  mean_neutralization_rate: number
  deterministic: Outcome
}

export interface SensitivityRow {
  parameter: string
  value: number
  survival_rate: number
  ci_low: number
  ci_high: number
  mean_impacts: number
}

export interface MonteCarloResult {
  confidence: number
  runs: number
  levels: LevelResult[]
  sensitivity: SensitivityRow[]
}

export interface SensitivityPayload {
  parameter: string
  values: number[]
  n_attackers: number
  runs: number
}

export interface JobPayload {
  type: 'montecarlo' | 'sensitivity'
  config?: SimConfig | null
  runs?: number | null
  levels?: number[]
  sensitivity?: SensitivityPayload | null
  parameter?: string
  values?: number[]
  n_attackers?: number
}

export interface JobView {
  id: string
  kind: string
  status: 'queued' | 'running' | 'done' | 'error'
  progress: number
  message: string
  result: MonteCarloResult | null
  error: string | null
}

export interface ValidationRow {
  dt: number
  vacuum_error_m: number
  drag_error_m: number
  observed_order: number | null
}

export interface ValidationResponse {
  rows: ValidationRow[]
  recommended_dt: number | null
  tolerance_m: number
  t_end: number
}
