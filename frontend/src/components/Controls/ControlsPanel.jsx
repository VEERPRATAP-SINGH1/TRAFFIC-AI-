/**
 * Controls Panel — Manual override and system settings
 */
import { useState } from 'react'
import toast from 'react-hot-toast'
import { useTrafficStore } from '../../store/trafficStore'

export default function ControlsPanel() {
  const { intersections, selectedId, setSelectedId, applyOverrideREST, signalStates } = useTrafficStore()
  const [laneId, setLaneId] = useState('N')
  const [duration, setDuration] = useState(30)
  const [reason, setReason] = useState('')
  const [loading, setLoading] = useState(false)

  const lanes = signalStates[selectedId]?.lanes?.map(l => l.lane_id) ?? ['N', 'S', 'E', 'W']

  const handleOverride = async () => {
    if (duration < 5 || duration > 180) {
      toast.error('Duration must be between 5 and 180 seconds')
      return
    }
    setLoading(true)
    try {
      await applyOverrideREST(selectedId, laneId, duration, reason || 'Manual operator override')
      toast.success(`Override applied: Lane ${laneId} → ${duration}s green`, { icon: '🚦' })
      setReason('')
    } catch (e) {
      toast.error('Override failed — check connection')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4 max-w-2xl">
      {/* Warning banner */}
      <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 flex gap-3">
        <span className="text-amber-400 text-lg">⚠</span>
        <div>
          <p className="text-xs font-semibold text-amber-400">OPERATOR OVERRIDE MODE</p>
          <p className="text-xs text-slate-400 mt-0.5">
            Manual overrides temporarily bypass the AI engine. Use only for incidents, emergencies, or VIP movement.
          </p>
        </div>
      </div>

      {/* Override form */}
      <div className="bg-surface-800 border border-[#1E2840] rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-display font-semibold text-white">Issue Manual Override</h3>

        {/* Intersection selector */}
        <div>
          <label className="text-xs font-mono text-slate-400 block mb-1.5">INTERSECTION</label>
          <select
            value={selectedId}
            onChange={e => setSelectedId(e.target.value)}
            className="w-full bg-surface-700 border border-[#2A3555] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-accent-cyan/50"
          >
            {intersections.map(i => (
              <option key={i.id} value={i.id}>{i.name}</option>
            ))}
          </select>
        </div>

        {/* Lane selector */}
        <div>
          <label className="text-xs font-mono text-slate-400 block mb-1.5">LANE</label>
          <div className="flex gap-2">
            {lanes.map(l => (
              <button
                key={l}
                onClick={() => setLaneId(l)}
                className={`flex-1 py-2 rounded-lg text-sm font-mono font-semibold border transition-all ${
                  laneId === l
                    ? 'bg-accent-cyan/10 border-accent-cyan/40 text-accent-cyan'
                    : 'bg-surface-700 border-[#2A3555] text-slate-400 hover:border-slate-500'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        {/* Duration slider */}
        <div>
          <label className="text-xs font-mono text-slate-400 block mb-1.5">
            OVERRIDE DURATION: <span className="text-accent-cyan">{duration}s</span>
          </label>
          <input
            type="range" min={5} max={180} step={5}
            value={duration}
            onChange={e => setDuration(Number(e.target.value))}
            className="w-full accent-[#00D4FF]"
          />
          <div className="flex justify-between text-xs font-mono text-slate-600 mt-1">
            <span>5s</span><span>90s</span><span>180s</span>
          </div>
        </div>

        {/* Reason */}
        <div>
          <label className="text-xs font-mono text-slate-400 block mb-1.5">REASON (OPTIONAL)</label>
          <input
            type="text"
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder="e.g. VIP convoy, accident, event traffic..."
            className="w-full bg-surface-700 border border-[#2A3555] rounded-lg px-3 py-2 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-accent-cyan/50"
          />
        </div>

        <button
          onClick={handleOverride}
          disabled={loading}
          className="w-full bg-accent-cyan/10 hover:bg-accent-cyan/20 border border-accent-cyan/40 text-accent-cyan font-semibold py-2.5 rounded-lg text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed font-display"
        >
          {loading ? '⏳ Applying...' : '🚦 Apply Override'}
        </button>
      </div>

      {/* Quick presets */}
      <div className="bg-surface-800 border border-[#1E2840] rounded-xl p-4">
        <h3 className="text-xs font-mono text-slate-400 mb-3">QUICK PRESETS</h3>
        <div className="grid grid-cols-2 gap-2">
          {[
            { label: '🚨 Emergency Clear', lane: 'N', dur: 90 },
            { label: '🎗️ VIP Protocol',   lane: 'E', dur: 60 },
            { label: '🏫 School Hours',   lane: 'S', dur: 45 },
            { label: '🔧 Maintenance',    lane: 'W', dur: 120 },
          ].map(({ label, lane, dur }) => (
            <button
              key={label}
              onClick={() => { setLaneId(lane); setDuration(dur); setReason(label) }}
              className="text-left px-3 py-2 bg-surface-700 border border-[#2A3555] rounded-lg text-xs text-slate-300 hover:border-accent-cyan/30 transition-all"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
