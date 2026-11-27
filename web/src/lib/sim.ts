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
import { clamp } from './format'

export const SIM_SX = 0.006
export const SIM_SY = 0.012
export const THREAT_Y_OFFSET = 1.6
export const SEA_LEVEL = 0.2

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
  scale: number
  water: boolean
  threatId: number
  failed?: boolean
}

export interface DamageSpec {
  key: string
  t: number
  pos: [number, number, number]
  threatId: number
}

export interface PreparedTrail {
  times: number[]
  points: [number, number, number][]
  velocities?: [number, number, number][]
  states?: string[]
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
  damage: DamageSpec[]
  threatKinds: Map<number, string>
  terminalTimes: Map<number, number>
  threatTrails: Map<number, PreparedTrail>
  interceptorTrails: Map<number, PreparedTrail>
  interceptorTargets: Map<number, number>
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

/**
 * Cubic Hermite interpolation between two frames using the velocity at each
 * end. Keeps fast movers smooth even at a 0.1 s frame interval.
 */
export function hermite(
  p0: [number, number, number],
  p1: [number, number, number],
  v0: [number, number, number],
  v1: [number, number, number],
  dt: number,
  s: number,
): [number, number, number] {
  const s2 = s * s
  const s3 = s2 * s
  const h00 = 2 * s3 - 3 * s2 + 1
  const h10 = s3 - 2 * s2 + s
  const h01 = -2 * s3 + 3 * s2
  const h11 = s3 - s2
  return [
    h00 * p0[0] + h10 * dt * v0[0] + h01 * p1[0] + h11 * dt * v1[0],
    h00 * p0[1] + h10 * dt * v0[1] + h01 * p1[1] + h11 * dt * v1[1],
    h00 * p0[2] + h10 * dt * v0[2] + h01 * p1[2] + h11 * dt * v1[2],
  ]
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

function trailCountAt(trail: PreparedTrail, t: number): number {
  const times = trail.times
  if (times.length === 0) return 0
  if (t >= times[times.length - 1]) return times.length
  if (t <= times[0]) return 1
  let low = 0
  let high = times.length - 1
  while (low + 1 < high) {
    const mid = (low + high) >> 1
    if (times[mid] <= t) low = mid
    else high = mid
  }
  return low + 1
}

export function trailReveal(trail: PreparedTrail, t: number): number {
  return trailCountAt(trail, t)
}

export function prepareSim(response: SimResponse): PreparedSim {
  const frames = response.frames.map(buildPreparedFrame)
  const threatKinds = new Map<number, string>()
  const threatIds = new Set<number>()
  const interceptorIds = new Set<number>()
  const interceptorTargets = new Map<number, number>()
  const threatTrails = new Map<number, PreparedTrail>()
  const interceptorTrails = new Map<number, PreparedTrail>()
  const finishedThreats = new Set<number>()
  const finishedInterceptors = new Set<number>()

  for (const frame of response.frames) {
    for (const threat of frame.threats) {
      threatIds.add(threat.id)
      threatKinds.set(threat.id, threat.kind)
      if (finishedThreats.has(threat.id)) continue
      const trail = threatTrails.get(threat.id) ?? { times: [], points: [], states: [] }
      trail.times.push(frame.t)
      trail.points.push(toWorld(threat.pos))
      trail.states?.push(threat.state)
      threatTrails.set(threat.id, trail)
      if (!threat.active) finishedThreats.add(threat.id)
    }
    for (const interceptor of frame.interceptors) {
      interceptorIds.add(interceptor.id)
      interceptorTargets.set(interceptor.id, interceptor.target)
      if (!interceptor.launched) continue
      if (finishedInterceptors.has(interceptor.id)) continue
      const trail = interceptorTrails.get(interceptor.id) ?? {
        times: [],
        points: [],
        velocities: [],
      }
      trail.times.push(frame.t)
      trail.points.push(toWorld(interceptor.pos))
      trail.velocities?.push(
        interceptor.vel ? toWorldVelocity(interceptor.vel) : [0, 0, 0],
      )
      interceptorTrails.set(interceptor.id, trail)
      if (!interceptor.active) finishedInterceptors.add(interceptor.id)
    }
  }

  const terminalTimes = new Map<number, number>()
  for (const event of response.events) {
    if (event.type !== 'neutralized' && event.type !== 'impact' && event.type !== 'passed') continue
    const previous = terminalTimes.get(event.threat)
    if (previous === undefined || event.t < previous) terminalTimes.set(event.threat, event.t)
  }

  const killRadius = response.meta.config.interceptor.kill_radius
  const lethalRadius = response.meta.config.threats.lethal_radius
  const shipHitRadius = response.meta.config.threats.ship_hit_radius
  const killScale = clamp(4 + killRadius * 0.03, 5, 9)
  const hitScale = clamp(6 + lethalRadius * 0.012, 8, 12)

  const explosions: ExplosionSpec[] = []
  const damage: DamageSpec[] = []
  for (const event of response.events) {
    if (event.type !== 'neutralized' && event.type !== 'impact' && event.type !== 'failed') continue
    const failed = event.type === 'failed'
    let simPos: [number, number, number] | null = null
    let world: [number, number, number] | null = null
    if (failed) {
      // La detonación de proximidad ocurre en el interceptor, no en la amenaza.
      for (const [interceptorId, trail] of interceptorTrails) {
        if (interceptorTargets.get(interceptorId) !== event.threat) continue
        const lastTime = trail.times[trail.times.length - 1]
        if (lastTime !== undefined && Math.abs(lastTime - event.t) <= 0.35) {
          world = trail.points[trail.points.length - 1] ?? null
          break
        }
      }
    } else {
      simPos = findThreatPosition(frames, event.t, event.threat)
      world = simPos ? toWorld(simPos) : null
    }
    if (!world) continue
    const horizontal = Math.hypot(world[0], world[2])
    const kind: ExplosionKind = event.type === 'impact' ? 'hit' : 'kill'
    const nearWater = world[1] < 3 && horizontal > 5
    const baseScale = kind === 'hit' ? hitScale : killScale
    explosions.push({
      key: `${event.type}-${event.threat}-${event.t}`,
      t: event.t,
      pos: world,
      kind,
      scale: failed ? baseScale * 0.55 : baseScale,
      water: !failed && (nearWater || (kind === 'hit' && horizontal > 4)),
      threatId: event.threat,
      failed,
    })
    if (kind === 'hit' && simPos) {
      const distance = Math.hypot(simPos[0], simPos[1])
      const onHull = distance <= shipHitRadius * 2.5 || horizontal < 4
      if (onHull) {
        const angle = Math.atan2(world[2], world[0])
        damage.push({
          key: `damage-${event.threat}-${event.t}`,
          t: event.t,
          pos: [Math.cos(angle) * 2.7, 3.5, Math.sin(angle) * 5.8],
          threatId: event.threat,
        })
      }
    }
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
    damage,
    threatKinds,
    terminalTimes,
    threatTrails,
    interceptorTrails,
    interceptorTargets,
  }
}

export function threatAt(prepared: PreparedSim, t: number, id: number): ThreatFrame | null {
  if (prepared.frames.length === 0) return null
  return prepared.frames[indexAt(prepared.frames, t)].threats.get(id) ?? null
}

export function interceptorAt(
  prepared: PreparedSim,
  t: number,
  id: number,
): InterceptorFrame | null {
  if (prepared.frames.length === 0) return null
  return prepared.frames[indexAt(prepared.frames, t)].interceptors.get(id) ?? null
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

export function interceptorUsage(
  prepared: PreparedSim,
  t: number,
): { launched: number; inFlight: number; remaining: number } {
  if (prepared.frames.length === 0) return { launched: 0, inFlight: 0, remaining: 0 }
  const frame = prepared.frames[indexAt(prepared.frames, t)]
  let launched = 0
  let inFlight = 0
  for (const interceptor of frame.interceptors.values()) {
    if (interceptor.launched) launched += 1
    if (interceptor.launched && interceptor.active) inFlight += 1
  }
  const total = prepared.meta.config.interceptor.count
  return { launched, inFlight, remaining: Math.max(0, total - launched) }
}

export function threatStatesAt(prepared: PreparedSim, t: number): Map<number, ThreatState> {
  const result = new Map<number, ThreatState>()
  if (prepared.frames.length === 0) return result
  const frame = prepared.frames[indexAt(prepared.frames, t)]
  for (const threat of frame.threats.values()) result.set(threat.id, threat.state)
  return result
}
