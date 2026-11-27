import { useMemo } from 'react'

const BODY = { metalness: 0.46, roughness: 0.44 }

export function InterceptorModel() {
  const fins = useMemo(() => [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2], [])
  const length = 2.1
  const radius = 0.18

  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[radius * 0.92, radius, length, 16]} />
        <meshStandardMaterial color="#879197" {...BODY} />
      </mesh>

      <mesh position={[0, 0, length / 2 + 0.28]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[radius, 0.62, 12]} />
        <meshStandardMaterial
          color="#c1c8c9"
          metalness={0.52}
          roughness={0.38}
        />
      </mesh>

      <mesh position={[0, 0, 0.22]}>
        <torusGeometry args={[radius * 1.01, 0.03, 6, 16]} />
        <meshStandardMaterial color="#bd803a" metalness={0.35} roughness={0.56} />
      </mesh>

      {fins.map((angle, index) => (
        <mesh
          key={index}
          position={[Math.cos(angle) * (radius + 0.17), 0, -length / 2 + 0.24]}
          rotation={[0, 0, angle]}
        >
          <boxGeometry args={[0.36, 0.035, 0.46]} />
          <meshStandardMaterial color="#657078" {...BODY} />
        </mesh>
      ))}

      {[0, Math.PI].map((angle, index) => (
        <mesh
          key={`canard-${index}`}
          position={[Math.cos(angle) * (radius + 0.12), 0, length / 2 - 0.42]}
          rotation={[0, 0, angle]}
        >
          <boxGeometry args={[0.24, 0.03, 0.3]} />
          <meshStandardMaterial color="#737d82" {...BODY} />
        </mesh>
      ))}

      <mesh position={[0, 0, -length / 2 - 0.1]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[radius * 0.7, radius, 0.22, 10]} />
        <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.3} />
      </mesh>
    </group>
  )
}
