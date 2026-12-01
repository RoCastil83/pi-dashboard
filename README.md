# Raspberry Pi Smart Dashboard

A portrait-oriented smart-home dashboard built with React, TypeScript, FastAPI, and Chromium.


## Dashboard Preview

| Normal Mode | Guest Mode |
| :---: | :---: |
| ![Normal Mode](screenshots/normal-mode.png) | ![Guest Mode](screenshots/guest-mode.png) |

## Features

- Current weather and forecast using Open-Meteo
- Monthly Google Calendar display using private iCal feeds
- Todoist tasks
- Animated rain radar using Leaflet, OpenStreetMap, and RainViewer
- Guest Mode with customizable messages, cat-care notes, and Alexa commands
- Password-protected mobile Remote
- Fullscreen Chromium kiosk mode

## Technology

- Frontend: React, TypeScript, Vite
- Backend: Python, FastAPI, Uvicorn
- Calendar: iCalendar feeds
- Tasks: Todoist API
- Weather: Open-Meteo
- Radar: Leaflet, OpenStreetMap, RainViewer
- HTTPS reverse proxy: Caddy

## Requirements

- Raspberry Pi or compatible Linux computer
- Python 3 with virtual environment support
- Node.js and npm
- Chromium
- Wayland/labwc desktop for the included kiosk launcher
- Internet connection for online integrations
- Optional: Caddy for HTTPS mobile Remote access

## Installation

Clone the repository:

```sh
git clone https://github.com/YOUR_USERNAME/pi-dashboard.git
cd pi-dashboard
```

Install backend dependencies:

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
```

Install frontend dependencies:

```sh
cd frontend
npm ci
cd ..
```

## Configuration

### Backend

Configure these environment variables:

- `PI_DASHBOARD_TIMEZONE`
- `PI_DASHBOARD_LATITUDE`
- `PI_DASHBOARD_LONGITUDE`
- `PI_DASHBOARD_ALLOWED_ORIGIN`

See `config/backend.example` for example values.

The example file is not loaded automatically. Set these variables in the backend process environment before starting Uvicorn.

### Rain radar

```sh
cp frontend/.env.example frontend/.env.local
```

Edit `frontend/.env.local` to specify the radar location before building.

Never put API tokens or passwords in `VITE_` variables. They are exposed in the compiled frontend.

### Google Calendar

```sh
cp config/ical_feeds.json.example config/ical_feeds.json
```

Replace the example URLs with your private iCal subscription links.

These links are sensitive credentials. Never commit them.

### Todoist

```sh
cp config/todoist.env.example config/todoist.env
```

Replace the placeholder with your own Todoist API token.

### Guest Mode

Generate your own password hash and session-signing secret:

```sh
python3 setup_guest_password.py
```

Use a strong, unique password of at least 12 characters.

Never publish the generated authentication files.

## Build the frontend

```sh
cd frontend
npm run build
cd ..
```

## Start the backend

```sh
.venv/bin/uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

On the same Raspberry Pi, open:

`http://localhost:8000`

Do not expose port 8000 directly to other devices or the internet.

## Chromium kiosk mode

The included `start-dashboard.sh` launches Chromium in fullscreen kiosk mode.

For Wayland/labwc, add the following line to the graphical user's labwc autostart configuration:

```sh
/path/to/pi-dashboard/start-dashboard.sh &
```

Replace the path with the actual project location.

## HTTPS and iPhone Remote

See `deploy/Caddyfile.example` for a sample HTTPS reverse-proxy configuration.

The example blocks remote access to private calendar, Todoist, and Guest Mode display data.

Keep FastAPI bound to `127.0.0.1`. Do not expose port 8000 or bypass the reverse-proxy restrictions.

Configure `PI_DASHBOARD_ALLOWED_ORIGIN` with the exact HTTPS origin for your Remote page.

Use the mobile Remote on a trusted network unless you implement additional access protections.

## Security

This repository is intended to exclude actual credentials and private data.

Never commit:

- `config/ical_feeds.json`
- `config/todoist.env`
- `config/guest_auth.json`
- `config/guest_session_secret`
- `config/guest_mode.json`
- `frontend/.env.local`

Review all changes before committing. A `.gitignore` cannot protect secrets already added to Git history.

## Notes

This is a personal dashboard project. Before exposing an installation to untrusted networks, review the application authentication, proxy rules, and network security.

## License

No license has been selected.
