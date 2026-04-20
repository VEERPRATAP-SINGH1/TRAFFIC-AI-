/**
 * Analytics Charts — Hourly/Weekly density trends and KPI cards
 */
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid, ReferenceLine,
} from 'recharts'
import { useEffect } from 'react'
import { useTrafficStore } from '../../store/trafficStore'

const TOOLTIP_STYLE = {
  contentStyle: { background: '#161D33', border: '1px solid #2A3555', borderRadius: 8, fontSize: 12 },
  labelStyle: { color: '#94A3B8', fontFamily: 'JetBrains Mono' },
  itemStyle: { color: '#00D4FF' },
}

export function HourlyChart({ data }) {
  if (!data) return <ChartSkeleton />
  return (
    <ResponsiveContainer width="100%" height={180}>
      <AreaChart data={data.hourly_profile} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
        <defs>
          <linearGradient id="densityGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%"  stopColor="#00D4FF" stopOpacity={0.25} />
            <stop offset="95%" stopColor="#00D4FF" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#1E2840" />
        <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 10 }} interval={3} />
        <YAxis domain={[0, 1]} tick={{ fill: '#64748B', fontSize: 10 }}
               tickFormatter={v => `${(v * 100).toFixed(0)}%`} />
        <Tooltip {...TOOLTIP_STYLE}
                 formatter={v => [`${(v * 100).toFixed(1)}%`, 'Density']} />
        <ReferenceLine y={0.75} stroke="#FF3B30" strokeDasharray="4 2"
                       label={{ value: 'High', fill: '#FF3B30', fontSize: 10, position: 'right' }} />
        <Area type="monotone" dataKey="density" stroke="#00D4FF" fill="url(#densityGrad)"
              strokeWidth={2} dot={false} activeDot={{ r: 4, fill: '#00D4FF' }} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

export function WeeklyChart({ data }) {
  if (!data) return <ChartSkeleton />
  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={data.weekly} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1E2840" />
        <XAxis dataKey="day" tick={{ fill: '#64748B', fontSize: 10 }} />
        <YAxis domain={[0, 1]} tick={{ fill: '#64748B', fontSize: 10 }}
               tickFormatter={v => `${(v * 100).toFixed(0)}%`} />
        <Tooltip {...TOOLTIP_STYLE}
                 formatter={v => [`${(v * 100).toFixed(1)}%`, 'Avg Density']} />
        <Bar dataKey="avg_density" fill="#0A84FF" radius={[3, 3, 0, 0]} />
        <Bar dataKey="peak_density" fill="#BF5AF2" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function KPICards({ data }) {
  if (!data) return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {[...Array(4)].map((_, i) => <div key={i} className="h-20 bg-surface-700 rounded-xl animate-pulse" />)}
    </div>
  )
  const kpi = data?.kpis

  const items = [
  { 
    label: 'Wait Time ↓', 
    value: kpi?.avg_wait_time_reduction_pct != null 
      ? `${kpi.avg_wait_time_reduction_pct}%` 
      : '--', 
    color: '#34C759', 
    icon: '⏱' 
  },
  { 
    label: 'Throughput ↑', 
    value: kpi?.throughput_improvement_pct != null 
      ? `${kpi.throughput_improvement_pct}%` 
      : '--', 
    color: '#00D4FF', 
    icon: '🚗' 
  },
  { 
    label: 'Idle Time ↓', 
    value: kpi?.idle_time_reduction_pct != null 
      ? `${kpi.idle_time_reduction_pct}%` 
      : '--', 
    color: '#BF5AF2', 
    icon: '⛽' 
  },
  { 
    label: 'Emergency',   
    value: kpi?.emergency_response_avg_seconds != null 
      ? `${kpi.emergency_response_avg_seconds}s` 
      : '--', 
    color: '#FF3B30', 
    icon: '🚨' 
  },
]
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {items.map(({ label, value, color, icon }) => (
        <div key={label} className="bg-surface-700 border border-[#2A3555] rounded-xl p-3">
          <div className="flex items-center gap-2 mb-2">
            <span>{icon}</span>
            <span className="text-xs text-slate-400 font-mono">{label}</span>
          </div>
          <div className="text-2xl font-display font-bold" style={{ color }}>{value}</div>
          <div className="text-xs text-slate-500 mt-0.5">vs static signals</div>
        </div>
      ))}
    </div>
  )
}

function ChartSkeleton() {
  return <div className="h-44 bg-surface-700 rounded-xl animate-pulse" />
}

export default function AnalyticsDashboard({ intersectionId }) {
  const { analytics, fetchAnalytics } = useTrafficStore()
  const data = analytics[intersectionId]

  useEffect(() => {
    if (intersectionId) fetchAnalytics(intersectionId)
  }, [intersectionId])

  return (
    <div className="space-y-4">
      <KPICards data={data} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="24-Hour Density Profile" subtitle="Today">
          <HourlyChart data={data?.hourly} />
        </ChartCard>
        <ChartCard title="Weekly Traffic Trend" subtitle="Last 7 days">
          <WeeklyChart data={data?.weekly} />
        </ChartCard>
      </div>
    </div>
  )
}

function ChartCard({ title, subtitle, children }) {
  return (
    <div className="bg-surface-800 border border-[#1E2840] rounded-xl p-4">
      <div className="flex justify-between items-center mb-3">
        <h3 className="text-sm font-display font-semibold text-white">{title}</h3>
        <span className="text-xs font-mono text-slate-500">{subtitle}</span>
      </div>
      {children}
    </div>
  )
}
