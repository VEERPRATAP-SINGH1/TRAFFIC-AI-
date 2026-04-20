/**
 * SignalDisplay — Per-lane traffic light visualization
 * Shows signal phase, green time countdown, and density bar.
 */

const PHASE_CONFIG = {
  GREEN:  { color: '#34C759', glow: 'glow-green',  label: 'GO' },
  YELLOW: { color: '#FF9F0A', glow: 'glow-yellow', label: 'WAIT' },
  RED:    { color: '#FF3B30', glow: 'glow-red',    label: 'STOP' },
}

const DIRECTION_LABELS = {
  N: '↑ North', S: '↓ South', E: '→ East', W: '← West',
  NE: '↗ NE', NW: '↖ NW', SE: '↘ SE', SW: '↙ SW',
}

export function SignalLight({ phase }) {
  const cfg = PHASE_CONFIG[phase] ?? PHASE_CONFIG.RED
  return (
    <div className="flex flex-col items-center gap-1.5 bg-surface-700 rounded-xl p-2 border border-[#2A3555] w-12">
      {['RED', 'YELLOW', 'GREEN'].map(p => (
        <div
          key={p}
          className={`w-7 h-7 rounded-full transition-all duration-300 ${
            p === phase ? cfg.glow : ''
          }`}
          style={{
            background: p === phase ? PHASE_CONFIG[p].color : '#1E2840',
            opacity: p === phase ? 1 : 0.25,
          }}
        />
      ))}
    </div>
  )
}

export function LaneCard({ lane }) {
  if (!lane) return null
  const phaseCfg = PHASE_CONFIG[lane.signal] ?? PHASE_CONFIG.RED
  const densityPct = Math.round((lane.density ?? 0) * 100)
  const densityColor =
    densityPct > 75 ? '#FF3B30' : densityPct > 50 ? '#FF9F0A' : '#34C759'

  return (
    <div className="bg-surface-700 border border-[#2A3555] rounded-xl p-3 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div>
          <span className="text-xs font-mono text-slate-400">{DIRECTION_LABELS[lane.lane_id] ?? lane.lane_id}</span>
          {lane.emergency_detected && (
            <span className="ml-2 text-xs bg-red-500/20 text-red-400 border border-red-500/30 rounded px-1.5 py-0.5 animate-pulse">
              🚨 EMERGENCY
            </span>
          )}
        </div>
        <span
          className="text-xs font-bold font-mono px-2 py-0.5 rounded"
          style={{ background: phaseCfg.color + '22', color: phaseCfg.color }}
        >
          {phaseCfg.label}
        </span>
      </div>

      <div className="flex gap-3">
        <SignalLight phase={lane.signal} />

        <div className="flex-1 space-y-2">
          {/* Density bar */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-500 font-mono">DENSITY</span>
              <span className="font-mono font-semibold" style={{ color: densityColor }}>
                {densityPct}%
              </span>
            </div>
            <div className="h-2 bg-surface-900 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full density-fill"
                style={{ width: `${densityPct}%`, background: densityColor }}
              />
            </div>
          </div>

          {/* Metrics row */}
          <div className="grid grid-cols-3 gap-1">
            <Metric label="VEHICLES" value={lane.vehicle_count ?? 0} />
            <Metric label="QUEUE" value={`${Math.round(lane.queue_length ?? 0)}m`} />
            <Metric label="SPEED" value={`${Math.round(lane.avg_speed ?? 0)}km/h`} />
          </div>

          {/* Green countdown */}
          {lane.signal === 'GREEN' && (lane.green_time_remaining ?? 0) > 0 && (
            <div className="text-center">
              <span className="text-xs font-mono text-signal-green">
                ⏱ {Math.ceil(lane.green_time_remaining)}s remaining
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function Metric({ label, value }) {
  return (
    <div className="bg-surface-900 rounded px-1.5 py-1 text-center">
      <div className="text-[9px] font-mono text-slate-500 leading-none mb-0.5">{label}</div>
      <div className="text-xs font-mono font-semibold text-slate-200">{value}</div>
    </div>
  )
}

export default function SignalDisplay({ intersectionId, state }) {
  if (!state) {
    return (
      <div className="grid grid-cols-2 gap-3">
        {['N', 'S', 'E', 'W'].map(d => (
          <div key={d} className="bg-surface-700 border border-[#2A3555] rounded-xl p-3 h-28 animate-pulse" />
        ))}
      </div>
    )
  }
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {state.lanes?.map(lane => <LaneCard key={lane.lane_id} lane={lane} />)}
    </div>
  )
}
