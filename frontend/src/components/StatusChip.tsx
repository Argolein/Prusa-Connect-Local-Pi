import clsx from "clsx";
import type { PrinterState } from "../api/types";

const styles: Record<string, string> = {
  IDLE: "bg-bg-hover text-text-secondary",
  READY: "bg-bg-hover text-text-secondary",
  BUSY: "bg-state-warn/15 text-state-warn",
  PRINTING: "bg-accent/15 text-accent",
  PAUSED: "bg-state-warn/15 text-state-warn",
  FINISHED: "bg-state-ok/15 text-state-ok",
  STOPPED: "bg-bg-hover text-text-secondary",
  ERROR: "bg-state-err/15 text-state-err",
  ATTENTION: "bg-state-err/15 text-state-err",
};

export function StatusChip({ state }: { state?: PrinterState }) {
  const s = (state ?? "—").toString().toUpperCase();
  const cls = styles[s] ?? "bg-bg-hover text-text-secondary";
  return (
    <span className={clsx("chip uppercase tracking-wide", cls)}>
      <span
        className={clsx(
          "h-1.5 w-1.5 rounded-full",
          s === "PRINTING"
            ? "bg-accent animate-pulse"
            : s === "ERROR" || s === "ATTENTION"
              ? "bg-state-err"
              : s === "FINISHED"
                ? "bg-state-ok"
                : s === "PAUSED" || s === "BUSY"
                  ? "bg-state-warn"
                  : "bg-text-muted",
        )}
      />
      {s}
    </span>
  );
}
