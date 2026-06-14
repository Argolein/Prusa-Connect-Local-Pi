import { usePrinterStatus, usePublicConfig } from "../api/hooks";
import { ErrorState } from "../components/ErrorState";
import { chamberTemp } from "../lib/printer";
import type { LocalApiError } from "../api/client";

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="grid grid-cols-2 py-1.5 border-b border-bg-border last:border-b-0">
      <span className="text-text-muted text-xs uppercase tracking-wide">
        {k}
      </span>
      <span className="font-mono text-sm">{v}</span>
    </div>
  );
}

function fmt(n: number | undefined, unit = "") {
  if (n == null || !isFinite(n)) return "—";
  return `${n}${unit}`;
}

export function Telemetry() {
  const { data: cfg } = usePublicConfig();
  const { data: status, error } = usePrinterStatus(
    cfg?.polling.status_interval_seconds ?? 1.5,
  );

  if (error) {
    return (
      <ErrorState
        title="Printer unreachable"
        message={(error as LocalApiError).message}
        kind={(error as LocalApiError).detail?.kind}
      />
    );
  }

  const p = status?.printer ?? ({} as NonNullable<typeof status>["printer"]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <section className="card p-5">
        <h2 className="font-semibold">Temperatures</h2>
        <div className="mt-3">
          <Row k="Nozzle" v={`${fmt(p.temp_nozzle, "°C")} / ${fmt(p.target_nozzle, "°C")}`} />
          <Row k="Bed" v={`${fmt(p.temp_bed, "°C")} / ${fmt(p.target_bed, "°C")}`} />
          <Row k="Heatbreak" v={fmt(p.temp_heatbreak, "°C")} />
          <Row k="PSU" v={fmt(p.temp_psu, "°C")} />
          <Row k="Ambient" v={fmt(p.temp_ambient, "°C")} />
          <Row
            k="Chamber"
            v={(() => {
              const t = chamberTemp(p);
              const tgt = p.chamber?.target_temp;
              if (t == null) return "—";
              return tgt != null && tgt > 0
                ? `${t.toFixed(1)}°C / ${tgt}°C`
                : `${t.toFixed(1)}°C`;
            })()}
          />
        </div>
      </section>

      <section className="card p-5">
        <h2 className="font-semibold">Motion / fans</h2>
        <div className="mt-3">
          <Row k="Z" v={fmt(p.axis_z, " mm")} />
          <Row k="X" v={fmt(p.axis_x, " mm")} />
          <Row k="Y" v={fmt(p.axis_y, " mm")} />
          <Row k="Speed" v={fmt(p.speed, "%")} />
          <Row k="Flow" v={fmt(p.flow, "%")} />
          <Row k="Fan hotend" v={fmt(p.fan_hotend, " rpm")} />
          <Row k="Fan print" v={fmt(p.fan_print, " rpm")} />
          <Row k="Pressure advance" v={fmt(p.pressure_advance)} />
          <Row
            k="PA smooth time"
            v={fmt(p.pressure_advance_smooth_time, " s")}
          />
        </div>
      </section>

      <section className="card p-5 md:col-span-2">
        <h2 className="font-semibold">Raw status</h2>
        <pre className="mt-3 text-xs font-mono text-text-secondary overflow-x-auto max-h-96 overflow-y-auto">
          {JSON.stringify(status, null, 2)}
        </pre>
      </section>
    </div>
  );
}
