import { useId } from "react";
import { useTranslation } from "react-i18next";
import { StatusGlyph } from "#/components/brand/status-glyph";
import { ProductionRecord, WorkItem } from "#/api/production/production.types";
import { assignmentState } from "./plan";

const width = 148;
const height = 48;
const spacingX = width + 28;
const spacingY = height + 16;

export function layoutGraph(tasks: WorkItem[]) {
  const levels = new Map<number, number>();
  const remaining = new Set(tasks);
  while (remaining.size) {
    const ready = tasks.filter(
      (task) =>
        remaining.has(task) && task.depends_on.every((dep) => levels.has(dep)),
    );
    if (!ready.length) return [];
    ready.forEach((task) => {
      levels.set(
        task.id,
        Math.max(-1, ...task.depends_on.map((dep) => levels.get(dep) ?? -1)) +
          1,
      );
      remaining.delete(task);
    });
  }
  const rows = Array.from(new Set(levels.values()), (level) =>
    tasks.filter((task) => levels.get(task.id) === level),
  );
  const tallest = Math.max(...rows.map((row) => row.length));
  return rows.flatMap((row, col) =>
    row.map((item, index) => ({
      item,
      x: col * spacingX + 4,
      y: (index + (tallest - row.length) / 2) * spacingY + 4,
    })),
  );
}

export function DependencyMap({
  tasks,
  record,
  onSelect,
}: {
  tasks: WorkItem[];
  record?: ProductionRecord;
  onSelect: (id: number) => void;
}) {
  const { t } = useTranslation();
  const marker = useId();
  const nodes = layoutGraph(tasks);
  if (nodes.length < 2) return null;
  const positions = new Map(nodes.map((node) => [node.item.id, node]));
  const size = {
    width: Math.max(...nodes.map((n) => n.x)) + width + 4,
    height: Math.max(...nodes.map((n) => n.y)) + height + 4,
  };
  return (
    <details className="oh-graph" open={nodes.length <= 6}>
      <summary>{t("PRODUCTION$DEPENDENCIES")}</summary>
      <div className="oh-graph-view">
        <div style={size}>
          <svg width={size.width} height={size.height} fill="none" aria-hidden>
            <defs>
              <marker
                id={marker}
                markerWidth="5"
                markerHeight="5"
                refX="5"
                refY="2.5"
                orient="auto"
              >
                <path d="M0 0L5 2.5L0 5Z" fill="currentColor" />
              </marker>
            </defs>
            {nodes.map((node) =>
              node.item.depends_on.map((dep) => {
                const source = positions.get(dep);
                if (!source) return null;
                const x1 = source.x + width;
                const y1 = source.y + height / 2;
                const y2 = node.y + height / 2;
                const middle = (x1 + node.x) / 2;
                return (
                  <path
                    key={`${dep}-${node.item.id}`}
                    d={`M${x1} ${y1} C${middle} ${y1},${middle} ${y2},${node.x} ${y2}`}
                    stroke="currentColor"
                    strokeWidth="1.5"
                    markerEnd={`url(#${marker})`}
                    data-ready={record?.progress[dep]?.status === "done"}
                  />
                );
              }),
            )}
          </svg>
          {nodes.map(({ item, x, y }) => {
            const state = record
              ? assignmentState(item, record).status
              : undefined;
            const status = state ? t(`PRODUCTION$${state.toUpperCase()}`) : "";
            return (
              <button
                key={item.id}
                className="oh-badge"
                data-state={state}
                type="button"
                style={{ left: x, top: y, width, height }}
                title={[`${item.id} · ${item.role}`, item.title, status]
                  .filter(Boolean)
                  .join(" · ")}
                aria-label={`${item.id} · ${item.role} · ${item.title} ${status}`}
                onClick={() => onSelect(item.id)}
              >
                {state && <StatusGlyph value={state} />}
                <span>
                  {item.id} · {item.role}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </details>
  );
}
