import { useFrame } from '@react-three/fiber'
import { useCallback, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { ExplosionSpec, PreparedSim } from '../lib/sim'
import { indexAt, toWorld, toWorldVelocity } from '../lib/sim'
import { lerp } from '../lib/format'
import { stateColor } from '../lib/theme'
import { useStore } from '../store/useStore'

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
  return (
    <group
      visible={false}
      ref={(group) => {
        register(id, group)
      }}
    >
      <mesh rotation={[Math.PI / 2, 0, 0]} userData={{ tint: true }}>
        <cylinderGeometry args={[0.16, 0.23, 2.2, 8]} />
        <meshStandardMaterial
          color="#94a3b8"
          emissive="#94a3b8"
          emissiveIntensity={0.25}
          metalness={0.55}
          roughness={0.35}
        />
      </mesh>
      <mesh
        position={[0, 0, 1.35]}
        rotation={[Math.PI / 2, 0, 0]}
        userData={{ tint: true }}
      >
        <coneGeometry args={[0.19, 0.85, 8]} />
        <meshStandardMaterial
          color="#94a3b8"
          emissive="#94a3b8"
          emissiveIntensity={0.25}
          metalness={0.55}
          roughness={0.35}
        />
      </mesh>
      <mesh position={[0, 0, -1.22]}>
        <sphereGeometry args={[0.24, 10, 10]} />
        <meshBasicMaterial color="#fb923c" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, -2.55]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.22, 2.7, 8]} />
        <meshBasicMaterial
          color={kind === 'skimmer' ? '#fb923c' : '#fbbf24'}
          transparent
          opacity={0.22}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}

function ThreatBeam({ id, register }: { id: number; register: Register<number> }) {
  return (
    <group
      visible={false}
      ref={(group) => {
        register(id, group)
      }}
    >
      <mesh position={[0, 0.5, 0]} userData={{ tint: true }}>
        <cylinderGeometry args={[0.03, 0.1, 1, 6]} />
        <meshBasicMaterial
          color="#94a3b8"
          transparent
          opacity={0.24}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]} userData={{ tint: true }}>
        <ringGeometry args={[1.1, 1.5, 28]} />
        <meshBasicMaterial
          color="#94a3b8"
          transparent
          opacity={0.38}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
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
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.075, 0.095, 1.15, 6]} />
        <meshStandardMaterial
          color="#22d3ee"
          emissive="#22d3ee"
          emissiveIntensity={1.6}
          metalness={0.4}
          roughness={0.28}
        />
      </mesh>
      <mesh position={[0, 0, 0.62]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.085, 0.35, 6]} />
        <meshStandardMaterial
          color="#cffafe"
          emissive="#67e8f9"
          emissiveIntensity={2.2}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0, -1.25]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.14, 1.9, 6]} />
        <meshBasicMaterial
          color="#67e8f9"
          transparent
          opacity={0.3}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}

function ExplosionEntity({
  spec,
  register,
}: {
  spec: ExplosionSpec
  register: Register<string>
}) {
  const color = spec.kind === 'hit' ? '#fb7185' : '#5eead4'
  return (
    <group
      visible={false}
      ref={(group) => {
        register(spec.key, group)
      }}
    >
      <mesh>
        <sphereGeometry args={[1, 16, 16]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.85}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.1, 1.4, 32]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.7}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}

export function SimulationScene({ sim }: { sim: PreparedSim }) {
  const threatRefs = useRef(new Map<number, THREE.Group>())
  const interceptorRefs = useRef(new Map<number, THREE.Group>())
  const beamRefs = useRef(new Map<number, THREE.Group>())
  const explosionRefs = useRef(new Map<string, THREE.Group>())
  const localTime = useRef(0)
  const lastSeek = useRef(-1)
  const lastUi = useRef(0)
  const direction = useMemo(() => new THREE.Vector3(), [])
  const target = useMemo(() => new THREE.Vector3(), [])

  const registerThreat = useCallback<Register<number>>((id, group) => {
    if (group) threatRefs.current.set(id, group)
    else threatRefs.current.delete(id)
  }, [])
  const registerInterceptor = useCallback<Register<number>>((id, group) => {
    if (group) interceptorRefs.current.set(id, group)
    else interceptorRefs.current.delete(id)
  }, [])
  const registerBeam = useCallback<Register<number>>((id, group) => {
    if (group) beamRefs.current.set(id, group)
    else beamRefs.current.delete(id)
  }, [])
  const registerExplosion = useCallback<Register<string>>((key, group) => {
    if (group) explosionRefs.current.set(key, group)
    else explosionRefs.current.delete(key)
  }, [])

  useFrame((_, delta) => {
    const store = useStore.getState()
    if (store.seekToken !== lastSeek.current) {
      lastSeek.current = store.seekToken
      localTime.current = store.targetTime
    }
    if (store.playing) localTime.current += delta * store.speed
    const duration = store.duration
    if (localTime.current >= duration) {
      localTime.current = duration
      if (store.playing) store.setPlaying(false)
    }

    const frames = sim.frames
    if (frames.length === 0) return
    const t = localTime.current
    const index = indexAt(frames, t)
    const a = frames[index]
    const b = frames[Math.min(index + 1, frames.length - 1)]
    const span = b.t - a.t
    const fraction = span > 1e-6 ? Math.min(1, Math.max(0, (t - a.t) / span)) : 0

    for (const [id, group] of threatRefs.current) {
      const ta = a.threats.get(id)
      const tb = b.threats.get(id)
      if (!ta && !tb) {
        group.visible = false
        continue
      }
      const pa = (ta ?? tb)!.pos
      const pb = (tb ?? ta)!.pos
      const va = (ta ?? tb)!.vel
      const vb = (tb ?? ta)!.vel
      const world = toWorld([
        lerp(pa[0], pb[0], fraction),
        lerp(pa[1], pb[1], fraction),
        lerp(pa[2], pb[2], fraction),
      ])
      group.position.set(world[0], world[1], world[2])

      const source = tb ?? ta!
      group.visible = source.active
      group.scale.setScalar(source.kind === 'skimmer' ? 3.1 : 4.1)

      const velocity = toWorldVelocity([
        lerp(va[0], vb[0], fraction),
        lerp(va[1], vb[1], fraction),
        lerp(va[2], vb[2], fraction),
      ])
      direction.set(velocity[0], velocity[1], velocity[2])
      if (direction.lengthSq() > 1e-6) {
        target.copy(group.position).add(direction)
        group.lookAt(target)
      }

      const color = stateColor(source.state)
      const beam = beamRefs.current.get(id)
      if (beam) {
        const height = Math.max(world[1] - 0.2, 0.6)
        beam.visible = source.active
        beam.position.set(world[0], 0.2, world[2])
        const beamMesh = beam.children[0] as THREE.Mesh
        beamMesh.position.y = height / 2
        beamMesh.scale.set(1, height, 1)
        beam.traverse((object) => {
          const mesh = object as THREE.Mesh
          if (!mesh.isMesh || !mesh.userData.tint) return
          const material = mesh.material as THREE.MeshBasicMaterial
          material.color.set(color)
          material.opacity = mesh === beamMesh ? 0.22 : 0.38
        })
      }
      group.traverse((object) => {
        const mesh = object as THREE.Mesh
        if (!mesh.isMesh || !mesh.userData.tint) return
        const material = mesh.material as THREE.MeshStandardMaterial
        material.color.set(color)
        material.emissive.set(color)
        material.emissiveIntensity = source.active ? 0.75 : 0.2
      })
    }

    for (const [id, group] of interceptorRefs.current) {
      const ia = a.interceptors.get(id)
      const ib = b.interceptors.get(id)
      if (!ia && !ib) {
        group.visible = false
        continue
      }
      const pa = (ia ?? ib)!.pos
      const pb = (ib ?? ia)!.pos
      const world = toWorld([
        lerp(pa[0], pb[0], fraction),
        lerp(pa[1], pb[1], fraction),
        lerp(pa[2], pb[2], fraction),
      ])
      group.position.set(world[0], world[1], world[2])
      const source = ib ?? ia!
      group.scale.setScalar(3.2)
      group.visible = source.active && source.launched
      const velocity = toWorldVelocity([pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]])
      direction.set(velocity[0], velocity[1], velocity[2])
      if (direction.lengthSq() > 1e-9) {
        target.copy(group.position).add(direction)
        group.lookAt(target)
      }
    }

    for (const spec of sim.explosions) {
      const group = explosionRefs.current.get(spec.key)
      if (!group) continue
      const age = t - spec.t
      if (age < 0 || age > 1.6) {
        group.visible = false
        continue
      }
      group.visible = true
      group.position.set(spec.pos[0], spec.pos[1], spec.pos[2])
      group.scale.setScalar(1 + age * 19)
      const opacity = Math.max(0, 1 - age / 1.6)
      group.traverse((object) => {
        const mesh = object as THREE.Mesh
        if (!mesh.isMesh) return
        const material = mesh.material as THREE.MeshBasicMaterial
        material.opacity = opacity * (spec.kind === 'hit' ? 0.95 : 0.8)
      })
    }

    if (performance.now() - lastUi.current > 90) {
      lastUi.current = performance.now()
      store.setTime(t)
    }
  })

  return (
    <group>
      {sim.threatIds.map((id) => (
        <ThreatBeam key={`beam-${id}`} id={id} register={registerBeam} />
      ))}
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
      {sim.explosions.map((spec) => (
        <ExplosionEntity key={spec.key} spec={spec} register={registerExplosion} />
      ))}
    </group>
  )
}
