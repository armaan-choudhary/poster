import React from "react";
import Icon from "../Icon";
import {
  formatShortcutText,
  toAriaKeyShortcuts,
} from "../../lib/shortcuts.mjs";

export default function StudioToolRail({
  tools,
  tab,
  closed,
  layers,
  project,
  railCollapsed,
  setRailCollapsed,
  menus,
  railTabRefs,
  mac,
}) {
  return (
    <nav className="ps-tools" role="tablist" aria-label="Studio tools">
      {tools.map((t, i) => {
        const activeTab = !closed && (t === tab || (t === "Layers" && tab === "Edit"));
        const badge =
          t === "Layers" && layers.length > 0
            ? layers.length
            : t === "Threads" && (project.threads?.length || 0) > 0
              ? project.threads.length
              : 0;
        const iconName = ["design", "photos", "text", "stickers", "draw", "threads", "layers"][i];
        return (
          <React.Fragment key={t}>
            {t === "Design" && (
              <div className="ps-rail-group-label" role="presentation">
                Create
              </div>
            )}
            {t === "Layers" && (
              <div className="ps-rail-group-label" role="presentation">
                Organize
              </div>
            )}
            <button
              ref={(el) => {
                railTabRefs.current[t] = el;
              }}
              type="button"
              role="tab"
              title={`${t} (${formatShortcutText(`Alt+${i + 1}`, mac)})`}
              aria-keyshortcuts={toAriaKeyShortcuts(`Alt+${i + 1}`)}
              aria-label={railCollapsed ? (badge > 0 ? `${t} (${badge})` : t) : undefined}
              aria-selected={activeTab}
              aria-pressed={activeTab}
              onClick={() => {
                menus(t);
                railTabRefs.current[t]?.scrollIntoView({
                  block: "nearest",
                  inline: "nearest",
                  behavior: "smooth",
                });
              }}
            >
              <span className="ps-rail-icon" aria-hidden="true">
                <Icon name={iconName} size={18} />
              </span>
              <span className="ps-rail-label">{t}</span>
              {badge > 0 && (
                <em className="ui-badge ps-rail-badge">{badge}</em>
              )}
            </button>
          </React.Fragment>
        );
      })}
      <button
        type="button"
        className="ps-rail-collapse ui-btn-ghost"
        aria-label={railCollapsed ? "Expand tool rail" : "Collapse tool rail"}
        aria-expanded={!railCollapsed}
        title={railCollapsed ? "Expand tool rail" : "Collapse tool rail"}
        onClick={() => {
          setRailCollapsed((prev) => {
            const next = !prev;
            try {
              localStorage.setItem(
                "poster:studio-rail",
                next ? "collapsed" : "expanded",
              );
            } catch {}
            return next;
          });
        }}
      >
        <span className="ps-rail-icon" aria-hidden="true">
          <Icon name={railCollapsed ? "expand" : "collapse"} size={18} />
        </span>
        <span className="ps-rail-label">Collapse</span>
      </button>
    </nav>
  );
}
