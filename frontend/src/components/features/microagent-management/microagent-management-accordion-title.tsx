import { ChevronDown, ChevronRight } from "#/components/brand/icons";
import { GitProviderIcon } from "#/components/shared/git-provider-icon";
import { GitRepository } from "#/types/git";
import { MicroagentManagementAddMicroagentButton } from "./microagent-management-add-microagent-button";

interface MicroagentManagementAccordionTitleProps {
  repository: GitRepository;
  expanded: boolean;
  panelId: string;
  onToggle: () => void;
}

export function MicroagentManagementAccordionTitle({
  repository,
  expanded,
  panelId,
  onToggle,
}: MicroagentManagementAccordionTitleProps) {
  const Chevron = expanded ? ChevronDown : ChevronRight;
  return (
    <div className="flex min-w-0 items-center gap-2">
      <h2 className="flex-1 min-w-0">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={panelId}
          title={repository.full_name}
          onClick={onToggle}
          className="flex w-full min-h-10 items-center gap-2 rounded-lg text-left text-white cursor-pointer hover:bg-[#212941] focus-visible:outline-2 focus-visible:outline-[#a79fff]"
        >
          <Chevron size={16} className="text-[#94e8ff]" />
          <GitProviderIcon
            gitProvider={repository.git_provider}
            className="shrink-0"
          />
          <span
            data-testid="repository-name-tooltip"
            className="truncate text-sm font-medium"
          >
            {repository.full_name}
          </span>
        </button>
      </h2>
      <MicroagentManagementAddMicroagentButton repository={repository} />
    </div>
  );
}
