import { useTranslation } from "react-i18next";
import { BotPlus } from "#/components/brand/icons";
import { I18nKey } from "#/i18n/declaration";
import { useMicroagentManagementStore } from "#/state/microagent-management-store";
import { GitRepository } from "#/types/git";

interface MicroagentManagementAddMicroagentButtonProps {
  repository: GitRepository;
}

export function MicroagentManagementAddMicroagentButton({
  repository,
}: MicroagentManagementAddMicroagentButtonProps) {
  const { t } = useTranslation();

  const {
    addMicroagentModalVisible,
    setAddMicroagentModalVisible,
    setSelectedRepository,
  } = useMicroagentManagementStore();

  const handleClick = () => {
    setAddMicroagentModalVisible(!addMicroagentModalVisible);
    setSelectedRepository(repository);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="inline-flex shrink-0 h-10 w-10 justify-center items-center rounded-xl cursor-pointer text-[#c4bcff] bg-[#272544] hover:bg-[#393464] focus-visible:outline-2 focus-visible:outline-[#a79fff]"
      title={t(I18nKey.COMMON$ADD_MICROAGENT)}
      aria-label={[t(I18nKey.COMMON$ADD_MICROAGENT), repository.full_name].join(
        " · ",
      )}
      data-testid="add-microagent-button"
    >
      <BotPlus size={21} />
    </button>
  );
}
