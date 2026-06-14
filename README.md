# Prusa Connect Local

A local, Prusa-Connect-style web interface for a single Prusa CORE One, running on a Raspberry Pi (MainsailOS) alongside an existing Klipper/Moonraker/Mainsail setup — **without touching any of those services**.

The Pi talks to the printer over LAN via the PrusaLink/WUI HTTP API (Digest auth). Mainsail and Klipper remain untouched.

## Status

V1 in development. See [PLANS.md](./PLANS.md) for scope and decisions, [API-doc.md](./API-doc.md) for the printer-side API reference this is built against.

## Quick install (Raspberry Pi / MainsailOS)

```bash
git clone https://github.com/<your-user>/Prusa-Connect-Local-Pi.git
cd Prusa-Connect-Local-Pi
./install.sh
```

The installer:

- checks Python 3.10+, git, systemd
- installs `python3-venv` and `ffmpeg` via apt if missing (uses `sudo` only where needed)
- creates a virtualenv at `./backend/.venv` and installs Python deps
- prompts for printer IP, username, password (and optional camera URL) on first install
- writes config to `~/.local/share/prusa-connect-local/config.yaml`
- installs and enables a systemd unit (`prusa-connect-local.service`) running as the **current user**
- starts the service on port **8082**

Open `http://<pi-ip>:8082` in your browser.

## Update

```bash
cd Prusa-Connect-Local-Pi
git pull
./install.sh
```

The installer detects an existing install, stops the service, refreshes dependencies and the pre-built frontend, then restarts. Your `config.yaml` is preserved.

## Uninstall

```bash
./uninstall.sh
```

Asks whether to also delete the data directory (`~/.local/share/prusa-connect-local/`). Default: keep.

## Architecture

```
Browser ──> FastAPI on :8082 ──Digest auth──> Prusa CORE One WUI (HTTP :80)
              │
              └─ ffmpeg subprocess (RTSP -> HLS) for the Camera page
```

- **Backend:** Python 3, FastAPI, Uvicorn, httpx (Digest)
- **Frontend:** Vite + React + TypeScript + Tailwind CSS (pre-built `dist/` is committed)
- **Service:** systemd, runs as the user who installed it

## What this does NOT do

- No G-code console, no `/api/v1/gcode` calls (per firmware design — see API-doc.md)
- No background mesh polling — mesh is loaded only when the Bed Mesh page is opened or refreshed
- No modification to Klipper, Moonraker, Mainsail, or nginx on the Pi

## Development (on a Mac)

```bash
# Backend
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -e .
uvicorn app.main:app --reload --port 8082

# Frontend (separate terminal)
cd frontend
npm install
npm run dev          # dev server with Vite proxy to backend
npm run build        # produces dist/, which you commit before pushing
```

## License

MIT (TBD).
