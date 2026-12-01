import { CheckCircle2, Clock, RefreshCw, AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/Badge";

export function SyncStatusBadge({ status = "synced", error = "" }) {
  if (status === "syncing") {
    return (
      <Badge tone="primary">
        <RefreshCw className="w-3 h-3 animate-spin" aria-hidden="true" />
        Syncing
      </Badge>
    );
  }

  if (status === "pending") {
    return (
      <Badge tone="warning">
        <Clock className="w-3 h-3" aria-hidden="true" />
        Pending
      </Badge>
    );
  }

  if (status === "failed") {
    return (
      <Badge tone="danger" className="max-w-[140px] truncate">
        <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span title={error || "Synchronization failed"}>Failed</span>
      </Badge>
    );
  }

  return (
    <Badge tone="success">
      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
      Synced
    </Badge>
  );
}
