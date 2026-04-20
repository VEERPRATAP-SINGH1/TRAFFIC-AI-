/**
 * Zustand Store — Global Traffic State
 * =======================================
 * Centralized reactive state for:
 *  - Per-intersection signal states (live via WebSocket)
 *  - Density readings
 *  - Analytics data
 *  - UI state (selected intersection, simulation mode, etc.)
 */

import { create } from 'zustand'
import axios from 'axios'

const API = import.meta.env.VITE_API_BASE ?? ''
const WS_BASE = import.meta.env.VITE_WS_BASE ?? `ws://${window.location.host}`

const DEFAULT_INTERSECTIONS = [
  { id: 'CHD-001', name: 'Madhya Marg × Sector 17',  lat: 30.7414, lng: 76.7682 },
  { id: 'CHD-002', name: 'Jan Marg × Sector 22',     lat: 30.7333, lng: 76.7794 },
  { id: 'CHD-003', name: 'Udyog Path × Sector 34',   lat: 30.7221, lng: 76.7685 },
  { id: 'CHD-004', name: 'Himalaya Marg × Sector 43',lat: 30.7071, lng: 76.7843 },
]

export const useTrafficStore = create((set, get) => ({
  // ── State ───────────────────────────────────────────────────────────────────
  intersections: DEFAULT_INTERSECTIONS,
  selectedId: 'CHD-001',
  signalStates: {},          // { [intersectionId]: { lanes: [], green_times: {} } }
  analytics: {},             // { [intersectionId]: { hourly, weekly, kpis } }
  connectionStatus: {},      // { [intersectionId]: 'connected'|'disconnected'|'error' }
  simulationMode: true,
  sockets: {},               // { [intersectionId]: WebSocket }
  alerts: [],                // emergency / congestion alerts

  // ── Selectors ───────────────────────────────────────────────────────────────
  getSelectedState: () => {
    const { signalStates, selectedId } = get()
    return signalStates[selectedId] ?? null
  },

  // ── Actions ─────────────────────────────────────────────────────────────────
  setSelectedId: (id) => set({ selectedId: id }),

  initWebSocket: (intersectionId) => {
    const { sockets } = get()
    if (sockets[intersectionId]) return  // already connected

    const wsUrl = `${WS_BASE}/ws/traffic/${intersectionId}`
    const ws = new WebSocket(wsUrl)

    ws.onopen = () => {
      set(s => ({
        connectionStatus: { ...s.connectionStatus, [intersectionId]: 'connected' }
      }))
    }

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data)
        if (msg.type === 'state_update') {
          set(s => ({
            signalStates: { ...s.signalStates, [intersectionId]: msg.payload },
            simulationMode: msg.payload.simulation_mode ?? s.simulationMode,
          }))
          // Check for emergency
          const emergencyLane = msg.payload.lanes?.find(l => l.emergency_detected)
          if (emergencyLane) {
            get().addAlert({
              type: 'EMERGENCY',
              intersection: intersectionId,
              lane: emergencyLane.lane_id,
              message: `Emergency vehicle detected on lane ${emergencyLane.lane_id}`,
            })
          }
        }
      } catch (e) { /* malformed message */ }
    }

    ws.onerror = () => {
      set(s => ({
        connectionStatus: { ...s.connectionStatus, [intersectionId]: 'error' }
      }))
    }

    ws.onclose = () => {
      set(s => ({
        connectionStatus: { ...s.connectionStatus, [intersectionId]: 'disconnected' },
        sockets: { ...s.sockets, [intersectionId]: null },
      }))
      // Reconnect after 3 seconds
      setTimeout(() => get().initWebSocket(intersectionId), 3000)
    }

    set(s => ({ sockets: { ...s.sockets, [intersectionId]: ws } }))
  },

  sendOverride: (intersectionId, laneId, duration) => {
    const { sockets } = get()
    const ws = sockets[intersectionId]
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'override', lane_id: laneId, duration }))
    }
  },

  // REST override (fallback)
  applyOverrideREST: async (intersectionId, laneId, duration, reason) => {
    try {
      await axios.post(`${API}/api/v1/manualOverride`, {
        intersection_id: intersectionId,
        lane_id: laneId,
        duration,
        reason,
      })
    } catch (e) {
      console.error('Override REST failed:', e)
    }
  },

  fetchAnalytics: async (intersectionId) => {
    try {
      const [hourly, weekly, kpis, predict] = await Promise.all([
        axios.get(`${API}/api/v1/analytics/hourly/${intersectionId}`),
        axios.get(`${API}/api/v1/analytics/weekly/${intersectionId}`),
        axios.get(`${API}/api/v1/analytics/kpi/${intersectionId}`),
        axios.get(`${API}/api/v1/analytics/predict/${intersectionId}?hours_ahead=6`),
      ])
      set(s => ({
        analytics: {
          ...s.analytics,
          [intersectionId]: {
            hourly: hourly.data,
            weekly: weekly.data,
            kpis:   kpis.data.kpis,
            predict: predict.data,
          },
        },
      }))
    } catch (e) {
      console.error('Analytics fetch failed:', e)
    }
  },

  toggleSimulation: async (enabled) => {
    try {
      await axios.post(`${API}/api/v1/simulation/control`, { enabled, scenario: 'normal' })
      set({ simulationMode: enabled })
    } catch (e) {
      set({ simulationMode: enabled }) // optimistic update for demo
    }
  },

  addAlert: (alert) => {
    const id = Date.now()
    set(s => ({ alerts: [{ ...alert, id, at: new Date() }, ...s.alerts].slice(0, 20) }))
    // Auto-clear after 10 seconds
    setTimeout(() => {
      set(s => ({ alerts: s.alerts.filter(a => a.id !== id) }))
    }, 10000)
  },

  dismissAlert: (id) => set(s => ({ alerts: s.alerts.filter(a => a.id !== id) })),
}))
