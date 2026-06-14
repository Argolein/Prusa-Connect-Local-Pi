import { BarChart3 } from "lucide-react";
import { usePrinterInfo, usePrinterStorage } from "../api/hooks";

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between py-1.5 border-b border-bg-border last:border-b-0">
      <span className="text-text-muted text-xs uppercase tracking-wide">{k}</span>
      <span className="font-mono text-sm">{v ?? "—"}</span>
    </div>
  );
}

export function Statistics() {
  const { data: info } = usePrinterInfo();
  const { data: storage } = usePrinterStorage();

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <section className="card p-5">
        <h2 className="font-semibold flex items-center gap-2">
          <BarChart3 size={16} />
          Printer info
        </h2>
        <div className="mt-3">
          <Row k="Hostname" v={info?.hostname as string} />
          <Row k="Serial" v={info?.serial as string} />
          <Row
            k="Nozzle diameter"
            v={
              info?.nozzle_diameter != null
                ? `${info.nozzle_diameter} mm`
                : null
            }
          />
          <Row
            k="Min extrusion temp"
            v={
              info?.min_extrusion_temp != null
                ? `${info.min_extrusion_temp}°C`
                : null
            }
          />
          <Row k="MMU" v={info?.mmu ? "yes" : "no"} />
        </div>
      </section>

      <section className="card p-5">
        <h2 className="font-semibold">Storage</h2>
        <div className="mt-3">
          {storage?.storage_list?.length ? (
            storage.storage_list.map((s) => (
              <Row
                key={s.path}
                k={s.name || s.path}
                v={
                  <span>
                    {s.path}{" "}
                    <span className="text-text-muted">
                      {s.available ? "(available)" : ""}
                      {s.read_only ? " (read-only)" : ""}
                    </span>
                  </span>
                }
              />
            ))
          ) : (
            <p className="text-sm text-text-secondary">No data.</p>
          )}
        </div>
      </section>

      <section className="card p-5 md:col-span-2 text-sm text-text-secondary">
        <p>
          More advanced statistics (filament use, total print time, etc.)
          require local history tracking and are planned for a later version.
          V1 only surfaces what the printer reports.
        </p>
      </section>
    </div>
  );
}
