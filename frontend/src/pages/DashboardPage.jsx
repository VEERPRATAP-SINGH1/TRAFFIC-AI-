// src/pages/DashboardPage.jsx
import { useTrafficStore } from '../store/trafficStore'
import SignalDisplay from '../components/SignalDisplay/SignalDisplay'
import AnalyticsDashboard from '../components/Analytics/AnalyticsDashboard'

export default function DashboardPage() {
  const { intersections, selectedId, setSelectedId, signalStates, simulationMode } = useTrafficStore()
  const state = signalStates[selectedId]

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Intersection tabs */}
      <div className="flex gap-2 flex-wrap">
        {intersections.map(i => (
          <button
            key={i.id}
            onClick={() => setSelectedId(i.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition-all ${
              selectedId === i.id
                ? 'bg-accent-cyan/10 border-accent-cyan/40 text-accent-cyan'
                : 'bg-surface-800 border-[#1E2840] text-slate-400 hover:border-slate-500'
            }`}
          >
            {i.id} — {i.name.split('×')[0].trim()}
          </button>
        ))}
      </div>

      {/* Selected intersection header */}
      <div className="bg-surface-800 border border-[#1E2840] rounded-xl p-4">
        <div className="flex items-center justify-between mb-1">
          <h2 className="font-display font-semibold text-white">
            {intersections.find(i => i.id === selectedId)?.name}
          </h2>
          <div className="flex items-center gap-2">
            {simulationMode && <span className="text-xs font-mono text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded">SIMULATION</span>}
            {state && <span className="text-xs font-mono text-signal-green">● LIVE</span>}
          </div>
        </div>
        <p className="text-xs text-slate-500 font-mono">Intersection ID: {selectedId}</p>
      </div>

      {/* Signal display */}
      <div className="bg-surface-800 border border-[#1E2840] rounded-xl p-4">
        <h3 className="text-sm font-display font-semibold text-white mb-3">Signal States</h3>
        <SignalDisplay intersectionId={selectedId} state={state} />
      </div>

      {/* Cycle budget bar */}
      {state && (
        <div className="bg-surface-800 border border-[#1E2840] rounded-xl p-4">
          <h3 className="text-sm font-display font-semibold text-white mb-3">Green Time Allocation</h3>
          <div className="space-y-2">
            {Object.entries(state.green_times ?? {}).map(([lane, seconds]) => {
              const pct = (seconds / (state.cycle_budget ?? 120)) * 100
              return (
                <div key={lane} className="flex items-center gap-3">
                  <span className="text-xs font-mono text-slate-400 w-6">{lane}</span>
                  <div className="flex-1 h-2 bg-surface-900 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-accent-cyan rounded-full density-fill"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-xs font-mono text-accent-cyan w-10 text-right">{seconds.toFixed(0)}s</span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Quick analytics */}
      <AnalyticsDashboard intersectionId={selectedId} />
    </div>
  )
}
