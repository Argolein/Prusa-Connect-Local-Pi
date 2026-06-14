import type { LucideIcon } from "lucide-react";

// Shared alias so all components accept any lucide-react icon without
// re-deriving the (long) forwardRef type. Use this anywhere an icon is
// passed as a prop.
export type IconType = LucideIcon;
