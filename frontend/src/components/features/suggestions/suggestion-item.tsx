import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  FileText as DocumentIcon,
  Gauge as TachometerFastIcon,
  GitPullRequestArrow as PrStatusIcon,
  PackageCheck as WaterIcon,
} from "#/components/brand/icons";
import { I18nKey } from "#/i18n/declaration";

export type Suggestion = { label: I18nKey | string; value: string };

interface SuggestionItemProps {
  suggestion: Suggestion;
  onClick: (value: string) => void;
}

export function SuggestionItem({ suggestion, onClick }: SuggestionItemProps) {
  const { t } = useTranslation();

  const itemIcon = useMemo(() => {
    switch (suggestion.label) {
      case "INCREASE_TEST_COVERAGE":
        return <TachometerFastIcon size={19} color="#a69fff" />;
      case "AUTO_MERGE_PRS":
        return <PrStatusIcon size={19} color="#a69fff" />;
      case "FIX_README":
        return <DocumentIcon size={19} color="#a69fff" />;
      case "CLEAN_DEPENDENCIES":
        return <WaterIcon size={19} color="#a69fff" />;
      default:
        return null;
    }
  }, [suggestion]);

  return (
    <button
      type="button"
      className="list-none border border-[#323b55] rounded-xl hover:bg-tertiary flex-1 flex items-center justify-center cursor-pointer gap-[10px] h-[55px] px-4"
      onClick={() => onClick(suggestion.value)}
    >
      {itemIcon}
      <span
        data-testid="suggestion"
        className="text-[15px] font-normal leading-5 text-[#DEDFE0] text-center cursor-pointer"
      >
        {t(suggestion.label)}
      </span>
    </button>
  );
}
