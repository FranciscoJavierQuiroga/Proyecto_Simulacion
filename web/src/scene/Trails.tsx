import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import type { MutableRefObject } from 'react'
import { SEA_LEVEL, trailReveal, type PreparedSim, type PreparedTrail } from '../lib/sim'
import { stateColor } from '../lib/theme'
import { smokeTexture } from './textures'

const THREAT_WINDOW = 90
const INTERCEPTOR_WINDOW = 70
const PUFF_WINDOW = 26

function buildPositions(trail: PreparedTrail): Float32Array {
  const array = new Float32Array(trail.points.length * 3)
  trail.points.forEach((point, index) => {
    array[index * 3] = point[0]
    array[index * 3 + 1] = point[1]
    array[index * 3 + 2] = point[2]
  })
  return array
}

function ThreatTrail({
  trail,
  clock,
  kind,
  wind,
}: {
  trail: PreparedTrail
  clock: MutableRefObject<number>
  kind: string
  wind: [number, number]
}) {
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(buildPositions(trail), 3))
    geo.setDrawRange(0, 0)
    return geo
  }, [trail])

  const smokeGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    const source = buildPositions(trail)
    const points = new Float32Array(Math.ceil(trail.points.length / 2) * 3)
    for (let index = 0; index < trail.points.length; index += 2) {
      const offset = Math.floor(index / 2) * 3
      points[offset] = source[index * 3]
      points[offset + 1] = source[index * 3 + 1]
      points[offset + 2] = source[index * 3 + 2]
    }
    geo.setAttribute('position', new THREE.BufferAttribute(points, 3))
    geo.setDrawRange(0, 0)
    return geo
  }, [trail])

  const foamGeometry = useMemo(() => {
    const positions = new Float32Array(trail.points.length * 3)
    trail.points.forEach((point, index) => {
      positions[index * 3] = point[0]
      positions[index * 3 + 1] = SEA_LEVEL + 0.08
      positions[index * 3 + 2] = point[2]
    })
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setDrawRange(0, 0)
    return geo
  }, [trail])

  const material = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [],
  )
  const smokeMaterial = useMemo(
    () =>
      new THREE.PointsMaterial({
        map: smokeTexture(),
        color: 0x93a7b5,
        size: 3.4,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  )
  const foamMaterial = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: 0xcaf4f5,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [],
  )
  const line = useMemo(() => new THREE.Line(geometry, material), [geometry, material])
  const foam = useMemo(
    () => new THREE.Line(foamGeometry, foamMaterial),
    [foamGeometry, foamMaterial],
  )
  const puffs = useMemo(
    () => new THREE.Points(smokeGeometry, smokeMaterial),
    [smokeGeometry, smokeMaterial],
  )

  useFrame(() => {
    const count = trailReveal(trail, clock.current)
    const start = Math.max(0, count - THREAT_WINDOW)
    const visible = count < 2 ? 0 : count - start
    geometry.setDrawRange(start, visible)
    const puffCount = Math.ceil(count / 2)
    const puffStart = Math.max(0, puffCount - PUFF_WINDOW)
    const smokePositions = smokeGeometry.getAttribute('position') as THREE.BufferAttribute
    const smokeArray = smokePositions.array as Float32Array
    for (let index = 0; index < puffCount; index += 1) {
      const trailIndex = index * 2
      const point = trail.points[trailIndex]
      const age = Math.max(0, clock.current - trail.times[trailIndex])
      smokeArray[index * 3] = point[0] + wind[0] * age
      smokeArray[index * 3 + 1] = point[1]
      smokeArray[index * 3 + 2] = point[2] + wind[1] * age
    }
    smokePositions.needsUpdate = true
    smokeGeometry.setDrawRange(puffStart, Math.max(0, puffCount - puffStart))
    if (kind === 'skimmer') foamGeometry.setDrawRange(start, visible)
    const lastTime = trail.times[Math.max(0, count - 1)] ?? 0
    const age = Math.max(0, clock.current - lastTime)
    const fade = Math.max(0, 1 - Math.max(0, age - 4) / 4)
    material.opacity = 0.72 * fade
    smokeMaterial.opacity = 0.24 * fade
    foamMaterial.opacity = 0.5 * fade
    line.visible = fade > 0.02
    puffs.visible = fade > 0.02
    foam.visible = fade > 0.02
    const state = trail.states?.[Math.max(0, count - 1)]
    if (state) material.color.set(stateColor(state))
  })

  return (
    <group>
      <primitive object={line} />
      <primitive object={puffs} />
      {kind === 'skimmer' && <primitive object={foam} />}
    </group>
  )
}

function InterceptorTrail({
  trail,
  clock,
}: {
  trail: PreparedTrail
  clock: MutableRefObject<number>
}) {
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(buildPositions(trail), 3))
    geo.setDrawRange(0, 0)
    return geo
  }, [trail])
  const material = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: 0xa5f3fc,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [],
  )
  const line = useMemo(() => new THREE.Line(geometry, material), [geometry, material])

  useFrame(() => {
    const count = trailReveal(trail, clock.current)
    const start = Math.max(0, count - INTERCEPTOR_WINDOW)
    const visible = count < 2 ? 0 : count - start
    geometry.setDrawRange(start, visible)
    const lastTime = trail.times[Math.max(0, count - 1)] ?? 0
    const age = Math.max(0, clock.current - lastTime)
    const fade = Math.max(0, 1 - Math.max(0, age - 3) / 3)
    material.opacity = 0.6 * fade
    line.visible = fade > 0.02
  })

  return <primitive object={line} />
}

export function Trails({
  sim,
  clock,
  quality,
}: {
  sim: PreparedSim
  clock: MutableRefObject<number>
  quality: string
}) {
  const environment = sim.meta.environment
  const windAngle = (environment.wind_direction_deg * Math.PI) / 180
  const wind: [number, number] = [
    Math.cos(windAngle) * environment.wind_speed * 0.006,
    Math.sin(windAngle) * environment.wind_speed * 0.006,
  ]
  return (
    <group>
      {quality !== 'low' &&
        sim.threatIds.map((id) => {
          const trail = sim.threatTrails.get(id)
          if (!trail) return null
          return (
            <ThreatTrail
              key={`trail-${id}`}
              trail={trail}
              clock={clock}
              kind={sim.threatKinds.get(id) ?? 'ballistic'}
              wind={wind}
            />
          )
        })}
      {sim.interceptorIds.map((id) => {
        const trail = sim.interceptorTrails.get(id)
        if (!trail) return null
        return <InterceptorTrail key={`interceptor-trail-${id}`} trail={trail} clock={clock} />
      })}
    </group>
  )
}
