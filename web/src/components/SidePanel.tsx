import { useStore, type SideTab } from '../store/useStore'
import { EventLog } from './EventLog'
import { Legend } from './Legend'
import { ThreatInspector } from './ThreatInspector'

const TABS: { id: SideTab; label: string }[] = [
  { id: 'events', label: 'Eventos' },
  { id: 'legend', label: 'Leyenda' },
  { id: 'inspector', label: 'Inspector' },
]

export function SidePanel() {
  const tab = useStore((state) => state.sideTab)
  const setTab = useStore((state) => state.setSideTab)
  const selected = useStore((state) => state.selectedThreatId)

  return (
    <section className="panel side-panel">
      <div className="side-tabs">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`side-tab${tab === item.id ? ' active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
            {item.id === 'inspector' && selected !== null && <span className="tab-dot" />}
          </button>
        ))}
      </div>
      <div className="panel-body side-body">
        {tab === 'events' && <EventLog />}
        {tab === 'legend' && <Legend />}
        {tab === 'inspector' && <ThreatInspector />}
      </div>
    </section>
  )
}
