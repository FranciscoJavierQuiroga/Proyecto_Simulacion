import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { simClock } from '../lib/clock'
import { threatAt, toWorld, toWorldVelocity } from '../lib/sim'
import { useStore, type CameraPreset } from '../store/useStore'

const PRESETS: Record<Exclude<CameraPreset, 'follow'>, { pos: [number, number, number]; target: [number, number, number] }> = {
  cinematic: { pos: [40, 34, -76], target: [0, 5, 6] },
  top: { pos: [0, 330, 2], target: [0, 0, 0] },
  chase: { pos: [28, 20, -52], target: [0, 2, 16] },
}

interface Transition {
  active: boolean
  start: number
  duration: number
  fromPos: THREE.Vector3
  fromTarget: THREE.Vector3
  toPos: THREE.Vector3
  toTarget: THREE.Vector3
}

interface ImpactState {
  active: boolean
  start: number
  magnitude: number
  pos: THREE.Vector3
  camPos: THREE.Vector3
}

function presetVectors(preset: CameraPreset) {
  if (preset === 'follow') return PRESETS.cinematic
  return PRESETS[preset]
}

export function CameraRig() {
  const controls = useRef<OrbitControlsImpl>(null)
  const camera = useThree((state) => state.camera)
  const preset = useStore((state) => state.cameraPreset)
  const impact = useStore((state) => state.impact)
  const transition = useRef<Transition>({
    active: false,
    start: -1,
    duration: 1,
    fromPos: new THREE.Vector3(),
    fromTarget: new THREE.Vector3(),
    toPos: new THREE.Vector3(),
    toTarget: new THREE.Vector3(),
  })
  const impactState = useRef<ImpactState>({
    active: false,
    start: -1,
    magnitude: 0,
    pos: new THREE.Vector3(),
    camPos: new THREE.Vector3(),
  })
  const desired = useRef(new THREE.Vector3())
  const target = useRef(new THREE.Vector3())
  const look = useRef(new THREE.Vector3())

  useEffect(() => {
    const instance = controls.current
    if (!instance) return
    const config = presetVectors(preset)
    transition.current = {
      active: true,
      start: -1,
      duration: 1.05,
      fromPos: camera.position.clone(),
      fromTarget: instance.target.clone(),
      toPos: new THREE.Vector3(...config.pos),
      toTarget: new THREE.Vector3(...config.target),
    }
    instance.enabled = false
  }, [preset, camera])

  useEffect(() => {
    if (!impact) return
    const state = useStore.getState()
    if (!state.impactCam) return
    const instance = controls.current
    if (!instance) return
    const explosion = new THREE.Vector3(...impact.pos)
    const direction = camera.position.clone().sub(explosion)
    if (direction.lengthSq() < 0.01) direction.set(0.4, 0.6, -1)
    direction.normalize()
    const camPos = explosion
      .clone()
      .addScaledVector(direction, impact.kind === 'hit' ? 46 : 38)
      .add(new THREE.Vector3(0, impact.kind === 'hit' ? 18 : 14, 0))
    impactState.current = {
      active: true,
      start: -1,
      magnitude: impact.magnitude,
      pos: explosion,
      camPos,
    }
    transition.current.active = false
    instance.enabled = false
  }, [impact, camera])

  useFrame((state, delta) => {
    const instance = controls.current
    if (!instance) return
    const clock = state.clock.elapsedTime
    const store = useStore.getState()

    const activeImpact = impactState.current
    if (activeImpact.active && !store.impactCam) activeImpact.active = false

    if (activeImpact.active) {
      if (activeImpact.start < 0) activeImpact.start = clock
      const elapsed = clock - activeImpact.start
      if (elapsed < 2.0) {
        const blend = 1 - Math.exp(-7 * Math.min(delta, 0.05))
        camera.position.lerp(activeImpact.camPos, blend)
        instance.target.lerp(activeImpact.pos, blend)
        const decay = Math.max(0, 1 - elapsed / 1.55)
        const amplitude = activeImpact.magnitude * 3.1 * decay * decay
        camera.position.x += (Math.random() - 0.5) * amplitude
        camera.position.y += (Math.random() - 0.5) * amplitude
        camera.position.z += (Math.random() - 0.5) * amplitude
        camera.lookAt(instance.target)
        return
      }
      activeImpact.active = false
      const config = presetVectors(store.cameraPreset)
      transition.current = {
        active: true,
        start: -1,
        duration: 1.15,
        fromPos: camera.position.clone(),
        fromTarget: instance.target.clone(),
        toPos: new THREE.Vector3(...config.pos),
        toTarget: new THREE.Vector3(...config.target),
      }
      instance.enabled = false
    }

    if (store.cameraPreset === 'follow' && store.selectedThreatId !== null && store.prepared) {
      const threat = threatAt(store.prepared, simClock.current, store.selectedThreatId)
      if (threat) {
        const position = toWorld(threat.pos)
        const velocity = toWorldVelocity(threat.vel)
        target.current.set(position[0], position[1], position[2])
        const speed = Math.hypot(velocity[0], velocity[1], velocity[2])
        desired.current.copy(target.current)
        look.current.copy(target.current)
        if (speed > 1e-3) {
          const ux = velocity[0] / speed
          const uy = velocity[1] / speed
          const uz = velocity[2] / speed
          desired.current.x -= ux * 17
          desired.current.y -= uy * 17
          desired.current.z -= uz * 17
          look.current.x += ux * 12
          look.current.y += uy * 12
          look.current.z += uz * 12
        }
        desired.current.y = Math.max(3.5, desired.current.y + 7)
        const blend = 1 - Math.exp(-3.2 * Math.min(delta, 0.05))
        camera.position.lerp(desired.current, blend)
        instance.target.lerp(look.current, blend)
        instance.enabled = false
        camera.lookAt(instance.target)
        return
      }
    }

    const move = transition.current
    if (move.active) {
      if (move.start < 0) move.start = clock
      const progress = Math.min(1, (clock - move.start) / move.duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      camera.position.lerpVectors(move.fromPos, move.toPos, eased)
      instance.target.lerpVectors(move.fromTarget, move.toTarget, eased)
      if (progress >= 1) {
        move.active = false
        instance.enabled = true
        instance.autoRotate = store.cameraPreset === 'cinematic'
        instance.update()
      }
      return
    }

    instance.enabled = true
    instance.autoRotate = store.cameraPreset === 'cinematic' && store.playing
    instance.autoRotateSpeed = 0.3
  })

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enablePan={false}
      minDistance={18}
      maxDistance={1300}
      maxPolarAngle={Math.PI * 0.49}
      target={[0, 5, 6]}
    />
  )
}
