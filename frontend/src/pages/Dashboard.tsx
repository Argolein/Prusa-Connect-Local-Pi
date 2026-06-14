import { useState } from "react";
import {
  Pause,
  Play,
  Square,
  Upload,
  HardDrive,
  Thermometer,
  Clock,
  Hourglass,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  useJobPause,
  useJobResume,
  useJobStop,
  usePrinterStatus,
  usePrinterStorage,
  usePublicConfig,
} from "../api/hooks";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ErrorState } from "../components/ErrorState";
import { ProgressBar } from "../components/ProgressBar";
import { formatDuration, formatTemp } from "../lib/format";
import { chamberTarget, chamberTemp, hasChamber } from "../lib/printer";
import type { LocalApiError } from "../api/client";

function TempBlock({
  label,
  temp,
  target,
}: {
  label: string;
  temp?: number;
  target?: number;
}) {
  return (
    <div className="card p-4 flex flex-col gap-1">
      <span className="text-xs uppercase tracking-wide text-text-muted flex items-center gap-1.5">
        <Thermometer size={12} />
        {label}
      </span>
      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-mono">{formatTemp(temp)}</span>
        {target != null && target > 0 && (
          <span className="text-sm text-text-muted">
            → {target.toFixed(0)}°C
          </span>
        )}
      </div>
    </div>
  );
}

export function Dashboard() {
  const { data: cfg } = usePublicConfig();
  const { data: status, error } = usePrinterStatus(
    cfg?.polling.status_interval_seconds ?? 1.5,
  );
  const { data: storage } = usePrinterStorage();
  const pause = useJobPause();
  const resume = useJobResume();
  const stop = useJobStop();
  const [stopOpen, setStopOpen] = useState(false);

  if (error) {
    const e = error as LocalApiError;
    return (
      <ErrorState
        title="Cannot reach printer"
        message={e.detail?.error ?? e.message}
        kind={e.detail?.kind}
      />
    );
  }

  const p = status?.printer;
  const j = status?.job;
  const t = status?.transfer;
  const isPrinting = p?.state === "PRINTING";
  const isPaused = p?.state === "PAUSED";

  return (
    <div className="grid grid-cols-12 gap-4">
      <section className="col-span-12 md:col-span-8 card p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">Current job</h2>
          <div className="flex gap-2">
            {isPaused ? (
              <button
                disabled={!j?.id}
                onClick={() => j?.id != null && resume.mutate(j.id)}
                className="btn-primary"
              >
                <Play size={16} />
                Resume
              </button>
            ) : (
              <button
                disabled={!isPrinting || !j?.id}
                onClick={() => j?.id != null && pause.mutate(j.id)}
                className="btn-secondary"
              >
                <Pause size={16} />
                Pause
              </button>
            )}
            <button
              disabled={!j?.id || (!isPrinting && !isPaused)}
              onClick={() => setStopOpen(true)}
              className="btn-danger"
            >
              <Square size={16} />
              Stop
            </button>
          </div>
        </div>

        {j && j.id != null ? (
          <div className="mt-4">
            <div className="flex items-baseline justify-between mb-2">
              <span className="text-2xl font-semibold">
                {j.progress != null ? j.progress.toFixed(1) : "—"}%
              </span>
              <span className="text-sm text-text-secondary">
                Job #{j.id}
              </span>
            </div>
            <ProgressBar value={j.progress ?? 0} />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-5 text-sm">
              <div>
                <div className="text-xs uppercase tracking-wide text-text-muted flex items-center gap-1">
                  <Hourglass size={12} />
                  Time remaining
                </div>
                <div className="font-mono mt-0.5">
                  {formatDuration(j.time_remaining)}
                </div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-wide text-text-muted flex items-center gap-1">
                  <Clock size={12} />
                  Elapsed
                </div>
                <div className="font-mono mt-0.5">
                  {formatDuration(j.time_printing)}
                </div>
              </div>
              {j.filament_change_in != null && j.filament_change_in > 0 && (
                <div>
                  <div className="text-xs uppercase tracking-wide text-text-muted">
                    Filament change in
                  </div>
                  <div className="font-mono mt-0.5">
                    {formatDuration(j.filament_change_in)}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <p className="text-text-secondary mt-3 text-sm">
            No active job. Use{" "}
            <Link to="/files" className="text-accent hover:underline">
              Printer files
            </Link>{" "}
            to start a print.
          </p>
        )}
      </section>

      <section className="col-span-12 md:col-span-4 grid grid-cols-2 gap-3">
        <TempBlock
          label="Nozzle"
          temp={p?.temp_nozzle}
          target={p?.target_nozzle}
        />
        <TempBlock label="Bed" temp={p?.temp_bed} target={p?.target_bed} />
        {hasChamber(p) && (
          <TempBlock
            label="Chamber"
            temp={chamberTemp(p)}
            target={chamberTarget(p)}
          />
        )}
        {p?.temp_heatbreak != null && (
          <TempBlock label="Heatbreak" temp={p.temp_heatbreak} />
        )}
      </section>

      <section className="col-span-12 md:col-span-6 card p-5">
        <h2 className="font-semibold flex items-center gap-2">
          <HardDrive size={16} />
          Storage
        </h2>
        {storage?.storage_list?.length ? (
          <ul className="mt-3 divide-y divide-bg-border">
            {storage.storage_list.map((s) => (
              <li
                key={s.path}
                className="flex items-center justify-between py-2 text-sm"
              >
                <div>
                  <div className="font-medium">{s.name || s.path}</div>
                  <div className="text-xs text-text-muted">
                    {s.path}
                    {s.read_only && (
                      <span className="ml-2 text-state-warn">read-only</span>
                    )}
                  </div>
                </div>
                <span
                  className={
                    s.available
                      ? "text-state-ok text-xs"
                      : "text-text-muted text-xs"
                  }
                >
                  {s.available ? "available" : "—"}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-text-secondary text-sm mt-3">
            No storage info available.
          </p>
        )}
      </section>

      <section className="col-span-12 md:col-span-6 card p-5">
        <h2 className="font-semibold flex items-center gap-2">
          <Upload size={16} />
          Transfer
        </h2>
        {t && (t.progress ?? 0) > 0 ? (
          <div className="mt-3">
            <div className="text-sm mb-1">
              {(t.progress ?? 0).toFixed(1)}% transferred
              {t.display_name && (
                <span className="text-text-muted ml-2">
                  — {t.display_name}
                </span>
              )}
            </div>
            <ProgressBar value={t.progress ?? 0} />
          </div>
        ) : (
          <p className="text-text-secondary text-sm mt-3">
            No active transfer.
          </p>
        )}
      </section>

      <ConfirmDialog
        open={stopOpen}
        title="Stop current print?"
        description="This cancels the running job. The bed will cool down and the printer returns to idle."
        confirmLabel="Stop print"
        destructive
        onCancel={() => setStopOpen(false)}
        onConfirm={() => {
          if (j?.id != null) stop.mutate(j.id);
          setStopOpen(false);
        }}
      />
    </div>
  );
}
