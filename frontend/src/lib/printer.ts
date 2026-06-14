import type { PrinterStatusPrinter } from "../api/types";

/** Best-effort chamber temperature.
 *
 * The CORE One firmware emits `chamber` as an object with a `temp` field
 * (status_renderer.cpp:83). XL emits `enclosure.temp`. iX adds
 * `temp_ambient` instead. We try them in that order.
 */
export function chamberTemp(
  p: PrinterStatusPrinter | undefined,
): number | undefined {
  if (!p) return undefined;
  if (p.chamber && typeof p.chamber.temp === "number") return p.chamber.temp;
  if (p.enclosure && typeof p.enclosure.temp === "number") return p.enclosure.temp;
  if (typeof p.temp_ambient === "number") return p.temp_ambient;
  return undefined;
}

/** Target chamber temp if known (CORE One only). */
export function chamberTarget(
  p: PrinterStatusPrinter | undefined,
): number | undefined {
  return p?.chamber?.target_temp;
}

export function hasChamber(p: PrinterStatusPrinter | undefined): boolean {
  return chamberTemp(p) != null;
}
