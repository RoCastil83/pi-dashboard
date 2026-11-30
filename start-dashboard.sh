#!/bin/bash

# Allow the Wayland desktop to finish initializing.
sleep 20

# Wait for the dashboard backend to become available.
for i in $(seq 1 30); do
    if curl -fsS http://localhost:8000/api/status > /dev/null; then
        break
    fi
    sleep 2
done

# Start Chromium in dedicated kiosk mode.
exec /usr/bin/chromium \
    --ozone-platform=wayland \
    --password-store=basic \
    --user-data-dir="$HOME/.config/pi-dashboard-chromium" \    --kiosk \
    --no-first-run \
    --noerrdialogs \
    http://localhost:8000
