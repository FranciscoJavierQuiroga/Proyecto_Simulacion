import { useMemo } from 'react'

const BODY = { metalness: 0.42, roughness: 0.48 }

function Fin({
  position,
  rotation,
  size,
}: {
  position: [number, number, number]
  rotation?: [number, number, number]
  size: [number, number, number]
}) {
  return (
    <mesh position={position} rotation={rotation}>
      <boxGeometry args={size} />
      <meshStandardMaterial color="#66716d" {...BODY} />
    </mesh>
  )
}

export function MissileModel({ kind }: { kind: string }) {
  const skimmer = kind === 'skimmer'
  const length = skimmer ? 2.4 : 3.1
  const radius = skimmer ? 0.26 : 0.32
  const fins = useMemo(() => [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2], [])

  return (
    <group>
      {/* cuerpo */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[radius * 0.94, radius, length, 16]} />
        <meshStandardMaterial
          color={skimmer ? '#65716d' : '#7b858b'}
          {...BODY}
        />
      </mesh>

      {/* ojiva */}
      <mesh
        position={[0, 0, length / 2 + (skimmer ? 0.42 : 0.62)]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <coneGeometry args={[radius, skimmer ? 0.9 : 1.25, 14]} />
        <meshStandardMaterial
          color="#aeb8bd"
          metalness={0.48}
          roughness={0.42}
        />
      </mesh>

      <mesh position={[0, 0, 0.28]} userData={{ tint: true }}>
        <torusGeometry args={[radius * 1.01, 0.035, 6, 16]} />
        <meshStandardMaterial color="#a66e36" metalness={0.35} roughness={0.58} />
      </mesh>

      {/* aletas de cola */}
      {fins.map((angle, index) => (
        <Fin
          key={`tail-${index}`}
          position={[
            Math.cos(angle) * (radius + (skimmer ? 0.34 : 0.26)),
            0,
            -length / 2 + 0.28,
          ]}
          rotation={[0, 0, angle]}
          size={[skimmer ? 0.7 : 0.52, 0.05, 0.72]}
        />
      ))}

      {/* alas / canards */}
      {skimmer
        ? [0, Math.PI].map((angle, index) => (
            <Fin
              key={`wing-${index}`}
              position={[Math.cos(angle) * (radius + 0.42), 0, 0.1]}
              rotation={[0, 0, angle]}
              size={[0.95, 0.05, 0.55]}
            />
          ))
        : fins.slice(0, 2).map((angle, index) => (
            <Fin
              key={`canard-${index}`}
              position={[
                Math.cos(angle) * (radius + 0.18),
                0,
                length / 2 - 0.55,
              ]}
              rotation={[0, 0, angle]}
              size={[0.32, 0.04, 0.42]}
            />
          ))}

      {/* boquilla */}
      <mesh position={[0, 0, -length / 2 - 0.12]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[radius * 0.72, radius * 0.95, 0.28, 12]} />
        <meshStandardMaterial color="#3f3f46" metalness={0.85} roughness={0.35} />
      </mesh>

      {/* toma de aire / detalle */}
      <mesh position={[0, radius * 0.92, 0.25]} rotation={[Math.PI / 2, 0, 0]}>
        <boxGeometry args={[0.12, 0.045, 0.62]} />
        <meshStandardMaterial color="#39434a" metalness={0.55} roughness={0.62} />
      </mesh>
    </group>
  )
}
