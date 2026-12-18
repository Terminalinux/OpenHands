import { Tooltip } from "@heroui/react";
import { ComponentType, ReactNode } from "react";
import { cn } from "#/utils/utils";

type ConversationTabNavProps = {
  icon: ComponentType<{ className: string }>;
  onClick(): void;
  isActive?: boolean;
  label: string;
  tooltip: ReactNode;
  className?: string;
};

export function ConversationTabNav({
  icon: Icon,
  onClick,
  isActive,
  label,
  tooltip,
  className,
}: ConversationTabNavProps) {
  return (
    <Tooltip
      content={tooltip}
      closeDelay={100}
      placement="bottom"
      className="bg-white text-black text-xs font-medium leading-5"
    >
      <button
        type="button"
        aria-label={label}
        aria-pressed={isActive}
        onClick={onClick}
        className={cn(
          "oh-nav-action flex items-center gap-2 rounded-md cursor-pointer",
          "pl-1.5 pr-2 py-1",
          "text-[#9299AA] bg-[#0D0F11]",
          isActive && "bg-[#25272D] text-white",
          isActive
            ? "hover:text-white hover:bg-tertiary"
            : "hover:text-white hover:bg-[#0D0F11]",
          isActive ? "focus-within:text-white" : "focus-within:text-[#9299AA]",
          className,
        )}
      >
        <Icon className={cn("w-5 h-5 text-inherit flex-shrink-0")} />
        {isActive && (
          <span className="text-sm font-medium whitespace-nowrap">{label}</span>
        )}
      </button>
    </Tooltip>
  );
}
