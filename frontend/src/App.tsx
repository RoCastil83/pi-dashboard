import { useEffect, useState } from 'react'
import {
  Sun,
  Moon,
  Cloud,
  CloudSun,
  CloudMoon,
  CloudRain,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudSnow,
  Sunrise,
  Sunset,
} from 'lucide-react'
import './App.css'
import GuestPanels from './GuestPanels'
import OrlandoRadar from './OrlandoRadar'
type Forecast = {
  time: string
  temperature: number
  code: number
  description: string
  is_day: boolean
}

type WeatherData = {
  tomorrow?: {
    max: number
    min: number
    code: number
    description: string
  }
  temperature: number
  feels_like: number
  code: number
  description: string
  is_day: boolean
  upcoming: Forecast[]
  sunrise: string
  sunset: string
  updated: string
}

function weatherIcon(code: number, isDay: boolean) {
  const props = {
    size: 34,
    strokeWidth: 1.8,
  }

  if (code === 0) {
    return isDay
      ? <Sun {...props} color="#F6C56B" />
      : <Moon {...props} color="#C6C5F5" />
  }

  if (code <= 2) {
    return isDay
      ? <CloudSun {...props} color="#F6C56B" />
      : <CloudMoon {...props} color="#B8B4EC" />
  }

  if (code === 3) {
    return <Cloud {...props} color="#B5CEE8" />
  }

  if (code === 45 || code === 48) {
    return <CloudFog {...props} color="#B5CEE8" />
  }

  if (code >= 51 && code <= 57) {
    return <CloudDrizzle {...props} color="#78B9E7" />
  }

  if (code >= 71 && code <= 77) {
    return <CloudSnow {...props} color="#D9EAF7" />
  }

  if (code >= 61 && code <= 82) {
    return <CloudRain {...props} color="#78B9E7" />
  }

  if (code >= 95) {
    return <CloudLightning {...props} color="#F6C56B" />
  }

  return <Cloud {...props} color="#B5CEE8" />
}

function formatHour(value: string) {
  return new Date(value).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: false,
  })
}
type CalendarEvent = {
  id: string
  title: string
  calendar: string
  color: string
  start: string
  end: string
  allDay: boolean
}

type CalendarResponse = {
  year: number
  month: number
  calendars: { name: string; color: string }[]
  events: CalendarEvent[]
  updated: string
}

function eventsForDay(events: CalendarEvent[], day: Date) {
  const dayStart = new Date(
    day.getFullYear(), day.getMonth(), day.getDate()
  )
  const dayEnd = new Date(dayStart)
  dayEnd.setDate(dayEnd.getDate() + 1)

  return events.filter(event => {
    const start = new Date(event.start)
    const end = new Date(event.end)

    // Google Calendar event end times are exclusive.
    return start < dayEnd && end > dayStart
  }).sort((a, b) => {
    if (a.allDay !== b.allDay) return a.allDay ? -1 : 1
    return new Date(a.start).getTime() - new Date(b.start).getTime()
  })
}

function eventTime(event: CalendarEvent) {
  if (event.allDay) return 'All day'

  return new Date(event.start).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function eventTextColor(hex: string) {
  const color = hex.replace('#', '')
  if (!/^[0-9a-f]{6}$/i.test(color)) return '#FFFFFF'

  const r = parseInt(color.slice(0, 2), 16)
  const g = parseInt(color.slice(2, 4), 16)
  const b = parseInt(color.slice(4, 6), 16)

  return (r * 299 + g * 587 + b * 114) / 1000 > 150
    ? '#17202C'
    : '#FFFFFF'
}
type GoogleTask = {
  id: string
  title: string
  due?: string | null
  notes?: string
  position?: string
}

type TasksResponse = {
  list: string
  tasks: GoogleTask[]
  count: number
}
type GuestDisplay = {
  mode: 'normal' | 'guest'
  message?: string
  cat_care?: string
  guest_info?: string
  alexa_commands?: string
}

function App() {
  const [now, setNow] = useState(new Date())
  const [weather, setWeather] = useState<WeatherData | null>(null)
  const [weatherError, setWeatherError] = useState(false)
  const [calendar, setCalendar] = useState<CalendarResponse | null>(null)
  const [calendarError, setCalendarError] = useState(false)
  const [tasks, setTasks] = useState<TasksResponse | null>(null)
  const [tasksError, setTasksError] = useState(false)
const [guestDisplay, setGuestDisplay] =
  useState<GuestDisplay | null>(null)

const isGuestMode = guestDisplay?.mode === 'guest'
useEffect(() => {
  let active = true

  async function loadGuestDisplay() {
    try {
      const response = await fetch('/api/guest/display', {
        cache: 'no-store',
      })

      if (!response.ok) {
        throw new Error('Guest display unavailable')
      }

      const data: GuestDisplay = await response.json()

      if (active) {
        setGuestDisplay(data)
      }
    } catch (error) {
      console.error('Unable to load Guest Mode:', error)
    }
  }

  void loadGuestDisplay()

  const timer = setInterval(
    () => void loadGuestDisplay(),
    5000
  )

  return () => {
    active = false
    clearInterval(timer)
  }
}, [])
useEffect(() => {
  if (guestDisplay === null || isGuestMode) {
    setCalendar(null)
    setCalendarError(false)
    return
  }
  let active = true

  async function loadCalendar() {
    const today = new Date()
    const year = today.getFullYear()
    const month = today.getMonth() + 1

    try {
      const response = await fetch(
        `/api/calendar?year=${year}&month=${month}`
      )

      if (!response.ok) {
        throw new Error('Calendar unavailable')
      }

      const data: CalendarResponse = await response.json()

      if (active) {
        setCalendar(data)
        setCalendarError(false)
      }
    } catch {
      if (active) setCalendarError(true)
    }
  }

  void loadCalendar()

  const timer = setInterval(
    () => void loadCalendar(),
    5 * 60 * 1000
  )

  return () => {
    active = false
    clearInterval(timer)
  }
}, [guestDisplay?.mode])
  useEffect(() => {
    let active = true

    async function loadTasks() {
  if (guestDisplay === null || isGuestMode) {
    setTasks(null)
    setTasksError(false)
    return
  }
  try {
        const response = await fetch('/api/todoist')

        if (!response.ok) {
          throw new Error('Tasks unavailable')
        }

        const data: TasksResponse = await response.json()

        if (active) {
          setTasks(data)
          setTasksError(false)
        }
      } catch {
        if (active) {
          setTasksError(true)
        }
      }
    }

    void loadTasks()

    const timer = setInterval(
      () => void loadTasks(),
      5 * 60 * 1000
    )

    return () => {
      active = false
      clearInterval(timer)
    }
 }, [guestDisplay?.mode])
  useEffect(() => {
    let active = true

    async function loadWeather() {
      try {
        const response = await fetch('/api/weather')

        if (!response.ok) {
          throw new Error('Weather unavailable')
        }

        const data: WeatherData = await response.json()

        if (active) {
          setWeather(data)
          setWeatherError(false)
        }
      } catch {
        if (active) {
          setWeatherError(true)
        }
      }
    }

    void loadWeather()

    const timer = setInterval(
      () => void loadWeather(),
      15 * 60 * 1000
    )

    return () => {
      active = false
      clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const time = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })

  const date = now.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

  const year = now.getFullYear()
  const month = now.getMonth()
  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const cells = Array.from(
    { length: Math.ceil((firstDay + daysInMonth) / 7) * 7 },
    (_, index) => index - firstDay + 1
  )

  return (
<main
  className="dashboard"
  data-guest-mode={isGuestMode ? 'guest' : 'normal'}
>
      <header className="header">
        <div className="clock-panel">
<div className="date">
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M16 3v4M8 3v4M3 10h18" />
    <path d="M8 14h2M14 14h2M8 18h2" />
  </svg>
  <span>{date}</span>
</div>
          <div className="clock">{time}</div>
        </div>

<div className="weather-panel">
  {weather ? (
    <div className="weather-content">
      <div className="weather-main">
        <span className="weather-icon">
          {weatherIcon(weather.code, weather.is_day)}
        </span>

        <div className="weather-temperature">
          {weather.temperature}°C
        </div>

        <div className="weather-description">
          {weather.description}
        </div>

        <div className="weather-feels">
          Feels like {weather.feels_like}°
        </div>
      </div>
<div className="weather-right weather-right-rows">

  {/* Row 1: Tomorrow */}
  <div className="weather-detail-row tomorrow-row">
    <span className="weather-row-label">Tomorrow</span>

    {weather.tomorrow ? (
      <div className="tomorrow-details">
        <span className="tomorrow-icon">
          {weatherIcon(weather.tomorrow.code, true)}
        </span>

        <span className="tomorrow-high">
          ↑ {weather.tomorrow.max}°
        </span>

        <span className="tomorrow-low">
          ↓ {weather.tomorrow.min}°
        </span>
      </div>
    ) : (
      <span className="weather-row-label">--</span>
    )}
  </div>

  {/* Row 2: Next two hours */}
  <div className="weather-detail-row hourly-row">
    {weather.upcoming.slice(0, 2).map((hour) => (
      <div className="hourly-item" key={hour.time}>
        <span className="hourly-time">
          {formatHour(hour.time)}
        </span>

        <span className="hourly-icon">
          {weatherIcon(hour.code, hour.is_day)}
        </span>

        <span className="hourly-temperature">
          {hour.temperature}°
        </span>
      </div>
    ))}
  </div>

  {/* Row 3: Sunrise and sunset */}
  <div className="weather-detail-row sun-row">
    <div className="sun-inline">
      <Sunrise
        size={36}
        strokeWidth={2}
        color="#F6C56B"
        aria-label="Sunrise"
      />
      <span>{formatHour(weather.sunrise)}</span>
    </div>

    <div className="sun-inline">
      <Sunset
        size={36}
        strokeWidth={2}
        color="#F29C77"
        aria-label="Sunset"
      />
      <span>{formatHour(weather.sunset)}</span>
    </div>
  </div>

</div>
</div>
  ) : (
    <div className="placeholder-text">
      {weatherError
        ? 'Weather unavailable'
        : 'Loading weather...'}
    </div>
  )}
</div>
      </header>

{isGuestMode ? (
  <GuestPanels
    message={guestDisplay?.message ?? ''}
    catCare={guestDisplay?.cat_care ?? ''}
    guestInfo={guestDisplay?.guest_info ?? ''}
    alexaCommands={guestDisplay?.alexa_commands ?? ''}
  />
) : (
  <>

      <section className="calendar-panel">
        <h1>
          {now.toLocaleDateString('en-US', {
            month: 'long',
            year: 'numeric',
          })}
        </h1>
{calendarError && (
  <p className="calendar-warning">
    Google Calendar synchronization unavailable
  </p>
)}
        <div className="calendar-grid">
          {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map(
            day => (
              <div className="weekday" key={day}>{day}</div>
            )
          )}

{cells.map((day, index) => {
  const validDay = day >= 1 && day <= daysInMonth
  const cellDate = new Date(year, month, day)

  const dayEvents = validDay
    ? eventsForDay(calendar?.events ?? [], cellDate)
    : []

  return (
    <div
      key={index}
      className={
        validDay && day === now.getDate()
          ? 'day today'
          : 'day'
      }
    >
      {validDay && (
        <>
          <div className="day-number">{day}</div>

          <div className="day-events">
            {dayEvents.slice(0, 5).map(event => (
              <div
                key={event.id}
                className="calendar-event"
                title={`${event.calendar}: ${event.title}`}
                style={{
                  backgroundColor: event.color,
                  color: eventTextColor(event.color),
                }}
              >
                <span className="event-label">
                  {!event.allDay && (
                    <span className="event-time">
                      {eventTime(event)}{' '}
                    </span>
                  )}
                  {event.title}
                </span>
              </div>
            ))}

            {dayEvents.length > 5 && (
              <div className="more-events">
                +{dayEvents.length - 5} more
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
})}
        </div>
      </section>

      <section className="bottom">
<div className="panel radar-panel">
  <OrlandoRadar />
</div>

<div className="panel tasks-panel">
  <div className="tasks-heading">
    <h2>ToDoIst</h2>
    <span className="tasks-count">
      {tasks?.count ?? 0} open
    </span>
  </div>

  {tasksError && (
    <p className="tasks-warning">
      Task synchronization unavailable
    </p>
  )}

  {!tasks ? (
    <p>Loading Google Tasks...</p>
  ) : tasks.tasks.length === 0 ? (
    <p>No open tasks</p>
  ) : (
    <div className="tasks-list">
      {tasks.tasks.map(task => (
        <div className="task-item" key={task.id}>
          <span className="task-circle" aria-hidden="true" />

          <div className="task-details">
            <div className="task-title">{task.title}</div>

            {task.due && (
              <div className="task-due">
                {new Date(task.due.slice(0, 10) + 'T12:00:00')
                  .toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                  })}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  )}
</div>
      </section>
  </>
)}
    </main>
  )
}

export default App
