import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'

export function RadarSweep({
  radius = 240,
  period = 1,
  playing = true,
}: {
  radius?: number
  period?: number
  playing?: boolean
}) {
  const group = useRef<THREE.Group>(null)
  const angle = useRef(0)

  useFrame((_, delta) => {
    if (!group.current) return
    if (playing) angle.current += (delta / Math.max(0.2, period)) * Math.PI * 2
    group.current.rotation.y = angle.current
  })

  return (
    <group ref={group} position={[0, 0.19, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[radius, 96, 0, 0.5]} />
        <meshBasicMaterial
          color="#22d3ee"
          transparent
          opacity={0.035}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[radius / 2, 0, 0]}>
        <boxGeometry args={[radius, 0.02, 0.3]} />
        <meshBasicMaterial
          color="#67e8f9"
          transparent
          opacity={0.32}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}
