import { useEffect, useState } from 'react'
import { Cat, LockKeyhole, LogOut, Save } from 'lucide-react'
import './Remote.css'

type GuestSettings = {
  mode: 'normal' | 'guest'
  message: string
  cat_care: string
  guest_info: string
  alexa_commands: string
}

function Remote() {
  const [password, setPassword] = useState('')
  const [authenticated, setAuthenticated] = useState(false)
  const [settings, setSettings] = useState<GuestSettings | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function loadSettings() {
    const response = await fetch('/api/guest/settings', {
      credentials: 'same-origin',
    })

    if (!response.ok) {
      setAuthenticated(false)
      return
    }

    const data: GuestSettings = await response.json()
    setSettings(data)
    setAuthenticated(true)
  }

  useEffect(() => {
    void loadSettings()
  }, [])

  async function login() {
    setBusy(true)
    setError('')

    try {
      const response = await fetch('/api/guest/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })

      if (!response.ok) throw new Error('Login failed')

      setPassword('')
      await loadSettings()
    } catch {
      setError('Unable to sign in. Check your password.')
    } finally {
      setBusy(false)
    }
  }

  async function save() {
    if (!settings) return

    setBusy(true)
    setError('')

    try {
      const response = await fetch('/api/guest/settings', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: settings.message,
          cat_care: settings.cat_care,
          guest_info: settings.guest_info,
          alexa_commands: settings.alexa_commands,
        }),
      })

      if (!response.ok) throw new Error('Save failed')
      setSettings(await response.json())
    } catch {
      setError('Unable to save changes.')
    } finally {
      setBusy(false)
    }
  }

  async function changeMode(mode: 'normal' | 'guest') {
    setBusy(true)
    setError('')

    try {
      const response = await fetch('/api/guest/mode', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      })

      if (!response.ok) throw new Error('Mode change failed')
      setSettings(await response.json())
    } catch {
      setError('Unable to change dashboard mode.')
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    await fetch('/api/guest/logout', {
      method: 'POST',
      credentials: 'same-origin',
    })
    setAuthenticated(false)
    setSettings(null)
  }

  return (
    <main className="remote">
      <header className="remote-header">
        <Cat size={30} />
        <h1>Pi Remote</h1>
      </header>

      {!authenticated || !settings ? (
        <section className="remote-card">
          <LockKeyhole size={32} />
          <h2>Dashboard Login</h2>

          <form onSubmit={event => {
            event.preventDefault()
            void login()
          }}>
            <input
              type="password"
              value={password}
              onChange={event => setPassword(event.target.value)}
              placeholder="Dashboard password"
              autoComplete="current-password"
              required
            />
            <button disabled={busy} type="submit">
              Sign In
            </button>
          </form>
        </section>
      ) : (
        <>
          <section className="remote-card">
            <h2>Dashboard Mode</h2>
            <p>Current mode: {settings.mode}</p>

            <button
              disabled={busy || settings.mode === 'guest'}
              onClick={() => void changeMode('guest')}
            >
              Enable Guest Mode
            </button>

            <button
              disabled={busy || settings.mode === 'normal'}
              onClick={() => void changeMode('normal')}
            >
              Return to Normal
            </button>
          </section>

          <section className="remote-card">
            <h2>Message Board</h2>
            <textarea
              value={settings.message}
              onChange={event => setSettings({
                ...settings,
                message: event.target.value,
              })}
            />
          </section>

          <section className="remote-card">
            <h2>Cat Care Instructions</h2>
            <textarea
              value={settings.cat_care}
              onChange={event => setSettings({
                ...settings,
                cat_care: event.target.value,
              })}
            />
          </section>

          <section className="remote-card">
            <h2>Guest Information</h2>
            <textarea
              value={settings.guest_info}
              onChange={event => setSettings({
                ...settings,
                guest_info: event.target.value,
              })}
            />
          </section>

          <section className="remote-card">
            <h2>Alexa Commands</h2>
            <textarea
              value={settings.alexa_commands}
              onChange={event => setSettings({
                ...settings,
                alexa_commands: event.target.value,
              })}
            />
          </section>

          <button
            className="remote-save"
            disabled={busy}
            onClick={() => void save()}
          >
            <Save size={18} />
            Save Changes
          </button>

          <button className="remote-logout" onClick={() => void logout()}>
            <LogOut size={18} />
            Sign Out
          </button>
        </>
      )}

      {error && <p className="remote-error">{error}</p>}
    </main>
  )
}

export default Remote
