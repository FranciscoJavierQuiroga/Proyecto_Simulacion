import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import type { Group, Mesh, MeshBasicMaterial, PointLight } from 'three'

export function Exhaust({
  active,
  tail,
  length = 2.6,
  width = 0.34,
  color = '#e77b34',
  core = '#fff0d4',
  phase = 0,
  light = true,
}: {
  active: boolean
  tail: number
  length?: number
  width?: number
  color?: string
  core?: string
  phase?: number
  light?: boolean
}) {
  const group = useRef<Group>(null)
  const outer = useRef<Mesh>(null)
  const inner = useRef<Mesh>(null)
  const glow = useRef<PointLight>(null)

  useFrame((state) => {
    if (!group.current) return
    group.current.visible = active
    if (!active) return
    const time = state.clock.elapsedTime * 26 + phase
    const flicker = 0.82 + Math.sin(time) * 0.1 + Math.sin(time * 2.7) * 0.08
    if (outer.current) {
      outer.current.scale.set(flicker, flicker, 0.9 + Math.sin(time * 1.9) * 0.18)
      const material = outer.current.material as MeshBasicMaterial
      material.opacity = 0.55 + Math.sin(time * 3.3) * 0.12
    }
    if (inner.current) {
      inner.current.scale.set(0.9 + Math.sin(time * 2.2) * 0.08, 0.9, 0.85 + Math.sin(time * 3.1) * 0.15)
    }
    if (glow.current) {
      glow.current.intensity = 18 + Math.sin(time * 2.4) * 5
    }
  })

  return (
    <group ref={group} position={[0, 0, tail]} visible={active}>
      <mesh ref={outer} position={[0, 0, -length / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <coneGeometry args={[width, length, 14, 1, true]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.65}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={inner} position={[0, 0, -length * 0.32]} rotation={[-Math.PI / 2, 0, 0]}>
        <coneGeometry args={[width * 0.55, length * 0.62, 12, 1, true]} />
        <meshBasicMaterial
          color={core}
          transparent
          opacity={0.9}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
      {light && (
        <pointLight
          ref={glow}
          color={color}
          intensity={5}
          distance={34}
          position={[0, 0, -length * 0.5]}
        />
      )}
    </group>
  )
}
