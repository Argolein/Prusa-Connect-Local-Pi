#!/usr/bin/env bash
# Prusa Connect Local uninstaller.
#
# Stops and removes the systemd unit. Optionally deletes the data
# directory (config + cached thumbnails + HLS cache).
set -euo pipefail

SERVICE_NAME="prusa-connect-local"
SERVICE_FILE="/etc/systemd/system/${SERVICE_NAME}.service"
DATA_DIR="${HOME}/.local/share/prusa-connect-local"

c_blue()   { printf '\033[1;34m%s\033[0m\n' "$*"; }
c_green()  { printf '\033[1;32m%s\033[0m\n' "$*"; }
c_red()    { printf '\033[1;31m%s\033[0m\n' "$*" >&2; }

sudo_run() {
  if [ "$(id -u)" = "0" ]; then "$@"; else sudo "$@"; fi
}

# 1) stop & disable
if systemctl list-unit-files "${SERVICE_NAME}.service" 2>/dev/null | grep -q "${SERVICE_NAME}.service"; then
  c_blue "==> Stopping ${SERVICE_NAME}…"
  sudo_run systemctl stop "${SERVICE_NAME}" 2>/dev/null || true
  sudo_run systemctl disable "${SERVICE_NAME}" 2>/dev/null || true
fi

# 2) remove unit file
if [ -f "${SERVICE_FILE}" ]; then
  c_blue "==> Removing systemd unit at ${SERVICE_FILE}…"
  sudo_run rm -f "${SERVICE_FILE}"
  sudo_run systemctl daemon-reload
fi

# 3) prompt about data dir
if [ -d "${DATA_DIR}" ]; then
  echo
  c_blue "Data directory ${DATA_DIR} still exists."
  echo "  It contains your config.yaml and cached thumbnails."
  read -r -p "Delete it? [y/N]: " ans
  case "${ans:-N}" in
    y|Y|yes|YES)
      rm -rf "${DATA_DIR}"
      c_green "    Deleted ${DATA_DIR}."
      ;;
    *)
      c_green "    Kept. Re-run install.sh to reuse this configuration."
      ;;
  esac
fi

# 4) note about clone
echo
c_green "Prusa Connect Local has been uninstalled."
echo "  The repository at $(pwd) was left in place."
echo "  Remove it manually with:   rm -rf \"$(pwd)\""
echo
c_blue "Mainsail, Klipper and Moonraker were not touched."
