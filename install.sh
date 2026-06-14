#!/usr/bin/env bash
# Prusa Connect Local installer.
#
# Designed for MainsailOS (Raspberry Pi OS Bookworm) but works on any
# Debian/Ubuntu host with Python 3.10+.
#
# Behavior:
#   * Idempotent: detects an existing install and upgrades in place.
#   * Run WITHOUT sudo. Uses sudo only for apt and systemd commands.
#   * Preserves the user's config.yaml across upgrades.
#   * Mainsail/Klipper/Moonraker are not touched.
#
# Usage:
#   ./install.sh                # interactive
#   ./install.sh --non-interactive
set -euo pipefail

# ----- constants & paths ---------------------------------------------------
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVICE_NAME="prusa-connect-local"
SERVICE_FILE="/etc/systemd/system/${SERVICE_NAME}.service"
DATA_DIR="${HOME}/.local/share/prusa-connect-local"
CONFIG_FILE="${DATA_DIR}/config.yaml"
EXAMPLE_CONFIG="${REPO_DIR}/config.example.yaml"
PYTHON_BIN="${PYTHON_BIN:-python3}"
DEFAULT_HOST="0.0.0.0"
DEFAULT_PORT="8082"

NON_INTERACTIVE=0
for arg in "$@"; do
  case "$arg" in
    --non-interactive|-y) NON_INTERACTIVE=1 ;;
    --help|-h)
      sed -n '2,20p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
      exit 0 ;;
  esac
done

# ----- helpers -------------------------------------------------------------
c_blue()   { printf '\033[1;34m%s\033[0m\n' "$*"; }
c_green()  { printf '\033[1;32m%s\033[0m\n' "$*"; }
c_yellow() { printf '\033[1;33m%s\033[0m\n' "$*"; }
c_red()    { printf '\033[1;31m%s\033[0m\n' "$*" >&2; }
die()      { c_red "ERROR: $*"; exit 1; }

need_cmd() {
  command -v "$1" >/dev/null 2>&1 || die "required command not found: $1"
}

sudo_run() {
  # Allow scripted re-use; prompts for password once if needed.
  if [ "$(id -u)" = "0" ]; then "$@"; else sudo "$@"; fi
}

prompt() {
  # prompt VAR "Question" [default]
  local var="$1" question="$2" default="${3:-}"
  if [ "${NON_INTERACTIVE}" = "1" ]; then
    printf -v "$var" '%s' "$default"
    return
  fi
  if [ -n "$default" ]; then
    read -r -p "$question [$default]: " input
    printf -v "$var" '%s' "${input:-$default}"
  else
    read -r -p "$question: " input
    printf -v "$var" '%s' "$input"
  fi
}

prompt_password() {
  local var="$1" question="$2"
  if [ "${NON_INTERACTIVE}" = "1" ]; then
    printf -v "$var" '%s' ""
    return
  fi
  read -r -s -p "$question: " input
  echo
  printf -v "$var" '%s' "$input"
}

# ----- step 1: detect existing install ------------------------------------
EXISTING=0
if systemctl list-unit-files "${SERVICE_NAME}.service" 2>/dev/null | grep -q "${SERVICE_NAME}.service"; then
  EXISTING=1
fi

if [ $EXISTING -eq 1 ]; then
  c_blue "==> Existing installation detected — running upgrade."
else
  c_blue "==> New installation."
fi

# ----- step 2: prerequisites ----------------------------------------------
c_blue "==> Checking prerequisites…"
need_cmd "${PYTHON_BIN}"

py_version=$("${PYTHON_BIN}" -c 'import sys; print("%d.%d" % sys.version_info[:2])')
py_ok=$("${PYTHON_BIN}" -c 'import sys; print(1 if sys.version_info >= (3,10) else 0)')
[ "${py_ok}" = "1" ] || die "Python 3.10+ required, found ${py_version}."
c_green "    Python ${py_version} OK"

need_apt=()
if ! "${PYTHON_BIN}" -c 'import venv' >/dev/null 2>&1; then
  need_apt+=("python3-venv")
fi
if ! command -v ffmpeg >/dev/null 2>&1; then
  need_apt+=("ffmpeg")
fi
if [ ${#need_apt[@]} -gt 0 ]; then
  c_yellow "    Installing missing packages: ${need_apt[*]}"
  sudo_run apt-get update -y
  sudo_run apt-get install -y "${need_apt[@]}"
fi

# ----- step 3: stop existing service before changing code ------------------
if [ $EXISTING -eq 1 ] && systemctl is-active --quiet "${SERVICE_NAME}"; then
  c_blue "==> Stopping ${SERVICE_NAME} for upgrade…"
  sudo_run systemctl stop "${SERVICE_NAME}"
fi

# ----- step 4: backend venv + deps ----------------------------------------
c_blue "==> Setting up Python venv…"
cd "${REPO_DIR}/backend"
if [ ! -d ".venv" ]; then
  "${PYTHON_BIN}" -m venv .venv
fi
# shellcheck disable=SC1091
. .venv/bin/activate
pip install --quiet --upgrade pip
pip install --quiet -e .
deactivate
cd "${REPO_DIR}"
c_green "    venv ready at ${REPO_DIR}/backend/.venv"

# ----- step 5: ensure frontend build is present ---------------------------
if [ ! -f "${REPO_DIR}/frontend/dist/index.html" ]; then
  c_red "Frontend build not found at frontend/dist/index.html."
  c_red "  The committed pre-built frontend appears to be missing."
  c_red "  On a development machine: cd frontend && npm install && npm run build"
  die "Refusing to install without a frontend build."
fi
c_green "    Frontend build present at frontend/dist/"

# ----- step 6: data dir + config ------------------------------------------
mkdir -p "${DATA_DIR}" "${DATA_DIR}/cache/thumbnails" "${DATA_DIR}/cache/hls"

if [ ! -f "${CONFIG_FILE}" ]; then
  c_blue "==> First-time setup — printer configuration"
  cp "${EXAMPLE_CONFIG}" "${CONFIG_FILE}"
  chmod 600 "${CONFIG_FILE}"

  prompt PRINTER_HOST "Printer IP address" ""
  prompt PRINTER_USER "Printer username" "maker"
  prompt_password PRINTER_PASS "Printer password (PrusaLink/WUI)"
  prompt CAMERA_URL "Camera RTSP URL (optional, blank to skip)" ""

  # Patch the YAML in place with Python (avoid sed escape pain).
  PRINTER_HOST="${PRINTER_HOST}" \
  PRINTER_USER="${PRINTER_USER}" \
  PRINTER_PASS="${PRINTER_PASS}" \
  CAMERA_URL="${CAMERA_URL}" \
  CONFIG_FILE="${CONFIG_FILE}" \
  "${REPO_DIR}/backend/.venv/bin/python" - <<'PY'
import os
from pathlib import Path
import yaml
p = Path(os.environ["CONFIG_FILE"])
data = yaml.safe_load(p.read_text())
data.setdefault("printer", {})
data.setdefault("camera", {})
data["printer"]["host"] = os.environ["PRINTER_HOST"]
data["printer"]["username"] = os.environ["PRINTER_USER"]
if os.environ.get("PRINTER_PASS"):
    data["printer"]["password"] = os.environ["PRINTER_PASS"]
data["camera"]["url"] = os.environ.get("CAMERA_URL", "")
p.write_text(yaml.safe_dump(data, sort_keys=False))
PY
  chmod 600 "${CONFIG_FILE}"
  c_green "    Config written to ${CONFIG_FILE}"
else
  c_green "    Config preserved at ${CONFIG_FILE}"
fi

# ----- step 7: systemd unit ----------------------------------------------
c_blue "==> Installing systemd unit…"
TMP_UNIT="$(mktemp)"
sed \
  -e "s|__USER__|$(id -un)|g" \
  -e "s|__INSTALL_DIR__|${REPO_DIR}|g" \
  -e "s|__HOST__|${DEFAULT_HOST}|g" \
  -e "s|__PORT__|${DEFAULT_PORT}|g" \
  "${REPO_DIR}/systemd/prusa-connect-local.service.template" >"${TMP_UNIT}"

sudo_run install -m 0644 "${TMP_UNIT}" "${SERVICE_FILE}"
rm -f "${TMP_UNIT}"
sudo_run systemctl daemon-reload
sudo_run systemctl enable "${SERVICE_NAME}" >/dev/null

# ----- step 8: start ------------------------------------------------------
c_blue "==> Starting ${SERVICE_NAME}…"
sudo_run systemctl restart "${SERVICE_NAME}"
sleep 1
if systemctl is-active --quiet "${SERVICE_NAME}"; then
  c_green "    Service is running."
else
  c_red "Service failed to start. Recent logs:"
  sudo_run journalctl -u "${SERVICE_NAME}" -n 30 --no-pager
  exit 1
fi

# ----- summary ------------------------------------------------------------
ip_addr="$(hostname -I 2>/dev/null | awk '{print $1}')"
echo
c_green "Prusa Connect Local is installed."
echo "  URL:       http://${ip_addr:-<pi-ip>}:${DEFAULT_PORT}"
echo "  Service:   sudo systemctl status ${SERVICE_NAME}"
echo "  Logs:      journalctl -u ${SERVICE_NAME} -f"
echo "  Config:    ${CONFIG_FILE}"
echo "  Update:    cd $(basename "${REPO_DIR}") && git pull && ./install.sh"
echo "  Uninstall: ./uninstall.sh"
