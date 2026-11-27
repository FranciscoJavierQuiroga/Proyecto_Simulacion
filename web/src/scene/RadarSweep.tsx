import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'

export function RadarSweep({
  radius = 240,
  period = 1,
}: {
  radius?: number
  period?: number
}) {
  const group = useRef<THREE.Group>(null)

  useFrame((state) => {
    if (!group.current) return
    group.current.rotation.y = (state.clock.elapsedTime / Math.max(0.2, period)) * Math.PI * 2
  })

  return (
    <group ref={group} position={[0, 0.19, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[radius, 72, 0, 0.44]} />
        <meshBasicMaterial
          color="#22d3ee"
          transparent
          opacity={0.04}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[radius / 2, 0, 0]}>
        <boxGeometry args={[radius, 0.02, 0.35]} />
        <meshBasicMaterial
          color="#67e8f9"
          transparent
          opacity={0.38}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}
