import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import type { MutableRefObject } from 'react'
import { threatAt, toWorld, type PreparedSim } from '../lib/sim'
import { useStore } from '../store/useStore'

export function SelectionRing({
  sim,
  clock,
}: {
  sim: PreparedSim
  clock: MutableRefObject<number>
}) {
  const group = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Mesh>(null)
  const beam = useRef<THREE.Mesh>(null)
  const selected = useStore((state) => state.selectedThreatId)

  useFrame((state) => {
    if (!group.current) return
    if (selected === null) {
      group.current.visible = false
      return
    }
    const threat = threatAt(sim, clock.current, selected)
    if (!threat || !threat.active) {
      group.current.visible = false
      return
    }
    const world = toWorld(threat.pos)
    group.current.visible = true
    group.current.position.set(world[0], world[1], world[2])
    const pulse = 1 + Math.sin(state.clock.elapsedTime * 4.2) * 0.12
    if (ring.current) {
      ring.current.scale.setScalar(3.4 * pulse)
      ring.current.quaternion.copy(state.camera.quaternion)
    }
    if (beam.current) {
      const height = Math.max(0.2, world[1] - 0.2)
      beam.current.position.set(0, -world[1] + height / 2 + 0.2, 0)
      beam.current.scale.set(1, height, 1)
    }
  })

  return (
    <group ref={group} visible={false}>
      <mesh ref={ring}>
        <ringGeometry args={[0.86, 1, 40]} />
        <meshBasicMaterial
          color="#67e8f9"
          transparent
          opacity={0.7}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={beam}>
        <cylinderGeometry args={[0.05, 0.05, 1, 6]} />
        <meshBasicMaterial
          color="#22d3ee"
          transparent
          opacity={0.18}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}
