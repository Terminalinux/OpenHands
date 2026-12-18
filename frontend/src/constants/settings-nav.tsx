import {
  Blocks,
  Cpu,
  CreditCard,
  KeyRound,
  PlugZap,
  SlidersHorizontal,
  UserRound,
} from "#/components/brand/icons";

export interface SettingsNavItem {
  icon: React.ReactElement;
  to: string;
  text: string;
}

export const SAAS_NAV_ITEMS: SettingsNavItem[] = [
  {
    icon: <UserRound size={19} strokeWidth={1.75} aria-hidden />,
    to: "/settings/user",
    text: "SETTINGS$NAV_USER",
  },
  {
    icon: <Blocks size={19} strokeWidth={1.75} aria-hidden />,
    to: "/settings/integrations",
    text: "SETTINGS$NAV_INTEGRATIONS",
  },
  {
    icon: <SlidersHorizontal size={19} strokeWidth={1.75} aria-hidden />,
    to: "/settings/app",
    text: "SETTINGS$NAV_APPLICATION",
  },
  {
    icon: <Cpu size={19} strokeWidth={1.75} aria-hidden />,
    to: "/settings",
    text: "COMMON$LANGUAGE_MODEL_LLM",
  },
  {
    icon: <CreditCard size={19} strokeWidth={1.75} aria-hidden />,
    to: "/settings/billing",
    text: "SETTINGS$NAV_BILLING",
  },
  {
    icon: <KeyRound size={19} strokeWidth={1.75} aria-hidden />,
    to: "/settings/secrets",
    text: "SETTINGS$NAV_SECRETS",
  },
  {
    icon: <KeyRound size={19} strokeWidth={1.75} aria-hidden />,
    to: "/settings/api-keys",
    text: "SETTINGS$NAV_API_KEYS",
  },
  {
    icon: <PlugZap size={19} strokeWidth={1.75} aria-hidden />,
    to: "/settings/mcp",
    text: "SETTINGS$NAV_MCP",
  },
];

export const OSS_NAV_ITEMS: SettingsNavItem[] = [
  {
    icon: <Cpu size={19} strokeWidth={1.75} aria-hidden />,
    to: "/settings",
    text: "SETTINGS$NAV_LLM",
  },
  {
    icon: <PlugZap size={19} strokeWidth={1.75} aria-hidden />,
    to: "/settings/mcp",
    text: "SETTINGS$NAV_MCP",
  },
  {
    icon: <Blocks size={19} strokeWidth={1.75} aria-hidden />,
    to: "/settings/integrations",
    text: "SETTINGS$NAV_INTEGRATIONS",
  },
  {
    icon: <SlidersHorizontal size={19} strokeWidth={1.75} aria-hidden />,
    to: "/settings/app",
    text: "SETTINGS$NAV_APPLICATION",
  },
  {
    icon: <KeyRound size={19} strokeWidth={1.75} aria-hidden />,
    to: "/settings/secrets",
    text: "SETTINGS$NAV_SECRETS",
  },
];
