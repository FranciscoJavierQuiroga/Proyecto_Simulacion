import { useFrame } from '@react-three/fiber'
import { useCallback, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { PreparedSim } from '../lib/sim'
import {
  hermite,
  indexAt,
  toWorld,
  toWorldVelocity,
  type ExplosionSpec,
} from '../lib/sim'
import { simClock } from '../lib/clock'
import { lerp } from '../lib/format'
import { stateColor } from '../lib/theme'
import { useStore } from '../store/useStore'
import { Damage } from './Damage'
import { Explosion } from './Explosions'
import { Exhaust } from './Exhaust'
import { InterceptorModel } from './InterceptorModel'
import { MissileModel } from './MissileModel'
import { interceptorScale, threatLength, threatScale } from './scale'
import { SelectionRing } from './SelectionRing'
import { Trails } from './Trails'

type Register<T> = (key: T, group: THREE.Group | null) => void

function ThreatEntity({
  id,
  kind,
  register,
}: {
  id: number
  kind: string
  register: Register<number>
}) {
  const select = useStore((state) => state.setSelectedThreat)
  return (
    <group
      visible={false}
      ref={(group) => {
        register(id, group)
      }}
      onClick={(event) => {
        event.stopPropagation()
        select(id)
      }}
      onPointerOver={(event) => {
        event.stopPropagation()
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto'
      }}
    >
      <MissileModel kind={kind} />
      <Exhaust
        active
        tail={-threatLength(kind) / 2 - 0.05}
        length={kind === 'skimmer' ? 2.2 : 3.2}
        width={kind === 'skimmer' ? 0.3 : 0.38}
        phase={id * 1.7}
      />
    </group>
  )
}

function InterceptorEntity({
  id,
  register,
}: {
  id: number
  register: Register<number>
}) {
  return (
    <group
      visible={false}
      ref={(group) => {
        register(id, group)
      }}
    >
      <InterceptorModel />
      <Exhaust
        active
        tail={-1.15}
        length={2.4}
        width={0.2}
        color="#e77b34"
        core="#fff0d4"
        phase={id * 2.1}
      />
    </group>
  )
}

export function SimulationScene({ sim }: { sim: PreparedSim }) {
  const threatRefs = useRef(new Map<number, THREE.Group>())
  const interceptorRefs = useRef(new Map<number, THREE.Group>())
  const localTime = useRef(0)
  const lastSeek = useRef(-1)
  const lastUi = useRef(0)
  const previousTime = useRef(0)
  const direction = useMemo(() => new THREE.Vector3(), [])
  const target = useMemo(() => new THREE.Vector3(), [])
  const quality = useStore((state) => state.quality)
  const triggerImpact = useStore((state) => state.triggerImpact)

  const registerThreat = useCallback<Register<number>>((id, group) => {
    if (group) threatRefs.current.set(id, group)
    else threatRefs.current.delete(id)
  }, [])
  const registerInterceptor = useCallback<Register<number>>((id, group) => {
    if (group) interceptorRefs.current.set(id, group)
    else interceptorRefs.current.delete(id)
  }, [])

  useFrame((_, delta) => {
    const store = useStore.getState()
    const seeked = store.seekToken !== lastSeek.current
    if (seeked) {
      lastSeek.current = store.seekToken
      localTime.current = store.targetTime
      previousTime.current = store.targetTime
    }
    if (store.playing) localTime.current += Math.min(delta, 0.1) * store.speed
    const duration = store.duration
    if (localTime.current >= duration) {
      localTime.current = duration
      if (store.playing) store.setPlaying(false)
    }
    simClock.current = localTime.current

    const frames = sim.frames
    if (frames.length === 0) return
    const t = localTime.current
    const index = indexAt(frames, t)
    const a = frames[index]
    const b = frames[Math.min(index + 1, frames.length - 1)]
    const span = b.t - a.t
    const fraction = span > 1e-6 ? Math.min(1, Math.max(0, (t - a.t) / span)) : 0

    if (!seeked && t > previousTime.current) {
      // Dispara la cámara de impacto con el último evento del intervalo: a 5x
      // pueden cruzarse varios en un frame y no queremos encadenar sacudidas.
      let latest: ExplosionSpec | null = null
      for (const spec of sim.explosions) {
        if (spec.t > previousTime.current + 1e-6 && spec.t <= t) {
          if (!latest || spec.t > latest.t) latest = spec
        }
      }
      if (latest && !latest.failed) {
        triggerImpact(latest.pos, latest.kind === 'hit' ? 1 : 0.55, latest.kind)
      }    }
    previousTime.current = t

    for (const [id, group] of threatRefs.current) {
      const ta = a.threats.get(id)
      const tb = b.threats.get(id)
      if (!ta && !tb) {
        group.visible = false
        continue
      }
      if (!ta && tb) {
        group.visible = false
        continue
      }
      const source = ta ?? tb!
      const pa = toWorld((ta ?? tb)!.pos)
      const pb = toWorld((tb ?? ta)!.pos)
      const va = toWorldVelocity((ta ?? tb)!.vel)
      const vb = toWorldVelocity((tb ?? ta)!.vel)
      const world =
        span > 1e-6 && ta && tb
          ? hermite(pa, pb, va, vb, span, fraction)
          : [lerp(pa[0], pb[0], fraction), lerp(pa[1], pb[1], fraction), lerp(pa[2], pb[2], fraction)]
      group.position.set(world[0], world[1], world[2])
      const terminalTime = sim.terminalTimes.get(id)
      group.visible = source.active && (terminalTime === undefined || t < terminalTime)
      group.scale.setScalar(threatScale(source.kind))

      const velocity = [
        lerp(va[0], vb[0], fraction),
        lerp(va[1], vb[1], fraction),
        lerp(va[2], vb[2], fraction),
      ]
      direction.set(velocity[0], velocity[1], velocity[2])
      if (direction.lengthSq() > 1e-6) {
        target.copy(group.position).add(direction)
        group.lookAt(target)
        if (source.kind === 'skimmer') {
          group.rotateZ(Math.sin(t * 3.1 + id) * 0.08)
        }
      }

      const color = stateColor(source.state)
      group.traverse((object) => {
        const mesh = object as THREE.Mesh
        if (!mesh.isMesh || !mesh.userData.tint) return
        const material = mesh.material as THREE.MeshStandardMaterial
        material.color.set(color)
        material.emissive.set(color)
        material.emissiveIntensity = source.active ? 0.14 : 0.04
      })
    }

    for (const [id, group] of interceptorRefs.current) {
      const ia = a.interceptors.get(id)
      const ib = b.interceptors.get(id)
      if (!ia && !ib) {
        group.visible = false
        continue
      }
      if (!ia && ib && t < b.t) {
        group.visible = false
        continue
      }
      const pa = toWorld((ia ?? ib)!.pos)
      const pb = toWorld((ib ?? ia)!.pos)
      const va = toWorldVelocity((ia ?? ib)!.vel)
      const vb = toWorldVelocity((ib ?? ia)!.vel)
      const world =
        span > 1e-6 && ia && ib
          ? hermite(pa, pb, va, vb, span, fraction)
          : [lerp(pa[0], pb[0], fraction), lerp(pa[1], pb[1], fraction), lerp(pa[2], pb[2], fraction)]
      group.position.set(world[0], world[1], world[2])
      const source = ib ?? ia!
      group.scale.setScalar(interceptorScale())
      group.visible = source.active && source.launched
      direction.set(
        lerp(va[0], vb[0], fraction),
        lerp(va[1], vb[1], fraction),
        lerp(va[2], vb[2], fraction),
      )
      if (direction.lengthSq() > 1e-9) {
        target.copy(group.position).add(direction)
        group.lookAt(target)
      }
    }

    if (performance.now() - lastUi.current > 90) {
      lastUi.current = performance.now()
      store.setTime(t)
    }
  })

  return (
    <group>
      <Trails sim={sim} clock={localTime} quality={quality} />
      {sim.threatIds.map((id) => (
        <ThreatEntity
          key={id}
          id={id}
          kind={sim.threatKinds.get(id) ?? 'ballistic'}
          register={registerThreat}
        />
      ))}
      {sim.interceptorIds.map((id) => (
        <InterceptorEntity key={id} id={id} register={registerInterceptor} />
      ))}
      <Damage damage={sim.damage} clock={localTime} />
      {sim.explosions.map((spec: ExplosionSpec) => (
        <Explosion key={spec.key} spec={spec} clock={localTime} quality={quality} />
      ))}
      <SelectionRing sim={sim} clock={localTime} />
    </group>
  )
}
