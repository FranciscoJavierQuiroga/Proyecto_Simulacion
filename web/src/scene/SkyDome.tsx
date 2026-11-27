import * as THREE from 'three'

const vertexShader = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const fragmentShader = /* glsl */ `
varying vec3 vDir;
void main() {
  float h = clamp(vDir.y, -1.0, 1.0);
  vec3 zenith = vec3(0.004, 0.014, 0.034);
  vec3 horizon = vec3(0.025, 0.1, 0.135);
  vec3 below = vec3(0.004, 0.02, 0.034);
  vec3 color = mix(horizon, zenith, smoothstep(0.0, 0.72, h));
  color = mix(below, color, smoothstep(-0.16, 0.02, h));
  float glow = exp(-abs(h) * 20.0);
  color += vec3(0.025, 0.11, 0.15) * glow * 0.55;
  gl_FragColor = vec4(color, 1.0);
}
`

export function SkyDome() {
  return (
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
  )
}
