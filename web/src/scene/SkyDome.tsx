import * as THREE from 'three'
import { glowTexture } from './textures'

const vertexShader = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const fragmentShader = /* glsl */ `
varying vec3 vDir;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    value += amplitude * noise(p);
    p *= 2.05;
    amplitude *= 0.5;
  }
  return value;
}

void main() {
  float h = clamp(vDir.y, -1.0, 1.0);
  vec3 zenith = vec3(0.004, 0.014, 0.034);
  vec3 horizon = vec3(0.025, 0.1, 0.135);
  vec3 below = vec3(0.004, 0.02, 0.034);
  vec3 color = mix(horizon, zenith, smoothstep(0.0, 0.72, h));
  color = mix(below, color, smoothstep(-0.16, 0.02, h));
  float glow = exp(-abs(h) * 20.0);
  color += vec3(0.025, 0.11, 0.15) * glow * 0.55;

  // nubes tenues cerca del horizonte
  vec2 cloudUv = vec2(atan(vDir.z, vDir.x) * 1.6, h * 5.0);
  float cloud = fbm(cloudUv * 2.2);
  float band = smoothstep(0.02, 0.35, h) * (1.0 - smoothstep(0.28, 0.65, h));
  color += vec3(0.035, 0.05, 0.06) * smoothstep(0.55, 0.9, cloud) * band;

  gl_FragColor = vec4(color, 1.0);
}
`

const MOON = new THREE.Vector3(-1500, 980, -1750)

export function SkyDome() {
  return (
    <group>
      <mesh renderOrder={-10}>
        <sphereGeometry args={[3000, 32, 20]} />
        <shaderMaterial
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
          side={THREE.BackSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      <group position={MOON.toArray()}>
        <mesh>
          <sphereGeometry args={[52, 24, 20]} />
          <meshBasicMaterial color="#e8f4ff" toneMapped={false} />
        </mesh>
        <sprite scale={[420, 420, 1]}>
          <spriteMaterial
            map={glowTexture()}
            color="#9bd8ff"
            transparent
            opacity={0.35}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </sprite>
      </group>
    </group>
  )
}
