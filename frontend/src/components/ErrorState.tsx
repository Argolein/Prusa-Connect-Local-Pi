import { AlertTriangle, ServerOff } from "lucide-react";
import type { IconType } from "./Icon";

export function ErrorState({
  title,
  message,
  kind,
}: {
  title?: string;
  message?: string;
  kind?: string;
}) {
  const isUnreachable = kind === "unreachable" || kind === "timeout" || kind === "not_configured";
  return (
    <div className="card p-6 flex items-start gap-3">
      {isUnreachable ? (
        <ServerOff size={20} className="text-state-err mt-0.5 shrink-0" />
      ) : (
        <AlertTriangle size={20} className="text-state-err mt-0.5 shrink-0" />
      )}
      <div>
        <h3 className="font-medium">{title ?? "Something went wrong"}</h3>
        {message && (
          <p className="text-sm text-text-secondary mt-1">{message}</p>
        )}
        {kind === "not_configured" && (
          <p className="text-sm text-text-secondary mt-2">
            Set the printer host in <a href="/settings" className="text-accent hover:underline">Settings</a>.
          </p>
        )}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  message,
  icon: Icon,
}: {
  title: string;
  message?: string;
  icon?: IconType;
}) {
  return (
    <div className="card p-10 flex flex-col items-center text-center">
      {Icon && <Icon size={32} className="text-text-muted mb-2" />}
      <h3 className="font-medium">{title}</h3>
      {message && (
        <p className="text-sm text-text-secondary mt-1 max-w-md">{message}</p>
      )}
    </div>
  );
}
