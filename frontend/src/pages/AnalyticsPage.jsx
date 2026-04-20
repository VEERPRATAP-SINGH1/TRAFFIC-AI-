// ── Analytics Page ────────────────────────────────────────────────────────────
import { useTrafficStore } from '../store/trafficStore'
import AnalyticsDashboard from '../components/Analytics/AnalyticsDashboard'

export function AnalyticsPage() {
  const { intersections, selectedId, setSelectedId } = useTrafficStore()
  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-display font-semibold text-white">Traffic Analytics</h2>
        <select
          value={selectedId}
          onChange={e => setSelectedId(e.target.value)}
          className="bg-surface-800 border border-[#1E2840] rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none"
        >
          {intersections.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
        </select>
      </div>
      <AnalyticsDashboard intersectionId={selectedId} />
    </div>
  )
}

// ── Controls Page ─────────────────────────────────────────────────────────────
import ControlsPanel from '../components/Controls/ControlsPanel'
export function ControlsPage() {
  return (
    <div className="animate-fade-in">
      <h2 className="text-lg font-display font-semibold text-white mb-4">Operator Controls</h2>
      <ControlsPanel />
    </div>
  )
}

// ── Map Page ──────────────────────────────────────────────────────────────────
export function MapPage() {
  const { intersections, signalStates } = useTrafficStore()
  return (
    <div className="animate-fade-in space-y-4">
      <h2 className="text-lg font-display font-semibold text-white">City Intersection Map</h2>
      <div className="bg-surface-800 border border-[#1E2840] rounded-xl p-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {intersections.map(i => {
            const state = signalStates[i.id]
            const avgDensity = state
              ? (state.lanes?.reduce((s, l) => s + (l.density ?? 0), 0) / (state.lanes?.length || 1))
              : 0
            const risk = avgDensity > 0.75 ? 'HIGH' : avgDensity > 0.45 ? 'MEDIUM' : 'LOW'
            const riskColor = { HIGH: '#FF3B30', MEDIUM: '#FF9F0A', LOW: '#34C759' }[risk]
            return (
              <div key={i.id} className="bg-surface-700 border border-[#2A3555] rounded-xl p-3">
                <div className="flex justify-between items-start mb-2">
                  <span className="text-xs font-mono text-slate-400">{i.id}</span>
                  <span className="text-xs font-bold" style={{ color: riskColor }}>{risk}</span>
                </div>
                <p className="text-xs font-semibold text-white leading-tight">{i.name}</p>
                <div className="mt-2 h-1.5 bg-surface-900 rounded-full overflow-hidden">
                  <div className="h-full rounded-full density-fill"
                    style={{ width: `${Math.round(avgDensity * 100)}%`, background: riskColor }} />
                </div>
                <p className="text-xs font-mono text-slate-500 mt-1">
                  {Math.round(avgDensity * 100)}% density
                </p>
              </div>
            )
          })}
        </div>
        <div className="mt-4 bg-surface-700 rounded-xl p-4 text-center text-slate-500 text-sm font-mono">
          📍 Interactive Leaflet map renders with live intersection data
          <br />
          <span className="text-xs">Integrate react-leaflet with GeoJSON overlays in production</span>
        </div>
      </div>
    </div>
  )
}

// ── Simulation Page ───────────────────────────────────────────────────────────
export function SimulationPage() {
  const { simulationMode, toggleSimulation } = useTrafficStore()
  const scenarios = [
    { id: 'normal',      label: 'Normal Flow',      desc: 'Typical weekday off-peak traffic' },
    { id: 'peak_morning',label: 'Morning Rush',      desc: '8–10 AM peak, high density all lanes' },
    { id: 'peak_evening',label: 'Evening Rush',      desc: '5–8 PM peak, bidirectional surge' },
    { id: 'incident',    label: 'Road Incident',     desc: 'Lane closure, emergency response' },
    { id: 'green_wave',  label: 'Green Wave',        desc: 'Coordinated corridor progression' },
  ]

  return (
    <div className="animate-fade-in space-y-4 max-w-3xl">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-display font-semibold text-white">Simulation Mode</h2>
        <button
          onClick={() => toggleSimulation(!simulationMode)}
          className={`px-4 py-2 rounded-lg text-sm font-semibold border transition-all ${
            simulationMode
              ? 'bg-signal-green/10 border-signal-green/40 text-signal-green'
              : 'bg-surface-700 border-[#2A3555] text-slate-400'
          }`}
        >
          {simulationMode ? '● SIMULATION ACTIVE' : '○ Enable Simulation'}
        </button>
      </div>

      <div className="bg-surface-800 border border-[#1E2840] rounded-xl p-4">
        <p className="text-xs text-slate-400 mb-4 font-mono">
          Simulation mode generates synthetic traffic data without requiring real CCTV feeds.
          Use to test the adaptive algorithm, train operators, and demonstrate the system.
        </p>
        <div className="space-y-2">
          {scenarios.map(s => (
            <button key={s.id}
              onClick={() => toggleSimulation(true)}
              className="w-full text-left flex items-center gap-3 p-3 bg-surface-700 border border-[#2A3555] rounded-xl hover:border-accent-cyan/30 transition-all"
            >
              <div className="w-2 h-2 rounded-full bg-accent-cyan/40" />
              <div>
                <p className="text-sm font-semibold text-white">{s.label}</p>
                <p className="text-xs text-slate-500">{s.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

export default AnalyticsPage
