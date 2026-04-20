import { useTrafficStore } from '../../store/trafficStore'

export default function Header() {
  const { simulationMode, alerts, toggleSimulation } = useTrafficStore()
  const now = new Date().toLocaleString('en-IN', {
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    timeZone: 'Asia/Kolkata', hour12: false,
  })

  return (
    <header className="h-14 bg-surface-800 border-b border-[#1E2840] flex items-center px-4 gap-4 shrink-0">
      <div className="flex-1">
        <h1 className="text-sm font-display font-semibold text-white">
          Chandigarh Adaptive Traffic Control Centre
        </h1>
        <p className="text-xs text-slate-500 font-mono">IST {now}</p>
      </div>

      {/* Alert count */}
      {alerts.length > 0 && (
        <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/30 rounded px-3 py-1.5 animate-fade-in">
          <span className="w-1.5 h-1.5 rounded-full bg-signal-red animate-pulse" />
          <span className="text-signal-red text-xs font-mono">{alerts.length} ALERT{alerts.length > 1 ? 'S' : ''}</span>
        </div>
      )}

      {/* Simulation toggle */}
      <button
        onClick={() => toggleSimulation(!simulationMode)}
        className={`flex items-center gap-2 text-xs font-mono px-3 py-1.5 rounded border transition-all ${
          simulationMode
            ? 'bg-amber-500/10 border-amber-500/30 text-amber-400 hover:bg-amber-500/20'
            : 'bg-surface-700 border-[#2A3555] text-slate-400 hover:border-accent-cyan/40'
        }`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${simulationMode ? 'bg-amber-400 animate-pulse' : 'bg-slate-500'}`} />
        {simulationMode ? 'SIMULATION' : 'LIVE'}
      </button>

      {/* System status */}
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-signal-green animate-pulse-slow" />
        <span className="text-xs font-mono text-signal-green hidden sm:block">SYSTEM ACTIVE</span>
      </div>
    </header>
  )
}
