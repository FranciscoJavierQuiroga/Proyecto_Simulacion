import { OrbitControls } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { useStore, type CameraPreset } from '../store/useStore'

const PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  cinematic: { pos: [0, 100, -190], target: [0, 0, 50] },
  top: { pos: [0, 430, 2], target: [0, 0, 0] },
  chase: { pos: [0, 46, -104], target: [0, 0, 34] },
}

export function CameraRig() {
  const controls = useRef<OrbitControlsImpl>(null)
  const camera = useThree((state) => state.camera)
  const preset = useStore((state) => state.cameraPreset)

  useEffect(() => {
    const instance = controls.current
    if (!instance) return
    const config = PRESETS[preset]
    camera.position.set(...config.pos)
    instance.target.set(...config.target)
    instance.update()
  }, [camera, preset])

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enablePan={false}
      minDistance={45}
      maxDistance={1300}
      maxPolarAngle={Math.PI * 0.49}
      target={[0, 0, 40]}
    />
  )
}
