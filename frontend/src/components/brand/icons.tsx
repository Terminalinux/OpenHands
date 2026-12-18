import { forwardRef, type SVGProps } from "react";
import "./icons.css";

export interface GlyphProps extends SVGProps<SVGSVGElement> {
  size?: number | string;
  title?: string;
}

// Four independent layers keep the cut corners and illuminated details
// readable in a 16px toolbar as well as in a large empty state.
function glyph(
  name: string,
  outline: string,
  highlight = "",
  plane = "",
  detail = "",
) {
  const Icon = forwardRef<SVGSVGElement, GlyphProps>(
    ({ size = 22, width, height, title, className, ...props }, ref) => (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        width={width ?? size}
        height={height ?? size}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinejoin="round"
        strokeLinecap="round"
        aria-hidden={
          title || props["aria-label"] || props["aria-labelledby"]
            ? undefined
            : true
        }
        focusable="false"
        role={title ? "img" : undefined}
        className={`vi-glyph vi-${name} ${className || ""}`}
        // eslint-disable-next-line react/jsx-props-no-spreading -- Forward SVG accessibility attributes and event handlers to the native element.
        {...props}
      >
        {title && <title>{title}</title>}
        {plane && <path d={plane} className="vi-plane" />}
        {outline && <path d={outline} />}
        {highlight && <path d={highlight} className="vi-edge" />}
        {detail && <path d={detail} className="vi-solid" />}
      </svg>
    ),
  );
  Icon.displayName = name;
  return Icon;
}

const page = "M5 7.3 9.3 3H17a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2Z";
const fold = "M5.5 8H10V3.6";
const windowPane = "M3 7a3 3 0 0 1 3-3h11l4 4v9a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3Z";
const frame = "M3 6a3 3 0 0 1 3-3h10l5 5v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3Z";
const circle = "M21.4 12a9.4 9.4 0 1 1-18.8 0 9.4 9.4 0 1 1 18.8 0Z";
const chat =
  "M3 7.5A3.5 3.5 0 0 1 6.5 4h11A3.5 3.5 0 0 1 21 7.5V14a3 3 0 0 1-3 3h-7.5L6 20.7V17a3 3 0 0 1-3-3Z";
const cloud =
  "M7.3 18.8H6a4.5 4.5 0 1 1-.1-9A6.4 6.4 0 0 1 18.4 9a5 5 0 0 1-.9 9.8h-1.4";
const add = "M15 17.5h7M18.5 14v7";
const plus = "M5 12h14M12 5v14";
const sparkle = "m18 1 1.6 4.2L24 7l-4.4 1.7L18 13l-1.6-4.3L12 7l4.4-1.8Z";
const time = "M12 7v5l3.7 2.2";
const check = "m5 12 4.5 4.5L19.5 6.8";
const arrowUp = "M12 19V4m-6 6 6-6 6 6";
const arrowDown = "M12 4v15m-6-6 6 6 6-6";
const tray = "M3 13.5v4.3L6.2 21h11.6l3.2-3.2v-4.3";
const user = "M15.6 8.7a3.6 3.6 0 1 1-7.2 0 3.6 3.6 0 0 1 7.2 0Z";
const branch =
  "M7 6.5v11M17 9v1a4 4 0 0 1-4 4h-2a4 4 0 0 0-4 4M9 4.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM9 19a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z";

export const Overview = glyph(
  "overview",
  "M14 3h5l2 2v2h-7ZM3 15h7v6H5a2 2 0 0 1-2-2Z",
  "M3 5a2 2 0 0 1 2-2h5v8H3ZM14 11h7v8a2 2 0 0 1-2 2h-5Z",
  "",
  "M4 5h5v5H4zM15 12h5v7l-1 1h-4z",
);
export const House = glyph(
  "home",
  "",
  "M9 20v-6h6v6",
  "m3.3 10.2 8.7-7 8.7 7V18a2.6 2.6 0 0 1-2.6 2.6H6A2.6 2.6 0 0 1 3.3 18Z",
);
export const Plans = glyph(
  "plans",
  `${fold}M9 12h6M9 16h3.2`,
  "m14 17.5 2.6 2.5 5-5.8",
  "M5 7.3 9.3 3H17a2 2 0 0 1 2 2v6M5 7.3V19a2 2 0 0 0 2 2h4",
);
export const Layers3 = glyph(
  "templates",
  "m2.5 12.2 9.5 5 9.5-5",
  "m2.5 16.5 9.5 5 9.5-5M9 6l6.4 3.7",
  "m2.5 7.7 9.5-5 9.5 5-9.5 5Z",
);
export const FolderOpen = glyph(
  "directory",
  "",
  "M5 19.8 7 12.7A2.2 2.2 0 0 1 9 11h13l-2 7a2.5 2.5 0 0 1-2.5 1.8Z",
  "M3 18V6a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v2H8.8a2 2 0 0 0-2 1.5L5 19.8C4 19.7 3 19 3 18Z",
);
export const Folder = glyph(
  "folder",
  "",
  "M3 10h18",
  "M2.5 17V6.5A2.5 2.5 0 0 1 5 4h5l2.5 2.8H19a2.5 2.5 0 0 1 2.5 2.5V17a3 3 0 0 1-3 3h-13a3 3 0 0 1-3-3Z",
);
export const Sessions = glyph(
  "sessions",
  "M3 11.5h2.2m13.6 0H21",
  "M12 7v3.5l3 1.5",
  chat,
);
export const History = glyph(
  "history",
  "M3.2 10a9 9 0 1 1 1.4 7M3 4v6h6",
  time,
);
export const Bot = glyph(
  "agent",
  "M12 7.5V4M1.5 13v2m21-2v2",
  "M9 13v1.6m6-1.6v1.6",
  "M3.5 11 7 7.5h10l3.5 3.5v6L17 20H7l-3.5-3Z",
  "m12 1 2.4 2.4L12 5.8 9.6 3.4Z",
);
export const BotPlus = glyph(
  "add-agent",
  "M10 7V3M2 13v2m16-2V9l-3-2H7L4 10v7l3 3h5",
  "M16 18h6m-3-3v6M8 12v2m5-2v2",
  "",
  "m10 1 2.1 2L10 5 7.9 3Z",
);
export const Team = glyph(
  "team",
  "m19.5 6 2.7 2.8v4l-2.7 2.6M3.5 6 .9 8.8v4l2.6 2.6",
  "M9.5 9.7v1.5m4-1.5v1.5M4.8 21l2.5-2.5h8.4l2.5 2.5",
  "m5.5 8 3-3h6l3 3v5l-3 2.5h-6l-3-2.5Z",
);
export const Cloud = glyph(
  "cloud",
  "",
  "m8.8 14 3.2-3.3 3.2 3.3m-3.2-3v10",
  cloud,
);
export const CloudCog = glyph(
  "hosted",
  "",
  "m12 11 3.6 2.2v4.3L12 19.7l-3.6-2.2v-4.3Z",
  cloud,
  "M13 15.4a1 1 0 1 0-2 0 1 1 0 0 0 2 0",
);
export const CloudOff = glyph("offline", "", "m3 3 18 18", cloud);
export const Server = glyph(
  "server",
  "",
  "M7 7h2m6 10h2",
  "M4 4h14l3 3v3H3V5Zm0 10h17v5a1 1 0 0 1-1 1H6l-3-3v-2Z",
);
export const Cpu = glyph(
  "chip",
  "M9 2v3m6-3v3m-6 14v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3",
  "m12 8 4 4-4 4-4-4Z",
  "M5 5h11l3 3v11H5Z",
);
export const CircleHelp = glyph(
  "help",
  "",
  "M9.3 9a2.7 2.7 0 1 1 4 2.4c-1 .6-1.3 1-1.3 1.6",
  "M3 8a5 5 0 0 1 5-5h7l6 5v7a4 4 0 0 1-4 4h-5l-4.5 3v-3A4.5 4.5 0 0 1 3 14.5Z",
  "M13 16a1.1 1.1 0 1 0-2.2 0 1.1 1.1 0 0 0 2.2 0",
);
export const SlidersHorizontal = glyph(
  "sliders",
  "M3 7h9m6 0h3M3 17h3m6 0h9",
  "M12 5.8 13.8 4H17l1 1v4l-1 1h-4l-1-1ZM6 15l1-1h4l1 1v3.2L10.2 20H7l-1-1Z",
);
export const Settings2 = glyph(
  "settings",
  "",
  "m12 8 3.5 2v4L12 16l-3.5-2v-4Z",
  "m12 2 3.4 2.1 4 .4 1.3 3.9 1.4 3.6-1.5 3.6-1.2 3.9-4 .4L12 22l-3.4-2.1-4-.4-1.3-3.9L2 12l1.4-3.6 1.2-3.9 4-.4Z",
);
export const Search = glyph(
  "search",
  "",
  "m16.3 16.3 4.9 4.9",
  "M17.7 10.4a7.3 7.3 0 1 1-14.6 0 7.3 7.3 0 0 1 14.6 0Z",
);
export const Globe2 = glyph(
  "globe",
  "M3 11.8h18",
  "M12 2.6C7 7.2 7 16.8 12 21.4M12 2.6c5 4.6 5 14.2 0 18.8",
  circle,
);
export const Language = glyph(
  "language",
  "M2 6h12M8 3v3m3.5 0c-.7 5-4.8 9-9 10.5M5 10c1 1.9 2.7 3.6 5 4.8",
  "m12 21 4.9-12L22 21m-8.2-4h6.3",
);
export const Sun = glyph(
  "sun",
  "M12 1.4v2.3m0 16.6v2.3M1.4 12h2.3m16.6 0h2.3M4.5 4.5l1.6 1.6m11.8 11.8 1.6 1.6M4.5 19.5l1.6-1.6M18 6l1.5-1.5",
  "M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z",
);
export const Moon = glyph(
  "moon",
  "",
  "",
  "M20.6 15A9.2 9.2 0 1 1 9 3.4 8.4 8.4 0 0 0 20.6 15Z",
  sparkle,
);
export const PanelLeft = glyph(
  "rail",
  "M9.3 4.5v15M5.6 8.5h.9m-.9 3h.9",
  "m16 9-3 3 3 3",
  windowPane,
);
export const PanelLeftOpen = glyph(
  "open-rail",
  "M9.3 4.5v15",
  "m13.8 9 3 3-3 3",
  windowPane,
);
export const Menu = glyph("menu", "M3 5.5h18M3 18.5h13", "M3 12h4m4 0h10");
export const MessageSquarePlus = glyph(
  "new-chat",
  "",
  "M9 10.5h6m-3-3v6",
  chat,
);
export const MessageSquare = glyph("message", "", "M7.5 9h9m-9 3.5h5", chat);
export const MessagesSquare = glyph(
  "threads",
  "",
  "M21.5 9v7a2 2 0 0 1-2 2H18v3.6L13.5 18h-4M7 8.2h6",
  "M2.5 5A2.5 2.5 0 0 1 5 2.5h9L17.5 6v6a2 2 0 0 1-2 2H9l-4 3v-3a2.5 2.5 0 0 1-2.5-2.5Z",
);
export const SendHorizontal = glyph(
  "send",
  "",
  "M6 12h9",
  "m2.5 4 19 8-19 8 3.8-8Z",
);
export const Paperclip = glyph(
  "attach",
  "m18 9-8.1 8.1a3 3 0 0 1-4.2-4.2l9.1-9.1a4.1 4.1 0 0 1 5.8 5.8L10.4 19.8a5.5 5.5 0 0 1-7.8-7.7l8.6-8.6",
);
export const FileText = glyph("document", fold, "M9 12h6m-6 4h4", page);
export const FileArchive = glyph(
  "archive",
  "M11.5 3v1.5m0 4v1.5m0 4v1.5M9 17h5v2H9Z",
  "M11.5 6.5h2m-2 5.5h2",
  "M5 5a2 2 0 0 1 2-2h8l4 4v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2Z",
);
export const FileCode2 = glyph(
  "source",
  fold,
  "m10 11-2.5 3 2.5 3m4-6 2.5 3-2.5 3",
  page,
);
export const FilePlus2 = glyph("new-page", fold, "M9 14h6m-3-3v6", page);
export const FileUp = glyph("import", fold, "M12 18v-7m-3 3 3-3 3 3", page);
export const ImportPlan = glyph(
  "import-plan",
  "M3 8V5a2 2 0 0 1 2-2h13v9M3 8v11a2 2 0 0 0 2 2h6M7 8h7M7 12h4m-4 4h2",
  "M17.5 12v9m-4-4 4 4 4-4",
);
export const FilePenLine = glyph(
  "edit-document",
  "M19 7V5a2 2 0 0 0-2-2H8L4 7v12a2 2 0 0 0 2 2h4M8 9h5m-5 4h2",
  "m12 17.5 7-7 2.5 2.5-7 7-3 .5Z",
);
export const Files = glyph(
  "files",
  "M4 7v12a2 2 0 0 0 2 2h9",
  "M12 9h5m-5 4h3",
  "M9 5a2 2 0 0 1 2-2h6l4 4v9a1 1 0 0 1-1 1H9Z",
);
export const FolderCheck = glyph(
  "project",
  "M3 9h17",
  "m9 14.5 2 2 5-4.8",
  "M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9l-3 3H5a2 2 0 0 1-2-2Z",
);
export const GitBranch = glyph(
  "branch",
  branch,
  "M19.2 7a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 0 1 4.4 0Z",
);
export const FolderGit2 = glyph(
  "repository",
  "M3 9V6a2 2 0 0 1 2-2h5l2.5 2.7H19a2 2 0 0 1 2 2V17a3 3 0 0 1-3 3H5a2 2 0 0 1-2-2ZM3 9h18",
  "M9 12v5m0-1 6-3",
  "",
  "m9 10.6 1.6 1.6L9 13.8l-1.6-1.6ZM15 11l2 2-2 2-2-2ZM9 15l2 2-2 2-2-2Z",
);
export const GitPullRequestArrow = glyph(
  "pull-request",
  "M6 7v10M8 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM8 19a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z",
  "M18 16V9a3 3 0 0 0-3-3h-3m3-3-3 3 3 3M20 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z",
);
export const GitCompareArrows = glyph(
  "diff",
  "M5 19V9a3 3 0 0 1 3-3h6m-3-3 3 3-3 3M7 19a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  "M19 5v10a3 3 0 0 1-3 3h-6m3-3-3 3 3 3M21 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
);
export const SquareTerminal = glyph(
  "terminal",
  "m7 9 3 3-3 3",
  "M13 15h4",
  windowPane,
);
export const CodeXml = glyph(
  "code",
  "m7 7-5 5 5 5M17 7l5 5-5 5",
  "m14.5 4-5 16",
);
export const PanelsTopLeft = glyph(
  "preview",
  "M3 9h18M7 6.5h.2m2.6 0h.2",
  "M8 12v4m3-4h6m-6 3h3",
  windowPane,
);
export const SquarePlus = glyph("create", "", "M8 12h8m-4-4v8", frame);
export const Plus = glyph("add", plus);
export const CirclePlus = glyph(
  "use-template",
  "M3.5 16V5l2-2H16v3M8 10l2-2h10v12H8Z",
  "M11.5 14h5m-2.5-2.5v5",
);
export const Workflow = glyph(
  "dependencies",
  "M9 6h3a3 3 0 0 1 3 3v4m-3-2 3 3 3-3",
  "M3 3h6v6H3Z",
  "M12 15h8v6h-8Z",
);
export const ListChecks = glyph(
  "checklist",
  "M12 7h9m-9 10h9",
  "m3 6 2 2 4-4m-6 12 2 2 4-4",
);
export const ListPlus = glyph("add-task", "M4 6h16M4 12h9m-9 6h6", add);
export const ListTree = glyph(
  "plan-steps",
  "M6 9v9h4M6 12h4M3 4h6v5H3Z",
  "M13 12h8m-8 6h6",
);
export const BookOpen = glyph(
  "memory",
  "M12 6v14",
  "M6 9h3m6 0h3",
  "M2 5.4c4.1-1.8 7-1.5 10 .6 3-2.1 5.9-2.4 10-.6v13c-4-1.6-7-1.3-10 1.6-3-2.9-6-3.2-10-1.6Z",
);
export const BookmarkPlus = glyph(
  "bookmark",
  "",
  "M9 10h6m-3-3v6",
  "M5 21V6l3-3h9a2 2 0 0 1 2 2v16l-7-5Z",
);
export const Save = glyph("save", "M8 3v6h7V3", "M8 20v-6h8v6", frame);
export const Download = glyph(
  "download",
  tray,
  "M12 3v12m-4.5-4.5L12 15l4.5-4.5",
);
export const Box = glyph(
  "container",
  "M12 12.5 3 7m9 5.5L21 7M12 12.5V22",
  "M7.5 4.8 16.5 10",
  "M3 7 12 2l9 5v10l-9 5-9-5Z",
);
export const Boxes = glyph(
  "api",
  "m3 7 5-3 5 3v5l-5 3-5-3ZM8 9.7 3 7m5 2.7L13 7M8 10v5",
  "m12 14 4-2.5 5 3v4l-5 3-5-3v-2M16 17l5-2.5M5 17v2h3m8-14h3v3",
);
export const Blocks = glyph(
  "integrations",
  "M7 3H3v6h6V3ZM3 15v6h6v-6ZM15 15v6h6v-6Z",
  "m17.8 2.1 4.1 4.1-4.1 4.1-4.1-4.1Z",
);
export const Wand2 = glyph(
  "generate",
  "m3 18 10-10 3 3L6 21H3Zm6-6 3 3",
  "M6 3v4m-2-2h4m11 10v5m-2.5-2.5h5",
  "",
  sparkle,
);
export const Glasses = glyph(
  "review",
  "M2 12 5.2 6H8m14 6-3.2-6H16m-6 7h4",
  "M2 11.5h8v2.7a4 4 0 0 1-8 0Zm12 0h8v2.7a4 4 0 0 1-8 0Z",
);
export const Bug = glyph(
  "bug",
  "M8 3l2 3m6-3-2 3M3 7l3.5 3m11 0L21 7M2 14h4m12 0h4M3 21l3.7-3m10.6 0 3.7 3",
  "M6.5 11h11M12 14v6",
  "M6 12a6 6 0 1 1 12 0v3a6 6 0 0 1-12 0Z",
);
export const PackageCheck = glyph(
  "package",
  "M3 7v10l9 5m9-12V7l-9-5-9 5 9 5 9-5M12 12v4",
  "m14.5 17.5 2.3 2.3 5-5.4",
);
export const Gauge = glyph(
  "coverage",
  "M4 19a10 10 0 1 1 16 0ZM5 13h1m6-8v1m6 7h1",
  "m12 14 4-5",
  "",
  "M14 14a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
);
export const PlugZap = glyph(
  "connections",
  "m5 20 3.5-3.5m9-12 2-2M6 9l9 9-1 1a6.4 6.4 0 0 1-9-9Zm2-1 3-3m5 11 3-3",
  "m17 3-3 5h4l-1 3",
);
export const UserRound = glyph(
  "account",
  "M3 21v-2a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v2",
  "",
  user,
);
export const CircleUserRound = glyph(
  "avatar",
  user,
  "M5.5 18.3Q12 11 18.5 18.3",
  circle,
);
export const KeyRound = glyph(
  "secret",
  "M10.5 16.5 5.8 21H3v-4l6-6.1A6.7 6.7 0 1 1 13 15l-1.5 1.5Z",
  "m7 13.3 2 2M16.5 7v1.3",
);
export const LockKeyhole = glyph(
  "locked",
  "M7 10V7a5 5 0 1 1 10 0v3",
  "M12 14v3",
  "M5 10h14v8l-3 3H5Z",
);
export const CreditCard = glyph("billing", "M3 9h18", "M7 15h4", windowPane);
export const Wallet = glyph(
  "cost",
  "M19 7V4H5a2 2 0 0 0 0 4h16v12H6a3 3 0 0 1-3-3V6",
  "M21 12h-5l-2 2 2 2h5",
);
export const Hash = glyph(
  "checksum",
  "M10 3 6 21M18 3l-4 18",
  "M4 8h18M2 16h18",
);
export const Wrench = glyph(
  "tools",
  "M14.6 3a6 6 0 0 0-6.5 8L2 17l5 5 6-6a6 6 0 0 0 8-7l-4 4-5-5Z",
  "m6 18 2-2",
);
export const Power = glyph("power", "M6.5 5.5a9 9 0 1 0 11 0", "M12 2v10");
export const Unlink = glyph(
  "detach",
  "M9 5.5 11 4a6.2 6.2 0 0 1 9 8.5L18 15M6 9l-2 2a6.2 6.2 0 0 0 9 9l2-2",
  "m3 3 18 18",
);
export const ArrowDown = glyph("pull", arrowDown);
export const ArrowUp = glyph("push", arrowUp);
export const ArrowUpRight = glyph("open", "M5 19 19 5M8 5h11v11");
export const ExternalLink = glyph(
  "external",
  "M10 4H6L3 7v12a2 2 0 0 0 2 2h12l3-3v-4",
  "M11 13 21 3m-7 0h7v7",
);
export const ChevronDown = glyph("expand", "m5 9 7 6 7-6");
export const ChevronUp = glyph("collapse", "m5 15 7-6 7 6");
export const ChevronLeft = glyph("back", "m15 5-6 7 6 7");
export const ChevronRight = glyph("next", "m9 5 6 7-6 7");
export const X = glyph("close", "m5.5 5.5 13 13m-13 0 13-13");
export const Check = glyph("check", check);
export const Circle = glyph("idle", circle);
export const Clock = glyph("clock", "", time, circle);
export const CircleCheck = glyph("success", "", "m7.5 12 3 3 6-6", circle);
export const CircleX = glyph("failed", "", "m9 9 6 6m-6 0 6-6", circle);
export const CircleAlert = glyph("alert", "", "M12 7v5.3M12 16v.3", circle);
export const AlertCircle = CircleAlert;
export const Warning = glyph(
  "warning",
  "",
  "M12 9v4m0 3v.3",
  "M10.3 4.1a2 2 0 0 1 3.4 0l8 13.1a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3Z",
);
export const Play = glyph("run", "", "", "M6 3.5v17L21 12Z");
export const Pause = glyph(
  "pause",
  "",
  "",
  "",
  "M5 5l4-2v16l-4 2ZM15 5l4-2v16l-4 2Z",
);
export const Square = glyph(
  "stop",
  "",
  "",
  "",
  "M6.8 5h10.4A1.8 1.8 0 0 1 19 6.8v10.4a1.8 1.8 0 0 1-1.8 1.8H6.8A1.8 1.8 0 0 1 5 17.2V6.8A1.8 1.8 0 0 1 6.8 5Z",
);
export const StopCircle = glyph("stop-run", circle, "", "", "M8 8h8v8H8Z");
export const PlayCircle = glyph("resume", circle, "", "", "M9 7v10l8-5Z");
export const RefreshCw = glyph(
  "retry",
  "M20.5 10A8.7 8.7 0 0 0 4 8M20 16a8.7 8.7 0 0 1-16.5-2",
  "M15 10h6V4M9 14H3v6",
);
export const LoaderCircle = glyph(
  "loading",
  "M21 12a9 9 0 1 1-9-9",
  "M16 4a9 9 0 0 1 4 4",
);
export const Trash2 = glyph(
  "discard",
  "M3 6h18M9 6V3h6v3",
  "M10 10v6m4-6v6",
  "M5 6h14l-1 12-3 3H9a3 3 0 0 1-3-3Z",
);
export const Trash = Trash2;
export const Pencil = glyph(
  "pencil",
  "m4 15 12-12 5 5L9 20l-6 1Z",
  "m13 6 5 5M4 15l5 5",
);
export const LogOut = glyph(
  "exit",
  "M10 3H6L3 6v13a2 2 0 0 0 2 2h5",
  "M9 12h13m-5-5 5 5-5 5",
);
export const ImageFile = glyph(
  "photo",
  "m4 17 6-6 4 4 3-3 4 4",
  "M15 8h.2",
  windowPane,
);
export const ExportFile = glyph(
  "export",
  "M12 3H7L3 7v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6",
  "M10 14 21 3h-6m6 0v6",
);
export const ThumbsUp = glyph(
  "like",
  "M3 10h4v10H3Z",
  "M8 10l4-7h2a1 1 0 0 1 1 1l-1 5h5l2 2-2.5 9H8Z",
);
export const ThumbsDown = glyph(
  "dislike",
  "M3 4h4v10H3Z",
  "M8 14l4 7h2a1 1 0 0 0 1-1l-1-5h5l2-2-2.5-9H8Z",
);
export const EllipsisVertical = glyph(
  "options",
  "",
  "",
  "",
  "m12 1.8 2.1 2.1L12 6l-2.1-2.1ZM12 10l2 2-2 2-2-2Zm0 8 2.1 2.1-2.1 2.1-2.1-2.1Z",
);
export const Ellipsis = glyph(
  "more",
  "",
  "",
  "",
  "m2 12 2-2 2 2-2 2Zm8 0 2-2 2 2-2 2Zm8 0 2-2 2 2-2 2Z",
);
export const Pin = glyph(
  "pin",
  "M12 16v6M8 4v6l-3 4v1h14v-1l-3-4V4",
  "M6 3h12",
);
export const Pinned = glyph(
  "pinned",
  "M12 16v6",
  "M6 3h12",
  "",
  "M8 3v7l-3 4v1h14v-1l-3-4V3Z",
);
export const StatusDot = glyph(
  "status",
  "",
  "",
  "",
  "M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z",
);
export const Info = glyph(
  "info",
  "M11 11h1v5h1.5",
  "",
  circle,
  "M13.3 7.4a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 1 1 2.6 0Z",
);
export const Eye = glyph(
  "show",
  "M21.5 12s-3.1 6.7-9.5 6.7S2.5 12 2.5 12 5.7 5.3 12 5.3s9.5 6.7 9.5 6.7Z",
  "",
  "M15.3 12a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 1 1 6.6 0Z",
);
export const EyeOff = glyph(
  "hide",
  "M4.4 9.2 2.5 12s3.1 6.7 9.5 6.7c1.6 0 3.1-.4 4.1-1M8 6.2q2-1 4-1c6.4 0 9.5 6.8 9.5 6.8l-2.4 3.3M9.2 11a3 3 0 0 0 3.9 3.9",
  "M3 3l18 18",
);
export const ArchiveBox = glyph(
  "filed",
  "M4 9v9l2 2h12l2-2V9M10 12h4",
  "",
  "M2.5 5 4 3.5h16L21.5 5v3h-19Z",
);
export const FileDiff = glyph("modified", fold, "M9 11h6m-3-3v6m-3 3h6", page);
export const FileMinus = glyph("removed", fold, "M9 14h6", page);
export const RatingStar = glyph(
  "rating",
  "",
  "",
  "",
  "m12 2.2 3.1 6.1 6.9 1-5 4.8 1.2 6.8-6.2-3.2L5.8 21 7 14.2l-5-4.8 6.9-1Z",
);
export const ShieldClock = glyph(
  "approval",
  "M19 9V5l-8-3-8 3v5q0 6 7.5 11",
  "M17 13.5v3.2l2 1",
  "M22.2 16.4a5.2 5.2 0 1 1-10.4 0 5.2 5.2 0 1 1 10.4 0Z",
);
export const ShieldCheck = glyph(
  "sso",
  "",
  "m8.2 11.7 2.5 2.5 5.2-5.3",
  "M12 2 4 5.4V11q0 6.5 8 11 8-4.5 8-11V5.4Z",
);
export const Rocket = glyph(
  "deployed",
  "M7.2 10H3l4-4h4m3 11v4l4-4v-4",
  "M5 16 2.5 18.5M8 19l-2.5 2.5M16 8.4a1 1 0 1 1-2 0 1 1 0 1 1 2 0Z",
  "M6.7 12 13 5.8Q16 2.8 21.5 2.5 21.2 8 18.2 11L12 17.3Z",
);
