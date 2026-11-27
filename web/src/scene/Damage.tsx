import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { MutableRefObject } from 'react'
import type { DamageSpec } from '../lib/sim'
import { seeded, smokeTexture } from './textures'

const PUFFS = 18

function DamageSpot({
  spec,
  clock,
}: {
  spec: DamageSpec
  clock: MutableRefObject<number>
}) {
  const group = useRef<THREE.Group>(null)
  const flames = useRef<THREE.Group>(null)
  const light = useRef<THREE.PointLight>(null)
  const smoke = useRef<THREE.Points>(null)

  const data = useMemo(() => {
    const rand = seeded(spec.threatId * 131 + Math.round(spec.t * 311) + 7)
    const positions = new Float32Array(PUFFS * 3)
    const drift = new Float32Array(PUFFS * 3)
    const phase = new Float32Array(PUFFS)
    for (let index = 0; index < PUFFS; index += 1) {
      positions[index * 3] = (rand() - 0.5) * 0.9
      positions[index * 3 + 1] = 0
      positions[index * 3 + 2] = (rand() - 0.5) * 0.9
      drift[index * 3] = 0.35 + rand() * 0.5
      drift[index * 3 + 1] = 0.9 + rand() * 0.8
      drift[index * 3 + 2] = 0.15 + rand() * 0.45
      phase[index] = rand() * 6.28
    }
    return { positions, drift, phase }
  }, [spec])

  useFrame((state) => {
    if (!group.current) return
    const age = clock.current - spec.t
    group.current.visible = age >= 0
    if (age < 0) return

    const flicker = 0.75 + Math.sin(state.clock.elapsedTime * 17 + data.phase[0]) * 0.18
    if (flames.current) {
      flames.current.scale.setScalar(0.85 + flicker * 0.3)
      flames.current.rotation.y = state.clock.elapsedTime * 0.7
    }
    if (light.current) {
      light.current.intensity = 14 * flicker
    }

    const points = smoke.current
    if (!points) return
    const attribute = points.geometry.getAttribute('position') as THREE.BufferAttribute
    const array = attribute.array as Float32Array
    const loop = 3.4
    for (let index = 0; index < PUFFS; index += 1) {
      const local = (age + data.phase[index] * 0.15) % loop
      const rise = local * data.drift[index * 3 + 1]
      const spread = 0.35 + local * 0.55
      array[index * 3] =
        data.positions[index * 3] * spread + local * data.drift[index * 3] * 1.4
      array[index * 3 + 1] = rise
      array[index * 3 + 2] =
        data.positions[index * 3 + 2] * spread + local * data.drift[index * 3 + 2]
    }
    attribute.needsUpdate = true
    const material = points.material as THREE.PointsMaterial
    material.opacity = 0.32
  })

  return (
    <group ref={group} position={spec.pos} visible={false}>
      <group ref={flames}>
        <mesh position={[0, 0.5, 0]}>
          <coneGeometry args={[0.42, 1.5, 10, 1, true]} />
          <meshBasicMaterial
            color="#fb923c"
            transparent
            opacity={0.75}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 0.38, 0]}>
          <coneGeometry args={[0.22, 0.95, 10, 1, true]} />
          <meshBasicMaterial
            color="#fef3c7"
            transparent
            opacity={0.9}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
            toneMapped={false}
          />
        </mesh>
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
        <circleGeometry args={[0.85, 20]} />
        <meshBasicMaterial color="#0b0d10" transparent opacity={0.75} depthWrite={false} />
      </mesh>
      <points ref={smoke}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[data.positions.slice(), 3]} />
        </bufferGeometry>
        <pointsMaterial
          map={smokeTexture()}
          color="#1f2937"
          size={1.8}
          sizeAttenuation
          transparent
          opacity={0.32}
          depthWrite={false}
        />
      </points>
      <pointLight ref={light} color="#fb923c" intensity={12} distance={45} decay={2} />
    </group>
  )
}

export function Damage({
  damage,
  clock,
}: {
  damage: DamageSpec[]
  clock: MutableRefObject<number>
}) {
  return (
    <group>
      {damage.map((spec) => (
        <DamageSpot key={spec.key} spec={spec} clock={clock} />
      ))}
    </group>
  )
}
