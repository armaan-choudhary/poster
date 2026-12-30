import React, { useEffect, useState } from "react";
import Icon from "./Icon";
import {
  OWNER_NAV_SHORTCUTS,
  formatShortcutText,
  isMacPlatform,
  toAriaKeyShortcuts,
} from "../lib/shortcuts.mjs";

const NAV_KEY_BY_ID = Object.fromEntries(
  OWNER_NAV_SHORTCUTS.map((entry) => [entry.id, entry.key]),
);

function useFullscreen() {
  const [supported, setSupported] = useState(
    () =>
      typeof document !== "undefined" &&
      Boolean(
        document.fullscreenEnabled ||
          document.webkitFullscreenEnabled ||
          document.documentElement.requestFullscreen,
      ),
  );
  const [active, setActive] = useState(
    () =>
      typeof document !== "undefined" &&
      Boolean(document.fullscreenElement || document.webkitFullscreenElement),
  );
  useEffect(() => {
    const sync = () =>
      setActive(
        Boolean(document.fullscreenElement || document.webkitFullscreenElement),
      );
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
    };
  }, []);
  const toggle = async () => {
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      } else {
        const el = document.documentElement;
        if (el.requestFullscreen)
          await el.requestFullscreen({ navigationUI: "hide" });
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
        else setSupported(false);
      }
    } catch {
      setSupported(false);
    }
  };
  return { supported, active, toggle };
}

export default function Sidebar({
  sidebarRef,
  handle,
  verified,
  postCount,
  locked,
  pending,
  onRetryPending,
  page,
  onNavigate,
  onAddMemory,
  onOpenShortcuts,
  collapsed,
  onToggleCollapse,
  onCloseMobile,
}) {
  const fullscreen = useFullscreen();
  const mac = isMacPlatform();

  const item = ({ id, label, icon, badge, disabled, title }) => {
    const isCurrent = page === id;
    const navKey = NAV_KEY_BY_ID[id];
    const combo = navKey ? `Alt+${navKey}` : null;
    const hint = combo ? formatShortcutText(combo, mac) : null;
    const baseTitle = title || label;
    const fullTitle = hint ? `${baseTitle} (${hint})` : baseTitle;
    return (
      <button
        key={id}
        type="button"
        className="sidebar-item"
        aria-current={isCurrent ? "page" : undefined}
        aria-label={collapsed ? label : undefined}
        aria-keyshortcuts={combo ? toAriaKeyShortcuts(combo) : undefined}
        disabled={disabled}
        title={fullTitle}
        onClick={() => onNavigate(id)}
      >
        <span className="sidebar-item-icon" aria-hidden="true">
          <Icon name={icon} size={18} />
        </span>
        <span className="sidebar-item-label">{label}</span>
        {badge !== undefined && badge !== null && (
          <span className="ui-badge sidebar-badge">{badge}</span>
        )}
      </button>
    );
  };

  return (
    <aside
      ref={sidebarRef}
      className="sidebar"
      aria-label="Workspace navigation"
    >
      <div className="sidebar-top">
        <a
          className="sidebar-brand"
          href="/"
          title="Poster home"
          aria-label="Poster home"
        >
          <img className="sidebar-brand-mark" src="/mark.png" alt="" />
          <span className="sidebar-brand-text">
            <strong>Poster</strong>
            <span className="sidebar-handle">
              @{handle}
              {verified && (
                <span className="is-verified" aria-label="Verified">
                  ✓
                </span>
              )}
            </span>
          </span>
        </a>
        <button
          type="button"
          className="sidebar-close-mobile ui-btn-ghost"
          aria-label="Close navigation menu"
          onClick={onCloseMobile}
        >
          <Icon name="close" size={18} />
        </button>
      </div>

      <button
        type="button"
        className="sidebar-cta ui-btn-primary"
        disabled={locked}
        title={
          locked
            ? "Guest form is closed — reopen in Share & invite → Guest form"
            : `Add a memory (${formatShortcutText("Alt+N", mac)})`
        }
        aria-label={collapsed ? "Add a memory" : undefined}
        aria-keyshortcuts={locked ? undefined : toAriaKeyShortcuts("Alt+N")}
        onClick={onAddMemory}
      >
        <span className="sidebar-cta-icon" aria-hidden="true">
          <Icon name="plus" size={16} />
        </span>
        <span className="sidebar-cta-label">Add a memory</span>
      </button>
      {locked && (
        <p className="sidebar-cta-hint">
          Guest form closed. Reopen in Share → Guest form.
        </p>
      )}

      {pending && (
        <button
          type="button"
          className="sidebar-pending"
          title="Changes pending · Retry sync"
          aria-label="Changes pending · Retry sync"
          onClick={onRetryPending}
        >
          <span className="sidebar-pending-dot" aria-hidden="true" />
          <span className="sidebar-pending-label">Changes pending · Retry</span>
        </button>
      )}

      <nav className="sidebar-nav" aria-label="Primary">
        <div className="sidebar-group">
          <div className="sidebar-group-label">Wall</div>
          {item({ id: "wall", label: "Wall", icon: "wall" })}
          {item({
            id: "memories",
            label: "Memories",
            icon: "memories",
            badge: postCount,
          })}
        </div>

        <div className="sidebar-group">
          <div className="sidebar-group-label">Create</div>
          {item({ id: "studio", label: "Studio", icon: "studio" })}
          {item({
            id: "replay",
            label: "Replay",
            icon: "replay",
            disabled: postCount === 0,
            title: postCount === 0 ? "Add a memory to play Replay" : "Replay",
          })}
        </div>

        <div className="sidebar-group">
          <div className="sidebar-group-label">Wall settings</div>
          {item({ id: "share", label: "Share & invite", icon: "share" })}
          {item({ id: "appearance", label: "Appearance", icon: "appearance" })}
        </div>
      </nav>

      <div className="sidebar-footer">
        {item({ id: "audio", label: "Audio", icon: "audio" })}
        {item({ id: "settings", label: "Settings", icon: "settings" })}
        <div className="sidebar-util-row">
          {fullscreen.supported && (
            <button
              type="button"
              className="sidebar-item"
              aria-label={
                fullscreen.active ? "Exit fullscreen" : "Enter fullscreen"
              }
              aria-pressed={fullscreen.active}
              title={fullscreen.active ? "Exit fullscreen" : "Fullscreen"}
              onClick={fullscreen.toggle}
            >
              <span className="sidebar-item-icon" aria-hidden="true">
                <Icon
                  name={fullscreen.active ? "exitFullscreen" : "fullscreen"}
                  size={18}
                />
              </span>
              <span className="sidebar-item-label">
                {fullscreen.active ? "Exit full" : "Fullscreen"}
              </span>
            </button>
          )}
          {onOpenShortcuts && (
            <button
              type="button"
              className="sidebar-icon-btn ui-btn-ghost"
              aria-label="Keyboard shortcuts"
              aria-keyshortcuts="?"
              title="Keyboard shortcuts (?)"
              onClick={onOpenShortcuts}
            >
              <Icon name="keyboard" size={18} />
            </button>
          )}
          <button
            type="button"
            className="sidebar-icon-btn sidebar-collapse-btn ui-btn-ghost"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={onToggleCollapse}
          >
            <Icon name={collapsed ? "expand" : "collapse"} size={18} />
          </button>
        </div>
      </div>
    </aside>
  );
}
