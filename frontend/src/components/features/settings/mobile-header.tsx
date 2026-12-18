import { useTranslation } from "react-i18next";
import { Menu, Settings2, X } from "#/components/brand/icons";
import { Typography } from "#/ui/typography";
import { I18nKey } from "#/i18n/declaration";

interface MobileHeaderProps {
  isMobileMenuOpen: boolean;
  onToggleMenu: () => void;
}

export function MobileHeader({
  isMobileMenuOpen,
  onToggleMenu,
}: MobileHeaderProps) {
  const { t } = useTranslation();

  return (
    <div className="oh-settings-mobile flex items-center justify-between md:hidden">
      <div className="flex items-center gap-2">
        <Settings2 size={19} aria-hidden />
        <Typography.H2>{t(I18nKey.SETTINGS$TITLE)}</Typography.H2>
      </div>
      <button
        type="button"
        onClick={onToggleMenu}
        className="oh-toolbar-icon"
        aria-expanded={isMobileMenuOpen}
        aria-controls="settings-navigation"
        aria-label={t(I18nKey.SETTINGS$TITLE)}
      >
        {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
      </button>
    </div>
  );
}
