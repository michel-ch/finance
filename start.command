#!/bin/bash
# Finch — local launcher (macOS).
# Starts a static HTTP server on http://localhost:8765 and opens the browser.
# Uses serve.py which adds Cache-Control: no-store so JSX edits show up on
# a normal refresh (no Cmd+Shift+R needed).
#
# Double-click in Finder to run, or: ./start.command

# Move to the webapp folder next to this script (handles spaces in the path).
cd "$(dirname "$0")/webapp" || exit 1

PORT=8765
URL="http://localhost:${PORT}/index.html"

PY=$(command -v python3 || command -v python)
if [ -n "$PY" ]; then
  echo "[Finch] Using $PY (no-cache wrapper) on port ${PORT}"
  open "${URL}"
  exec "$PY" serve.py "${PORT}"
fi

# Fallback: try Node's http-server if installed.
if command -v npx >/dev/null 2>&1; then
  echo "[Finch] Python not found. Falling back to npx http-server."
  open "${URL}"
  exec npx --yes http-server -p "${PORT}" -c-1
fi

echo
echo "[Finch] Could not find Python or Node."
echo "Install one of:"
echo "  - Python 3 from https://www.python.org/downloads/  (recommended)"
echo "  - Node.js  from https://nodejs.org/"
echo "and run start.command again."
read -r -p "Press Enter to close..."
