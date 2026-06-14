import { Inbox } from "lucide-react";
import { useJob, useTransfer } from "../api/hooks";
import { EmptyState } from "../components/ErrorState";
import { ProgressBar } from "../components/ProgressBar";
import { formatBytes, formatDuration } from "../lib/format";

export function PrintQueue() {
  const { data: job } = useJob();
  const { data: transfer } = useTransfer();

  const hasJob = job && job.id != null;
  const hasTransfer = transfer && transfer.id != null;

  if (!hasJob && !hasTransfer) {
    return (
      <EmptyState
        icon={Inbox}
        title="Queue is empty"
        message="The Prusa CORE One firmware does not expose a persistent print queue. This page shows the active job and any in-flight transfer."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-text-muted">
        The CORE One firmware exposes only the active job and current transfer
        — there is no persistent queue history server-side. A local SQLite
        queue is planned for a later version.
      </p>

      {hasJob && job && (
        <section className="card p-5">
          <h2 className="font-semibold">Active job</h2>
          <div className="mt-3">
            <div className="flex justify-between items-baseline mb-1">
              <span className="text-text-primary">
                {job.file?.display_name || job.file?.name || `Job #${job.id}`}
              </span>
              <span className="font-mono text-sm">
                {(job.progress ?? 0).toFixed(1)}%
              </span>
            </div>
            <ProgressBar value={job.progress ?? 0} />
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-4 text-sm">
              <div>
                <div className="text-xs text-text-muted uppercase tracking-wide">
                  Remaining
                </div>
                <div className="font-mono">
                  {formatDuration(job.time_remaining)}
                </div>
              </div>
              <div>
                <div className="text-xs text-text-muted uppercase tracking-wide">
                  Elapsed
                </div>
                <div className="font-mono">
                  {formatDuration(job.time_printing)}
                </div>
              </div>
              {job.file?.size != null && (
                <div>
                  <div className="text-xs text-text-muted uppercase tracking-wide">
                    Size
                  </div>
                  <div className="font-mono">{formatBytes(job.file.size)}</div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {hasTransfer && transfer && (
        <section className="card p-5">
          <h2 className="font-semibold">Active transfer</h2>
          <div className="mt-3">
            <div className="flex justify-between items-baseline mb-1">
              <span>{transfer.display_name ?? `Transfer #${transfer.id}`}</span>
              <span className="font-mono text-sm">
                {(transfer.progress ?? 0).toFixed(1)}%
              </span>
            </div>
            <ProgressBar value={transfer.progress ?? 0} />
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-4 text-sm">
              <div>
                <div className="text-xs text-text-muted uppercase tracking-wide">
                  Transferred
                </div>
                <div className="font-mono">
                  {formatBytes(transfer.transferred)}
                </div>
              </div>
              <div>
                <div className="text-xs text-text-muted uppercase tracking-wide">
                  Time
                </div>
                <div className="font-mono">
                  {formatDuration(transfer.time_transferring)}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
