import {
  ArchiveBox,
  Bot,
  Circle,
  CircleAlert,
  CircleCheck,
  CircleHelp,
  CircleX,
  Clock,
  FilePenLine,
  Gauge,
  GitBranch,
  FolderGit2,
  SquareTerminal,
  ListChecks,
  LoaderCircle,
  LockKeyhole,
  MessageSquare,
  PackageCheck,
  Pause,
  PlayCircle,
  Rocket,
  ShieldClock,
  StopCircle,
  Warning,
} from "./icons";

// Presentation only. The service remains the authority for each state.
// Keep the adjacent text or the accessible label even when a glyph is shown.
const glyphs = new Map<string, typeof Circle>([
  ["init", Bot],
  ["waiting_for_sandbox", Clock],
  ["preparing_repository", FolderGit2],
  ["running_setup_script", SquareTerminal],
  ["setting_up_git_hooks", GitBranch],
  ["starting_conversation", MessageSquare],
  ["idle", Circle],
  ["todo", Circle],
  ["queued", Clock],
  ["waiting", LockKeyhole],
  ["loading", LoaderCircle],
  ["starting", LoaderCircle],
  ["planning", ListChecks],
  ["draft", FilePenLine],
  ["running", PlayCircle],
  ["working", PlayCircle],
  ["in_progress", PlayCircle],
  ["paused", Pause],
  ["stopped", StopCircle],
  ["blocked", CircleAlert],
  ["error", Warning],
  ["cancelled", CircleX],
  ["rejected", CircleX],
  ["rate_limited", Gauge],
  ["awaiting_user_input", MessageSquare],
  ["awaiting_user_confirmation", ShieldClock],
  ["user_confirmed", CircleCheck],
  ["user_rejected", CircleX],
  ["ready", CircleCheck],
  ["finished", CircleCheck],
  ["done", CircleCheck],
  ["verified", PackageCheck],
  ["deployed", Rocket],
  ["archived", ArchiveBox],
]);

export function StatusGlyph({
  value,
  size = 14,
}: {
  value: string;
  size?: number;
}) {
  const Icon = glyphs.get(value.toLowerCase()) ?? CircleHelp;
  return <Icon className="vi-state" size={size} aria-hidden="true" />;
}
