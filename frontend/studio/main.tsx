import { createRoot } from "react-dom/client";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import Backend from "i18next-http-backend";
import { Site } from "#/components/features/studio/site";

async function start() {
  let language = "ru";
  try {
    language =
      localStorage.getItem("oh-studio-language") === "en" ? "en" : "ru";
  } catch {
    /* Default to Russian. */
  }
  i18n.on("languageChanged", (next) => {
    document.documentElement.lang = next;
  });
  const [config] = await Promise.all([
    fetch("/studio.json", { cache: "no-store" })
      .then((res) => res.json())
      .catch(() => ({})),
    i18n
      .use(Backend)
      .use(initReactI18next)
      .init({
        lng: language,
        supportedLngs: ["ru", "en"],
        fallbackLng: "en",
        interpolation: { escapeValue: false },
      }),
  ]);
  const root = document.getElementById("studio");
  if (root) createRoot(root).render(<Site config={config} />);
}
start();
