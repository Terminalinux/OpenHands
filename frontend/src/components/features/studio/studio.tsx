import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useLocalStorage } from "@uidotdev/usehooks";
import {
  BookOpen,
  Bot,
  Boxes,
  CircleHelp,
  Cloud,
  CloudCog,
  Cpu,
  Download,
  FilePenLine,
  FilePlus2,
  FolderOpen,
  Hash,
  Language,
  Layers3,
  Menu,
  Moon,
  Overview,
  PanelLeft,
  PanelLeftOpen,
  Plans,
  Search,
  Server,
  Sessions,
  SlidersHorizontal,
  Sun,
} from "#/components/brand/icons";
import {
  importBrief,
  loadDrafts,
  storeName,
  teamTemplates,
  type Draft,
  type Brief,
  type Intent,
  type SessionListItem,
} from "./workspace";
import type { LocalProject } from "./archive";
import { useStudioCopy } from "./copy";
import { DraftEditor } from "./draft-editor";
import { ProjectView } from "./project-view";
import { DraftList, SessionList, TeamList } from "./workspace-lists";
import { Dashboard } from "./dashboard";
import "./studio.css";

export type View =
  | "home"
  | "plans"
  | "templates"
  | "files"
  | "sessions"
  | "edit"
  | "help"
  | "settings"
  | "downloads"
  | "repository"
  | "search";
interface Props {
  launch: (intent: Intent) => void;
  busy: boolean;
  initialView?: View;
  error?: string;
  model?: string;
  configureModel?: boolean;
  serverSetup?: ReactNode;
  repository?: ReactNode;
  connected?: boolean;
  cloud?: boolean;
  canReturn?: boolean;
  resume?: () => void;
  sessions?: SessionListItem[];
  loadMore?: () => void;
  openSession?: (id: string) => void;
  overview?: ReactNode;
  download?: string;
  installGuide?: string;
  docs?: string;
}
const brand = "ViAib";
const pagesBrand = "Cloudflare Pages";
const serverArchive = "ViAib.zip";
const pagesArchive = "ViAib-Cloudflare.zip";
const shortcut = "Ctrl K";
const EMPTY: Brief = { goal: "", tasks: [] };
export function Studio({
  launch,
  busy,
  initialView = "home",
  error,
  model,
  configureModel = false,
  serverSetup,
  repository,
  connected = false,
  cloud = false,
  canReturn,
  resume,
  sessions = [],
  loadMore,
  openSession,
  overview,
  download,
  installGuide,
  docs: docsOverride,
}: Props) {
  const { i18n } = useTranslation();
  const c = useStudioCopy();
  const docs =
    docsOverride ||
    `https://github.com/Terminalinux/OpenHands/blob/feat/ruflo-mcp-orchestration/docs/integrations/production-plans${i18n.language?.startsWith("ru") ? ".ru" : ""}.md`;
  const [view, setView] = useState<View>(initialView);
  const [drawer, setDrawer] = useState(false);
  const [collapsed, collapse] = useLocalStorage("oh-studio-compact", false);
  const [light, toggle] = useLocalStorage("production-light", false);
  const [drafts, setDrafts] = useState<Draft[]>(loadDrafts);
  const [brief, setBrief] = useState<Brief>(EMPTY);
  const [id, setId] = useState("");
  const [dirty, setDirty] = useState(false);
  const [showDiscard, setShowDiscard] = useState(false);
  const [project, setProject] = useState<LocalProject | null>(null);
  const [loading, setLoading] = useState(false);
  const [attached, setAttached] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [warning, setWarning] = useState("");
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const main = useRef<HTMLElement>(null);
  const pending = useRef<() => void>(() => {});
  const go = (next: View) => {
    setView(next);
    setDrawer(false);
    setWarning("");
    setQuery("");
  };
  const guard = (next: () => void) => {
    if (dirty) {
      pending.current = next;
      setShowDiscard(true);
    } else next();
  };
  const edit = (b: Brief = EMPTY, draftId = "", withZip = false) => {
    guard(() => {
      setId(draftId);
      setBrief({ goal: b.goal, tasks: b.tasks });
      setDirty(false);
      setAttached(withZip);
      go("edit");
    });
  };
  const start = () => {
    if (cloud) edit();
    else guard(() => launch({ action: "plan" }));
  };
  const chat = () => guard(() => launch({ action: "chat" }));
  const save = (next: Draft[]) => {
    try {
      localStorage.setItem(storeName, JSON.stringify(next));
    } catch {
      setWarning(c.noSpace);
      return false;
    }
    setWarning("");
    setDrafts(next);
    return true;
  };
  const persist = () => {
    const key = id || crypto.randomUUID();
    const snapshot = { ...brief, id: key, updated: Date.now() };
    if (save([snapshot, ...loadDrafts().filter((d) => d.id !== key)])) {
      setDirty(false);
      setId(key);
    }
  };
  const read = async (file: File) => {
    try {
      edit(await importBrief(file));
    } catch {
      setWarning(c.invalid);
    }
  };
  const inspect = async (file: File, fromEditor = false) => {
    setWarning("");
    setLoading(true);
    try {
      const data = await import("./archive").then((m) => m.inspectZip(file));
      setProject(data);
      setAttached(fromEditor || choosing);
      if (fromEditor || choosing) {
        setChoosing(false);
        go("edit");
      } else go("files");
    } catch {
      setWarning(c.rejected);
    } finally {
      setLoading(false);
    }
  };
  useEffect(
    () => () => {
      project?.close();
    },
    [project],
  );
  useEffect(() => {
    if (!dirty) return undefined;
    const leave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", leave);
    return () => window.removeEventListener("beforeunload", leave);
  }, [dirty]);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        go("search");
        search.current?.focus();
      }
      if (e.key === "Escape") {
        setDrawer(false);
        if (view === "search" && !showDiscard) go("home");
      }
    };
    const sync = (event: StorageEvent) => {
      if (event.key === storeName) setDrafts(loadDrafts());
    };
    window.addEventListener("keydown", keys);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("keydown", keys);
      window.removeEventListener("storage", sync);
    };
  }, [view, showDiscard]);
  useEffect(() => {
    if (showDiscard) dialog.current?.showModal();
    else dialog.current?.close?.();
  }, [showDiscard]);
  useEffect(() => {
    if (main.current) main.current.scrollTop = 0;
    if (view === "search") search.current?.focus();
  }, [view]);
  const label = {
    home: c.home,
    plans: c.plans,
    templates: c.templates,
    files: c.files,
    sessions: c.sessions,
    settings: c.controls,
    downloads: c.pack,
    edit: c.planLabel,
    help: c.help,
    repository: c.git,
    search: c.search,
  };
  const nav = [
    { key: "home", icon: Overview },
    { key: "plans", icon: Plans },
    { key: "templates", icon: Layers3 },
    { key: "files", icon: FolderOpen },
    { key: "sessions", icon: Sessions },
  ] as const;
  const openList = (key: View) => {
    if (key === "sessions" && cloud) {
      setDrawer(false);
      launch({ action: "sessions" });
    } else go(key);
  };
  const switchLang = () => {
    const next = i18n.language.startsWith("ru") ? "en" : "ru";
    i18n.changeLanguage(next);
    try {
      localStorage.setItem("oh-studio-language", next);
    } catch {
      /* Session only. */
    }
  };
  const theme = light ? c.dark : c.light;
  const mode = light ? "light" : "dark";
  const q = query.toLowerCase().trim();
  const results = drafts.filter((d) =>
    [d.goal, ...d.tasks.map((i) => i.title)]
      .join(" ")
      .toLowerCase()
      .includes(q),
  );
  const history = sessions.filter((s) =>
    `${s.title} ${s.repository || ""}`.toLowerCase().includes(q),
  );
  const hasTeams = teamTemplates(c).some((s) =>
    [s.label, ...s.tasks.map((t) => t.role)]
      .join(" ")
      .toLowerCase()
      .includes(q),
  );
  const onProject = () => {
    setChoosing(false);
    go("files");
    if (!project) fileInput.current?.click();
  };
  const selected = () => {
    if (choosing || dirty) {
      setAttached(true);
      setChoosing(false);
      go("edit");
    } else edit(EMPTY, "", true);
  };
  const draftList = (data: Draft[]) => (
    <DraftList
      drafts={data}
      onEdit={(d) => edit(d, d.id)}
      onNew={() => edit()}
      onRemove={(d) => {
        if (
          save(loadDrafts().filter((entry) => entry.id !== d.id)) &&
          id === d.id
        )
          setId("");
      }}
    />
  );
  const sessionList = (data: SessionListItem[]) => (
    <SessionList
      sessions={data}
      open={(sid) => guard(() => openSession?.(sid))}
      start={chat}
    />
  );
  const navButton = (key: View, Icon: typeof Overview) => (
    <button
      key={key}
      type="button"
      className="st-navlink"
      aria-label={label[key]}
      title={label[key]}
      aria-current={view === key ? "page" : undefined}
      onClick={() => openList(key)}
    >
      <Icon />
      <span>{label[key]}</span>
      {key === "plans" && drafts.length > 0 && <small>{drafts.length}</small>}
    </button>
  );
  const select = (b: Brief) => edit(b);
  const docsLink = (
    <a className="st-button" href={docs} target="_blank" rel="noreferrer">
      <BookOpen />
      {c.docs}
    </a>
  );
  const actionButton = (
    <button type="button" className="st-button primary" onClick={() => edit()}>
      <FilePlus2 />
      {c.newDraft}
    </button>
  );
  const templates = <TeamList onChoose={select} />;
  const navState = drawer ? "open" : "closed";
  const connectedLabel = connected ? c.ready : c.connect;
  return (
    <div
      className="oh-studio"
      data-tone={mode}
      data-compact={collapsed}
      data-drawer={navState}
    >
      {drawer && (
        <button
          type="button"
          className="st-dim"
          aria-label={c.close}
          onClick={() => setDrawer(false)}
        />
      )}
      <aside className="st-rail">
        <button
          type="button"
          className="st-logo"
          onClick={() => go("home")}
          aria-label={`${brand} · ${c.home}`}
        >
          <img src="/mark.svg" width="36" height="36" alt="" />
          <span>{brand}</span>
        </button>
        <nav aria-label={c.nav}>
          <div className="st-category">{c.workspace}</div>
          {nav.map((n) => navButton(n.key, n.icon))}
          {dirty && (
            <button
              type="button"
              className="st-navlink"
              aria-label={c.edited}
              title={c.edited}
              aria-current={view === "edit" ? "page" : undefined}
              onClick={() => go("edit")}
            >
              <FilePenLine />
              <span>{c.edited}</span>
            </button>
          )}
          <div className="st-category">{c.tools}</div>
          <button
            type="button"
            className="st-navlink"
            aria-label={c.agents}
            title={c.agents}
            onClick={() => guard(() => launch({ action: "agents" }))}
          >
            <Bot />
            <span>{c.agents}</span>
          </button>
          {cloud && (
            <button
              type="button"
              className="st-navlink"
              title={c.server}
              aria-label={c.server}
              onClick={canReturn ? resume : () => launch({ action: "home" })}
            >
              <Cloud />
              <span>{canReturn ? c.resume : c.server}</span>
            </button>
          )}
          {download && navButton("downloads", Download)}
        </nav>
        <div className="st-rail-bottom">
          {navButton("help", CircleHelp)}
          {navButton("settings", SlidersHorizontal)}
          <button
            type="button"
            className="st-model"
            title={cloud ? connectedLabel : c.current}
            aria-label={cloud ? connectedLabel : c.current}
            onClick={() =>
              cloud && canReturn
                ? resume?.()
                : guard(() => launch({ action: cloud ? "home" : "settings" }))
            }
          >
            <span className="st-model-icon">
              {cloud ? <CloudCog /> : <Cpu />}
            </span>
            <span>
              <small>{cloud ? c.engine : c.current}</small>
              <strong>
                {cloud ? connectedLabel : model?.split("/").pop() || c.settings}
              </strong>
            </span>
          </button>
        </div>
      </aside>
      <div className="st-workbench">
        <header className="st-topbar">
          <button
            type="button"
            className="st-icon st-collapse"
            aria-label={c.sidebar}
            title={c.sidebar}
            onClick={() => collapse(!collapsed)}
          >
            {collapsed ? <PanelLeftOpen /> : <PanelLeft />}
          </button>
          <button
            type="button"
            className="st-icon st-menu"
            aria-label={c.switchNav}
            aria-expanded={drawer}
            onClick={() => setDrawer(!drawer)}
          >
            <Menu />
          </button>
          <button
            className="st-mobile-brand"
            type="button"
            onClick={() => go("home")}
            aria-label={`${brand} · ${c.home}`}
          >
            <img src="/mark.svg" width="28" height="28" alt="" />
            <strong>{brand}</strong>
          </button>
          <div className="st-crumb">
            <button type="button" onClick={() => go("home")}>
              {c.workspace}
            </button>
            <span>/</span>
            <strong>{label[view]}</strong>
          </div>
          <div className="st-grow" />
          <button
            type="button"
            className="st-search"
            aria-label={c.search}
            onClick={() => go("search")}
          >
            <Search />
            <span>{c.search}</span>
            <kbd>{shortcut}</kbd>
          </button>
          <button
            type="button"
            className="st-icon st-lang"
            title={c.changeLanguage}
            aria-label={c.changeLanguage}
            onClick={switchLang}
          >
            <Language />
            <span>{i18n.language?.slice(0, 2).toUpperCase()}</span>
          </button>
          <button
            type="button"
            title={theme}
            aria-label={theme}
            className="st-icon"
            onClick={() => toggle(!light)}
          >
            {light ? <Moon /> : <Sun />}
          </button>
        </header>
        <main ref={main} className="st-scroll">
          <div className="st-content">
            <input
              ref={input}
              hidden
              aria-label={c.import}
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) read(file);
                if (input.current) input.current.value = "";
              }}
            />
            <input
              ref={fileInput}
              hidden
              aria-label={c.attach}
              type="file"
              accept=".zip,application/zip"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) inspect(file, view === "edit");
                if (fileInput.current) fileInput.current.value = "";
              }}
            />
            {(error || warning) && (
              <div className="st-error" role="alert">
                {warning || error}
              </div>
            )}
            {view === "home" && (
              <>
                <Dashboard
                  plan={start}
                  chat={chat}
                  files={onProject}
                  pending={busy}
                  repo={() => {
                    if (cloud) launch({ action: "repository" });
                    else go("repository");
                  }}
                  importPlan={() => input.current?.click()}
                />
                {configureModel && (
                  <div className="st-box st-setup">
                    <p className="st-grow">{c.setupModel}</p>
                    <button
                      type="button"
                      className="st-button"
                      onClick={() =>
                        guard(() => launch({ action: "settings" }))
                      }
                    >
                      <SlidersHorizontal />
                      {c.openServer}
                    </button>
                  </div>
                )}
                {overview}
                {drafts.length + sessions.length > 0 && (
                  <section>
                    <div className="st-section-head">
                      <h2>{c.recent}</h2>
                      <button
                        type="button"
                        className="st-link"
                        onClick={() => go("search")}
                      >
                        {c.browse}
                      </button>
                    </div>
                    <div className="st-stack">
                      {drafts.length > 0 && draftList(drafts.slice(0, 3))}
                      {sessions.length > 0 && sessionList(sessions.slice(0, 3))}
                    </div>
                  </section>
                )}
                <section>
                  <div className="st-section-head">
                    <h2>{c.templates}</h2>
                    <button
                      type="button"
                      className="st-link"
                      onClick={() => go("templates")}
                    >
                      {c.browse}
                    </button>
                  </div>
                  {templates}
                </section>
              </>
            )}
            {view !== "home" && (
              <section className="st-stack">
                <div className="st-section-head st-page-title">
                  <h1>{view === "edit" && !id ? c.newDraft : label[view]}</h1>
                  {(view === "plans" || view === "templates") && actionButton}
                  {view === "edit" && (
                    <button
                      type="button"
                      className="st-button"
                      onClick={() => input.current?.click()}
                    >
                      <Boxes />
                      {c.import}
                    </button>
                  )}
                </div>
                {view === "plans" && draftList(drafts)}
                {view === "templates" && (
                  <>
                    {templates}
                    <p className="st-hint">{c.scope}</p>
                  </>
                )}
                {view === "edit" && (
                  <DraftEditor
                    brief={brief}
                    file={attached ? project?.file : undefined}
                    onChange={(b) => {
                      setBrief(b);
                      setDirty(true);
                    }}
                    onSave={persist}
                    saved={!dirty && !!id}
                    busy={busy}
                    onTransfer={() =>
                      launch({
                        action: "plan",
                        brief,
                        file: attached ? project?.file : undefined,
                      })
                    }
                    onAttach={() => {
                      if (project) {
                        setChoosing(true);
                        go("files");
                      } else fileInput.current?.click();
                    }}
                    onRemoveFile={() => setAttached(false)}
                  />
                )}
                {view === "files" && (
                  <ProjectView
                    key={project?.file.name}
                    project={project}
                    loading={loading}
                    load={(file) => inspect(file)}
                    clear={() => {
                      setProject(null);
                      setAttached(false);
                    }}
                    start={selected}
                  />
                )}
                {view === "repository" && repository}
                {view === "sessions" && (
                  <>
                    {sessionList(sessions)}
                    {loadMore && (
                      <button
                        type="button"
                        className="st-button"
                        onClick={loadMore}
                      >
                        {c.more}
                      </button>
                    )}
                  </>
                )}
                {view === "search" && (
                  <>
                    <label className="st-query">
                      <Search />
                      <input
                        type="search"
                        placeholder={c.searchHint}
                        onChange={(e) => setQuery(e.target.value)}
                        ref={search}
                        value={query}
                      />
                    </label>
                    {results.length > 0 && (
                      <>
                        <h2>{c.plans}</h2>
                        {draftList(results)}
                      </>
                    )}
                    {history.length > 0 && (
                      <>
                        <h2>{c.sessions}</h2>
                        {sessionList(history)}
                      </>
                    )}
                    {hasTeams && (
                      <>
                        <h2>{c.templates}</h2>
                        <TeamList onChoose={select} query={q} />
                      </>
                    )}
                    {!history.length && !results.length && !hasTeams && (
                      <p className="st-empty">{c.noResults}</p>
                    )}
                  </>
                )}
                {view === "downloads" && download && (
                  <>
                    <div className="st-releases">
                      <article className="st-box">
                        <div className="st-row">
                          <Server aria-hidden />
                          <h2>{c.linuxBundle}</h2>
                        </div>
                        <p>{c.linuxDetails}</p>
                        <a
                          href={download}
                          download={serverArchive}
                          className="st-button primary"
                        >
                          <Download aria-hidden />
                          {serverArchive}
                        </a>
                      </article>
                      <article className="st-box">
                        <div className="st-row">
                          <Cloud aria-hidden />
                          <h2>{pagesBrand}</h2>
                        </div>
                        <p>{c.pagesDetails}</p>
                        <a
                          href={`/${pagesArchive}`}
                          download={pagesArchive}
                          className="st-button"
                        >
                          <Download aria-hidden />
                          {pagesArchive}
                        </a>
                      </article>
                    </div>
                    <div className="st-row">
                      <a
                        className="st-button"
                        href={installGuide || docs}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <BookOpen aria-hidden />
                        {c.installGuide}
                      </a>
                      <a className="st-button" href="/SHA256SUMS.txt" download>
                        <Hash aria-hidden />
                        {c.checksums}
                      </a>
                    </div>
                    <p className="st-hint">{c.bundlePrivacy}</p>
                  </>
                )}
                {view === "help" && (
                  <div className="st-box">
                    <h2>{c.quickGuide}</h2>
                    <ol>
                      <li>{c.guide1}</li>
                      <li>{c.guide2}</li>
                      <li>{c.guide3}</li>
                    </ol>
                    <p>{c.deviceInfo}</p>
                    <div className="st-row">
                      {docsLink}
                      {actionButton}
                    </div>
                  </div>
                )}
                {view === "settings" && (
                  <div className="st-box">
                    <div className="st-row">
                      <button
                        type="button"
                        className="st-button"
                        onClick={switchLang}
                      >
                        <Language />
                        {c.changeLanguage}
                      </button>
                      <button
                        type="button"
                        className="st-button"
                        onClick={() => toggle(!light)}
                      >
                        {light ? <Moon /> : <Sun />}
                        {theme}
                      </button>
                    </div>
                    <h2>{c.server}</h2>
                    <p>{cloud ? c.onlyLocal : model}</p>
                    {serverSetup}
                    <div className="st-row">
                      <button
                        type="button"
                        className="st-button primary"
                        onClick={() =>
                          guard(() => launch({ action: "settings" }))
                        }
                      >
                        <SlidersHorizontal />
                        {c.openServer}
                      </button>
                      {download && (
                        <button
                          type="button"
                          className="st-button"
                          onClick={() => go("downloads")}
                        >
                          <Download />
                          {c.pack}
                        </button>
                      )}
                    </div>
                    <small>{c.deviceInfo}</small>
                  </div>
                )}
              </section>
            )}
          </div>
        </main>
      </div>
      <dialog
        ref={dialog}
        className="st-dialog"
        onCancel={() => setShowDiscard(false)}
      >
        <h2>{c.discard}</h2>
        <div className="st-row">
          <button
            className="st-button"
            type="button"
            onClick={() => setShowDiscard(false)}
          >
            {c.keep}
          </button>
          <button
            className="st-button danger"
            type="button"
            onClick={() => {
              setShowDiscard(false);
              setDirty(false);
              pending.current();
            }}
          >
            {c.discardButton}
          </button>
        </div>
      </dialog>
    </div>
  );
}
