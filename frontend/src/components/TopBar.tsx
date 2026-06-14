import { Thermometer, Wifi, WifiOff, Layers, Gauge, Box } from "lucide-react";
import { usePrinterStatus, usePublicConfig } from "../api/hooks";
import { formatHeight, formatPercent, formatTemp } from "../lib/format";
import { chamberTemp, hasChamber } from "../lib/printer";
import { StatusChip } from "./StatusChip";
import type { IconType } from "./Icon";

function Metric({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: IconType;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="flex items-center gap-2 px-3 py-1.5">
      <Icon size={16} className="text-text-muted shrink-0" />
      <div className="flex flex-col leading-tight">
        <span className="text-[10px] uppercase tracking-wide text-text-muted">
          {label}
        </span>
        <span className="font-mono text-sm text-text-primary">
          {value}
          {sub && (
            <span className="text-text-muted ml-1 text-xs">{sub}</span>
          )}
        </span>
      </div>
    </div>
  );
}

export function TopBar() {
  const { data: cfg } = usePublicConfig();
  const interval = cfg?.polling.status_interval_seconds ?? 1.5;
  const { data: status, isError, error } = usePrinterStatus(interval);

  const p = status?.printer;
  const filament =
    typeof p?.filament === "string"
      ? p.filament
      : p?.filament &&
          typeof p.filament === "object" &&
          "type" in p.filament
        ? (p.filament as { type?: string }).type
        : undefined;

  return (
    <header className="border-b border-bg-border bg-bg-panel">
      <div className="flex items-center gap-4 px-4 py-3">
        <div className="flex items-center gap-2 min-w-[180px]">
          {isError ? (
            <WifiOff size={18} className="text-state-err" />
          ) : (
            <Wifi size={18} className="text-state-ok" />
          )}
          <div className="flex flex-col leading-tight">
            <span className="text-[10px] uppercase tracking-wide text-text-muted">
              Printer
            </span>
            <span className="font-medium text-sm">
              {cfg?.printer.name ?? "Prusa CORE One"}
            </span>
          </div>
        </div>

        <StatusChip state={p?.state} />

        <div className="flex flex-wrap items-center gap-1 ml-auto divide-x divide-bg-border">
          <Metric
            icon={Thermometer}
            label="Nozzle"
            value={formatTemp(p?.temp_nozzle)}
            sub={
              p?.target_nozzle != null
                ? `/ ${p.target_nozzle.toFixed(0)}°C`
                : undefined
            }
          />
          <Metric
            icon={Thermometer}
            label="Bed"
            value={formatTemp(p?.temp_bed)}
            sub={
              p?.target_bed != null
                ? `/ ${p.target_bed.toFixed(0)}°C`
                : undefined
            }
          />
          {hasChamber(p) && (
            <Metric
              icon={Box}
              label="Chamber"
              value={formatTemp(chamberTemp(p))}
            />
          )}
          <Metric
            icon={Layers}
            label="Z"
            value={formatHeight(p?.axis_z)}
          />
          <Metric
            icon={Gauge}
            label="Speed"
            value={formatPercent(p?.speed, 0)}
          />
          {filament && (
            <Metric
              icon={Box}
              label="Filament"
              value={filament}
            />
          )}
        </div>
      </div>
      {isError && (
        <div className="bg-state-err/10 border-t border-state-err/30 px-4 py-1.5 text-xs text-state-err">
          {(error as Error)?.message ?? "Printer unreachable"}
        </div>
      )}
    </header>
  );
}
