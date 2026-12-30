import React, { useEffect, useRef } from "react";
import Sidebar from "./Sidebar";
import Icon from "./Icon";
import { ownerPageTitle } from "../lib/nav.mjs";
import { hasOpenDialog } from "../lib/shortcuts.mjs";
import "../styles/shell.css";

export default function AppShell({
  style,
  handle,
  verified,
  postCount,
  locked,
  pending,
  onRetryPending,
  page,
  studioOpen,
  onNavigate,
  onAddMemory,
  onOpenShortcuts,
  collapsed,
  onToggleCollapse,
  drawerOpen,
  setDrawerOpen,
  mobileAction,
  children,
}) {
  const menuBtnRef = useRef(null);
  const sidebarRef = useRef(null);
  const wasOpen = useRef(false);

  const closeDrawer = () => {
    setDrawerOpen(false);
    if (menuBtnRef.current) menuBtnRef.current.focus();
  };

  useEffect(() => {
    if (drawerOpen) {
      wasOpen.current = true;
      const firstFocusable = sidebarRef.current?.querySelector(
        "button:not(:disabled), a[href]",
      );
      firstFocusable?.focus();
    } else if (wasOpen.current) {
      wasOpen.current = false;
      menuBtnRef.current?.focus();
    }
  }, [drawerOpen]);

  // Close drawer/tablet overlay on Escape if no dialog is open above it.
  useEffect(() => {
    function onKey(e) {
      if (e.defaultPrevented || e.key !== "Escape") return;
      if (hasOpenDialog()) return;
      if (drawerOpen) {
        e.preventDefault();
        closeDrawer();
      } else if (
        !collapsed &&
        window.innerWidth >= 768 &&
        window.innerWidth < 1024
      ) {
        e.preventDefault();
        onToggleCollapse();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen, collapsed, onToggleCollapse]);

  // Lock body scroll when mobile drawer is open.
  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [drawerOpen]);

  // Focus trap inside mobile drawer.
  useEffect(() => {
    if (!drawerOpen) return;
    function trap(e) {
      if (e.key !== "Tab" || !sidebarRef.current) return;
      const items = [
        ...sidebarRef.current.querySelectorAll(
          'button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
        ),
      ].filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    window.addEventListener("keydown", trap);
    return () => window.removeEventListener("keydown", trap);
  }, [drawerOpen]);

  const handleNav = (id) => {
    setDrawerOpen(false);
    if (
      !collapsed &&
      id !== page &&
      window.innerWidth >= 768 &&
      window.innerWidth < 1024
    ) {
      onToggleCollapse();
    }
    onNavigate(id);
  };

  return (
    <div
      className="owner-shell"
      data-collapsed={collapsed ? "true" : "false"}
      data-drawer-open={drawerOpen ? "true" : "false"}
      data-studio-open={studioOpen ? "true" : "false"}
      style={style}
    >
      <div
        className="sidebar-scrim"
        aria-hidden="true"
        onClick={() => {
          if (drawerOpen) closeDrawer();
          else if (!collapsed) onToggleCollapse();
        }}
      />

      <Sidebar
        sidebarRef={sidebarRef}
        handle={handle}
        verified={verified}
        postCount={postCount}
        locked={locked}
        pending={pending}
        onRetryPending={onRetryPending}
        page={page}
        onNavigate={handleNav}
        onAddMemory={() => {
          setDrawerOpen(false);
          onAddMemory();
        }}
        onOpenShortcuts={() => {
          setDrawerOpen(false);
          onOpenShortcuts?.();
        }}
        collapsed={collapsed}
        onToggleCollapse={onToggleCollapse}
        onCloseMobile={closeDrawer}
      />

      <div className="mobile-topbar">
        <button
          ref={menuBtnRef}
          type="button"
          className="mobile-menu-btn ui-btn-ghost"
          aria-label="Open navigation menu"
          aria-expanded={drawerOpen}
          onClick={() => setDrawerOpen(true)}
        >
          <Icon name="menu" size={20} />
        </button>
        <span className="mobile-topbar-title">{ownerPageTitle(page)}</span>
        {mobileAction}
      </div>

      <div className="app-main" id="app-main">
        {children}
      </div>
    </div>
  );
}
