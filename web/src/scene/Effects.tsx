import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import type { Quality } from '../store/useStore'

export function Effects({ quality }: { quality: Quality }) {
  if (quality === 'low') return null
  return (
    <EffectComposer multisampling={quality === 'high' ? 4 : 0} enableNormalPass={false}>
      <Bloom
        intensity={quality === 'high' ? 0.85 : 0.55}
        luminanceThreshold={0.2}
        luminanceSmoothing={0.35}
        mipmapBlur
      />
      <Vignette eskil={false} offset={0.22} darkness={0.72} />
    </EffectComposer>
  )
}
