import { useState, useEffect } from "react";
import { MobileHeader } from "./mobile-header";
import { SettingsNavigation } from "./settings-navigation";

interface NavigationItem {
  to: string;
  icon: React.ReactNode;
  text: string;
}

interface SettingsLayoutProps {
  children: React.ReactNode;
  navigationItems: NavigationItem[];
}

export function SettingsLayout({
  children,
  navigationItems,
}: SettingsLayoutProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };

  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false);
  };

  useEffect(() => {
    if (!isMobileMenuOpen) return undefined;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsMobileMenuOpen(false);
    };
    const wider = window.matchMedia?.("(min-width: 768px)");
    const reflow = () => {
      if (wider?.matches) setIsMobileMenuOpen(false);
    };
    document
      .getElementById("settings-navigation")
      ?.querySelector("button")
      ?.focus();
    window.addEventListener("keydown", close);
    wider?.addEventListener?.("change", reflow);
    return () => {
      window.removeEventListener("keydown", close);
      wider?.removeEventListener?.("change", reflow);
    };
  }, [isMobileMenuOpen]);

  return (
    <div className="oh-settings-layout">
      {/* Mobile header */}
      <MobileHeader
        isMobileMenuOpen={isMobileMenuOpen}
        onToggleMenu={toggleMobileMenu}
      />

      {/* Desktop layout with navigation and main content */}
      <div className="oh-settings-body">
        {/* Navigation */}
        <SettingsNavigation
          isMobileMenuOpen={isMobileMenuOpen}
          onCloseMobileMenu={closeMobileMenu}
          navigationItems={navigationItems}
        />

        {/* Main content */}
        <div className="oh-settings-section" inert={isMobileMenuOpen}>
          {children}
        </div>
      </div>
    </div>
  );
}
