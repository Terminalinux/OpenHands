import { StatusGlyph } from "#/components/brand/status-glyph";
import { getStatusClassName } from "#/utils/utils";

interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md uppercase font-semibold ${getStatusClassName(
        status,
      )}`}
    >
      <StatusGlyph value={status} />
      {status.replace("_", " ")}
    </span>
  );
}
