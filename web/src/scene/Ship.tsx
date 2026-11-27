import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'

export function Ship() {
  const dish = useRef<THREE.Group>(null)
  const beacon = useRef<THREE.Mesh>(null)

  useFrame((state, delta) => {
    if (dish.current) dish.current.rotation.y += delta * 1.15
    if (beacon.current) {
      const scale = 1 + Math.sin(state.clock.elapsedTime * 2.4) * 0.22
      beacon.current.scale.setScalar(scale)
    }
  })

  return (
    <group position={[0, 0, 0]} scale={1.9}>
      {/* casco */}
      <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.7, 1.1, 7]} />
        <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.38} />
      </mesh>
      {/* proa */}
      <mesh position={[0, 0.75, 4.8]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <coneGeometry args={[1.35, 2.6, 4]} />
        <meshStandardMaterial color="#3f4f63" metalness={0.65} roughness={0.36} />
      </mesh>
      {/* cubierta */}
      <mesh position={[0, 1.34, -0.2]}>
        <boxGeometry args={[2.45, 0.14, 6.6]} />
        <meshStandardMaterial color="#4b5f75" metalness={0.4} roughness={0.6} />
      </mesh>
      {/* superestructura */}
      <mesh position={[0, 2.05, -0.9]} castShadow>
        <boxGeometry args={[1.8, 1.5, 2.7]} />
        <meshStandardMaterial color="#51667d" metalness={0.55} roughness={0.42} />
      </mesh>
      {/* puente */}
      <mesh position={[0, 2.95, -0.3]} castShadow>
        <boxGeometry args={[1.5, 0.7, 1.4]} />
        <meshStandardMaterial color="#5b7288" metalness={0.6} roughness={0.38} />
      </mesh>
      {/* ventanas del puente */}
      <mesh position={[0, 3.0, 0.42]}>
        <boxGeometry args={[1.35, 0.22, 0.06]} />
        <meshStandardMaterial
          color="#22d3ee"
          emissive="#22d3ee"
          emissiveIntensity={2.4}
          toneMapped={false}
        />
      </mesh>
      {/* mástil */}
      <mesh position={[0, 4.05, -0.9]}>
        <cylinderGeometry args={[0.09, 0.12, 2.0, 8]} />
        <meshStandardMaterial color="#6b8298" metalness={0.8} roughness={0.3} />
      </mesh>
      {/* cúpula / radar */}
      <group ref={dish} position={[0, 5.0, -0.9]}>
        <mesh>
          <sphereGeometry args={[0.52, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial
            color="#0e7490"
            emissive="#22d3ee"
            emissiveIntensity={1.4}
            metalness={0.4}
            roughness={0.3}
          />
        </mesh>
        <mesh position={[1.0, 0.12, 0]} rotation={[0, 0, 0]}>
          <boxGeometry args={[1.9, 0.06, 0.42]} />
          <meshStandardMaterial
            color="#a5f3fc"
            emissive="#67e8f9"
            emissiveIntensity={1.8}
            toneMapped={false}
          />
        </mesh>
      </group>
      {/* baliza */}
      <mesh ref={beacon} position={[0, 5.65, -0.9]}>
        <sphereGeometry args={[0.16, 10, 10]} />
        <meshBasicMaterial color="#4ade80" toneMapped={false} />
      </mesh>
      {/* luces de cubierta */}
      {[-2.6, -1.3, 0, 1.3, 2.6].map((z) => (
        <mesh key={z} position={[0, 1.45, z]}>
          <boxGeometry args={[0.1, 0.05, 0.1]} />
          <meshBasicMaterial color="#fde68a" toneMapped={false} />
        </mesh>
      ))}
      {/* cúpula de defensa */}
      <mesh position={[0, 0.2, 0]}>
        <sphereGeometry args={[18, 26, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshBasicMaterial
          color="#22d3ee"
          wireframe
          transparent
          opacity={0.07}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      {/* halo sobre el agua */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.2, 0]}>
        <ringGeometry args={[4.4, 5.1, 80]} />
        <meshBasicMaterial
          color="#22d3ee"
          transparent
          opacity={0.32}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.19, 0]}>
        <ringGeometry args={[2.8, 3.05, 64]} />
        <meshBasicMaterial
          color="#67e8f9"
          transparent
          opacity={0.22}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <pointLight position={[0, 4, 0]} color="#22d3ee" intensity={22} distance={80} />
    </group>
  )
}
