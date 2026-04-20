import { Routes, Route } from 'react-router-dom'
import Sidebar from './components/Dashboard/Sidebar'
import Header  from './components/Dashboard/Header'
import DashboardPage  from './pages/DashboardPage'
import AnalyticsPage  from './pages/AnalyticsPage'
import MapPage        from './pages/MapPage'
import ControlsPage   from './pages/ControlsPage'
import SimulationPage from './pages/SimulationPage'
import { useTrafficStore } from './store/trafficStore'
import { useEffect } from 'react'

export default function App() {
  const { initWebSocket } = useTrafficStore()

  useEffect(() => {
    // Connect to all intersection WebSockets on mount
    ['CHD-001', 'CHD-002', 'CHD-003', 'CHD-004'].forEach(id => initWebSocket(id))
  }, [])

  return (
    <div className="flex h-screen bg-surface-900 overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Header />
        <main className="flex-1 overflow-y-auto p-4">
          <Routes>
            <Route path="/"           element={<DashboardPage />} />
            <Route path="/analytics"  element={<AnalyticsPage />} />
            <Route path="/map"        element={<MapPage />} />
            <Route path="/controls"   element={<ControlsPage />} />
            <Route path="/simulation" element={<SimulationPage />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}
