import { useEffect, useRef } from "react";
import {
  STUDIO_TOOL_SHORTCUTS,
  getDigitFromEvent,
  isEditableTarget,
  isHelpShortcut,
  isShortcutsDialogOpen,
  matchesKey,
} from "../../lib/shortcuts.mjs";
import { deleteLayersById } from "../../lib/studioLayers.mjs";
import { clamp, pageOf } from "../../lib/postProject.mjs";

export default function useStudioShortcuts({
  visible,
  onOpenShortcuts,
  cut,
  busy,
  igPreview,
  yearlyOpen,
  chooserOpen,
  inlineEdit,
  sheetLayerId,
  undo,
  saveSnapshot,
  layers,
  setExportOpen,
  active,
  duplicateActive,
  menus,
  railTabRefs,
  cropState,
  cancelCropMode,
  projectMenuOpen,
  setProjectMenuOpen,
  exportOpen,
  threadStartLayer,
  threads,
  selected,
  multiIds,
  setMultiIds,
  select,
  setFocusCanvas,
  count,
  navigate,
  page,
  edit,
  deleteLayer,
  sendTo,
  reorder,
  patch,
  flashHud,
  height,
}) {
  const shortcutHandlerRef = useRef(null);
  shortcutHandlerRef.current = (e) => {
    if (!visible || e.defaultPrevented) return;
    if (isShortcutsDialogOpen()) return;
    // Ignore events when another modal dialog (other than Studio's own root dialog) is open.
    const openDialogs = document.querySelectorAll("dialog[open]");
    for (const d of openDialogs) {
      if (!d.classList.contains("studio-root")) return;
    }
    const inField = isEditableTarget(e.target);
    if (isHelpShortcut(e)) {
      if (inField || !onOpenShortcuts) return;
      e.preventDefault();
      onOpenShortcuts();
      return;
    }
    if (cut || busy || igPreview || yearlyOpen || chooserOpen || inlineEdit || sheetLayerId) return;
    if (matchesKey(e, { key: "z", mod: true })) {
      if (inField) return;
      e.preventDefault();
      return undo(false);
    }
    if (
      matchesKey(e, { key: "z", mod: true, shift: true }) ||
      matchesKey(e, { key: "y", mod: true })
    ) {
      if (inField) return;
      e.preventDefault();
      return undo(true);
    }
    if (inField) return;
    if (matchesKey(e, { key: "s", mod: true, ignoreRepeat: true })) {
      e.preventDefault();
      return saveSnapshot();
    }
    if (matchesKey(e, { key: "e", mod: true, ignoreRepeat: true })) {
      e.preventDefault();
      if (layers.length) setExportOpen((v) => !v);
      return;
    }
    if (matchesKey(e, { key: "d", mod: true }) && active) {
      e.preventDefault();
      return duplicateActive();
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.repeat) {
      const digit = getDigitFromEvent(e);
      const match = digit
        ? STUDIO_TOOL_SHORTCUTS.find((entry) => entry.key === digit)
        : null;
      if (match) {
        e.preventDefault();
        menus(match.id);
        railTabRefs.current[match.id]?.scrollIntoView({
          block: "nearest",
          inline: "nearest",
          behavior: "smooth",
        });
        return;
      }
    }
    if (e.key === "Escape") {
      if (cropState) {
        e.preventDefault();
        return cancelCropMode();
      }
      if (projectMenuOpen) {
        e.preventDefault();
        return setProjectMenuOpen(false);
      }
      if (exportOpen) {
        e.preventDefault();
        return setExportOpen(false);
      }
      if (threadStartLayer) {
        e.preventDefault();
        return threads.tap(null);
      }
      if (selected || multiIds.length) {
        e.preventDefault();
        setMultiIds([]);
        return select(null);
      }
      return;
    }
    if (matchesKey(e, { key: "f", ignoreRepeat: true })) {
      e.preventDefault();
      return setFocusCanvas((v) => !v);
    }
    if (
      count > 1 &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      !e.shiftKey &&
      (e.key === "PageUp" || e.key === "PageDown")
    ) {
      e.preventDefault();
      return navigate(page + (e.key === "PageDown" ? 1 : -1));
    }
    if (e.key === "Delete" || e.key === "Backspace") {
      if (multiIds.length > 1) {
        const removable = layers.filter((l) => multiIds.includes(l.id) && !l.locked).map((l) => l.id);
        if (!removable.length) return;
        e.preventDefault();
        edit({ layers: deleteLayersById(layers, removable) });
        setMultiIds([]);
        if (selected && removable.includes(selected)) select(null);
        return;
      }
      if (!active || active.locked) return;
      e.preventDefault();
      return deleteLayer(active);
    }
    if (!active || active.locked) return;
    if (
      matchesKey(e, { code: "BracketLeft", key: "[" }) ||
      matchesKey(e, { code: "BracketLeft", key: "{", shift: true }) ||
      e.key === "[" ||
      e.key === "{"
    ) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      return e.shiftKey || e.key === "{" ? sendTo("back") : reorder(-1);
    }
    if (
      matchesKey(e, { code: "BracketRight", key: "]" }) ||
      matchesKey(e, { code: "BracketRight", key: "}", shift: true }) ||
      e.key === "]" ||
      e.key === "}"
    ) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      return e.shiftKey || e.key === "}" ? sendTo("front") : reorder(1);
    }
    const step = e.shiftKey ? 24 : 5;
    const delta = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }[e.key];
    if (delta) {
      e.preventDefault();
      const left = (active.page ?? 0) * 1080;
      const right = active.page == null ? count * 1080 - 1 : left + 1079;
      const nx = clamp(active.x + delta[0], left + 1, right);
      const ny = clamp(active.y + delta[1], 0, height);
      patch({ x: nx, y: ny }, "nudge");
      flashHud(`${Math.round(nx - (active.page ?? pageOf(nx, count)) * 1080)}, ${Math.round(ny)}`);
    }
  };

  useEffect(() => {
    if (!visible) return;
    function onKey(e) {
      shortcutHandlerRef.current?.(e);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible]);
}
