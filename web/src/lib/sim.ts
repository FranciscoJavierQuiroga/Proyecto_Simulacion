import type {
  Frame,
  InterceptorFrame,
  Outcome,
  SimEvent,
  SimMeta,
  SimResponse,
  ThreatFrame,
  ThreatState,
} from '../api/types'
import { STATE_ORDER } from './theme'

export const SIM_SX = 0.006
export const SIM_SY = 0.012
export const THREAT_Y_OFFSET = 1.6

export interface PreparedFrame {
  t: number
  threats: Map<number, ThreatFrame>
  interceptors: Map<number, InterceptorFrame>
}

export type ExplosionKind = 'kill' | 'hit'

export interface ExplosionSpec {
  key: string
  t: number
  pos: [number, number, number]
  kind: ExplosionKind
}

export interface PreparedSim {
  frames: PreparedFrame[]
  threatIds: number[]
  interceptorIds: number[]
  duration: number
  frameInterval: number
  events: SimEvent[]
  outcome: Outcome
  meta: SimMeta
  explosions: ExplosionSpec[]
  threatKinds: Map<number, string>
}

export function toWorld(pos: [number, number, number]): [number, number, number] {
  return [pos[0] * SIM_SX, pos[2] * SIM_SY + THREAT_Y_OFFSET, pos[1] * SIM_SX]
}

export function toWorldVelocity(vel: [number, number, number]): [number, number, number] {
  return [vel[0] * SIM_SX, vel[2] * SIM_SY, vel[1] * SIM_SX]
}

export function indexAt(frames: PreparedFrame[], t: number): number {
  if (frames.length === 0) return 0
  if (t <= frames[0].t) return 0
  const last = frames.length - 1
  if (t >= frames[last].t) return last
  let low = 0
  let high = last
  while (low + 1 < high) {
    const mid = (low + high) >> 1
    if (frames[mid].t <= t) low = mid
    else high = mid
  }
  return low
}

export function indexAtRaw(frames: Frame[], t: number): number {
  if (frames.length === 0) return 0
  if (t <= frames[0].t) return 0
  const last = frames.length - 1
  if (t >= frames[last].t) return last
  let low = 0
  let high = last
  while (low + 1 < high) {
    const mid = (low + high) >> 1
    if (frames[mid].t <= t) low = mid
    else high = mid
  }
  return low
}

function buildPreparedFrame(frame: Frame): PreparedFrame {
  const threats = new Map<number, ThreatFrame>()
  for (const threat of frame.threats) threats.set(threat.id, threat)
  const interceptors = new Map<number, InterceptorFrame>()
  for (const interceptor of frame.interceptors) interceptors.set(interceptor.id, interceptor)
  return { t: frame.t, threats, interceptors }
}

function findThreatPosition(
  frames: PreparedFrame[],
  t: number,
  id: number,
): [number, number, number] | null {
  let index = indexAt(frames, t)
  for (let i = index; i >= 0; i -= 1) {
    const threat = frames[i].threats.get(id)
    if (threat) return threat.pos
  }
  for (let i = index + 1; i < frames.length; i += 1) {
    const threat = frames[i].threats.get(id)
    if (threat) return threat.pos
  }
  return null
}

export function prepareSim(response: SimResponse): PreparedSim {
  const frames = response.frames.map(buildPreparedFrame)
  const threatKinds = new Map<number, string>()
  const threatIds = new Set<number>()
  const interceptorIds = new Set<number>()

  for (const frame of response.frames) {
    for (const threat of frame.threats) {
      threatIds.add(threat.id)
      threatKinds.set(threat.id, threat.kind)
    }
    for (const interceptor of frame.interceptors) interceptorIds.add(interceptor.id)
  }

  const explosions: ExplosionSpec[] = []
  for (const event of response.events) {
    if (event.type !== 'neutralized' && event.type !== 'impact') continue
    const pos = findThreatPosition(frames, event.t, event.threat)
    if (!pos) continue
    explosions.push({
      key: `${event.type}-${event.threat}-${event.t}`,
      t: event.t,
      pos: toWorld(pos),
      kind: event.type === 'impact' ? 'hit' : 'kill',
    })
  }

  const duration =
    frames.length > 0 ? frames[frames.length - 1].t : response.meta.duration

  return {
    frames,
    threatIds: [...threatIds].sort((a, b) => a - b),
    interceptorIds: [...interceptorIds].sort((a, b) => a - b),
    duration: duration > 0 ? duration : response.meta.duration,
    frameInterval: response.meta.frame_interval,
    events: response.events,
    outcome: response.outcome,
    meta: response.meta,
    explosions,
    threatKinds,
  }
}

export function stateCounts(
  prepared: PreparedSim,
  t: number,
): { counts: Record<string, number>; active: number; inFlight: number } {
  const counts: Record<string, number> = {}
  for (const state of STATE_ORDER) counts[state] = 0
  if (prepared.frames.length === 0) return { counts, active: 0, inFlight: 0 }
  const index = indexAt(prepared.frames, t)
  const frame = prepared.frames[index]
  let active = 0
  for (const threat of frame.threats.values()) {
    counts[threat.state] = (counts[threat.state] ?? 0) + 1
    if (threat.active) active += 1
  }
  let inFlight = 0
  for (const interceptor of frame.interceptors.values()) {
    if (interceptor.active && interceptor.launched) inFlight += 1
  }
  return { counts, active, inFlight }
}

export function threatStatesAt(prepared: PreparedSim, t: number): Map<number, ThreatState> {
  const result = new Map<number, ThreatState>()
  if (prepared.frames.length === 0) return result
  const frame = prepared.frames[indexAt(prepared.frames, t)]
  for (const threat of frame.threats.values()) result.set(threat.id, threat.state)
  return result
}
