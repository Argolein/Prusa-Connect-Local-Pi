import { usePrinterStatus, usePublicConfig } from "../api/hooks";
import { ErrorState } from "../components/ErrorState";
import { formatHeight, formatPercent, formatTemp } from "../lib/format";
import type { LocalApiError } from "../api/client";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-4">
      <div className="text-xs uppercase tracking-wide text-text-muted">
        {label}
      </div>
      <div className="font-mono text-xl mt-1">{value}</div>
    </div>
  );
}

export function Control() {
  const { data: cfg } = usePublicConfig();
  const { data: status, error } = usePrinterStatus(
    cfg?.polling.status_interval_seconds ?? 1.5,
  );

  if (error) {
    const e = error as LocalApiError;
    return <ErrorState title="Printer unreachable" message={e.message} kind={e.detail?.kind} />;
  }

  const p = status?.printer;

  return (
    <div className="flex flex-col gap-4">
      <div className="card p-4 text-sm text-text-secondary">
        This firmware does not expose move / extrude / temperature-set endpoints
        via the local API (see API-doc.md). This page is read-only — it shows
        the current values reported by the printer. Use Mainsail / Klipper or
        the printer touchscreen for direct motion control on systems that
        support it.
      </div>

      <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Z" value={formatHeight(p?.axis_z)} />
        {p?.axis_x != null && <Stat label="X" value={formatHeight(p.axis_x)} />}
        {p?.axis_y != null && <Stat label="Y" value={formatHeight(p.axis_y)} />}
        <Stat label="Speed" value={formatPercent(p?.speed, 0)} />
        <Stat label="Flow" value={formatPercent(p?.flow, 0)} />
        <Stat label="Nozzle" value={formatTemp(p?.temp_nozzle)} />
        <Stat label="Bed" value={formatTemp(p?.temp_bed)} />
        {p?.temp_heatbreak != null && (
          <Stat label="Heatbreak" value={formatTemp(p.temp_heatbreak)} />
        )}
        {p?.fan_hotend != null && (
          <Stat label="Fan hotend" value={`${p.fan_hotend.toFixed(0)} rpm`} />
        )}
        {p?.fan_print != null && (
          <Stat label="Fan print" value={`${p.fan_print.toFixed(0)} rpm`} />
        )}
      </section>
    </div>
  );
}
