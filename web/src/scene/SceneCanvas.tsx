import { Stars } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Suspense } from 'react'
import * as THREE from 'three'
import type { PreparedSim } from '../lib/sim'
import { useStore } from '../store/useStore'
import { CameraRig } from './CameraRig'
import { Effects } from './Effects'
import { Lighting } from './Lighting'
import { Ocean } from './Ocean'
import { RadarSweep } from './RadarSweep'
import { RangeRings } from './RangeRings'
import { Ship } from './Ship'
import { SimulationScene } from './SimulationScene'
import { SkyDome } from './SkyDome'

export function SceneCanvas({ sim }: { sim: PreparedSim }) {
  const quality = useStore((state) => state.quality)
  const config = useStore((state) => state.config)
  const dpr: [number, number] =
    quality === 'high' ? [1, 2] : quality === 'medium' ? [1, 1.5] : [1, 1]
  const segments = quality === 'high' ? 160 : quality === 'medium' ? 96 : 48

  return (
    <Canvas
      dpr={dpr}
      camera={{ fov: 52, position: [0, 100, -190], near: 0.5, far: 5000 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.15
      }}
    >
      <color attach="background" args={['#03070f']} />
      <fog attach="fog" args={['#03070f', 460, 2200]} />
      <Suspense fallback={null}>
        <SkyDome />
        <Lighting />
        <Stars
          radius={950}
          depth={140}
          count={quality === 'low' ? 350 : 900}
          factor={4}
          saturation={0}
          fade
          speed={0.35}
        />
        <Ocean segments={segments} />
        <RangeRings />
        <RadarSweep period={config?.radar.sweep_period ?? 1} />
        <Ship />
        <SimulationScene sim={sim} />
        <CameraRig />
        <Effects quality={quality} />
      </Suspense>
    </Canvas>
  )
}
