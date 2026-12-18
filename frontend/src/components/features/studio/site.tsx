import { useEffect, useRef, useState } from "react";
import i18n from "i18next";
import { useLocalStorage } from "@uidotdev/usehooks";
import {
  Cloud,
  CloudOff,
  Download,
  ExternalLink,
  PanelLeftOpen,
  RefreshCw,
} from "#/components/brand/icons";
import "../production/production.css";
import "./site.css";
import { useStudioCopy } from "./copy";
import { protocol, saveBrief, type Intent } from "./workspace";
import { parseOrigin } from "./handoff";
import { Studio } from "./studio";

interface SiteConfig {
  origin?: string;
  download?: string;
  installGuide?: string;
  docs?: string;
}
type Connection = {
  origin: string;
  intent: Intent;
  nonce: string;
  url: string;
};

function ConfigureServer({
  current,
  save,
}: {
  current: string;
  save: (next: string) => void;
}) {
  const c = useStudioCopy();
  const [input, change] = useState(current);
  const [error, setError] = useState(false);
  return (
    <form
      className="st-server-form"
      onSubmit={(e) => {
        e.preventDefault();
        const next = parseOrigin(input.trim());
        if (!next) {
          setError(true);
          return;
        }
        setError(false);
        save(next);
      }}
    >
      <label>
        {c.serverAddress}
        <input
          type="url"
          required
          autoComplete="off"
          value={input}
          placeholder="https://code.example.org"
          onChange={(e) => change(e.currentTarget.value)}
        />
      </label>
      {error && (
        <span role="alert" className="st-error">
          {c.invalidOrigin}
        </span>
      )}
      <small>{c.serverAddressHelp}</small>
      <small>{c.allowStudio}</small>
      <code>{`OH_STUDIO_ORIGIN=${window.location.origin}`}</code>
      <button type="submit" className="st-button primary">
        {c.configure}
      </button>
    </form>
  );
}

export function Site({ config }: { config: SiteConfig }) {
  const c = useStudioCopy();
  const frame = useRef<HTMLIFrameElement>(null);
  const popup = useRef<Window | null>(null);
  const [link, setLink] = useState<Connection>();
  const [visible, setVisible] = useState(false);
  const [status, setStatus] = useState<
    "idle" | "connecting" | "offline" | "embedded" | "separate"
  >("idle");
  const [light] = useLocalStorage("production-light", false);
  const [custom, remember] = useLocalStorage("oh-studio-server", "");
  // A configured deployment always pins its server. A portable static build
  // can be connected manually, never via URL or message parameters.
  const portable = config.origin === "";
  const origin = parseOrigin(portable ? custom : config.origin);
  const connect = (intent: Intent, external = false, server = origin) => {
    const nonce = crypto.randomUUID();
    const url = `${server}/?studio=${nonce}`;
    popup.current = external && server ? window.open(url, "_blank") : null;
    setLink({ origin: server, url, intent, nonce });
    setStatus(server ? "connecting" : "offline");
    setVisible(true);
  };
  useEffect(() => {
    if (!link?.origin) return undefined;
    let sent = false;
    const receive = (event: MessageEvent) => {
      const source = popup.current || frame.current?.contentWindow;
      const packet = event.data;
      if (
        !source ||
        source !== event.source ||
        event.origin !== link.origin ||
        packet?.protocol !== protocol ||
        packet?.nonce !== link.nonce
      )
        return;
      if (packet.kind === "ready" && !sent) {
        sent = true;
        source.postMessage(
          {
            kind: "open",
            protocol,
            nonce: link.nonce,
            language: i18n.language,
            intent: link.intent,
          },
          link.origin,
        );
      } else if (sent && packet.kind === "accepted") {
        setStatus(popup.current ? "separate" : "embedded");
      }
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [link]);
  useEffect(() => {
    if (status !== "connecting") return undefined;
    const timer = window.setTimeout(() => setStatus("offline"), 12000);
    return () => window.clearTimeout(timer);
  }, [link, status]);
  useEffect(() => {
    if (status !== "separate") return undefined;
    const timer = window.setInterval(() => {
      if (!popup.current || popup.current.closed) {
        setStatus("idle");
        setLink(undefined);
        setVisible(false);
        popup.current = null;
      }
    }, 1500);
    return () => window.clearInterval(timer);
  }, [status]);
  const active = status === "embedded" || status === "separate";
  const leave = () => {
    setVisible(false);
    if (!active) {
      setLink(undefined);
      setStatus("idle");
    }
  };
  const setup = (intent: Intent) =>
    portable && (
      <ConfigureServer
        current={origin}
        save={(next) => {
          remember(next);
          connect(intent, false, next);
        }}
      />
    );
  return (
    <>
      <div hidden={visible}>
        <Studio
          cloud
          busy={false}
          connected={active}
          canReturn={active}
          resume={() => setVisible(true)}
          launch={connect}
          serverSetup={setup({ action: "home" })}
          download={config.download}
          installGuide={config.installGuide}
          docs={config.docs}
        />
      </div>
      {link && (
        <section
          className="st-remote"
          hidden={!visible}
          data-tone={light ? "light" : "dark"}
          aria-label={c.server}
        >
          <div className="st-remote-bar">
            <button type="button" className="st-link" onClick={leave}>
              <PanelLeftOpen />
              {c.switchBack}
            </button>
            <span className="st-grow" />
            {active && <strong>{c.ready}</strong>}
            {link.origin && (
              <a
                className="st-link"
                href={link.origin}
                target="_blank"
                rel="noreferrer"
                aria-label={c.newTab}
                title={c.newTab}
              >
                <ExternalLink />
              </a>
            )}
          </div>
          {link.origin && !popup.current && (
            <iframe
              title={c.server}
              key={link.nonce}
              src={link.url}
              hidden={status !== "embedded"}
              allow="clipboard-read; clipboard-write"
              referrerPolicy="no-referrer"
              ref={frame}
            />
          )}
          {status !== "embedded" && (
            <div className="st-gateway" role="status">
              {status === "connecting" && (
                <>
                  <Cloud />
                  <h2>{c.checking}</h2>
                  <p>{c.launchHelp}</p>
                  {link.origin && !popup.current && (
                    <button
                      className="st-button"
                      type="button"
                      onClick={() => connect(link.intent, true)}
                    >
                      <ExternalLink />
                      {c.newTab}
                    </button>
                  )}
                </>
              )}
              {status === "separate" && (
                <>
                  <Cloud />
                  <h2>{c.activeWindow}</h2>
                  <button
                    type="button"
                    className="st-button primary"
                    onClick={() => {
                      if (!popup.current || popup.current.closed)
                        connect(link.intent, true);
                      else popup.current.focus();
                    }}
                  >
                    {c.focusTab}
                  </button>
                </>
              )}
              {status === "offline" && (
                <>
                  <CloudOff />
                  <h2>{c.offline}</h2>
                  <p>{link.origin ? c.serverHelp : c.serverOff}</p>
                  {link.origin && (
                    <div className="st-row">
                      <button
                        className="st-button primary"
                        type="button"
                        onClick={() => connect(link.intent, true)}
                      >
                        <ExternalLink />
                        {c.newTab}
                      </button>
                      <button
                        type="button"
                        className="st-button"
                        onClick={() => connect(link.intent)}
                      >
                        <RefreshCw />
                        {c.retry}
                      </button>
                    </div>
                  )}
                  {!link.origin && setup(link.intent)}
                  {link.intent.action === "plan" && link.intent.brief && (
                    <>
                      <small>{c.recoveryHint}</small>
                      <button
                        className="st-button"
                        type="button"
                        onClick={() => {
                          if (
                            link.intent.action === "plan" &&
                            link.intent.brief
                          )
                            saveBrief(link.intent.brief);
                        }}
                      >
                        <Download />
                        {c.recovery}
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </section>
      )}
    </>
  );
}
