import { lazy, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ConversationLoading } from "../../conversation-loading";
import { I18nKey } from "#/i18n/declaration";
import { TabWrapper } from "./tab-wrapper";
import { TabContainer } from "./tab-container";
import { TabContentArea } from "./tab-content-area";
import { ConversationTabTitle } from "../conversation-tab-title";
import Terminal from "#/components/features/terminal/terminal";
import { useConversationStore } from "#/state/conversation-store";
import { useConversationId } from "#/hooks/use-conversation-id";

// Lazy load all tab components
const EditorTab = lazy(() => import("#/routes/changes-tab"));
const BrowserTab = lazy(() => import("#/routes/browser-tab"));
const ServedTab = lazy(() => import("#/routes/served-tab"));
const VSCodeTab = lazy(() => import("#/routes/vscode-tab"));
const ProductionTab = lazy(() => import("#/routes/production-tab"));
const PlannerTab = lazy(() => import("#/routes/planner-tab"));

// Keep an unsent draft while inspecting terminal output and changes.
function PlanSlot({ active }: { active: boolean }) {
  const [opened, setOpened] = useState(active);
  useEffect(() => {
    if (active) setOpened(true);
  }, [active]);
  if (!active && !opened) return null;
  return (
    <TabWrapper isActive={active}>
      <ProductionTab />
    </TabWrapper>
  );
}

export function ConversationTabContent() {
  const { selectedTab, shouldShownAgentLoading } = useConversationStore();
  const { conversationId } = useConversationId();

  const { t } = useTranslation();

  // Determine which tab is active based on the current path
  const isEditorActive = selectedTab === "editor";
  const isBrowserActive = selectedTab === "browser";
  const isServedActive = selectedTab === "served";
  const isVSCodeActive = selectedTab === "vscode";
  const isTerminalActive = selectedTab === "terminal";
  const isProduction = selectedTab === "production";
  const isPlannerActive = selectedTab === "planner";

  // Define tab configurations
  const tabs = [
    { key: "editor", component: EditorTab, isActive: isEditorActive },
    {
      key: "browser",
      component: BrowserTab,
      isActive: isBrowserActive,
    },
    { key: "served", component: ServedTab, isActive: isServedActive },
    { key: "vscode", component: VSCodeTab, isActive: isVSCodeActive },
    {
      key: "terminal",
      component: Terminal,
      isActive: isTerminalActive,
    },
    {
      key: "planner",
      component: PlannerTab,
      isActive: isPlannerActive,
    },
  ];

  const conversationTabTitle = useMemo(() => {
    if (isEditorActive) {
      return t(I18nKey.COMMON$CHANGES);
    }
    if (isBrowserActive) {
      return t(I18nKey.COMMON$BROWSER);
    }
    if (isServedActive) {
      return t(I18nKey.COMMON$APP);
    }
    if (isVSCodeActive) {
      return t(I18nKey.COMMON$CODE);
    }
    if (isTerminalActive) {
      return t(I18nKey.COMMON$TERMINAL);
    }
    if (isPlannerActive) {
      return t(I18nKey.COMMON$PLANNER);
    }
    return "";
  }, [
    isEditorActive,
    isBrowserActive,
    isServedActive,
    isVSCodeActive,
    isTerminalActive,
    isPlannerActive,
  ]);

  // A reconnect must not discard edits in an already opened team plan.
  const loading = shouldShownAgentLoading;
  return (
    <TabContainer>
      {!isProduction && !loading && (
        <ConversationTabTitle title={conversationTabTitle} />
      )}
      <TabContentArea>
        <PlanSlot active={isProduction && !loading} key={conversationId} />
        {loading && <ConversationLoading key={`loading-${conversationId}`} />}
        {!loading &&
          tabs.map(({ key, component: Component, isActive }) => (
            <TabWrapper
              // Force Terminal tab remount to reset XTerm buffer/state when conversationId changes
              key={
                key === "terminal" || key === "vscode"
                  ? `${key}-${conversationId}`
                  : key
              }
              isActive={isActive}
            >
              <Component />
            </TabWrapper>
          ))}
      </TabContentArea>
    </TabContainer>
  );
}
