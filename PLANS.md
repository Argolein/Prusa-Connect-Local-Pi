# PLANS.md — Prusa Connect Local

## Ziel

Baue einen lokalen Dienst namens **Prusa Connect Local** für einen Raspberry Pi mit **MainsailOS**. Der Pi wird bereits für einen anderen Klipper-Drucker genutzt und läuft dauerhaft. Der neue Dienst muss deshalb unabhängig von Mainsail, Klipper und Moonraker laufen und darf bestehende Dienste nicht verändern oder beeinträchtigen.

Das Ziel ist ein lokales Web-Interface für einen modifizierten **Prusa CORE One**, das sich im Look and Feel und in der Seitenstruktur an **Prusa Connect** orientiert, aber vollständig lokal im LAN läuft.

Der Dienst verbindet sich mit genau einem Prusa CORE One über dessen lokale Prusa-Link/WUI-API per IP-Adresse und Authentifizierung.

## Wichtige Kontextdateien

Claude hat Zugriff auf:

- `API-doc.md`
- Screenshots der Prusa-Connect-Oberfläche
- optional auf lokale Repos der Prusa Firmware und Prusa Link, falls Pfade vom Benutzer bereitgestellt werden

`API-doc.md` ist die primäre API-Referenz für diesen Firmware-Stand. Bei Konflikten gilt `API-doc.md` vor allgemeinen Prusa-Link-Annahmen.

## Harte Vorgaben

- Nicht in Mainsail, Klipper oder Moonraker integrieren.
- Keine bestehenden Services ändern.
- Eigener Web-Service auf einem frei konfigurierbaren Custom-Port.
- Eigener systemd-Service, z. B. `prusa-connect-local.service`.
- Installation über `install.sh` nach dem Schema: Repository klonen, `install.sh` ausführen, Dienst läuft.
- Nur ein Prusa CORE One in V1.
- Verbindung zum Drucker über IP-Adresse plus Prusa-Link/WUI-Auth.
- Auth bevorzugt per `X-Api-Key`, Digest-Auth nur als Fallback, sofern nötig.
- Keine G-Code-Konsole bauen.
- Kein `/api/v1/gcode` verwenden oder einplanen.
- Kein Request/Reply-Capture für G-Code einplanen.
- Bed Mesh ausschließlich on-demand über `/api/v1/mesh` laden.
- `/api/v1/mesh` nicht pollen.
- UI-Struktur an Prusa Connect anlehnen.
- Lokale Kamera-Stream-Adresse in den Einstellungen konfigurierbar machen.

## Empfohlener Tech-Stack

Nutze für V1 diesen Stack, sofern keine starke technische Gegenanzeige im Zielsystem gefunden wird:

- Backend: Python 3 mit FastAPI
- ASGI-Server: Uvicorn
- Frontend: Vite + React + TypeScript
- Build: Frontend statisch bauen und vom Backend ausliefern
- Service: systemd
- Konfiguration: `config.yaml` oder `.env`
- Lokaler Speicher: zunächst nur Konfiguration; SQLite nur optional für spätere History/Statistiken

Begründung:

- Python ist auf MainsailOS/Raspberry Pi naheliegend und leicht als separater Service zu betreiben.
- FastAPI eignet sich gut als lokaler Proxy/Backend-Dienst für die Prusa-Link/WUI-API.
- React/TypeScript eignet sich für eine Prusa-Connect-ähnliche Oberfläche mit mehreren Ansichten, Live-Status und Mesh-Visualisierung.
- Ein separater systemd-Service minimiert das Risiko für Mainsail, Moonraker und Klipper.

## Zielarchitektur

```text
Browser
  ↓
Prusa Connect Local Web UI
  ↓
FastAPI Backend auf Raspberry Pi, eigener Port
  ↓
Prusa CORE One WUI/API über LAN
```

Der Raspberry Pi ist nur Host für den lokalen Dienst. Er soll nicht als Klipper-/Moonraker-Brücke für diesen Prusa-Drucker verwendet werden.

## Konfiguration

V1 braucht eine lokale Konfiguration mit mindestens:

```yaml
server:
  host: "0.0.0.0"
  port: 8088

printer:
  name: "C1"
  host: "<printer-ip>"
  username: "maker"
  password: ""
  api_key: ""
  prefer_api_key: true

camera:
  url: "rtsp://<printer-ip>/live"
```

Regeln:

- `password` und `api_key` dürfen nicht ins Git-Repository committed werden.
- Eine Beispielkonfiguration als `config.example.yaml` bereitstellen.
- `install.sh` darf eine interaktive Ersteinrichtung anbieten.
- Falls sowohl API-Key als auch Passwort gesetzt sind, zuerst API-Key verwenden.
- Falls API-Key fehlt oder fehlschlägt, Digest-Auth mit User/Passwort versuchen.

## Backend-Aufgaben

### 1. API-Client für Prusa-Link/WUI-API

Implementiere einen internen Client für die in `API-doc.md` beschriebenen Endpunkte.

V1-Endpunkte:

- `GET /api/v1/info`
- `GET /api/v1/storage`
- `GET /api/v1/status`
- `GET /api/v1/files`
- `GET /api/v1/files/<path>`
- `HEAD /api/v1/files/<path>`
- `PUT /api/v1/files/<path>`
- `POST /api/v1/files/<path>`
- `DELETE /api/v1/files/<path>`
- `GET /api/v1/job`
- `PUT /api/v1/job/<job_id>/pause`
- `PUT /api/v1/job/<job_id>/resume`
- `DELETE /api/v1/job/<job_id>`
- `GET /api/v1/transfer`
- `GET /api/v1/mesh`
- optional: `/thumb/s<path>` und `/thumb/l<path>`
- optional: direkter Download über `/usb/<path>`

Nicht implementieren:

- `/api/v1/gcode`
- G-Code-Konsole
- G-Code-Request/Reply-Capture
- permanentes Mesh-Polling

### 2. Lokale Backend-API für das Frontend

Das Frontend soll nicht direkt mit dem Drucker sprechen. Das lokale Backend kapselt Auth, Fehlerbehandlung und Pfadnormalisierung.

Vorgeschlagene lokale Routen:

```text
GET    /api/local/config/public
GET    /api/local/printer/info
GET    /api/local/printer/storage
GET    /api/local/printer/status
GET    /api/local/printer/job
PUT    /api/local/printer/job/{id}/pause
PUT    /api/local/printer/job/{id}/resume
DELETE /api/local/printer/job/{id}
GET    /api/local/printer/files?path=/usb/
PUT    /api/local/printer/files?path=/usb/file.gcode
POST   /api/local/printer/files/print?path=/usb/file.gcode
DELETE /api/local/printer/files?path=/usb/file.gcode
GET    /api/local/printer/transfer
GET    /api/local/printer/mesh
GET    /api/local/camera/config
PUT    /api/local/camera/config
```

Die exakte Syntax kann angepasst werden, aber sie muss dokumentiert und im Frontend konsistent genutzt werden.

### 3. Polling

- Dashboard: `GET /api/v1/status` über Backend alle 1–2 Sekunden.
- Job-Ansicht: `GET /api/v1/job` ergänzend bei aktiven Jobs.
- Transfer: `GET /api/v1/transfer` nur während Upload/Transfer oder auf relevanten Seiten.
- Mesh: nur laden, wenn die Mesh-Ansicht geöffnet oder manuell aktualisiert wird.

### 4. Fehlerbehandlung

Backend muss verständliche Fehler an das Frontend liefern:

- Drucker nicht erreichbar
- Auth fehlgeschlagen
- falsche oder fehlende API-Konfiguration
- Job-ID passt nicht mehr
- Drucker ist busy
- Datei existiert bereits
- Upload ohne `Content-Length` nicht möglich
- Mesh ungültig oder leer

Keine stillen Fehler. UI soll klar anzeigen, was passiert ist.

## Frontend-Zielbild

Die Oberfläche soll sich an den bereitgestellten Prusa-Connect-Screenshots orientieren:

- dunkles Theme
- obere Statusleiste mit Druckername, Status, Location, Temperaturen, Material, Speed, Z-Höhe, Chamber Temperature
- horizontale Hauptnavigation
- orange Akzentfarbe
- klare Karten-/Tabellenstruktur
- Print-Buttons, Reprint-Buttons, Remove-Buttons ähnlich Prusa Connect
- Dateilisten mit Thumbnail/Icon, Dateiname, Druckzeit, Material, Layerhöhe, Datum, Größe

### Hauptseiten für V1

#### Dashboard

Inhalte:

- Druckerstatus
- aktuelle Temperaturen
- aktueller Job
- Fortschritt
- Restzeit, Druckzeit, Filamentwechsel falls vorhanden
- Storage-Status
- Schnellzugriff auf Upload, Print, Pause, Resume, Stop
- Kamera-Vorschau, falls konfiguriert und im Browser darstellbar

#### Printer files

Inhalte:

- Upload-Bereich
- Dateibrowser für `/usb/`
- Suche nach Titel
- Filter für Material und Layerhöhe, soweit Metadaten verfügbar sind
- Liste/Folders-Ansicht optional
- Print aus Datei
- Delete Datei
- optional Thumbnail-Lazy-Loading

#### Print queue

Inhalte:

- Anzeige geplanter/übertragener Jobs, soweit API-Daten verfügbar sind
- Hinweis, wenn die Firmware keine vollständige Queue-Historie liefert
- Für V1 reicht eine einfache Ansicht auf aktuellem Job und Transferstatus

#### Print history

Inhalte:

- Anzeigen, was die Drucker-API liefern kann
- Wenn die API keine ausreichende History liefert, V1 ohne lokale History starten
- Optionale spätere Erweiterung: lokale SQLite-History aus beobachteten Jobs

#### Camera

Inhalte:

- Kamera-URL aus Einstellungen anzeigen
- Konfiguration einer lokalen Kamera-Stream-Adresse
- Beispiel: `rtsp://<printer-ip>/live`
- Hinweis: RTSP kann nicht von jedem Browser direkt abgespielt werden
- Für V1 prüfen, ob ein Snapshot/MJPEG/HLS-kompatibler Stream möglich ist
- Wenn nur RTSP verfügbar ist, UI sauber mit Hinweis darstellen und spätere Transcoding-Lösung einplanen

#### Control

Inhalte:

- Koordinaten, sofern verfügbar
- Temperaturen anzeigen
- Speed und Flow anzeigen
- Nur Steuerfunktionen einbauen, die die API tatsächlich unterstützt
- Keine erfundenen Move-/Extrude-/Temperature-Set-Endpunkte verwenden

Wichtig: Wenn `API-doc.md` keinen sicheren Endpunkt für eine Steueraktion nennt, diese Aktion nicht implementieren.

#### Statistics

Inhalte:

- Für V1 nur Daten anzeigen, die vorhanden sind oder aus laufenden Statusdaten plausibel berechnet werden können
- Keine falsche Vollständigkeit simulieren
- Optionale spätere Erweiterung mit lokaler SQLite-Datenhaltung

#### Telemetry

Inhalte:

- Rohstatus oder strukturierte technische Werte aus `/api/v1/status`
- Temperaturen, Lüfter, Speed, Flow, Pressure Advance, Z-Achse, Filament
- Bed/Nozzle/Chamber/Enclosure je nach Verfügbarkeit

#### Settings

Inhalte:

- Drucker-IP
- Username
- Passwort oder API-Key
- Port-Hinweis
- Kamera-URL
- Verbindung testen
- Konfiguration speichern

## Bed Mesh Visualizer

V1-Anforderung:

- Mesh on-demand über `/api/v1/mesh` laden
- Heatmap anzeigen
- Höhenwerte anzeigen
- Varianz anzeigen
- Min/Max anzeigen
- ungültige Punkte (`null`) sichtbar als nicht verfügbar darstellen

Berechnungen:

- `min`: kleinster gültiger Mesh-Wert
- `max`: größter gültiger Mesh-Wert
- `range`: `max - min`
- `variance`: Varianz aller gültigen Mesh-Werte
- optional `mean`: Durchschnitt aller gültigen Mesh-Werte

Darstellung:

- 2D-Heatmap reicht für V1
- Achsen aus `x_min`, `y_min`, `x_dist`, `y_dist`, `points_x`, `points_y` ableiten
- Tooltip oder Zellenwert mit Höhe anzeigen
- Button „Refresh mesh“
- Kein Hintergrund-Polling

## Kamera

Die Kamera-URL muss frei konfigurierbar sein.

Beispielformat:

```text
rtsp://<printer-ip>/live
```

Wichtig:

- RTSP ist im Browser nicht zuverlässig direkt abspielbar.
- V1 soll die URL speichern und anzeigen.
- Falls ein direkt abspielbares Format verfügbar ist, einbetten.
- Falls nicht, klar anzeigen, dass ein kompatibler Stream oder ein späterer lokaler Transcoder nötig ist.
- Kein bestehendes Mainsail/Moonraker-Kamera-Setup verändern.

## Installation

Ziel:

```bash
git clone <repo-url> prusa-connect-local
cd prusa-connect-local
./install.sh
```

`install.sh` soll:

- prüfen, ob Python 3 verfügbar ist
- Node.js/npm nur installieren oder nutzen, wenn für den Frontend-Build nötig
- Python venv im Projekt oder unter `/opt/prusa-connect-local` anlegen
- Backend-Abhängigkeiten installieren
- Frontend-Abhängigkeiten installieren
- Frontend bauen
- Konfiguration aus `config.example.yaml` erzeugen, falls keine existiert
- systemd-Service installieren
- Service aktivieren und starten
- Port anzeigen
- keine Mainsail-/Klipper-/Moonraker-Services ändern

Empfohlene Zielpfade:

```text
/opt/prusa-connect-local
/etc/prusa-connect-local/config.yaml
/etc/systemd/system/prusa-connect-local.service
```

Service-Anforderungen:

- eigener User optional, z. B. `prusa-connect-local`
- Restart on failure
- WorkingDirectory klar setzen
- Port aus Config lesen
- Logs über `journalctl -u prusa-connect-local`

## Repo-Struktur

Vorschlag:

```text
prusa-connect-local/
  PLANS.md
  README.md
  install.sh
  uninstall.sh
  config.example.yaml
  backend/
    pyproject.toml
    app/
      main.py
      config.py
      prusa_client.py
      routes/
        status.py
        files.py
        job.py
        mesh.py
        camera.py
      models/
      static/
  frontend/
    package.json
    vite.config.ts
    src/
      main.tsx
      App.tsx
      api/
      components/
      pages/
        Dashboard.tsx
        PrinterFiles.tsx
        PrintQueue.tsx
        PrintHistory.tsx
        Camera.tsx
        Control.tsx
        Statistics.tsx
        Telemetry.tsx
        Settings.tsx
        BedMesh.tsx
      styles/
```

## Entwicklungsreihenfolge

### Phase 1 — Projektgrundlage

Akzeptanzkriterien:

- Repo startet lokal mit Backend und Frontend.
- Config wird geladen.
- Eigener Port funktioniert.
- Mainsail/Moonraker/Klipper werden nicht berührt.

Tasks:

- FastAPI-Projekt erstellen
- React/Vite-Projekt erstellen
- Config-Layer bauen
- Health-Endpoint bauen
- Frontend-Build statisch ausliefern

### Phase 2 — Prusa-Verbindung

Akzeptanzkriterien:

- Verbindungstest gegen Drucker-IP funktioniert.
- Auth per API-Key oder Digest funktioniert.
- `/api/v1/info`, `/api/v1/storage`, `/api/v1/status` werden gelesen.

Tasks:

- Prusa API Client bauen
- Fehler sauber typisieren
- lokale Proxy-Routen bauen
- Status im Dashboard anzeigen

### Phase 3 — UI-Grundstruktur

Akzeptanzkriterien:

- Topbar und Navigation ähneln den Screenshots.
- Seitenstruktur ist vorhanden.
- Dashboard zeigt echte Druckerdaten.

Tasks:

- Layout bauen
- Dark Theme bauen
- Topbar-Komponenten bauen
- Navigationsseiten anlegen

### Phase 4 — Dateien und Jobsteuerung

Akzeptanzkriterien:

- `/usb/` Dateibaum kann gelesen werden.
- G-Code-Datei kann hochgeladen werden.
- Datei kann gedruckt werden.
- Datei kann gelöscht werden.
- Aktueller Job kann pausiert, fortgesetzt und gestoppt werden.

Tasks:

- File Browser bauen
- Upload bauen
- Print/Delete-Aktionen bauen
- Job-Routen bauen
- UI-Bestätigungen für destructive actions bauen

### Phase 5 — Bed Mesh

Akzeptanzkriterien:

- Mesh wird nur beim Öffnen oder Refresh der Mesh-Seite geladen.
- Heatmap zeigt gültige und ungültige Punkte.
- Höhenwerte, Min, Max, Range und Varianz werden angezeigt.

Tasks:

- Mesh-Backendroute bauen
- Mesh-Datentypen definieren
- Heatmap-Komponente bauen
- Varianzberechnung testen

### Phase 6 — Kamera und Settings

Akzeptanzkriterien:

- Kamera-URL ist konfigurierbar.
- RTSP-Fall wird sauber behandelt.
- Settings speichern und laden Konfiguration.

Tasks:

- Camera Config Route bauen
- Settings UI bauen
- Connection Test Button bauen
- Kamera-Seite bauen

### Phase 7 — Installation

Akzeptanzkriterien:

- Frisches Clone + `./install.sh` installiert den Dienst.
- Dienst läuft nach Reboot.
- Logs sind mit `journalctl` abrufbar.
- Deinstallation über `uninstall.sh` möglich.

Tasks:

- install.sh bauen
- systemd Unit bauen
- uninstall.sh bauen
- README-Installationsanleitung schreiben

## Qualität und Tests

Mindesttests:

- Config laden
- Prusa-API-Client mit gemockten Antworten
- Auth Header/API-Key-Verhalten
- Status-Parsing
- File-Path-Normalisierung
- Mesh-Parsing mit `null`-Werten
- Varianzberechnung
- Fehlerfälle: 204, 304, 401, 404, 409

Keine Endpunkte oder Parameter erfinden. Wenn eine benötigte Aktion nicht in `API-doc.md` steht, erst beim Benutzer nachfragen oder in den bereitgestellten Firmware-/Prusa-Link-Repos prüfen.

## Offene Punkte für spätere Versionen

- lokale SQLite-History
- erweiterte Statistiken
- HLS/MJPEG-Transcoding für RTSP-Kameras
- Multi-Prusa-Support
- Benutzerverwaltung für das lokale Web-Interface
- Thumbnail-Optimierung
- Export/Import von Einstellungen
- optionaler Read-only-Modus

## Implementation status

V1 ist auf der Dev-Maschine (macOS) **vollständig implementiert und auf Code-Ebene grün**. Pi-Side Smoke-Test steht noch aus.

- [x] Backend: FastAPI + Konfig-Loader + Daten-Pfad-Layer
- [x] Prusa-API-Client (httpx + Digest-Auth) gegen alle V1-Endpunkte aus `API-doc.md`
- [x] Lokale Proxy-Routen unter `/api/local/*`, Connection-Test, Thumbnail-Cache
- [x] Bed-Mesh-Statistik (Backend berechnet, Frontend rendert SVG-Heatmap on demand)
- [x] Camera: ffmpeg-Subprocess-Manager (RTSP → HLS, on-demand, Idle-Watchdog)
- [x] Frontend: Vite + React + TS + Tailwind, dunkles Theme mit orangen Akzenten
- [x] Alle Seiten: Dashboard, Printer files, Print queue, Print history, Bed mesh, Camera, Control, Statistics, Telemetry, Settings
- [x] systemd-Unit-Template + install.sh (idempotent, mit Upgrade-Erkennung, interaktivem Erst-Setup) + uninstall.sh
- [x] Tests: 26 pytest (Config, Mesh-Statistik, Path-Normalisierung, Prusa-Client mit respx-Mocks für 200/204/304/401/404/409 + Timeout/Unreachable). 13 vitest (format-Helper).
- [x] Frontend-Build (`frontend/dist/`) committed-ready.
- [ ] **Smoke-Test auf dem Pi** — `git push` → `git clone` auf Pi → `./install.sh` → http://pi:8082 öffnen → Settings ausfüllen → Connection Test.

## Handoff
- Agent: Claude Code (Opus 4.7)
- Date: 2026-06-14
- Completed this session:
  - Decisions-Sektion in PLANS.md ergänzt (alle in der Klärungsphase getroffenen Entscheidungen).
  - Komplette Repo-Struktur angelegt: backend/, frontend/, systemd/, scripts.
  - Phase 1-7 implementiert und lokal verifiziert.
  - Backend-Tests grün (26 passing). Frontend-Smoke-Tests grün (13 passing).
  - Frontend lokal gebaut → `frontend/dist/` ist deploy-fähig (790 kB raw / 243 kB gzipped).
  - Backend-Smoke-Test auf Mac: Service startet, `/api/local/health` antwortet, `/` liefert Frontend-`index.html`.
- Stopped at:
  - Bereit für Push + Pi-Side `./install.sh`. Nichts ist committed — alles untracked auf Branch `main`, ein Commit oberhalb von `Initial commit`.
- Next step:
  1. Auf dem Dev-Rechner: `git add` + commit + push.
  2. Auf dem Pi: `git clone <repo-url> && cd Prusa-Connect-Local-Pi && ./install.sh`. Im Prompt: Drucker-IP, User (default `maker`), das in PrusaLink konfigurierte Passwort, optional RTSP-URL der Kamera.
  3. Browser: `http://<pi-ip>:8082` → Dashboard sollte Live-Daten zeigen.
- Open blockers:
  - Keine.
- Decisions made this session:
  - Alle in der `## Decisions`-Sektion oben dokumentiert — nichts neues offen.



Prusa Connect ist umfangreicher als Prusa Link, weil Prusa Connect als Cloud-Service nicht durch Speicher und RAM des Druckers limitiert ist. Prusa Connect Local soll diese Lücke lokal auf dem Raspberry Pi schließen: mehr UI, mehr Visualisierung und bessere Übersicht, ohne die Firmware mit zusätzlichen UI- oder Speicheraufgaben zu belasten.

## Decisions

Entscheidungen aus der Klärungsphase mit dem Benutzer (2026-06-14):

### Zielsystem
- **Repo-URL:** `https://github.com/<your-user>/Prusa-Connect-Local-Pi`
- **Zielsystem:** MainsailOS auf Raspberry Pi (Debian Bookworm-Basis), Python 3.11 vorinstalliert.
- **Bestehende Services bleiben unberührt:** nginx (Port 80, Mainsail-UI), Klipper, Moonraker, Mainsail laufen weiter — werden nicht modifiziert.

### Drucker
- **Ein** Prusa CORE One für V1.
- Drucker-IP wird über den `install.sh`-Prompt konfiguriert.
- **Auth ausschließlich Digest-Auth** (User + Passwort, default-User `maker`). Kein API-Key-Pfad — auf dieser Firmware ist nur HTTP+Digest in Benutzung.
- **Drucker-Port fest 80** (kein Prompt im Installer; im UI später änderbar).

### Backend / Service
- **Lokaler Service-Port: 8082** (kein Konflikt mit nginx :80).
- **systemd-Service-User:** der User, der `install.sh` ausführt (`$USER`) — kein separater Service-User.
- **App läuft direkt aus dem Clone-Verzeichnis** (z. B. `~/Prusa-Connect-Local-Pi/`). systemd-Unit verweist auf diesen Pfad. Upgrade: `git pull && ./install.sh`.
- **Daten-/Config-Ordner** (außerhalb des Repos, persistent über Upgrades):
  ```
  ~/.local/share/prusa-connect-local/
    config.yaml
    cache/thumbnails/
    cache/hls/
  ```
- **Logs:** nur über `journalctl -u prusa-connect-local` (keine separaten Logdateien).
- **Thumbnail-Cache:** lokal auf Pi in `cache/thumbnails/` (statt nur im RAM), damit nach Restart noch warm.

### Frontend
- **Tech-Stack:** Vite + React + TypeScript, **Tailwind CSS v3**, `lucide-react` für Icons, `recharts`/Canvas für Mesh-Heatmap.
- **Pre-built Frontend wird ins Repo committed** (`frontend/dist/`). install.sh installiert kein Node.js auf dem Pi — der Build passiert auf der Dev-Maschine (macOS).
- Design orientiert sich an den Prusa-Connect-Screenshots (dunkles Theme, orange Akzente). `frontend-design`-Skill wird für Polish genutzt.

### Kamera
- **Eine** Kamera in V1.
- **RTSP → HLS-Transcoding via ffmpeg** auf dem Pi.
- **Transcoder läuft nur on-demand und nur auf der Camera-Seite** (Option 1c) — nicht im Dashboard. Auto-Stop nach kurzer Inaktivität ohne Client.
- Kamera-URL frei konfigurierbar in den Settings.

### Tests
- **Vollständige Mindesttests laut PLANS.md** (Config-Loader, Prusa-Client mit Mocks, Auth-Header, Status-Parsing, Path-Normalisierung, Mesh-Parsing inkl. `null`, Varianz, Fehlerfälle 204/304/401/404/409).
- Vitest-Setup für Frontend (Smoke-Tests).
- **Connection-Test-Button** im UI ruft minimal nur `/api/v1/info` auf.

### Installer
- `install.sh` **ohne sudo aufrufen** — fragt intern per `sudo` ab, wo nötig (apt installs, systemd, `chmod +x`).
- **Idempotent** — bei vorhandener Installation: Upgrade-Modus (Service stoppen, deps aktualisieren, frisches Frontend deployen, Service starten). `config.yaml` wird **nicht** überschrieben.
- **Abhängigkeiten** werden bei Bedarf via `apt` nachinstalliert: `python3-venv`, `ffmpeg`. (Python 3.11, git, systemd sind in MainsailOS vorhanden.)
- **Interaktiver Erst-Setup-Prompt:** Drucker-IP, Drucker-User (default `maker`), Drucker-Passwort, optional Kamera-URL.
- `uninstall.sh` mit Bestätigungs-Prompt für Datenordner-Löschung (default: behalten).
- **Auto-Start nach Reboot** über `systemctl enable`.

### Was V1 NICHT macht
- Keine G-Code-Konsole, kein `/api/v1/gcode`.
- Kein Mesh-Polling.
- Keine API-Key-Auth (nur Digest).
- Keine Multi-Drucker-Unterstützung.
- Keine lokale SQLite-History (für später vorgesehen).
- Keine Benutzerverwaltung im Web-UI (lokales LAN-Tool).
