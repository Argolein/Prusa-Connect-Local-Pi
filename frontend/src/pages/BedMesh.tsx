import { useMemo, useRef, useState } from "react";
import { RefreshCw, Grid3x3 } from "lucide-react";
import { useMesh } from "../api/hooks";
import { ErrorState } from "../components/ErrorState";
import type { LocalApiError } from "../api/client";
import type { MeshResponse } from "../api/types";

function colorFor(
  value: number | null,
  min: number,
  max: number,
): string {
  if (value == null) return "rgba(255,255,255,0.05)";
  const range = max - min || 1;
  const t = Math.max(0, Math.min(1, (value - min) / range));
  // Interpolate green (low) -> yellow (mid) -> red (high)
  const r = t < 0.5 ? Math.round(2 * t * 255) : 255;
  const g = t < 0.5 ? 200 : Math.round(255 - 2 * (t - 0.5) * 200);
  const b = 60;
  return `rgb(${r}, ${g}, ${b})`;
}

function MeshGrid({ data }: { data: MeshResponse }) {
  const { mesh, stats, points_x, points_y, x_min, y_min, x_dist, y_dist } = data;
  const min = stats.min ?? 0;
  const max = stats.max ?? 0;
  const [hover, setHover] = useState<{
    row: number;
    col: number;
    value: number | null;
  } | null>(null);

  // SVG dimensions. Keep square aspect.
  const SIZE = 480;
  const cellW = SIZE / points_x;
  const cellH = SIZE / points_y;

  return (
    <div className="flex flex-col md:flex-row gap-4">
      <div className="card p-4 flex-1 overflow-auto">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="w-full max-w-[640px] h-auto"
        >
          {mesh.map((row, ri) =>
            row.map((v, ci) => {
              // Y axis: row 0 is typically the back of the bed.
              // Flip vertically so y_min is at the bottom.
              const y = (points_y - 1 - ri) * cellH;
              const x = ci * cellW;
              return (
                <g key={`${ri}-${ci}`}>
                  <rect
                    x={x}
                    y={y}
                    width={cellW}
                    height={cellH}
                    fill={colorFor(v, min, max)}
                    stroke="#0e1014"
                    strokeWidth={0.5}
                    onMouseEnter={() =>
                      setHover({ row: ri, col: ci, value: v })
                    }
                    onMouseLeave={() => setHover(null)}
                  />
                  {v != null && (
                    <text
                      x={x + cellW / 2}
                      y={y + cellH / 2 + 3}
                      textAnchor="middle"
                      fontSize={Math.min(cellW, cellH) * 0.32}
                      fill="rgba(0,0,0,0.7)"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {v.toFixed(2)}
                    </text>
                  )}
                  {v == null && (
                    <text
                      x={x + cellW / 2}
                      y={y + cellH / 2 + 3}
                      textAnchor="middle"
                      fontSize={Math.min(cellW, cellH) * 0.32}
                      fill="rgba(255,255,255,0.5)"
                    >
                      —
                    </text>
                  )}
                </g>
              );
            }),
          )}
        </svg>
      </div>

      <aside className="card p-5 md:w-64">
        <h3 className="font-semibold">Hover info</h3>
        {hover ? (
          <div className="text-sm mt-3 space-y-1">
            <div>
              <span className="text-text-muted">Column:</span>{" "}
              <span className="font-mono">{hover.col}</span>
            </div>
            <div>
              <span className="text-text-muted">Row:</span>{" "}
              <span className="font-mono">{hover.row}</span>
            </div>
            <div>
              <span className="text-text-muted">X:</span>{" "}
              <span className="font-mono">
                {(x_min + hover.col * x_dist).toFixed(1)} mm
              </span>
            </div>
            <div>
              <span className="text-text-muted">Y:</span>{" "}
              <span className="font-mono">
                {(y_min + hover.row * y_dist).toFixed(1)} mm
              </span>
            </div>
            <div className="border-t border-bg-border pt-2 mt-2">
              <span className="text-text-muted">Height:</span>{" "}
              <span className="font-mono">
                {hover.value == null
                  ? "invalid"
                  : `${hover.value.toFixed(4)} mm`}
              </span>
            </div>
          </div>
        ) : (
          <p className="text-sm text-text-secondary mt-3">
            Hover over a cell to see its coordinates and height.
          </p>
        )}
      </aside>
    </div>
  );
}

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-sm py-1.5 border-b border-bg-border last:border-b-0">
      <span className="text-text-muted uppercase tracking-wide text-xs">
        {label}
      </span>
      <span className="font-mono">{value}</span>
    </div>
  );
}

export function BedMesh() {
  const [armed, setArmed] = useState(false);
  const { data, isFetching, error, refetch } = useMesh(armed);

  const stats = data?.stats;
  const summary = useMemo(() => {
    if (!stats) return null;
    const f = (v: number | null) =>
      v == null ? "—" : `${v.toFixed(4)} mm`;
    return [
      ["Points", `${stats.valid_count} / ${stats.count}`],
      ["Min", f(stats.min)],
      ["Max", f(stats.max)],
      ["Range", f(stats.range)],
      [
        "Mean",
        stats.mean == null ? "—" : `${stats.mean.toFixed(4)} mm`,
      ],
      [
        "Variance",
        stats.variance == null
          ? "—"
          : `${stats.variance.toExponential(3)}`,
      ],
    ] as const;
  }, [stats]);

  if (!armed) {
    return (
      <div className="card p-10 flex flex-col items-center text-center">
        <Grid3x3 size={32} className="text-text-muted mb-3" />
        <h2 className="font-semibold">Bed mesh</h2>
        <p className="text-sm text-text-secondary mt-2 max-w-md">
          Mesh data is loaded on demand from{" "}
          <code className="font-mono">/api/v1/mesh</code>. This page never
          polls the printer.
        </p>
        <button
          onClick={() => setArmed(true)}
          className="btn-primary mt-5"
        >
          <RefreshCw size={16} />
          Load mesh
        </button>
      </div>
    );
  }

  if (error) {
    const e = error as LocalApiError;
    // The CORE One firmware variant in use here does not expose
    // /api/v1/mesh — the v1 HTTP handler returns 404 for it. See
    // lib/WUI/link_content/prusa_link_api_v1.cpp in the firmware tree.
    if (e.status === 404 || e.detail?.kind === "not_found") {
      return (
        <div className="card p-8">
          <h2 className="font-semibold">Bed mesh not available</h2>
          <p className="text-sm text-text-secondary mt-2">
            The printer firmware does not expose{" "}
            <code className="font-mono">/api/v1/mesh</code> in this build.
            The mesh renderer exists in the firmware tree
            (<code className="font-mono">mesh_renderer.cpp</code>) but is not
            registered in the V1 HTTP handler. Re-enable the route in the
            firmware to use this page.
          </p>
          <button
            onClick={() => refetch()}
            className="btn-secondary mt-4"
          >
            <RefreshCw size={14} />
            Try again
          </button>
        </div>
      );
    }
    return (
      <ErrorState
        title="Cannot load mesh"
        message={e.detail?.error ?? e.message}
        kind={e.detail?.kind}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Bed mesh</h2>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="btn-secondary"
        >
          <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
          {isFetching ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {data && (
        <>
          <MeshGrid data={data} />
          <section className="card p-5">
            <h3 className="font-semibold">Statistics</h3>
            <div className="mt-3 grid grid-cols-2 md:grid-cols-3 gap-x-6">
              {summary?.map(([k, v]) => (
                <StatRow key={k} label={k} value={v} />
              ))}
            </div>
            {data.stats.valid_count < data.stats.count && (
              <p className="text-xs text-state-warn mt-3">
                Some mesh points are invalid (shown as “—” / blank).
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
