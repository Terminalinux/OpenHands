// Package a static workspace without shipping any machine-specific secrets.
import { cp, writeFile, readFile } from "node:fs/promises";
import { build } from "vite";
const origin = process.env.STUDIO_SERVER_ORIGIN || "";
if (origin) {
  const url = new URL(origin);
  if (
    (url.protocol !== "https:" &&
      !(
        url.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(url.hostname)
      )) ||
    url.origin !== origin
  )
    throw new Error(
      "Set STUDIO_SERVER_ORIGIN to an exact HTTPS origin without a trailing slash.",
    );
}
await build({ configFile: "vite.studio.config.ts" });
for (const file of [
  "licenses",
  "mark.svg",
  "halo.webp",
  "favicon.ico",
  "site.webmanifest",
  "apple-touch-icon.png",
  "android-chrome-192x192.png",
  "android-chrome-512x512.png",
  "locales/en",
  "locales/ru",
]) {
  await cp("public/" + file, "studio-build/" + file, { recursive: true });
}
const config = {
  origin,
  docs: process.env.STUDIO_GUIDE_URL || "https://docs.openhands.dev/",
};
if (process.env.STUDIO_PACKAGE) {
  await cp(process.env.STUDIO_PACKAGE, "studio-build/OpenHands-Studio.zip");
  config.download = "/OpenHands-Studio.zip";
}
await writeFile(
  "studio-build/studio.json",
  JSON.stringify(config, null, 2) + "\n",
);

// License notices for the other modules in the portable browser build.
const libraries = [
  "react",
  "react-dom",
  "scheduler",
  "i18next",
  "react-i18next",
  "i18next-http-backend",
  "@uidotdev/usehooks",
  "html-parse-stringify",
  "void-elements",
  "@babel/runtime",
];
const notices = [];
for (const name of libraries) {
  const directory = "node_modules/" + name;
  const spec = JSON.parse(await readFile(directory + "/package.json", "utf8"));
  let license;
  for (const file of [
    "LICENSE",
    "LICENSE.md",
    "LICENSE.txt",
    "licence",
    "license",
    "LICENSE-MIT",
  ]) {
    try {
      license = await readFile(directory + "/" + file, "utf8");
      break;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  notices.push(
    [
      name + " " + spec.version + " (" + spec.license + ")",
      license || spec.homepage,
    ].join("\n"),
  );
}
await writeFile(
  "studio-build/licenses/frameworks.txt",
  notices.join("\n\n") + "\n",
);
