import { StatusGlyph } from "#/components/brand/status-glyph";

interface StatusIconProps {
  status: string;
}

export function StatusIcon({ status }: StatusIconProps) {
  return <StatusGlyph value={status} size={16} />;
}
