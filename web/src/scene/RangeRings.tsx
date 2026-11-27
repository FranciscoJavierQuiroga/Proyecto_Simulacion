import { Line } from '@react-three/drei'
import { useMemo } from 'react'

const RADII = [30, 60, 120, 240]

function circle(radius: number, y = 0.14): [number, number, number][] {
  const segments = 160
  const points: [number, number, number][] = []
  for (let index = 0; index <= segments; index += 1) {
    const angle = (index / segments) * Math.PI * 2
    points.push([Math.cos(angle) * radius, y, Math.sin(angle) * radius])
  }
  return points
}

export function RangeRings() {
  const rings = useMemo(() => RADII.map((radius) => circle(radius)), [])
  return (
    <group>
      {rings.map((points, index) => (
        <Line
          key={RADII[index]}
          points={points}
          color={index === 0 ? '#155e75' : '#0e4b5c'}
          lineWidth={1}
          transparent
          opacity={index === 0 ? 0.6 : 0.45}
        />
      ))}
      <Line
        points={[
          [320, 0.16, 0],
          [-320, 0.16, 0],
        ]}
        color="#0e4b5c"
        lineWidth={1}
        transparent
        opacity={0.3}
      />
      <Line
        points={[
          [0, 0.16, -260],
          [0, 0.16, 260],
        ]}
        color="#0e4b5c"
        lineWidth={1}
        transparent
        opacity={0.3}
      />
    </group>
  )
}
