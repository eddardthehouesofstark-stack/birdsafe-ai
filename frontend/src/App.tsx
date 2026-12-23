
import { useEffect, useRef, useState } from 'react'
import {
    Activity, AlertTriangle, AudioLines, Bird, Camera,
  ChevronRight, CircleHelp, Eye, LayoutDashboard, Menu,
  Radio, Settings, Shield, ShieldCheck, SlidersHorizontal,
  Volume2, VolumeX, X, Zap
} from 'lucide-react'

const API = 'http://127.0.0.1:8000'

type EventRecord = {
  id: string
  time: string
  risk: string
  location: string
  confidence: string
  status: string
  bird_id?: number
  distance?: number | null
}

type ApiStatus = {
  monitoring: boolean
  status: string
  camera: string
  birds_detected: number
  high_risk: number
  last_warning: string | null
  error: string | null
}

const emptyStatus: ApiStatus = {
  monitoring: false,
  status: 'offline',
  camera: 'Camera 0',
  birds_detected: 0,
  high_risk: 0,
  last_warning: null,
  error: null,
}

function formatTime(value: string) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleTimeString()
}

function playWarning() {
  try {
    const context = new window.AudioContext()
    const oscillator = context.createOscillator()
    const gain = context.createGain()

    oscillator.type = 'sine'
    oscillator.frequency.value = 1000
    gain.gain.value = 0.12

    oscillator.connect(gain)
    gain.connect(context.destination)

    oscillator.start()
    oscillator.stop(context.currentTime + 0.35)
    oscillator.onended = () => context.close()
  } catch {
    // Audio may be unavailable or blocked by browser permissions.
  }
}

function App() {
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [activeTab, setActiveTab] = useState('Overview')
  const [mobileMenu, setMobileMenu] = useState(false)
  const [apiStatus, setApiStatus] = useState<ApiStatus>(emptyStatus)
  const [events, setEvents] = useState<EventRecord[]>([])
  const [selectedEvent, setSelectedEvent] = useState<EventRecord | null>(null)
  const [apiError, setApiError] = useState('')
  const [busy, setBusy] = useState(false)

  const previousWarning = useRef<string | null>(null)

  const monitoring =
    apiStatus.monitoring ||
    apiStatus.status === 'starting' ||
    apiStatus.status === 'live'

  const navigation = [
    { name: 'Overview', icon: LayoutDashboard },
    { name: 'Live monitoring', icon: Camera },
    { name: 'Detection history', icon: Activity },
    { name: 'Settings', icon: Settings },
  ]

  const riskColor = (risk: string) => {
    if (risk === 'HIGH') return 'high'
    if (risk === 'MEDIUM') return 'medium'
    return 'low'
  }

  async function refreshData() {
    try {
      const [statusResponse, eventsResponse] = await Promise.all([
        fetch(`${API}/api/status`),
        fetch(`${API}/api/events`),
      ])

      if (!statusResponse.ok || !eventsResponse.ok) {
        throw new Error('Backend request failed')
      }

      const status: ApiStatus = await statusResponse.json()
      const rawEvents = await eventsResponse.json()

      const mappedEvents: EventRecord[] = rawEvents.map((event: {
        id: string
        bird_id: number
        risk: string
        distance: number | null
        time: string
        type: string
      }) => ({
        id: event.id,
        bird_id: event.bird_id,
        risk: event.risk,
        distance: event.distance,
        time: formatTime(event.time),
        location: 'Configured glass zone',
        confidence: 'Unavailable',
        status: event.type,
      }))

      setApiStatus(status)
      setEvents(mappedEvents)
      setApiError(status.error || '')

      if (mappedEvents.length > 0) {
        const newest = mappedEvents[0]

        if (
          previousWarning.current !== null &&
          previousWarning.current !== newest.id &&
          soundEnabled
        ) {
          playWarning()
        }

        previousWarning.current = newest.id
        setSelectedEvent(current =>
          current && mappedEvents.some(event => event.id === current.id)
            ? current
            : newest
        )
      }
    } catch {
      setApiError('Cannot connect to FastAPI. Check that the backend is running.')
    }
  }

  useEffect(() => {
    refreshData()
    const interval = window.setInterval(refreshData, 1500)

    return () => window.clearInterval(interval)
  }, [soundEnabled])

  async function startMonitoring() {
    setBusy(true)
    setApiError('')

    try {
      const response = await fetch(`${API}/api/start`, {
        method: 'POST',
      })

      if (!response.ok) throw new Error('Could not start monitoring')

      await refreshData()
    } catch (error) {
      setApiError(
        error instanceof Error ? error.message : 'Could not start monitoring'
      )
    } finally {
      setBusy(false)
    }
  }

  async function stopMonitoring() {
    setBusy(true)

    try {
      const response = await fetch(`${API}/api/stop`, {
        method: 'POST',
      })

      if (!response.ok) throw new Error('Could not stop monitoring')

      await refreshData()
    } catch (error) {
      setApiError(
        error instanceof Error ? error.message : 'Could not stop monitoring'
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><Bird size={23} /></div>
          <div>
            <div className="brand-name">BirdSafe<span>AI</span></div>
            <div className="brand-subtitle">COLLISION PREVENTION</div>
          </div>
          <button className="mobile-close" onClick={() => setMobileMenu(false)}>
            <X />
          </button>
        </div>

        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace">
          <div className="workspace-icon"><Shield size={18} /></div>
          <div><strong>Building Alpha</strong><small>Primary location</small></div>
          <ChevronRight size={16} />
        </div>

        <div className="nav-label">MONITORING</div>
        <nav>
          {navigation.map(item => {
            const Icon = item.icon
            return (
              <button
                key={item.name}
                className={`nav-item ${activeTab === item.name ? 'nav-active' : ''}`}
                onClick={() => {
                  setActiveTab(item.name)
                  setMobileMenu(false)
                }}
              >
                <Icon size={18} />
                <span>{item.name}</span>
                {item.name === 'Live monitoring' && <span className="nav-dot" />}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="protection-card">
            <div className="protection-icon"><ShieldCheck size={19} /></div>
            <strong>Bird protection</strong>
            <p>Every detection helps build a safer environment for birds.</p>
            <span>PROTECTING WILDLIFE</span>
          </div>
          <div className="profile">
            <div className="avatar">BS</div>
            <div><strong>Building Admin</strong><small>Administrator</small></div>
            <Settings size={17} />
          </div>
        </div>
      </aside>

      {mobileMenu && (
        <div className="mobile-overlay" onClick={() => setMobileMenu(false)} />
      )}

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            <button className="mobile-menu-button" onClick={() => setMobileMenu(true)}>
              <Menu />
            </button>
            <span>Workspace</span>
            <ChevronRight size={15} />
            <strong>{activeTab}</strong>
          </div>
          <div className="topbar-right">
            <span className="system-status">
              <span className="status-dot" />
              {apiError ? 'CONNECTION ISSUE' : 'API CONNECTED'}
            </span>
            <button className="icon-button" title="Help">
              <CircleHelp size={19} />
            </button>
            <div className="avatar small-avatar">BS</div>
          </div>
        </header>

        <div className="page-container">
          <section className="page-heading">
            <div>
              <div className="eyebrow">WILDLIFE MONITORING / BUILDING ALPHA</div>
              <h1>{activeTab === 'Overview' ? 'Monitoring overview' : activeTab}</h1>
              <p>Monitor bird activity. Detect collision risks. Protect wildlife.</p>
            </div>
            <div className="heading-actions">
              <button
                className="secondary-button"
                onClick={() => setSoundEnabled(!soundEnabled)}
              >
                {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
                {soundEnabled ? 'Sound on' : 'Sound off'}
              </button>
              <button
                className={`primary-button ${monitoring ? 'stop-button' : ''}`}
                disabled={busy}
                onClick={monitoring ? stopMonitoring : startMonitoring}
              >
                <span className={`button-status ${monitoring ? 'running' : ''}`} />
                {busy ? 'Please wait...' : monitoring ? 'Stop monitoring' : 'Start monitoring'}
              </button>
            </div>
          </section>

          {apiError && (
            <div className="error-banner">
              <AlertTriangle size={17} />
              {apiError}
            </div>
          )}

          <section className="metrics-grid">
            <article className="metric-card">
              <div className="metric-top">
                <span>MONITORING STATUS</span>
                <div className="metric-icon green-icon"><Radio size={19} /></div>
              </div>
              <div className="metric-value status-value">
                {apiStatus.status === 'live' ? 'Active' :
                  apiStatus.status === 'starting' ? 'Starting' :
                    apiStatus.status === 'error' ? 'Error' : 'Standby'}
                <span className={`status-pill ${monitoring ? 'pill-active' : 'pill-idle'}`}>
                  {apiStatus.status.toUpperCase()}
                </span>
              </div>
              <div className="metric-foot">{apiStatus.camera}</div>
            </article>

            <article className="metric-card">
              <div className="metric-top">
                <span>BIRDS IN CURRENT FRAME</span>
                <div className="metric-icon"><Bird size={19} /></div>
              </div>
              <div className="metric-value">{apiStatus.birds_detected}</div>
              <div className="metric-foot">Live detector output</div>
            </article>

            <article className="metric-card">
              <div className="metric-top">
                <span>WARNING EVENTS</span>
                <div className="metric-icon amber-icon"><AlertTriangle size={19} /></div>
              </div>
              <div className="metric-value">{events.length}</div>
              <div className="metric-foot">Recorded warning events</div>
            </article>

            <article className="metric-card">
              <div className="metric-top">
                <span>HIGH-RISK BIRDS NOW</span>
                <div className="metric-icon red-icon"><Zap size={19} /></div>
              </div>
              <div className="metric-value">{apiStatus.high_risk}</div>
              <div className="metric-foot">Current frame risk estimate</div>
            </article>
          </section>

          <section className="monitoring-layout">
            <article className="panel camera-panel">
              <div className="panel-heading">
                <div>
                  <div className="panel-title">Live camera feed</div>
                  <div className="panel-description">
                    {apiStatus.camera} · Local webcam
                  </div>
                </div>
                <span className={`live-label ${monitoring ? 'live-on' : ''}`}>
                  <span />{monitoring ? 'LIVE' : 'STANDBY'}
                </span>
              </div>

              <div className="camera-view">
                {monitoring && apiStatus.status === 'live' ? (
                  <img
                    className="live-camera-image"
                    src={`${API}/api/stream`}
                    alt="Live webcam with bird detection overlays"
                  />
                ) : (
                  <div className="camera-placeholder">
                    <Camera size={30} />
                    <strong>
                      {apiStatus.status === 'starting'
                        ? 'Connecting to camera...'
                        : 'Camera feed not connected'}
                    </strong>
                    <span>
                      {apiStatus.status === 'error'
                        ? apiStatus.error
                        : 'Start monitoring to begin live detection.'}
                    </span>
                  </div>
                )}
                <div className="camera-bottom-label">
                  <span className="record-dot" />
                  {monitoring ? 'DETECTION ACTIVE' : 'CAMERA STANDBY'}
                  <span>LOCAL WEBCAM</span>
                </div>
              </div>

              <div className="camera-footer">
                <div>
                  <span className="legend-dot bird-legend" /> Bird detection
                  <span className="legend-dot zone-legend" /> Glass zone
                </div>
                <span className="text-button">YOLO11n detector</span>
              </div>
            </article>

            <article className="panel risk-panel">
              <div className="panel-heading">
                <div>
                  <div className="panel-title">Collision risk analysis</div>
                  <div className="panel-description">
                    Selected detection · {selectedEvent?.id || 'No event selected'}
                  </div>
                </div>
                <SlidersHorizontal size={18} className="muted-icon" />
              </div>

              {selectedEvent ? (
                <div className="risk-content">
                  <div className={`risk-banner ${riskColor(selectedEvent.risk)}`}>
                    <div>
                      <span>COLLISION RISK</span>
                      <strong>{selectedEvent.risk}</strong>
                    </div>
                    <div className="risk-symbol"><AlertTriangle size={24} /></div>
                  </div>
                  <div className="risk-detail">
                    <div className="detail-row">
                      <span>Bird tracking ID</span>
                      <strong>{selectedEvent.bird_id ?? '—'}</strong>
                    </div>
                    <div className="detail-row">
                      <span>Detection confidence</span>
                      <strong>{selectedEvent.confidence}</strong>
                    </div>
                    <div className="detail-row">
                      <span>Detected location</span>
                      <strong>{selectedEvent.location}</strong>
                    </div>
                    <div className="detail-row">
                      <span>Detection time</span>
                      <strong>{selectedEvent.time}</strong>
                    </div>
                    <div className="detail-row">
                      <span>Projected distance</span>
                      <strong>{selectedEvent.distance ?? 'Unavailable'}</strong>
                    </div>
                    <div className="detail-row">
                      <span>Event ID</span>
                      <strong>{selectedEvent.id}</strong>
                    </div>
                  </div>
                  <div className="prediction-note">
                    <Activity size={17} />
                    <div>
                      <strong>Trajectory prediction</strong>
                      <p>Risk is estimated using the bird's tracked movement and configured glass zone.</p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="empty-state">
                  No warning event yet. Start monitoring to receive detections.
                </div>
              )}
              <div className="risk-footer">
                <span><Eye size={15} /> Prototype risk estimate</span>
              </div>
            </article>
          </section>

          <section className="bottom-layout">
            <article className="panel events-panel">
              <div className="panel-heading">
                <div>
                  <div className="panel-title">Recent warning events</div>
                  <div className="panel-description">Events from the Python backend</div>
                </div>
                <button className="text-button" onClick={refreshData}>
                  Refresh <Activity size={14} />
                </button>
              </div>
              <div className="event-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>EVENT</th>
                      <th>LOCATION</th>
                      <th>RISK LEVEL</th>
                      <th>STATUS</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {events.map(event => (
                      <tr
                        key={event.id}
                        className={selectedEvent?.id === event.id ? 'selected-row' : ''}
                        onClick={() => setSelectedEvent(event)}
                      >
                        <td>
                          <strong>{event.id}</strong>
                          <small>{event.time}</small>
                        </td>
                        <td>{event.location}</td>
                        <td>
                          <span className={`risk-tag ${riskColor(event.risk)}`}>
                            {event.risk}
                          </span>
                        </td>
                        <td><span className="event-status">{event.status}</span></td>
                        <td><ChevronRight size={16} /></td>
                      </tr>
                    ))}
                    {events.length === 0 && (
                      <tr>
                        <td colSpan={5}>No warning events recorded yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </article>

            <article className="panel acoustic-panel">
              <div className="panel-heading">
                <div>
                  <div className="panel-title">Acoustic warning system</div>
                  <div className="panel-description">Browser-based supplementary alert</div>
                </div>
                <div className={`acoustic-indicator ${soundEnabled ? '' : 'disabled'}`} />
              </div>
              <div className="acoustic-body">
                <div className="sound-visual"><AudioLines size={30} /></div>
                <div>
                  <strong>{soundEnabled ? 'Audio enabled' : 'Audio muted'}</strong>
                  <p>
                    {soundEnabled
                      ? 'Browser tone plays when a new warning event arrives.'
                      : 'Browser warning audio is muted.'}
                  </p>
                </div>
              </div>
              <div className="acoustic-foot">
                <span><Volume2 size={15} /> Output channel</span>
                <strong>{soundEnabled ? 'Browser audio' : 'Muted'}</strong>
              </div>
              <button
                className="acoustic-toggle"
                onClick={() => setSoundEnabled(!soundEnabled)}
              >
                {soundEnabled ? 'Mute audio' : 'Enable audio'}
              </button>
            </article>
          </section>

          <footer className="page-footer">
            <span>BirdSafe AI <span className="footer-separator">·</span> Wildlife collision prevention prototype</span>
            <span>DETECTION ENGINE <strong>YOLO11n</strong> <span className="footer-separator">·</span> FASTAPI</span>
          </footer>
        </div>
      </main>
    </div>
  )
}

export default App
