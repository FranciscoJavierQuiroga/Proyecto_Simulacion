import { ControlPanel } from '../components/ControlPanel'
import { EventLog } from '../components/EventLog'
import { Hud } from '../components/Hud'
import { Legend } from '../components/Legend'
import { RadarInset } from '../components/RadarInset'
import { Timeline } from '../components/Timeline'
import { ViewControls } from '../components/ViewControls'
import { useStore } from '../store/useStore'
import { SceneCanvas } from '../scene/SceneCanvas'

export function ScenarioView() {
  const prepared = useStore((state) => state.prepared)
  const loading = useStore((state) => state.loading)

  return (
    <div className="view scenario-view">
      {prepared ? (
        <div className="scene-wrap">
          <SceneCanvas sim={prepared} />
        </div>
      ) : (
        <div className="empty" style={{ paddingTop: 120 }}>
          <h2 className="page-title">Preparando el escenario</h2>
          <p className="page-sub" style={{ margin: '10px auto 0' }}>
            Generando amenazas, trayectorias y cálculo de Monte Carlo inicial. Si el mensaje
            persiste, verifica que el backend esté corriendo en el puerto 8000.
          </p>
        </div>
      )}

      {loading && (
        <div className="loading-overlay">
          <div className="loading-card">
            <span className="spinner" />
            <span>Simulando trayectorias y evaluando la defensa…</span>
          </div>
        </div>
      )}

      <div className="scene-overlay overlay-top-left">
        <Hud />
        <Legend />
      </div>
      <div className="scene-overlay overlay-top-right">
        <ControlPanel />
      </div>
      <div className="scene-overlay overlay-bottom-left">
        <EventLog />
      </div>
      <div className="scene-overlay overlay-bottom-center">
        <section className="panel">
          <div className="panel-body">
            <ViewControls />
          </div>
        </section>
        <section className="panel">
          <div className="panel-body">
            <Timeline />
          </div>
        </section>
      </div>
      <div className="scene-overlay overlay-bottom-right">
        <RadarInset />
      </div>
    </div>
  )
}
