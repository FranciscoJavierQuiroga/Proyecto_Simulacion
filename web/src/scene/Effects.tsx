import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import type { Quality } from '../store/useStore'

export function Effects({ quality }: { quality: Quality }) {
  if (quality === 'low') return null
  return (
    <EffectComposer multisampling={quality === 'high' ? 4 : 0} enableNormalPass={false}>
      <Bloom
        intensity={quality === 'high' ? 0.7 : 0.45}
        luminanceThreshold={0.42}
        luminanceSmoothing={0.4}
        mipmapBlur
      />
      <Vignette eskil={false} offset={0.22} darkness={0.78} />
    </EffectComposer>
  )
}
