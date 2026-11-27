import { useStore, type CameraPreset, type Quality } from '../store/useStore'

const PRESETS: [CameraPreset, string][] = [
  ['cinematic', 'Cine'],
  ['top', 'Cenital'],
  ['chase', 'Persec.'],
  ['follow', 'Seguir'],
]

const QUALITIES: [Quality, string][] = [
  ['high', 'Alta'],
  ['medium', 'Media'],
  ['low', 'Baja'],
]

export function ViewControls() {
  const speed = useStore((state) => state.speed)
  const setSpeed = useStore((state) => state.setSpeed)
  const quality = useStore((state) => state.quality)
  const setQuality = useStore((state) => state.setQuality)
  const cameraPreset = useStore((state) => state.cameraPreset)
  const setCameraPreset = useStore((state) => state.setCameraPreset)
  const selected = useStore((state) => state.selectedThreatId)
  const impactCam = useStore((state) => state.impactCam)
  const setImpactCam = useStore((state) => state.setImpactCam)

  return (
    <div className="view-controls">
      <div className="vc-group">
        <span className="vc-label">Vel</span>
        <div className="segmented compact">
          {[1, 2, 5].map((value) => (
            <button
              key={value}
              type="button"
              className={`segment${speed === value ? ' active' : ''}`}
              onClick={() => setSpeed(value)}
            >
              {value}x
            </button>
          ))}
        </div>
      </div>

      <div className="vc-group">
        <span className="vc-label">Cámara</span>
        <div className="segmented compact">
          {PRESETS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={`segment${cameraPreset === value ? ' active' : ''}`}
              disabled={value === 'follow' && selected === null}
              onClick={() => setCameraPreset(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="vc-group">
        <span className="vc-label">Impacto</span>
        <div className="segmented compact">
          <button
            type="button"
            className={`segment${impactCam ? ' active' : ''}`}
            onClick={() => setImpactCam(true)}
          >
            Sí
          </button>
          <button
            type="button"
            className={`segment${!impactCam ? ' active' : ''}`}
            onClick={() => setImpactCam(false)}
          >
            No
          </button>
        </div>
      </div>

      <div className="vc-group">
        <span className="vc-label">Calidad</span>
        <div className="segmented compact">
          {QUALITIES.map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={`segment${quality === value ? ' active' : ''}`}
              onClick={() => setQuality(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
