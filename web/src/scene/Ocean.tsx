import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uSea;
varying vec3 vWorld;
varying float vWave;

float swell(vec2 p) {
  float amp = 0.1 + uSea * 0.018;
  float wave = sin(p.x * 0.019 + uTime * 0.42) * 1.15 * amp
             + sin(p.y * 0.023 - uTime * 0.34) * 0.85 * amp
             + sin((p.x + p.y) * 0.011 + uTime * 0.26) * 1.4 * amp;
  return wave;
}

void main() {
  vec3 pos = position;
  float d = length(pos.xy);
  float fade = 1.0 - smoothstep(260.0, 1500.0, d);
  float wave = swell(pos.xy) * fade;
  pos.z += wave;
  vWave = wave;
  vec4 world = modelMatrix * vec4(pos, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

const fragmentShader = /* glsl */ `
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uSky;
uniform vec3 uSunDir;
uniform float uTime;
uniform float uSea;
uniform float uWind;
uniform float uRadarR;
uniform float uSweep;
varying vec3 vWorld;
varying float vWave;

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

vec3 normalAt(vec2 p, float distanceFade) {
  float amp = 0.1 + uSea * 0.018;
  float dwx = cos(p.x * 0.019 + uTime * 0.42) * 1.15 * amp * 0.019
            + cos((p.x + p.y) * 0.011 + uTime * 0.26) * 1.4 * amp * 0.011;
  float dwy = cos(p.y * 0.023 - uTime * 0.34) * 0.85 * amp * 0.023
            + cos((p.x + p.y) * 0.011 + uTime * 0.26) * 1.4 * amp * 0.011;

  // ripples de detalle, desvanecidas con la distancia para evitar aliasing
  vec2 q = p * 0.55 + vec2(uTime * 0.18, uTime * 0.12);
  float n1 = noise(q);
  float n2 = noise(q + vec2(0.35, 0.18));
  float detail = (n1 - n2) * 0.55 * distanceFade * (0.35 + uSea * 0.4);
  dwx += detail;
  dwy += detail * 0.7;

  return normalize(vec3(-dwx, 1.0, -dwy));
}

void main() {
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float distanceToOrigin = length(vWorld.xz);
  float distanceFade = 1.0 - smoothstep(30.0, 320.0, distanceToOrigin);
  vec3 normal = normalAt(vWorld.xz, distanceFade);

  float fresnel = pow(1.0 - clamp(dot(viewDir, normal), 0.0, 1.0), 3.2);
  float diffuse = max(dot(normal, uSunDir), 0.0);

  vec3 color = mix(uDeep, uShallow, clamp(fresnel * 0.55 + 0.12, 0.0, 1.0));
  color += uSky * fresnel * 0.35;
  color += vec3(0.012, 0.045, 0.062) * diffuse;

  // brillo especular fino y contenido
  vec3 reflected = reflect(-viewDir, normal);
  float specular = pow(max(dot(reflected, uSunDir), 0.0), 420.0);
  color += vec3(0.25, 0.48, 0.58) * specular * 0.35 * (0.4 + 0.6 * distanceFade);

  // espuma tenue en las crestas cercanas
  float crest = smoothstep(0.28, 0.65, vWave);
  float foam = crest * distanceFade * (0.05 + 0.08 * uSea);
  color += vec3(0.2, 0.34, 0.38) * foam;

  // viento: pequeñas vetas de espuma
  float streak = smoothstep(0.72, 0.94, noise(vWorld.xz * 0.12 + uTime * 0.06));
  color += vec3(0.08, 0.16, 0.18) * streak * clamp(uWind / 30.0, 0.0, 1.0) * distanceFade * 0.6;

  // retícula de alcance radar pintada sobre el agua
  float d = length(vWorld.xz);
  float lineW = max(fwidth(d) * 1.4, 0.35);
  float rings = 0.0;
  for (int i = 1; i <= 4; i++) {
    float target = uRadarR * (float(i) / 4.0);
    rings += 1.0 - smoothstep(0.0, lineW, abs(d - target));
  }
  float crossX = 1.0 - smoothstep(0.0, lineW, abs(vWorld.x));
  float crossZ = 1.0 - smoothstep(0.0, lineW, abs(vWorld.z));
  float cross = (crossX + crossZ) * step(d, uRadarR * 1.12) * 0.55;
  float gridFade = 1.0 - smoothstep(uRadarR * 0.65, uRadarR * 1.18, d);
  color += vec3(0.02, 0.15, 0.19) * (rings + cross) * gridFade * 0.55;

  // barrido radar
  float angle = atan(vWorld.z, vWorld.x);
  float diff = mod(uSweep - angle + 3.14159265, 6.2831853);
  float sector = smoothstep(0.55, 0.0, diff) * step(d, uRadarR);
  float leading = 1.0 - smoothstep(0.0, 0.035, diff);
  float sweepFade = (1.0 - smoothstep(uRadarR * 0.55, uRadarR, d)) * step(d, uRadarR);
  color += vec3(0.03, 0.2, 0.24) * sector * sweepFade * 0.32;
  color += vec3(0.15, 0.55, 0.62) * leading * sweepFade * 0.4;

  color = mix(color, vec3(0.004, 0.016, 0.028), smoothstep(240.0, 1600.0, distanceToOrigin));
  color = mix(color, vec3(0.012, 0.027, 0.043), smoothstep(1600.0, 4200.0, distanceToOrigin));

  gl_FragColor = vec4(color, 1.0);
}
`

export function Ocean({
  segments = 160,
  seaState = 0,
  windSpeed = 0,
  radarRadius = 240,
  sweepPeriod = 1,
  playing = true,
}: {
  segments?: number
  seaState?: number
  windSpeed?: number
  radarRadius?: number
  sweepPeriod?: number
  playing?: boolean
}) {
  const material = useRef<THREE.ShaderMaterial>(null)
  const sweep = useRef(0)
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSea: { value: 0 },
      uWind: { value: 0 },
      uRadarR: { value: radarRadius },
      uSweep: { value: 0 },
      uDeep: { value: new THREE.Color('#01070d') },
      uShallow: { value: new THREE.Color('#062330') },
      uSky: { value: new THREE.Color('#0b2a38') },
      uSunDir: { value: new THREE.Vector3(0.42, 0.55, -0.72).normalize() },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  useFrame((state, delta) => {
    if (!material.current) return
    material.current.uniforms.uTime.value = state.clock.elapsedTime
    material.current.uniforms.uRadarR.value +=
      (radarRadius - material.current.uniforms.uRadarR.value) * 0.08
    if (playing) sweep.current += (delta / Math.max(0.2, sweepPeriod)) * Math.PI * 2
    material.current.uniforms.uSweep.value = sweep.current
    material.current.uniforms.uSea.value +=
      (seaState - material.current.uniforms.uSea.value) * 0.02
    material.current.uniforms.uWind.value +=
      (windSpeed - material.current.uniforms.uWind.value) * 0.02
  })

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
      <planeGeometry args={[9000, 9000, segments, segments]} />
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
