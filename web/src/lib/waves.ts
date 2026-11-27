/**
 * Olas de Gerstner compartidas entre la GPU (vertex shader del océano) y la CPU
 * (flotación del buque). Las constantes deben coincidir con las del shader de
 * `scene/Ocean.tsx` para que el casco se apoye exactamente sobre la superficie.
 */

export interface WaveSpec {
  dirX: number
  dirZ: number
  wavelength: number
  amplitude: number
  steepness: number
  phase: number
}

export const WAVES: WaveSpec[] = [
  { dirX: 0.9203, dirZ: 0.3912, wavelength: 380, amplitude: 0.55, steepness: 0.6, phase: 0 },
  { dirX: -0.42, dirZ: 0.9075, wavelength: 230, amplitude: 0.32, steepness: 0.55, phase: 1.9 },
  { dirX: 0.31, dirZ: -0.9508, wavelength: 140, amplitude: 0.17, steepness: 0.5, phase: 3.4 },
  { dirX: -0.7784, dirZ: -0.6277, wavelength: 82, amplitude: 0.09, steepness: 0.45, phase: 5.1 },
]

const GRAVITY = 9.81

/** Amplitud global según el estado de la mar (0-6). */
export function amplitudeScale(seaState: number): number {
  const sea = Math.min(6, Math.max(0, seaState))
  return 0.24 + sea * 0.13
}

/** Altura de la superficie en coordenadas de mundo (x, z). */
export function waveHeight(x: number, z: number, time: number, amp: number): number {
  let height = 0
  for (const wave of WAVES) {
    const k = (Math.PI * 2) / wave.wavelength
    const omega = Math.sqrt(GRAVITY * k)
    const phase = k * (wave.dirX * x + wave.dirZ * z) - omega * time + wave.phase
    height += wave.amplitude * amp * Math.sin(phase)
  }
  return height
}
