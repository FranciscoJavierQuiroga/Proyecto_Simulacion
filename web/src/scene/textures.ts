import * as THREE from 'three'

let glow: THREE.CanvasTexture | null = null
let smoke: THREE.CanvasTexture | null = null

export function glowTexture(): THREE.CanvasTexture {
  if (glow) return glow
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    gradient.addColorStop(0, 'rgba(255,255,255,1)')
    gradient.addColorStop(0.25, 'rgba(255,240,210,0.85)')
    gradient.addColorStop(0.55, 'rgba(255,180,90,0.35)')
    gradient.addColorStop(1, 'rgba(255,140,40,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, size, size)
  }
  glow = new THREE.CanvasTexture(canvas)
  glow.colorSpace = THREE.SRGBColorSpace
  return glow
}

export function smokeTexture(): THREE.CanvasTexture {
  if (smoke) return smoke
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    gradient.addColorStop(0, 'rgba(190,205,215,0.55)')
    gradient.addColorStop(0.45, 'rgba(140,160,175,0.28)')
    gradient.addColorStop(1, 'rgba(90,110,125,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, size, size)
  }
  smoke = new THREE.CanvasTexture(canvas)
  smoke.colorSpace = THREE.SRGBColorSpace
  return smoke
}

/** Small deterministic PRNG so effects look the same on every replay. */
export function seeded(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}
