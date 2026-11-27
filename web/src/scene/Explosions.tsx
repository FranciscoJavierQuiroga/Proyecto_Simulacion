import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { MutableRefObject } from 'react'
import type { ExplosionSpec } from '../lib/sim'
import { glowTexture, seeded } from './textures'

const SPARKS = 30
const DEBRIS = 8
const GRAVITY = -22

function easeOut(value: number): number {
  return 1 - Math.pow(1 - value, 3)
}

export function Explosion({
  spec,
  clock,
  quality,
}: {
  spec: ExplosionSpec
  clock: MutableRefObject<number>
  quality: string
}) {
  const group = useRef<THREE.Group>(null)
  const fireball = useRef<THREE.Mesh>(null)
  const core = useRef<THREE.Mesh>(null)
  const smoke = useRef<THREE.Mesh>(null)
  const ring = useRef<THREE.Mesh>(null)
  const water = useRef<THREE.Mesh>(null)
  const waterRing = useRef<THREE.Mesh>(null)
  const light = useRef<THREE.PointLight>(null)
  const sparks = useRef<THREE.Points>(null)
  const debris = useRef<THREE.InstancedMesh>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])

  const data = useMemo(() => {
    const rand = seeded(Math.round(spec.t * 977) + spec.threatId * 7919 + 17)
    const sparkVel = new Float32Array(SPARKS * 3)
    for (let index = 0; index < SPARKS; index += 1) {
      const theta = rand() * Math.PI * 2
      const phi = Math.acos(2 * rand() - 1)
      const speed = (7 + rand() * 18) * (spec.kind === 'hit' ? 1.5 : 1)
      sparkVel[index * 3] = Math.sin(phi) * Math.cos(theta) * speed
      sparkVel[index * 3 + 1] = Math.cos(phi) * speed
      sparkVel[index * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed
    }
    const debrisVel = new Float32Array(DEBRIS * 3)
    const debrisSpin = new Float32Array(DEBRIS * 3)
    for (let index = 0; index < DEBRIS; index += 1) {
      const theta = rand() * Math.PI * 2
      const speed = 5 + rand() * 14
      debrisVel[index * 3] = Math.cos(theta) * speed
      debrisVel[index * 3 + 1] = 3 + rand() * 16
      debrisVel[index * 3 + 2] = Math.sin(theta) * speed
      debrisSpin[index * 3] = rand() * 8
      debrisSpin[index * 3 + 1] = rand() * 8
      debrisSpin[index * 3 + 2] = rand() * 8
    }
    const sparkPositions = new Float32Array(SPARKS * 3)
    return { rand, sparkVel, debrisVel, debrisSpin, sparkPositions }
  }, [spec])

  useFrame((state) => {
    if (!group.current) return
    const age = clock.current - spec.t
    const alive = age >= 0 && age <= 4.6
    group.current.visible = alive
    if (!alive) return

    const burst = spec.scale
    const fireScale = burst * (0.32 + 1.05 * easeOut(Math.min(1, age / 0.45)))
    if (fireball.current) {
      fireball.current.visible = age < 1.05
      fireball.current.scale.setScalar(fireScale)
      const material = fireball.current.material as THREE.MeshBasicMaterial
      material.opacity = Math.max(0, 0.95 * (1 - age / 1.05))
    }
    if (core.current) {
      core.current.visible = age < 0.55
      core.current.scale.setScalar(burst * (0.18 + 0.5 * easeOut(Math.min(1, age / 0.2))))
      const material = core.current.material as THREE.MeshBasicMaterial
      material.opacity = Math.max(0, 1 - age / 0.55)
    }
    if (smoke.current) {
      const grow = Math.min(1, age / 2.4)
      smoke.current.scale.setScalar(burst * (0.45 + 1.9 * easeOut(grow)))
      smoke.current.position.set(0, age * 0.75, 0)
      const material = smoke.current.material as THREE.MeshBasicMaterial
      material.opacity = Math.max(0, 0.42 * (1 - age / 4.2))
    }
    if (ring.current) {
      ring.current.visible = age < 1.0
      ring.current.scale.setScalar(burst * (0.55 + 3.6 * easeOut(Math.min(1, age / 0.7))))
      ring.current.quaternion.copy(state.camera.quaternion)
      const material = ring.current.material as THREE.MeshBasicMaterial
      material.opacity = Math.max(0, 0.65 * (1 - age / 0.9))
    }
    if (light.current) {
      light.current.intensity =
        (spec.kind === 'hit' ? 900 : 420) * Math.exp(-age * 5.2)
    }

    const points = sparks.current
    if (points) {
      const attribute = points.geometry.getAttribute('position') as THREE.BufferAttribute
      const array = attribute.array as Float32Array
      for (let index = 0; index < SPARKS; index += 1) {
        const vx = data.sparkVel[index * 3]
        const vy = data.sparkVel[index * 3 + 1]
        const vz = data.sparkVel[index * 3 + 2]
        array[index * 3] = vx * age
        array[index * 3 + 1] = vy * age + 0.5 * GRAVITY * age * age
        array[index * 3 + 2] = vz * age
      }
      attribute.needsUpdate = true
      const material = points.material as THREE.PointsMaterial
      material.opacity = Math.max(0, 1 - age / 1.6)
      points.visible = age < 1.7
    }

    const debrisMesh = debris.current
    if (debrisMesh) {
      for (let index = 0; index < DEBRIS; index += 1) {
        const vx = data.debrisVel[index * 3]
        const vy = data.debrisVel[index * 3 + 1]
        const vz = data.debrisVel[index * 3 + 2]
        dummy.position.set(
          vx * age,
          vy * age + 0.5 * GRAVITY * age * age,
          vz * age,
        )
        dummy.rotation.set(
          data.debrisSpin[index * 3] * age,
          data.debrisSpin[index * 3 + 1] * age,
          data.debrisSpin[index * 3 + 2] * age,
        )
        const shrink = Math.max(0.15, 1 - age / 3)
        dummy.scale.setScalar(0.5 * shrink)
        dummy.updateMatrix()
        debrisMesh.setMatrixAt(index, dummy.matrix)
      }
      debrisMesh.instanceMatrix.needsUpdate = true
      const material = debrisMesh.material as THREE.MeshStandardMaterial
      material.opacity = Math.max(0, 1 - age / 2.8)
      debrisMesh.visible = age < 3
    }

    if (spec.water && water.current) {
      const rise = Math.sin(Math.PI * Math.min(1, age / 1.9))
      water.current.visible = age < 1.95
      water.current.scale.set(1, Math.max(0.01, rise), 1)
      water.current.position.y = (rise * burst * 3.4) / 2
      const material = water.current.material as THREE.MeshBasicMaterial
      material.opacity = Math.max(0, 0.7 * (1 - age / 1.9))
    }
    if (spec.water && waterRing.current) {
      waterRing.current.visible = age < 2.4
      waterRing.current.scale.setScalar(1 + age * 3.2)
      const material = waterRing.current.material as THREE.MeshBasicMaterial
      material.opacity = Math.max(0, 0.5 * (1 - age / 2.4))
    }
  })

  const low = quality === 'low'
  return (
    <group ref={group} position={spec.pos} visible={false}>
      <mesh ref={fireball}>
        <sphereGeometry args={[1, 18, 16]} />
        <meshBasicMaterial
          color={spec.kind === 'hit' ? '#ff8a3d' : '#ffd08a'}
          transparent
          opacity={0.95}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={core}>
        <sphereGeometry args={[1, 14, 12]} />
        <meshBasicMaterial
          color="#fff7ed"
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={smoke}>
        <sphereGeometry args={[1, 14, 12]} />
        <meshBasicMaterial
          color={spec.kind === 'hit' ? '#2a1c18' : '#2b3038'}
          transparent
          opacity={0.4}
          depthWrite={false}
        />
      </mesh>
      {!low && (
        <mesh ref={ring}>
          <ringGeometry args={[0.72, 1, 48]} />
          <meshBasicMaterial
            color="#ffd6a5"
            transparent
            opacity={0.6}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}
      {!low && (
        <points ref={sparks}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              args={[data.sparkPositions, 3]}
            />
          </bufferGeometry>
          <pointsMaterial
            map={glowTexture()}
            color="#ffcf8a"
            size={1.25}
            sizeAttenuation
            transparent
            opacity={1}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </points>
      )}
      {!low && (
        <instancedMesh ref={debris} args={[undefined, undefined, DEBRIS]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial
            color="#4b5563"
            emissive="#f97316"
            emissiveIntensity={0.55}
            transparent
            opacity={1}
          />
        </instancedMesh>
      )}
      {spec.water && (
        <group position={[0, -spec.pos[1] + 0.3, 0]}>
          <mesh ref={water} position={[0, 0, 0]}>
            <cylinderGeometry args={[spec.scale * 0.28, spec.scale * 0.42, spec.scale * 3.4, 18, 1, true]} />
            <meshBasicMaterial
              color="#d7f4ff"
              transparent
              opacity={0.6}
              side={THREE.DoubleSide}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          <mesh ref={waterRing} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
            <ringGeometry args={[0.9, 1.25, 40]} />
            <meshBasicMaterial
              color="#bae6fd"
              transparent
              opacity={0.45}
              side={THREE.DoubleSide}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        </group>
      )}
      <pointLight
        ref={light}
        color={spec.kind === 'hit' ? '#ff9a4d' : '#ffe0b0'}
        intensity={0}
        distance={220}
        decay={2}
      />
    </group>
  )
}
