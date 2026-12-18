import { RefreshCw as Refresh } from "#/components/brand/icons";

interface RefreshButtonProps {
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
}

export function RefreshButton({ onClick }: RefreshButtonProps) {
  return (
    <button type="button" onClick={onClick}>
      <Refresh width={14} height={14} />
    </button>
  );
}
