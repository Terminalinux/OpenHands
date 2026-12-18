import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { decodeRequest, protocol, type Intent } from "./workspace";

// Files stay in memory. Do not put them in a URL, browser history or local storage.
let selected: { id: string; file: File } | undefined;
export function selectArchive(id: string, file?: File) {
  selected = file ? { id, file } : undefined;
}
export function selectedArchive(id: string) {
  return selected?.id === id ? selected.file : undefined;
}
export function forgetArchive(id: string) {
  if (selected?.id === id) selected = undefined;
}

export function parseOrigin(value: unknown) {
  if (typeof value !== "string") return "";
  try {
    const u = new URL(value);
    if (
      u.protocol !== "https:" &&
      !(
        u.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(u.hostname)
      )
    )
      return "";
    if (u.username || u.password || u.pathname !== "/" || u.search || u.hash)
      return "";
    return u.origin;
  } catch {
    return "";
  }
}

// The server installation must explicitly allow exactly one Studio owner origin.
// The message can open an unapproved draft. No tool or approval messages exist here.
export function useStudioHost(handle: (intent: Intent) => void) {
  const launch = useRef(handle);
  launch.current = handle;
  const { i18n } = useTranslation();
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const nonce = params.get("studio");
    const source = window.parent === window ? window.opener : window.parent;
    if (!source || !nonce || !/^[a-f0-9-]{36}$/.test(nonce)) return undefined;
    let origin = "";
    let done = false;
    const controller = new AbortController();
    const receive = (event: MessageEvent) => {
      const packet = event.data;
      if (
        !origin ||
        done ||
        event.origin !== origin ||
        event.source !== source ||
        packet?.protocol !== protocol ||
        packet?.nonce !== nonce ||
        packet?.kind !== "open"
      )
        return;
      const intent = decodeRequest(packet.intent);
      if (!intent) return;
      done = true;
      source.postMessage({ kind: "accepted", protocol, nonce }, origin);
      if (packet.language === "ru" || packet.language === "en") {
        try {
          localStorage.setItem("oh-studio-language", packet.language);
        } catch {
          // Third-party storage may be unavailable in an embedded workspace.
        }
        i18n.changeLanguage(packet.language);
      }
      launch.current(intent);
    };
    window.addEventListener("message", receive);
    fetch("/studio-host.json", {
      signal: controller.signal,
      cache: "no-store",
      redirect: "error",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((config) => {
        origin = parseOrigin(config?.origin);
        if (origin && !controller.signal.aborted)
          source.postMessage({ kind: "ready", protocol, nonce }, origin);
      })
      .catch(() => {
        /* A regular installation permits no external Studio by default. */
      });
    return () => {
      controller.abort();
      window.removeEventListener("message", receive);
    };
  }, [i18n]);
}
