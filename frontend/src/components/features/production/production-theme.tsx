import { useLocalStorage } from "@uidotdev/usehooks";
import { useTranslation } from "react-i18next";
import { Moon, Sun } from "#/components/brand/icons";

export function useProductionTheme() {
  const [light, setLight] = useLocalStorage("production-light", false);
  const { t } = useTranslation();
  const label = t(light ? "PRODUCTION$DARK" : "PRODUCTION$LIGHT");
  return {
    tone: light ? "light" : "dark",
    toggle: (
      <button
        type="button"
        className="oh-icon"
        aria-label={label}
        title={label}
        onClick={() => setLight(!light)}
      >
        {light ? <Moon size={17} /> : <Sun size={17} />}
      </button>
    ),
  };
}
