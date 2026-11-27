import { Line } from '@react-three/drei'
import { useMemo } from 'react'
import { SIM_SX } from '../lib/sim'

function circle(radius: number, y = 0.14): [number, number, number][] {
  const segments = 180
  const points: [number, number, number][] = []
  for (let index = 0; index <= segments; index += 1) {
    const angle = (index / segments) * Math.PI * 2
    points.push([Math.cos(angle) * radius, y, Math.sin(angle) * radius])
  }
  return points
}

export function RangeRings({ maxRange }: { maxRange: number }) {
  const radii = useMemo(() => {
    const outer = Math.max(60, maxRange * SIM_SX)
    return [0.25, 0.5, 0.75, 1].map((fraction) => outer * fraction)
  }, [maxRange])
  const rings = useMemo(() => radii.map((radius) => circle(radius)), [radii])
  const outer = radii[radii.length - 1]

  return (
    <group>
      {rings.map((points, index) => (
        <Line
          key={radii[index]}
          points={points}
          color={index === rings.length - 1 ? '#155e75' : '#0e4b5c'}
          lineWidth={1}
          transparent
          opacity={index === rings.length - 1 ? 0.6 : 0.38}
        />
      ))}
      <Line
        points={[
          [outer * 1.15, 0.16, 0],
          [-outer * 1.15, 0.16, 0],
        ]}
        color="#0e4b5c"
        lineWidth={1}
        transparent
        opacity={0.26}
      />
      <Line
        points={[
          [0, 0.16, -outer * 1.15],
          [0, 0.16, outer * 1.15],
        ]}
        color="#0e4b5c"
        lineWidth={1}
        transparent
        opacity={0.26}
      />
    </group>
  )
}
