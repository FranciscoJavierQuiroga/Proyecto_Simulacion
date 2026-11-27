import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

const vertexShader = /* glsl */ `
uniform float uTime;
varying vec3 vWorld;
varying float vWave;
varying vec3 vNormal;

void main() {
  vec3 pos = position;
  float wave = sin(pos.x * 0.035 + uTime * 0.85) * 0.7
             + sin(pos.y * 0.046 - uTime * 0.65) * 0.5
             + sin((pos.x + pos.y) * 0.018 + uTime * 0.45) * 1.1;
  pos.z += wave;
  vWave = wave;
  float dwx = cos(pos.x * 0.035 + uTime * 0.85) * 0.7 * 0.035
           + cos((pos.x + pos.y) * 0.018 + uTime * 0.45) * 1.1 * 0.018;
  float dwy = cos(pos.y * 0.046 - uTime * 0.65) * 0.5 * 0.046
           + cos((pos.x + pos.y) * 0.018 + uTime * 0.45) * 1.1 * 0.018;
  vNormal = normalize(vec3(-dwx, 1.0, -dwy));
  vec4 world = modelMatrix * vec4(pos, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

const fragmentShader = /* glsl */ `
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uSun;
uniform float uTime;
varying vec3 vWorld;
varying float vWave;

void main() {
  vec3 viewDir = normalize(cameraPosition - vWorld);
  vec3 normal = normalize(vNormal);
  float fresnel = pow(1.0 - clamp(viewDir.y, 0.0, 1.0), 2.2);
  float diffuse = max(dot(normal, normalize(uSun)), 0.0);

  vec3 color = mix(uDeep, uShallow, clamp(fresnel * 0.75 + 0.2, 0.0, 1.0));
  color += vec3(0.02, 0.08, 0.11) * diffuse * 0.85;
  color += vec3(0.03, 0.1, 0.13) * pow(diffuse, 3.0);
  color += vec3(0.02, 0.08, 0.1) * smoothstep(0.8, 1.6, vWave) * 0.6;

  vec3 reflected = reflect(-viewDir, normal);
  float specular = pow(max(dot(reflected, normalize(uSun)), 0.0), 140.0);
  color += vec3(0.35, 0.7, 0.9) * specular * 1.6;

  float shimmer = sin(vWorld.x * 0.4 + uTime * 1.4) * sin(vWorld.z * 0.37 - uTime * 1.1);
  color += vec3(0.012, 0.05, 0.07) * max(shimmer, 0.0);

  float distanceToOrigin = length(vWorld.xz);
  color = mix(color, vec3(0.005, 0.022, 0.04), smoothstep(280.0, 980.0, distanceToOrigin));

  gl_FragColor = vec4(color, 1.0);
}
`

export function Ocean({ segments = 160 }: { segments?: number }) {
  const material = useRef<THREE.ShaderMaterial>(null)
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color('#020c16') },
      uShallow: { value: new THREE.Color('#0a3446') },
      uSun: { value: new THREE.Color('#bae6fd') },
    }),
    [],
  )

  useFrame((state) => {
    if (material.current) {
      material.current.uniforms.uTime.value = state.clock.elapsedTime
    }
  })

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
      <planeGeometry args={[2400, 2400, segments, segments]} />
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        toneMapped={false}
      />
    </mesh>
  )
}
