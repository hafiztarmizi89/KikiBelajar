#!/bin/bash
# Mac atau Linux: guna Node.js jika boleh dijalankan, jika tidak guna Python 3.
cd "$(dirname "$0")"
if command -v node >/dev/null 2>&1 && node -e "1" >/dev/null 2>&1; then
  node server-node/server.js
elif command -v python3 >/dev/null 2>&1; then
  python3 server-python/server.py
else
  echo "Node.js atau Python 3 belum dipasang (atau tidak serasi dengan macOS ini)."
  echo "Pasang Python 3: https://www.python.org/downloads/"
  read -n 1 -s -r -p "Tekan sebarang kekunci..."
fi
