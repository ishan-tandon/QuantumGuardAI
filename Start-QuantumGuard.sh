#!/usr/bin/env bash
# Start everything inside WSL2 Ubuntu; use Windows browser + MetaMask to interact.
set -Eeuo pipefail
cd "$(dirname "$(realpath "$0")")"
if ! command -v node >/dev/null 2>&1; then
  echo 'Node.js 22 LTS or newer is required in WSL2 Ubuntu.' >&2
  exit 1
fi
echo 'Starting QuantumGuard AI. Open http://127.0.0.1:5173 in your Windows browser.'
exec node scripts/launch-local.mjs
