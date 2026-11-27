import { useStore, type CameraPreset, type Quality } from '../store/useStore'

export function ViewControls() {
  const speed = useStore((state) => state.speed)
  const setSpeed = useStore((state) => state.setSpeed)
  const quality = useStore((state) => state.quality)
  const setQuality = useStore((state) => state.setQuality)
  const cameraPreset = useStore((state) => state.cameraPreset)
  const setCameraPreset = useStore((state) => state.setCameraPreset)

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
          {(
            [
              ['cinematic', 'Cine'],
              ['top', 'Cenital'],
              ['chase', 'Persec.'],
            ] as [CameraPreset, string][]
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={`segment${cameraPreset === value ? ' active' : ''}`}
              onClick={() => setCameraPreset(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="vc-group">
        <span className="vc-label">Calidad</span>
        <div className="segmented compact">
          {(
            [
              ['high', 'Alta'],
              ['medium', 'Media'],
              ['low', 'Baja'],
            ] as [Quality, string][]
          ).map(([value, label]) => (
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
