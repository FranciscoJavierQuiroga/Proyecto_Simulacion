import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { MutableRefObject } from 'react'
import type { ExplosionSpec } from '../lib/sim'
import { glowTexture, seeded, smokeTexture } from './textures'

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
  const flash = useRef<THREE.Sprite>(null)
  const fireOuter = useRef<THREE.Sprite>(null)
  const fireInner = useRef<THREE.Sprite>(null)
  const core = useRef<THREE.Sprite>(null)
  const smokeA = useRef<THREE.Sprite>(null)
  const smokeB = useRef<THREE.Sprite>(null)
  const ring = useRef<THREE.Mesh>(null)
  const waterColumn = useRef<THREE.Sprite>(null)
  const waterSpray = useRef<THREE.Sprite>(null)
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
      const speed = (8 + rand() * 20) * (spec.kind === 'hit' ? 1.4 : 1)
      sparkVel[index * 3] = Math.sin(phi) * Math.cos(theta) * speed
      sparkVel[index * 3 + 1] = Math.cos(phi) * speed
      sparkVel[index * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed
    }
    const debrisVel = new Float32Array(DEBRIS * 3)
    const debrisSpin = new Float32Array(DEBRIS * 3)
    for (let index = 0; index < DEBRIS; index += 1) {
      const theta = rand() * Math.PI * 2
      const speed = 6 + rand() * 16
      debrisVel[index * 3] = Math.cos(theta) * speed
      debrisVel[index * 3 + 1] = 4 + rand() * 18
      debrisVel[index * 3 + 2] = Math.sin(theta) * speed
      debrisSpin[index * 3] = rand() * 8
      debrisSpin[index * 3 + 1] = rand() * 8
      debrisSpin[index * 3 + 2] = rand() * 8
    }
    return {
      rand,
      sparkVel,
      debrisVel,
      debrisSpin,
      sparkPositions: new Float32Array(SPARKS * 3),
      offsetA: [rand() * 2 - 1, rand() * 2 - 1],
      offsetB: [rand() * 2 - 1, rand() * 2 - 1],
    }
  }, [spec])

  useFrame((state) => {
    if (!group.current) return
    const age = clock.current - spec.t
    const alive = age >= 0 && age <= 4.8
    group.current.visible = alive
    if (!alive) return

    const burst = spec.scale * (spec.failed ? 0.55 : 1)
    const grow = easeOut(Math.min(1, age / 0.4))

    if (flash.current) {
      flash.current.visible = age < 0.16
      flash.current.scale.setScalar(burst * (2.4 + 5 * (age / 0.16)))
      const material = flash.current.material as THREE.SpriteMaterial
      material.opacity = Math.max(0, 0.9 * (1 - age / 0.16))
    }

    if (fireOuter.current) {
      fireOuter.current.visible = age < 1.2
      const size = burst * (1.1 + 1.7 * grow) + age * 0.9
      fireOuter.current.scale.set(size, size, 1)
      fireOuter.current.position.set(
        data.offsetA[0] * age * 1.5,
        age * 1.1,
        data.offsetA[1] * age * 1.5,
      )
      const material = fireOuter.current.material as THREE.SpriteMaterial
      material.opacity = Math.max(0, 0.95 * Math.pow(1 - age / 1.2, 1.4))
    }

    if (fireInner.current) {
      fireInner.current.visible = age < 0.85
      const size = burst * (0.85 + 1.5 * grow)
      fireInner.current.scale.set(size, size, 1)
      const material = fireInner.current.material as THREE.SpriteMaterial
      material.opacity = Math.max(0, 0.95 * (1 - age / 0.85))
    }

    if (core.current) {
      core.current.visible = age < 0.35
      core.current.scale.setScalar(burst * (0.35 + 0.55 * grow))
      const material = core.current.material as THREE.SpriteMaterial
      material.opacity = Math.max(0, 1 - age / 0.35)
    }

    const smokeOpacity = Math.max(0, 0.42 * (1 - age / 4.6))
    for (const [sprite, offset, drift] of [
      [smokeA, data.offsetA, 1] as const,
      [smokeB, data.offsetB, 0.7] as const,
    ]) {
      if (!sprite.current) continue
      sprite.current.visible = true
      const growSmoke = easeOut(Math.min(1, age / 2.6))
      const size = burst * (0.9 + 2.6 * growSmoke)
      sprite.current.scale.set(size, size * 0.85, 1)
      sprite.current.position.set(
        offset[0] * burst * 0.35 + age * 0.5 * drift,
        age * 1.25 + burst * 0.2,
        offset[1] * burst * 0.35 + age * 0.3 * drift,
      )
      const material = sprite.current.material as THREE.SpriteMaterial
      material.opacity = smokeOpacity * drift
    }

    if (ring.current) {
      ring.current.visible = age < 0.55
      ring.current.scale.setScalar(burst * (0.7 + 1.6 * easeOut(Math.min(1, age / 0.5))))
      ring.current.quaternion.copy(state.camera.quaternion)
      const material = ring.current.material as THREE.MeshBasicMaterial
      material.opacity = Math.max(0, 0.14 * (1 - age / 0.55))
    }

    if (light.current) {
      light.current.intensity =
        (spec.kind === 'hit' ? 380 : 220) * Math.exp(-age * 6)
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
      material.opacity = Math.max(0, 1 - age / 1.5)
      points.visible = age < 1.6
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
        dummy.scale.setScalar(0.55 * shrink)
        dummy.updateMatrix()
        debrisMesh.setMatrixAt(index, dummy.matrix)
      }
      debrisMesh.instanceMatrix.needsUpdate = true
      const material = debrisMesh.material as THREE.MeshStandardMaterial
      material.opacity = Math.max(0, 1 - age / 2.8)
      debrisMesh.visible = age < 3
    }

    if (spec.water) {
      const rise = Math.sin(Math.PI * Math.min(1, age / 1.7))
      if (waterColumn.current) {
        waterColumn.current.visible = age < 1.9
        const height = burst * (1.2 + 2.4 * rise)
        waterColumn.current.scale.set(burst * 0.7, height, 1)
        waterColumn.current.position.y = height * 0.35
        const material = waterColumn.current.material as THREE.SpriteMaterial
        material.opacity = Math.max(0, 0.42 * (1 - age / 1.9))
      }
      if (waterSpray.current) {
        waterSpray.current.visible = age < 2.2
        const size = burst * (1.2 + 1.6 * rise)
        waterSpray.current.scale.set(size, size * 0.6, 1)
        waterSpray.current.position.y = burst * 1.1
        const material = waterSpray.current.material as THREE.SpriteMaterial
        material.opacity = Math.max(0, 0.35 * (1 - age / 2.2))
      }
      if (waterRing.current) {
        waterRing.current.visible = age < 2.6
        waterRing.current.scale.setScalar(1 + age * 3.4)
        const material = waterRing.current.material as THREE.MeshBasicMaterial
        material.opacity = Math.max(0, 0.4 * (1 - age / 2.6))
      }
    }
  })

  const low = quality === 'low'
  return (
    <group ref={group} position={spec.pos} visible={false}>
      <sprite ref={flash}>
        <spriteMaterial
          map={glowTexture()}
          color="#fff4e0"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </sprite>
      <sprite ref={fireOuter}>
        <spriteMaterial
          map={glowTexture()}
          color={spec.kind === 'hit' ? '#ff6a1f' : '#ff8a35'}
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </sprite>
      <sprite ref={fireInner}>
        <spriteMaterial
          map={glowTexture()}
          color="#ffc46b"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </sprite>
      <sprite ref={core}>
        <spriteMaterial
          map={glowTexture()}
          color="#fffbe8"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </sprite>
      <sprite ref={smokeA}>
        <spriteMaterial
          map={smokeTexture()}
          color={spec.water ? '#5d6b70' : '#241d1a'}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </sprite>
      <sprite ref={smokeB}>
        <spriteMaterial
          map={smokeTexture()}
          color={spec.water ? '#718086' : '#2f2723'}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </sprite>
      {!low && (
        <mesh ref={ring}>
          <ringGeometry args={[0.965, 1, 64]} />
          <meshBasicMaterial
            color="#ffc98a"
            transparent
            opacity={0}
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
            size={1.1}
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
        <group position={[0, -spec.pos[1] + 0.25, 0]}>
          <sprite ref={waterColumn}>
            <spriteMaterial
              map={smokeTexture()}
              color="#d9f2ff"
              transparent
              opacity={0}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </sprite>
          <sprite ref={waterSpray}>
            <spriteMaterial
              map={smokeTexture()}
              color="#eaf8ff"
              transparent
              opacity={0}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </sprite>
          <mesh ref={waterRing} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
            <ringGeometry args={[0.9, 1.22, 40]} />
            <meshBasicMaterial
              color="#bae6fd"
              transparent
              opacity={0}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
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
        distance={260}
        decay={2}
      />
    </group>
  )
}
