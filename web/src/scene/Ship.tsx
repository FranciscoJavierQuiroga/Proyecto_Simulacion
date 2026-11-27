import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { simClock } from '../lib/clock'
import { indexAt, toWorld } from '../lib/sim'
import { amplitudeScale, waveHeight } from '../lib/waves'
import { useStore } from '../store/useStore'
import { Wake } from './Wake'

const HULL = '#40566b'
const DECK = '#5a7189'
const SUPER = '#647d94'

function VlsCell({ position }: { position: [number, number, number] }) {
  return (
    <mesh position={position}>
      <cylinderGeometry args={[0.16, 0.18, 0.16, 10]} />
      <meshStandardMaterial color="#1f2937" metalness={0.7} roughness={0.45} />
    </mesh>
  )
}

export function Ship() {
  const root = useRef<THREE.Group>(null)
  const dish = useRef<THREE.Group>(null)
  const beacon = useRef<THREE.Mesh>(null)
  const ciws = useRef<THREE.Group>(null)
  const barrels = useRef<THREE.Group>(null)
  const tilt = useRef(0)
  const motion = useRef({ heave: 0, pitch: 0, roll: 0 })

  useFrame((state, delta) => {
    if (dish.current) dish.current.rotation.y += delta * 1.35
    if (beacon.current) {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 2.6) * 0.25
      beacon.current.scale.setScalar(pulse)
    }

    const store = useStore.getState()
    const clock = simClock.current
    let target: THREE.Vector3 | null = null
    if (store.prepared && store.prepared.frames.length > 0) {
      const frame = store.prepared.frames[indexAt(store.prepared.frames, clock)]
      const id = store.selectedThreatId
      const threat =
        id !== null
          ? frame.threats.get(id) ?? null
          : [...frame.threats.values()].find(
              (item) => item.state === 'Enganchada' && item.active,
            ) ?? null
      if (threat && threat.active) {
        const world = toWorld(threat.pos)
        target = new THREE.Vector3(world[0], world[1], world[2])
      }
    }

    if (root.current && target) {
      // El CIWS vive dentro del grupo del buque (escalado): lleva el objetivo
      // a coordenadas locales antes de calcular el giro y la elevación.
      const local = root.current.worldToLocal(target.clone())
      if (ciws.current) {
        const desired = Math.atan2(local.x, local.z)
        let difference = desired - ciws.current.rotation.y
        difference = Math.atan2(Math.sin(difference), Math.cos(difference))
        ciws.current.rotation.y += difference * Math.min(1, delta * 4.5)
      }
      if (barrels.current) {
        const flat = Math.hypot(local.x, local.z)
        const pitch = Math.atan2(local.y - 2.1, Math.max(0.001, flat))
        barrels.current.rotation.x += (-pitch - barrels.current.rotation.x) * Math.min(1, delta * 4)
      }
    } else if (ciws.current) {
      const desired = Math.sin(state.clock.elapsedTime * 0.35) * 0.9
      let difference = desired - ciws.current.rotation.y
      difference = Math.atan2(Math.sin(difference), Math.cos(difference))
      ciws.current.rotation.y += difference * Math.min(1, delta * 1.4)
    }

    if (root.current) {
      const damageCount = store.prepared
        ? store.prepared.damage.filter((item) => item.t <= clock).length
        : 0
      const desiredTilt = Math.min(0.12, damageCount * 0.055)
      tilt.current += (desiredTilt - tilt.current) * Math.min(1, delta * 1.2)

      // Flotación: el casco sigue la altura y la pendiente reales del oleaje.
      const seaState = store.prepared?.meta.environment.sea_state ?? 0
      const amp = amplitudeScale(seaState)
      const waveTime = state.clock.elapsedTime
      const hBow = waveHeight(0, 6.5, waveTime, amp)
      const hStern = waveHeight(0, -6.5, waveTime, amp)
      const hPort = waveHeight(-2, 0, waveTime, amp)
      const hStarboard = waveHeight(2, 0, waveTime, amp)
      const hCenter = waveHeight(0, 0, waveTime, amp)

      const targetHeave = THREE.MathUtils.clamp(hCenter * 0.75, -1.1, 1.1)
      const targetPitch = THREE.MathUtils.clamp(((hStern - hBow) / 13) * 1.7, -0.1, 0.1)
      const targetRoll = THREE.MathUtils.clamp(((hStarboard - hPort) / 4) * 2.2, -0.14, 0.14)
      const smoothing = Math.min(1, delta * 2.2)
      motion.current.heave += (targetHeave - motion.current.heave) * smoothing
      motion.current.pitch += (targetPitch - motion.current.pitch) * smoothing
      motion.current.roll += (targetRoll - motion.current.roll) * smoothing

      root.current.position.y = motion.current.heave
      root.current.rotation.z = tilt.current + motion.current.roll
      root.current.rotation.x = -tilt.current * 0.35 + motion.current.pitch
    }
  })

  return (
    <group ref={root} position={[0, 0, 0]} scale={2.4}>
      {/* casco */}
      <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.85, 1.2, 7.6]} />
        <meshStandardMaterial color={HULL} metalness={0.45} roughness={0.52} />
      </mesh>
      {/* proa */}
      <mesh position={[0, 0.72, 5.05]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <coneGeometry args={[1.42, 2.7, 4]} />
        <meshStandardMaterial color="#3f4f63" metalness={0.45} roughness={0.5} />
      </mesh>
      {/* popa */}
      <mesh position={[0, 0.72, -4.1]}>
        <boxGeometry args={[2.6, 1.1, 0.9]} />
        <meshStandardMaterial color="#2b3a4a" metalness={0.6} roughness={0.5} />
      </mesh>
      {/* cubierta */}
      <mesh position={[0, 1.36, -0.1]}>
        <boxGeometry args={[2.55, 0.14, 7.1]} />
        <meshStandardMaterial color={DECK} metalness={0.22} roughness={0.7} />
      </mesh>
      {/* línea de flotación */}
      <mesh position={[0, 0.18, 0]}>
        <boxGeometry args={[2.92, 0.22, 7.68]} />
        <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.55} />
      </mesh>

      {/* superestructura */}
      <mesh position={[0, 2.12, -1.0]} castShadow>
        <boxGeometry args={[1.85, 1.55, 2.9]} />
        <meshStandardMaterial color={SUPER} metalness={0.38} roughness={0.55} />
      </mesh>
      {/* puente */}
      <mesh position={[0, 3.0, -0.35]} castShadow>
        <boxGeometry args={[1.55, 0.72, 1.5]} />
        <meshStandardMaterial color="#6b8298" metalness={0.4} roughness={0.55} />
      </mesh>
      {/* ventanas del puente */}
      <mesh position={[0, 3.04, 0.43]}>
        <boxGeometry args={[1.4, 0.2, 0.06]} />
        <meshStandardMaterial
          color="#22d3ee"
          emissive="#22d3ee"
          emissiveIntensity={2.2}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0.79, 3.04, -0.35]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[1.2, 0.18, 0.05]} />
        <meshStandardMaterial
          color="#22d3ee"
          emissive="#22d3ee"
          emissiveIntensity={1.6}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[-0.79, 3.04, -0.35]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[1.2, 0.18, 0.05]} />
        <meshStandardMaterial
          color="#22d3ee"
          emissive="#22d3ee"
          emissiveIntensity={1.6}
          toneMapped={false}
        />
      </mesh>

      {/* mástil y radar */}
      <mesh position={[0, 4.1, -0.95]}>
        <cylinderGeometry args={[0.08, 0.12, 2.1, 8]} />
        <meshStandardMaterial color="#6b8298" metalness={0.8} roughness={0.3} />
      </mesh>
      <group ref={dish} position={[0, 5.05, -0.95]}>
        <mesh>
          <sphereGeometry args={[0.5, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial
            color="#0e7490"
            emissive="#22d3ee"
            emissiveIntensity={1.3}
            metalness={0.4}
            roughness={0.3}
          />
        </mesh>
        <mesh position={[1.0, 0.1, 0]}>
          <boxGeometry args={[1.9, 0.06, 0.4]} />
          <meshStandardMaterial
            color="#a5f3fc"
            emissive="#67e8f9"
            emissiveIntensity={1.7}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* CIWS delantero */}
      <group position={[0, 1.95, 2.55]}>
        <mesh>
          <cylinderGeometry args={[0.34, 0.42, 0.28, 12]} />
          <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.4} />
        </mesh>
        <group ref={ciws} position={[0, 0.24, 0]}>
          <mesh>
            <sphereGeometry args={[0.34, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial
              color="#64748b"
              metalness={0.6}
              roughness={0.4}
              emissive="#22d3ee"
              emissiveIntensity={0.2}
            />
          </mesh>
          <group ref={barrels} position={[0, 0.1, 0]}>
            <mesh position={[0, 0, 0.55]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.055, 0.06, 1.1, 8]} />
              <meshStandardMaterial color="#1f2937" metalness={0.8} roughness={0.35} />
            </mesh>
          </group>
        </group>
      </group>

      {/* VLS */}
      {[-0.55, 0, 0.55].map((x) =>
        [1.5, 2.05].map((z) => (
          <VlsCell key={`${x}-${z}`} position={[x, 1.45, z]} />
        )),
      )}

      {/* helipuerto */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 1.44, -3.35]}>
        <circleGeometry args={[1.05, 28]} />
        <meshStandardMaterial color="#334155" metalness={0.3} roughness={0.7} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 1.45, -3.35]}>
        <ringGeometry args={[0.78, 0.86, 28]} />
        <meshBasicMaterial color="#e2e8f0" transparent opacity={0.6} />
      </mesh>

      {/* botes salvavidas */}
      {[-1.15, 1.15].map((x) => (
        <mesh key={x} position={[x, 2.35, -1.5]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.18, 0.55, 4, 8]} />
          <meshStandardMaterial color="#f97316" roughness={0.6} />
        </mesh>
      ))}

      {/* luces de cubierta */}
      {[-2.9, -1.45, 0, 1.45, 2.9].map((z) => (
        <mesh key={z} position={[0, 1.47, z]}>
          <boxGeometry args={[0.1, 0.05, 0.1]} />
          <meshBasicMaterial color="#fde68a" toneMapped={false} />
        </mesh>
      ))}

      {/* luces de navegación */}
      <mesh position={[1.3, 1.7, 1.4]}>
        <sphereGeometry args={[0.07, 8, 8]} />
        <meshBasicMaterial color="#22c55e" toneMapped={false} />
      </mesh>
      <mesh position={[-1.3, 1.7, 1.4]}>
        <sphereGeometry args={[0.07, 8, 8]} />
        <meshBasicMaterial color="#ef4444" toneMapped={false} />
      </mesh>

      {/* baliza */}
      <mesh ref={beacon} position={[0, 5.7, -0.95]}>
        <sphereGeometry args={[0.15, 10, 10]} />
        <meshBasicMaterial color="#4ade80" toneMapped={false} />
      </mesh>

      {/* cúpula de defensa */}
      <mesh position={[0, 0.2, 0]}>
        <sphereGeometry args={[9, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshBasicMaterial
          color="#22d3ee"
          wireframe
          transparent
          opacity={0.016}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.2, 0]}>
        <ringGeometry args={[4.4, 5.1, 80]} />
        <meshBasicMaterial
          color="#22d3ee"
          transparent
          opacity={0.18}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.19, 0]}>
        <ringGeometry args={[2.8, 3.05, 64]} />
        <meshBasicMaterial
          color="#67e8f9"
          transparent
          opacity={0.2}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      <pointLight position={[0, 4, 0]} color="#22d3ee" intensity={10} distance={70} />
      <Wake />
    </group>
  )
}
