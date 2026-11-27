import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { simClock } from '../lib/clock'
import { MOON_DIRECTION } from '../lib/sky'
import { amplitudeScale } from '../lib/waves'
import { useStore } from '../store/useStore'

const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uAmp;
uniform vec4 uRipples[3];

varying vec3 vWorld;
varying vec3 vNormal;
varying float vHeight;

// Ola de Gerstner: desplaza en horizontal y vertical y acumula tangente/binormal
// para obtener la normal real de la superficie.
void addWave(
  vec2 p,
  vec2 dir,
  float wavelength,
  float amplitude,
  float steepness,
  float phase,
  inout vec3 disp,
  inout vec3 tang,
  inout vec3 binorm
) {
  float k = 6.2831853 / wavelength;
  float omega = sqrt(9.81 * k);
  float f = k * dot(dir, p) - omega * uTime + phase;
  float s = sin(f);
  float c = cos(f);
  float a = amplitude * uAmp;
  float ka = k * a;

  disp.x += steepness * a * dir.x * c;
  disp.z += steepness * a * dir.y * c;
  disp.y += a * s;

  tang.x += -steepness * ka * dir.x * dir.x * s;
  tang.y += ka * dir.x * c;
  tang.z += -steepness * ka * dir.x * dir.y * s;

  binorm.x += -steepness * ka * dir.x * dir.y * s;
  binorm.y += ka * dir.y * c;
  binorm.z += -steepness * ka * dir.y * dir.y * s;
}

void main() {
  // El plano está rotado -90° en X: (x, y) local equivale a (x, -z) de mundo.
  vec2 p = vec2(position.x, -position.y);
  float fade = 1.0 - smoothstep(420.0, 1600.0, length(p));

  vec3 disp = vec3(0.0);
  vec3 tang = vec3(1.0, 0.0, 0.0);
  vec3 binorm = vec3(0.0, 0.0, 1.0);

  addWave(p, vec2(0.9203, 0.3912), 380.0, 0.5, 0.6, 0.0, disp, tang, binorm);
  addWave(p, vec2(-0.42, 0.9075), 230.0, 0.32, 0.55, 1.9, disp, tang, binorm);
  addWave(p, vec2(0.31, -0.9508), 140.0, 0.2, 0.5, 3.4, disp, tang, binorm);
  addWave(p, vec2(-0.7784, -0.6277), 82.0, 0.11, 0.45, 5.1, disp, tang, binorm);

  disp *= fade;
  tang = mix(vec3(1.0, 0.0, 0.0), tang, fade);
  binorm = mix(vec3(0.0, 0.0, 1.0), binorm, fade);

  // Ondas expansivas de los impactos sobre el agua.
  for (int i = 0; i < 3; i++) {
    vec4 ripple = uRipples[i];
    if (ripple.w <= 0.0) continue;
    float d = distance(p, ripple.xy);
    float front = ripple.z * 34.0;
    float band = exp(-abs(d - front) * 0.2) * exp(-ripple.z * 0.9);
    disp.y += sin((d - front) * 0.28) * 0.35 * band * fade;
  }

  vec3 pos = position;
  pos.x += disp.x;
  pos.y -= disp.z;
  pos.z += disp.y;

  vec4 world = modelMatrix * vec4(pos, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(cross(binorm, tang));
  vHeight = disp.y;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

const fragmentShader = /* glsl */ `
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uHorizon;
uniform vec3 uMoonDir;
uniform float uTime;
uniform float uAmp;
uniform float uWind;
uniform float uRadarR;
uniform float uSweep;
uniform vec4 uRipples[3];

varying vec3 vWorld;
varying vec3 vNormal;
varying float vHeight;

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
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float distanceToOrigin = length(vWorld.xz);
  float distanceFade = 1.0 - smoothstep(40.0, 460.0, distanceToOrigin);

  vec3 normal = normalize(vNormal);

  // Detalle fino: rizado procedimental que no necesita geometría.
  vec2 q = vWorld.xz * 0.35 + vec2(uTime * 0.12, uTime * 0.09);
  float n1 = noise(q);
  float n2 = noise(q + vec2(0.4, 0.2));
  float n3 = noise(vWorld.xz * 1.35 + vec2(uTime * 0.22, -uTime * 0.16));
  normal.x += ((n1 - n2) * 0.28 + (n3 - 0.5) * 0.06) * distanceFade;
  normal.z += ((n2 - n1) * 0.2 + (n3 - 0.5) * 0.05) * distanceFade;

  // Oleaje corto solo en las normales: da relieve de olas sin exigir más
  // geometría al plano. Se desvanece con la distancia para evitar aliasing.
  float shortFade = 1.0 - smoothstep(40.0, 260.0, distanceToOrigin);
  float seaFactor = clamp((uAmp - 0.24) / 0.9, 0.25, 1.0);
  vec2 d1 = vec2(0.86, 0.51);
  vec2 d2 = vec2(-0.42, 0.91);
  vec2 d3 = vec2(0.31, -0.95);
  float s1 = 0.34 * sin(6.2831 / 26.0 * dot(d1, vWorld.xz) - 1.7 * uTime + 0.4);
  float s2 = 0.26 * sin(6.2831 / 15.0 * dot(d2, vWorld.xz) - 2.2 * uTime + 2.0);
  float s3 = 0.18 * sin(6.2831 / 9.0 * dot(d3, vWorld.xz) - 2.9 * uTime + 4.1);
  normal.xz += (s1 * d1 + s2 * d2 + s3 * d3) * shortFade * seaFactor;

  // Normales de las ondas expansivas de impacto.
  for (int i = 0; i < 3; i++) {
    vec4 ripple = uRipples[i];
    if (ripple.w <= 0.0) continue;
    vec2 delta = vWorld.xz - ripple.xy;
    float d = length(delta);
    float front = ripple.z * 34.0;
    float band = exp(-abs(d - front) * 0.22) * exp(-ripple.z * 0.9);
    normal.xz += normalize(delta + vec2(0.0001)) * sin((d - front) * 0.28) * band * 0.4;
  }
  normal = normalize(normal);

  float fresnel = pow(1.0 - clamp(dot(viewDir, normal), 0.0, 1.0), 3.4);
  float diffuse = max(dot(normal, uMoonDir), 0.0);

  vec3 color = mix(uDeep, uShallow, clamp(fresnel * 0.6 + 0.1, 0.0, 1.0));
  color += mix(uHorizon, uShallow, 0.4) * fresnel * 0.42;
  color += vec3(0.02, 0.06, 0.08) * diffuse;

  // Las crestas aclaran y los senos oscurecen: hace legible el oleaje grande.
  float relief = clamp(vHeight / max(0.2, uAmp), -1.0, 1.0);
  color *= 1.0 + relief * 0.16;
  color += vec3(0.012, 0.03, 0.034) * smoothstep(0.1, 0.9, relief);

  // Reflejo de la luna: un lobo ancho de bruma y otro estrecho y brillante.
  // El especular usa una normal más suave para que el sendero de luz no se
  // rompa en motas de aliasing.
  vec3 specNormal = normalize(vNormal);
  vec3 reflected = reflect(-viewDir, specNormal);
  float moonAlign = max(dot(reflected, uMoonDir), 0.0);
  float specTight = pow(moonAlign, 300.0);
  float specWide = pow(moonAlign, 42.0);
  color += vec3(0.6, 0.78, 0.9) * specTight * 0.45 * (0.5 + 0.5 * distanceFade);
  color += vec3(0.05, 0.1, 0.12) * specWide * 0.16;

  // Subsuperficie: solo las crestas más altas dejan pasar algo de luz.
  float crest = smoothstep(0.55, 1.05, vHeight / max(0.15, uAmp * 1.5));
  color += vec3(0.02, 0.07, 0.075) * crest * 0.45;

  // Espuma física según la pendiente real del oleaje y el viento.
  float slope = length(vNormal.xz);
  float wind = clamp(uWind / 18.0, 0.0, 1.0);
  float foam = smoothstep(0.02, 0.06, slope) * (0.2 + 0.8 * wind);
  foam *= 0.25 + 0.75 * (1.0 - smoothstep(0.0, 900.0, distanceToOrigin));
  color += vec3(0.16, 0.28, 0.32) * foam * 0.3;

  // Espuma en las crestas más altas.
  float cap = smoothstep(0.62, 1.0, vHeight / max(0.2, uAmp * 1.25));
  color += vec3(0.14, 0.22, 0.24) * cap * 0.3 * distanceFade;

  // Vetas de espuma arrastradas por el viento.
  float streak = smoothstep(0.72, 0.94, noise(vWorld.xz * 0.12 + uTime * 0.06));
  color += vec3(0.08, 0.16, 0.18) * streak * wind * distanceFade * 0.5;

  // Retícula de alcance radar pintada sobre el agua.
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

  // Barrido radar.
  float angle = atan(vWorld.z, vWorld.x);
  float diff = mod(uSweep - angle + 3.14159265, 6.2831853);
  float sector = smoothstep(0.55, 0.0, diff) * step(d, uRadarR);
  float leading = 1.0 - smoothstep(0.0, 0.035, diff);
  float sweepFade = (1.0 - smoothstep(uRadarR * 0.55, uRadarR, d)) * step(d, uRadarR);
  color += vec3(0.03, 0.2, 0.24) * sector * sweepFade * 0.16;
  color += vec3(0.15, 0.55, 0.62) * leading * sweepFade * 0.22;

  // El mar lejano se funde con el horizonte del cielo.
  color = mix(color, uHorizon, smoothstep(1200.0, 4200.0, distanceToOrigin));

  // Dithering: evita bandas en el degradado del horizonte.
  color += (hash(gl_FragCoord.xy) - 0.5) / 255.0;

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
      uAmp: { value: amplitudeScale(seaState) },
      uWind: { value: windSpeed },
      uRadarR: { value: radarRadius },
      uSweep: { value: 0 },
      uDeep: { value: new THREE.Color('#01070d') },
      uShallow: { value: new THREE.Color('#06252f') },
      uHorizon: { value: new THREE.Color('#0a2431') },
      uMoonDir: { value: MOON_DIRECTION.clone() },
      uRipples: {
        value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()],
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  useFrame((state, delta) => {
    const current = material.current
    if (!current) return
    current.uniforms.uTime.value = state.clock.elapsedTime
    current.uniforms.uAmp.value = amplitudeScale(seaState)
    current.uniforms.uWind.value += (windSpeed - current.uniforms.uWind.value) * 0.02
    current.uniforms.uRadarR.value += (radarRadius - current.uniforms.uRadarR.value) * 0.08
    if (playing) sweep.current += (delta / Math.max(0.2, sweepPeriod)) * Math.PI * 2
    current.uniforms.uSweep.value = sweep.current

    // Rizos de los impactos que cayeron al agua en los últimos segundos.
    const ripples = current.uniforms.uRipples.value as THREE.Vector4[]
    ripples.forEach((item) => item.set(0, 0, 0, 0))
    const prepared = useStore.getState().prepared
    if (prepared) {
      const now = simClock.current
      let slot = 0
      for (let i = prepared.explosions.length - 1; i >= 0 && slot < ripples.length; i -= 1) {
        const explosion = prepared.explosions[i]
        if (!explosion.water) continue
        const age = now - explosion.t
        if (age <= 0 || age > 4.5) continue
        ripples[slot].set(explosion.pos[0], explosion.pos[2], age, 1)
        slot += 1
      }
    }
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
