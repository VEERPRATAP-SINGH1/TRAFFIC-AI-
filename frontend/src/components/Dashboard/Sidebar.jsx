import { NavLink } from 'react-router-dom'
import { useTrafficStore } from '../../store/trafficStore'

const NAV = [
  { to: '/',           icon: '⬡', label: 'Dashboard' },
  { to: '/analytics',  icon: '◈', label: 'Analytics' },
  { to: '/map',        icon: '◉', label: 'City Map' },
  { to: '/controls',   icon: '◧', label: 'Controls' },
  { to: '/simulation', icon: '◈', label: 'Simulation' },
]

export default function Sidebar() {
  const { simulationMode, connectionStatus } = useTrafficStore()
  const connectedCount = Object.values(connectionStatus).filter(s => s === 'connected').length

  return (
    <aside className="w-16 lg:w-56 bg-surface-800 border-r border-[#1E2840] flex flex-col shrink-0 z-10">
      {/* Logo */}
      <div className="h-14 flex items-center px-3 lg:px-4 border-b border-[#1E2840]">
        <div className="w-8 h-8 rounded-lg bg-accent-cyan/20 border border-accent-cyan/40 flex items-center justify-center text-accent-cyan text-sm font-bold shrink-0">
          TS
        </div>
        <span className="hidden lg:block ml-3 font-display font-semibold text-sm text-white tracking-wide">
          TrafficAI
        </span>
      </div>

      {/* Simulation badge */}
      {simulationMode && (
        <div className="hidden lg:flex mx-3 mt-3 items-center gap-2 bg-amber-500/10 border border-amber-500/30 rounded px-2 py-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse-slow" />
          <span className="text-amber-400 text-xs font-mono">SIM MODE</span>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 py-3 space-y-0.5 px-2">
        {NAV.map(({ to, icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 px-2 py-2.5 rounded-lg text-sm transition-all duration-150
               ${isActive
                 ? 'bg-accent-cyan/10 text-accent-cyan border border-accent-cyan/20'
                 : 'text-slate-400 hover:bg-surface-700 hover:text-slate-200'}`
            }
          >
            <span className="text-base w-5 text-center shrink-0">{icon}</span>
            <span className="hidden lg:block font-medium">{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Status footer */}
      <div className="hidden lg:block p-3 border-t border-[#1E2840]">
        <div className="text-xs text-slate-500 font-mono space-y-1">
          <div className="flex justify-between">
            <span>NODES</span>
            <span className="text-accent-cyan">{connectedCount}/4</span>
          </div>
          <div className="flex justify-between">
            <span>STATUS</span>
            <span className={connectedCount > 0 ? 'text-signal-green' : 'text-signal-red'}>
              {connectedCount > 0 ? 'ONLINE' : 'OFFLINE'}
            </span>
          </div>
        </div>
      </div>
    </aside>
  )
}
