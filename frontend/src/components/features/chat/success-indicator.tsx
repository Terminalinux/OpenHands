import {
  CircleCheck as CheckCircle,
  CircleX as XCircle,
  Clock,
} from "#/components/brand/icons";
import { ObservationResultStatus } from "./event-content-helpers/get-observation-result";

interface SuccessIndicatorProps {
  status: ObservationResultStatus;
}

export function SuccessIndicator({ status }: SuccessIndicatorProps) {
  return (
    <span className="flex-shrink-0">
      {status === "success" && (
        <CheckCircle
          data-testid="status-icon"
          className="h-4 w-4 ml-2 inline text-success"
        />
      )}

      {status === "error" && (
        <XCircle
          data-testid="status-icon"
          className="h-4 w-4 ml-2 inline text-danger"
        />
      )}

      {status === "timeout" && (
        <Clock
          data-testid="status-icon"
          className="h-4 w-4 ml-2 inline text-yellow-500"
        />
      )}
    </span>
  );
}
