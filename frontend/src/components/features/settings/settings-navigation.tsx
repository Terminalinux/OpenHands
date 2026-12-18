import { useTranslation } from "react-i18next";
import { NavLink } from "react-router";
import { Settings2, X } from "#/components/brand/icons";
import { cn } from "#/utils/utils";
import { Typography } from "#/ui/typography";
import { I18nKey } from "#/i18n/declaration";

interface NavigationItem {
  to: string;
  icon: React.ReactNode;
  text: string;
}

interface SettingsNavigationProps {
  isMobileMenuOpen: boolean;
  onCloseMobileMenu: () => void;
  navigationItems: NavigationItem[];
}

export function SettingsNavigation({
  isMobileMenuOpen,
  onCloseMobileMenu,
  navigationItems,
}: SettingsNavigationProps) {
  const { t } = useTranslation();

  return (
    <>
      {/* Mobile backdrop */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 md:hidden"
          onClick={onCloseMobileMenu}
        />
      )}

      {/* Navigation sidebar */}
      <nav
        id="settings-navigation"
        aria-label={t(I18nKey.SETTINGS$TITLE)}
        data-open={isMobileMenuOpen}
        data-testid="settings-navbar"
        className={cn(
          "oh-settings-nav flex flex-col gap-5",
          // Mobile: full screen overlay
          "fixed inset-0 z-50 w-full bg-base-secondary p-4 transform md:transform-none",
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full",
          // Desktop: static sidebar
          "md:relative md:translate-x-0 md:w-64 md:p-0 md:bg-transparent",
        )}
      >
        <div className="flex items-center justify-between">
          <div className="oh-settings-brand">
            <Settings2 size={21} aria-hidden />
            <Typography.H2>{t(I18nKey.SETTINGS$TITLE)}</Typography.H2>
          </div>
          {/* Close button - only visible on mobile */}
          <button
            type="button"
            onClick={onCloseMobileMenu}
            className="oh-toolbar-icon md:hidden"
            aria-label={t(I18nKey.BUTTON$CLOSE)}
          >
            <X size={22} />
          </button>
        </div>

        <div className="flex flex-col gap-2">
          {navigationItems.map(({ to, icon, text }) => (
            <NavLink
              end
              key={to}
              to={to}
              onClick={onCloseMobileMenu}
              className="oh-pref-link"
            >
              {icon}
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <Typography.Text className="text-inherit">
                  {t(text as I18nKey)}
                </Typography.Text>
              </div>
            </NavLink>
          ))}
        </div>
      </nav>
    </>
  );
}
