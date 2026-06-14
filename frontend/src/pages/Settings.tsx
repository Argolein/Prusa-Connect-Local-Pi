import { useEffect, useState } from "react";
import { Save, Plug, CheckCircle2, XCircle } from "lucide-react";
import {
  useConnectionTest,
  usePublicConfig,
  useSettingsUpdate,
} from "../api/hooks";
import type { LocalApiError } from "../api/client";

export function Settings() {
  const { data: cfg } = usePublicConfig();
  const update = useSettingsUpdate();
  const test = useConnectionTest();

  const [printerName, setPrinterName] = useState("");
  const [printerHost, setPrinterHost] = useState("");
  const [printerUsername, setPrinterUsername] = useState("");
  const [printerPassword, setPrinterPassword] = useState("");
  const [cameraUrl, setCameraUrl] = useState("");
  const [savedHint, setSavedHint] = useState(false);

  useEffect(() => {
    if (!cfg) return;
    setPrinterName(cfg.printer.name);
    setPrinterHost(cfg.printer.host);
    setPrinterUsername(cfg.printer.username);
    setCameraUrl(cfg.camera.url);
  }, [cfg]);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setSavedHint(false);
    await update.mutateAsync({
      printer_name: printerName,
      printer_host: printerHost,
      printer_username: printerUsername,
      printer_password: printerPassword || undefined,
      camera_url: cameraUrl,
    });
    setPrinterPassword("");
    setSavedHint(true);
    setTimeout(() => setSavedHint(false), 2000);
  }

  return (
    <form onSubmit={onSave} className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <section className="card p-5">
        <h2 className="font-semibold mb-4">Printer</h2>
        <div className="space-y-4">
          <div>
            <label className="label">Display name</label>
            <input
              className="input"
              value={printerName}
              onChange={(e) => setPrinterName(e.target.value)}
              placeholder="Prusa CORE One"
            />
          </div>
          <div>
            <label className="label">IP address / host</label>
            <input
              className="input"
              value={printerHost}
              onChange={(e) => setPrinterHost(e.target.value)}
              placeholder="192.168.1.100"
            />
            <p className="text-xs text-text-muted mt-1">
              Port 80 (HTTP) is assumed.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Username</label>
              <input
                className="input"
                value={printerUsername}
                onChange={(e) => setPrinterUsername(e.target.value)}
                placeholder="maker"
              />
            </div>
            <div>
              <label className="label">
                Password{" "}
                <span className="text-text-muted normal-case">
                  {cfg?.printer.has_password ? "(set)" : "(empty)"}
                </span>
              </label>
              <input
                type="password"
                className="input"
                value={printerPassword}
                onChange={(e) => setPrinterPassword(e.target.value)}
                placeholder={cfg?.printer.has_password ? "•••••••• (leave blank to keep)" : ""}
                autoComplete="new-password"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="font-semibold mb-4">Camera</h2>
        <div>
          <label className="label">RTSP URL</label>
          <input
            className="input font-mono"
            value={cameraUrl}
            onChange={(e) => setCameraUrl(e.target.value)}
            placeholder="rtsp://192.168.1.100/live"
          />
          <p className="text-xs text-text-muted mt-1">
            Leave empty to disable the Camera page. The backend transcodes
            RTSP → HLS via ffmpeg on demand.
          </p>
        </div>
      </section>

      <section className="card p-5 lg:col-span-2 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => test.mutate()}
            disabled={test.isPending}
            className="btn-secondary"
          >
            <Plug size={16} />
            {test.isPending ? "Testing…" : "Test connection"}
          </button>
          {test.isSuccess && (
            <span className="flex items-center gap-1.5 text-state-ok text-sm">
              <CheckCircle2 size={16} />
              Connected — {test.data?.info?.hostname ?? "ok"}
            </span>
          )}
          {test.isError && (
            <span className="flex items-center gap-1.5 text-state-err text-sm">
              <XCircle size={16} />
              {(test.error as LocalApiError).detail?.error ??
                (test.error as LocalApiError).message}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 ml-auto">
          {savedHint && (
            <span className="text-state-ok text-sm flex items-center gap-1">
              <CheckCircle2 size={14} /> Saved
            </span>
          )}
          <button type="submit" className="btn-primary" disabled={update.isPending}>
            <Save size={16} />
            {update.isPending ? "Saving…" : "Save settings"}
          </button>
        </div>
      </section>
    </form>
  );
}
