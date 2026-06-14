import clsx from "clsx";

export function ProgressBar({
  value,
  max = 100,
  className,
  indeterminate,
}: {
  value: number;
  max?: number;
  className?: string;
  indeterminate?: boolean;
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div
      className={clsx(
        "h-2 w-full rounded-full bg-bg-hover overflow-hidden",
        className,
      )}
    >
      <div
        className={clsx(
          "h-full rounded-full bg-accent transition-[width] duration-500",
          indeterminate && "animate-pulse",
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
