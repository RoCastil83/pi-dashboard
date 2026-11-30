import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import './OrlandoRadar.css'

type RadarFrame = {
  time: number
  path: string
}

type RadarResponse = {
  host: string
  radar: {
    past: RadarFrame[]
  }
}

const RADAR_CENTER: [number, number] = [
  Number(import.meta.env.VITE_RADAR_LATITUDE ?? '0'),
  Number(import.meta.env.VITE_RADAR_LONGITUDE ?? '0'),
]
const REFRESH_MS = 10 * 60 * 1000
const REPLAY_MS = 2 * 60 * 1000
const FRAME_MS = 1200

function OrlandoRadar() {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layersRef = useRef<L.TileLayer[]>([])
  const timersRef = useRef<number[]>([])
  const [status, setStatus] = useState('Loading radar...')
  const [frameTime, setFrameTime] = useState<number | null>(null)
  const [lastChecked, setLastChecked] = useState<number | null>(null)

  useEffect(() => {
    if (!containerRef.current) return

    const map = L.map(containerRef.current, {
      center: RADAR_CENTER,
      zoom: 8,
      zoomControl: false,
      dragging: false,
      touchZoom: false,
      doubleClickZoom: false,
      scrollWheelZoom: false,
      boxZoom: false,
      keyboard: false,
      attributionControl: true,
    })

    mapRef.current = map

    L.tileLayer(
      'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      {
        maxZoom: 19,
        attribution: '© OpenStreetMap contributors',
      }
    ).addTo(map)

    let active = true

    function clearPlayback() {
      timersRef.current.forEach(window.clearTimeout)
      timersRef.current = []
    }

    function showFrame(index: number, times: number[]) {
      if (!active) return

      layersRef.current.forEach((layer, i) => {
        layer.setOpacity(i === index ? 0.8 : 0)
      })

      setFrameTime(times[index])
    }

    function replay(times: number[]) {
      if (!active || layersRef.current.length !== 3) return

      clearPlayback()

      showFrame(0, times)

      const second = window.setTimeout(
        () => showFrame(1, times),
        FRAME_MS
      )

      const third = window.setTimeout(
        () => showFrame(2, times),
        FRAME_MS * 2
      )

      timersRef.current = [second, third]
    }

    let currentTimes: number[] = []

    async function refreshRadar() {
      try {
        const response = await fetch(
          'https://api.rainviewer.com/public/weather-maps.json',
          { cache: 'no-store' }
        )

        if (!response.ok) {
          throw new Error('Radar data unavailable')
        }

        const data: RadarResponse = await response.json()
        if (!active) return

        const frames = data.radar.past.slice(-3)

        if (frames.length !== 3) {
          throw new Error('Not enough radar frames')
        }

        clearPlayback()

        layersRef.current.forEach(layer => {
          map.removeLayer(layer)
        })

        currentTimes = frames.map(frame => frame.time)

        layersRef.current = frames.map((frame, index) => {

const layer = L.tileLayer(
  `${data.host}${frame.path}/256/{z}/{x}/{y}/2/1_1.png`,
  {
    maxNativeZoom: 7,
    maxZoom: 10,
    opacity: index === 2 ? 0.8 : 0,
    attribution: 'Radar © RainViewer',
  }
)
          layer.addTo(map)
          return layer
        })

        setLastChecked(Date.now())
        setStatus('')
        showFrame(2, currentTimes)

        // Allow the map tiles time to load.
        const start = window.setTimeout(
          () => replay(currentTimes),
          4000
        )

        timersRef.current.push(start)
      } catch (error) {
        console.error('Orlando radar update failed:', error)

        if (active) {
          setStatus(
            layersRef.current.length
              ? 'Radar update delayed'
              : 'Radar temporarily unavailable'
          )
        }
      }
    }

    void refreshRadar()

    const refreshTimer = window.setInterval(
      () => void refreshRadar(),
      REFRESH_MS
    )

    const replayTimer = window.setInterval(
      () => {
        if (currentTimes.length === 3) {
          replay(currentTimes)
        }
      },
      REPLAY_MS
    )

    return () => {
      active = false
      clearPlayback()
      window.clearInterval(refreshTimer)
      window.clearInterval(replayTimer)
      map.remove()
      mapRef.current = null
      layersRef.current = []
    }
  }, [])

  const timeLabel = frameTime
    ? new Date(frameTime * 1000).toLocaleTimeString(
        'en-US',
        { hour: 'numeric', minute: '2-digit' }
      )
    : '--'

  return (
    <div className="orlando-radar">
      <div className="orlando-radar-heading">
        <h2>Orlando Rain Radar</h2>
        <span>{timeLabel}</span>
      </div>

      <div className="orlando-radar-map" ref={containerRef} />

      {status && (
        <div className="orlando-radar-status">
          {status}
        </div>
      )}

      <div className="orlando-radar-footer">
        <span>Updates: 10 min · Replay: 2 min</span>
        <span>
          Radar: RainViewer |{' '}
          {lastChecked
            ? `Last checked: ${new Date(lastChecked).toLocaleTimeString('en-US', {
                hour: 'numeric',
                minute: '2-digit',
              })}`
            : 'Checking...'}
        </span>
      </div>
    </div>
  )
}

export default OrlandoRadar
