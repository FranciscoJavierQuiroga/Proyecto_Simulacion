import { Stars } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Suspense } from 'react'
import * as THREE from 'three'
import { SIM_SX, type PreparedSim } from '../lib/sim'
import { useStore } from '../store/useStore'
import { CameraRig } from './CameraRig'
import { Effects } from './Effects'
import { Lighting } from './Lighting'
import { Ocean } from './Ocean'
import { Ship } from './Ship'
import { SimulationScene } from './SimulationScene'
import { SkyDome } from './SkyDome'

export function SceneCanvas({ sim }: { sim: PreparedSim }) {
  const quality = useStore((state) => state.quality)
  const config = useStore((state) => state.config)
  const playing = useStore((state) => state.playing)
  const dpr: [number, number] =
    quality === 'high' ? [1, 2] : quality === 'medium' ? [1, 1.5] : [1, 1]
  const segments = quality === 'high' ? 220 : quality === 'medium' ? 140 : 64
  const maxRange = config?.radar.max_range ?? 40000

  return (
    <Canvas
      dpr={dpr}
      camera={{ fov: 50, position: [40, 34, -76], near: 0.5, far: 6000 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.05
      }}
    >
      <color attach="background" args={['#03070f']} />
      <fog attach="fog" args={['#03070f', 620, 2600]} />
      <Suspense fallback={null}>
        <SkyDome />
        <Lighting />
        <Stars
          radius={950}
          depth={140}
          count={quality === 'low' ? 350 : 1100}
          factor={4}
          saturation={0}
          fade
          speed={0.25}
        />
        <Ocean
          segments={segments}
          seaState={sim.meta.environment.sea_state}
          windSpeed={sim.meta.environment.wind_speed}
          radarRadius={maxRange * SIM_SX}
          sweepPeriod={config?.radar.sweep_period ?? 1}
          playing={playing}
        />
        <Ship />
        <SimulationScene sim={sim} />
        <CameraRig />
        <Effects quality={quality} />
      </Suspense>
    </Canvas>
  )
}
