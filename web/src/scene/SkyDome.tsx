import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { MOON_DIRECTION, MOON_POSITION } from '../lib/sky'
import { glowTexture } from './textures'

const vertexShader = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const fragmentShader = /* glsl */ `
uniform float uTime;
uniform vec3 uMoonDir;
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

float fbmLow(vec2 p) {
  return 0.62 * noise(p) + 0.38 * noise(p * 2.1 + 7.3);
}

void main() {
  vec3 dir = normalize(vDir);
  float h = clamp(dir.y, -1.0, 1.0);

  vec3 zenith = vec3(0.006, 0.018, 0.042);
  vec3 horizon = vec3(0.039, 0.141, 0.192);
  vec3 ground = vec3(0.004, 0.012, 0.02);

  vec3 color = mix(horizon, zenith, smoothstep(0.02, 0.68, h));
  color = mix(ground, color, smoothstep(-0.1, 0.02, h));

  // Halo atmosférico del horizonte y resplandor alrededor de la luna.
  color += vec3(0.03, 0.1, 0.14) * exp(-abs(h) * 14.0) * 0.5;
  float moonAlign = max(dot(dir, uMoonDir), 0.0);
  color += vec3(0.35, 0.55, 0.72) * pow(moonAlign, 12.0) * 0.1;
  color += vec3(0.55, 0.75, 0.95) * pow(moonAlign, 180.0) * 0.35;

  // Banda tenue de la Vía Láctea.
  float band = exp(-pow((dir.y * 3.2 - dir.x * 1.1 + 0.2) * 2.4, 2.0));
  vec2 mwUv = vec2(atan(dir.z, dir.x) * 2.2, dir.y * 5.0);
  float mw = fbm(mwUv * 1.6);
  color += vec3(0.05, 0.07, 0.12) * smoothstep(0.45, 0.85, mw) * band * 0.4
         * smoothstep(0.0, 0.25, h);

  // Nubes en dos capas con deriva lenta; se iluminan del lado de la luna.
  vec2 uv = vec2(atan(dir.z, dir.x) * 2.4, h * 5.2);
  float c1 = fbm(uv * 1.7 + vec2(uTime * 0.004, 0.0));
  float c2 = fbmLow(uv * 3.1 + vec2(uTime * 0.007, 0.35));
  float clouds = smoothstep(0.5, 0.82, c1 * 0.75 + c2 * 0.35);
  float bandMask = smoothstep(0.0, 0.16, h) * (1.0 - smoothstep(0.5, 0.85, h));
  vec3 cloudColor = mix(
    vec3(0.014, 0.03, 0.042),
    vec3(0.16, 0.23, 0.28),
    smoothstep(0.15, 0.85, moonAlign)
  );
  color = mix(color, cloudColor, clouds * bandMask * 0.6);

  // Dithering para que el degradado no muestre bandas.
  color += (hash(gl_FragCoord.xy) - 0.5) / 255.0;

  gl_FragColor = vec4(color, 1.0);
}
`

export function SkyDome() {
  const material = useRef<THREE.ShaderMaterial>(null)
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMoonDir: { value: MOON_DIRECTION.clone() },
    }),
    [],
  )

  useFrame((state) => {
    if (material.current) material.current.uniforms.uTime.value = state.clock.elapsedTime
  })

  return (
    <group>
      <mesh renderOrder={-10}>
        <sphereGeometry args={[3000, 48, 28]} />
        <shaderMaterial
          ref={material}
          uniforms={uniforms}
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
          side={THREE.BackSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      <group position={MOON_POSITION.toArray()}>
        <mesh>
          <sphereGeometry args={[44, 32, 24]} />
          <meshBasicMaterial color="#e8f3ff" toneMapped={false} />
        </mesh>
        <sprite scale={[130, 130, 1]}>
          <spriteMaterial
            map={glowTexture()}
            color="#eef7ff"
            transparent
            opacity={0.55}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </sprite>
        <sprite scale={[300, 300, 1]}>
          <spriteMaterial
            map={glowTexture()}
            color="#dcefff"
            transparent
            opacity={0.5}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </sprite>
        <sprite scale={[760, 760, 1]}>
          <spriteMaterial
            map={glowTexture()}
            color="#7fb8e6"
            transparent
            opacity={0.2}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </sprite>
      </group>
    </group>
  )
}
