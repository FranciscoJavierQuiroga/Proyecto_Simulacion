import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const fragmentShader = /* glsl */ `
uniform float uTime;
varying vec2 vUv;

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

void main() {
  // vUv.y = 0 at the stern, 1 at the far end of the wake
  float along = vUv.y;
  float across = abs(vUv.x - 0.5) * 2.0;
  float width = mix(0.1, 0.62, along);
  float edge = 1.0 - smoothstep(width * 0.5, width, across);
  float fade = (1.0 - smoothstep(0.5, 1.0, along)) * smoothstep(0.0, 0.08, along);

  float foam = noise(vec2(vUv.x * 9.0, along * 26.0 - uTime * 0.7));
  foam += 0.5 * noise(vec2(vUv.x * 21.0, along * 52.0 - uTime * 1.1));
  float streaks = smoothstep(0.35, 0.8, foam);

  float alpha = edge * fade * (0.02 + streaks * 0.06);
  vec3 color = mix(vec3(0.12, 0.24, 0.28), vec3(0.32, 0.44, 0.5), streaks);
  gl_FragColor = vec4(color, alpha);
}
`

export function Wake() {
  const material = useRef<THREE.ShaderMaterial>(null)
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), [])

  useFrame((state) => {
    if (material.current) material.current.uniforms.uTime.value = state.clock.elapsedTime
  })

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.23, -27]}>
      <planeGeometry args={[9, 52, 1, 1]} />
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
        toneMapped={false}
      />
    </mesh>
  )
}
