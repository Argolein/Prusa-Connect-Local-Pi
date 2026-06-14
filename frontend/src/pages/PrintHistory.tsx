import { History } from "lucide-react";
import { EmptyState } from "../components/ErrorState";

export function PrintHistory() {
  return (
    <EmptyState
      icon={History}
      title="No history yet"
      message="The Prusa CORE One firmware does not expose a print history through the local API. A local SQLite history (recording jobs observed by this service) is planned for a later version."
    />
  );
}
