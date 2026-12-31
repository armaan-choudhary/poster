import React, { useEffect, useMemo, useRef, useState } from "react";
import { pageOf } from "../../lib/postProject.mjs";
import {
  MAX_LAYER_NAME,
  buildLayerRows,
  filterLayers,
  layerDisplayName,
  normalizeLayerName,
  selectMatchingType,
  selectRange,
} from "../../lib/studioLayers.mjs";
import Icon from "../Icon";

const TYPE_CHIPS = [
  ["all", "All"],
  ["photo", "Photos"],
  ["text", "Text"],
  ["sticker", "Stickers"],
  ["scrap", "Scraps"],
  ["drawing", "Drawings"],
];

export default function LayersPanel({
  layers,
  count,
  page,
  selected,
  multiIds,
  onSelect,
  onSetMultiIds,
  onNavigate,
  onToggleHidden,
  onToggleLocked,
  onBatchHidden,
  onBatchLocked,
  onDelete,
  onDuplicate,
  onRename,
  onReorder,
}) {
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [scope, setScope] = useState("all");
  const [selectMode, setSelectMode] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState(() => new Set());
  const [renamingId, setRenamingId] = useState(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [menuId, setMenuId] = useState(null);
  const [dragState, setDragState] = useState(null); // { fromIdx, overIdx }
  const anchorRef = useRef(null);
  const listRef = useRef(null);

  const filtered = useMemo(
    () =>
      filterLayers(layers, {
        query,
        type: typeFilter,
        scope,
        slideIndex: page,
        count,
      }),
    [layers, query, typeFilter, scope, page, count],
  );

  const rows = useMemo(
    () => buildLayerRows(layers, filtered, collapsedGroups),
    [layers, filtered, collapsedGroups],
  );

  const orderedLayerIds = useMemo(
    () => rows.filter((r) => r.kind === "layer").map((r) => r.id),
    [rows],
  );

  // Close row menu when clicking outside.
  useEffect(() => {
    if (!menuId) return;
    function onDown(e) {
      if (!e.target.closest?.(".ps-layer-menu-wrap")) setMenuId(null);
    }
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [menuId]);

  function startRename(layer) {
    setMenuId(null);
    setRenamingId(layer.id);
    setRenameDraft(layer.name || "");
  }

  function commitRename(layer) {
    if (renamingId !== layer.id) return;
    const normalized = normalizeLayerName(renameDraft);
    onRename(layer.id, normalized);
    setRenamingId(null);
    setRenameDraft("");
  }

  function toggleGroupCollapse(groupId) {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  }

  function handleRowClick(e, layer, slideNum) {
    if (renamingId === layer.id) return;
    const toggleMod = e.metaKey || e.ctrlKey || selectMode;
    if (e.shiftKey && anchorRef.current) {
      const range = selectRange(orderedLayerIds, anchorRef.current, layer.id);
      onSetMultiIds(range);
      onSelect(layer.id);
      return;
    }
    if (e.shiftKey || toggleMod) {
      const base = multiIds.length ? multiIds : selected ? [selected] : [];
      const next = base.includes(layer.id)
        ? base.filter((id) => id !== layer.id)
        : [...base, layer.id];
      onSetMultiIds(next);
      anchorRef.current = layer.id;
      return;
    }
    onSetMultiIds([]);
    anchorRef.current = layer.id;
    onNavigate(slideNum - 1);
    onSelect(layer.id);
  }

  function handleGripDown(e, fromIdx) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.preventDefault();
    e.stopPropagation();
    const targetEl = e.currentTarget;
    targetEl.setPointerCapture?.(e.pointerId);
    setDragState({ fromIdx, overIdx: fromIdx });

    function onMove(ev) {
      const el = document.elementFromPoint(ev.clientX, ev.clientY);
      const row = el?.closest?.("[data-layer-index]");
      if (row) {
        const nextIdx = Number(row.dataset.layerIndex);
        if (Number.isFinite(nextIdx)) {
          setDragState((prev) => (prev ? { ...prev, overIdx: nextIdx } : null));
        }
      }
    }

    function onUp() {
      targetEl.removeEventListener("pointermove", onMove);
      targetEl.removeEventListener("pointerup", onUp);
      targetEl.removeEventListener("pointercancel", onUp);
      setDragState((prev) => {
        if (prev && prev.fromIdx !== prev.overIdx) {
          onReorder(prev.fromIdx, prev.overIdx);
        }
        return null;
      });
    }

    targetEl.addEventListener("pointermove", onMove);
    targetEl.addEventListener("pointerup", onUp);
    targetEl.addEventListener("pointercancel", onUp);
  }

  return (
    <>
      <div className="ps-tpl-search">
        <Icon name="search" size={14} className="ps-tpl-search-icon" />
        <input
          type="search"
          aria-label="Search layers"
          placeholder="Search layers…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button
            type="button"
            className="ps-mini-btn"
            aria-label="Clear layer search"
            onClick={() => setQuery("")}
          >
            <Icon name="close" size={13} />
          </button>
        )}
      </div>

      <div className="ps-chip-scroll" role="group" aria-label="Filter layers by type">
        {TYPE_CHIPS.map(([id, label]) => (
          <button
            type="button"
            key={id}
            className="ps-chip"
            aria-pressed={typeFilter === id}
            onClick={() => setTypeFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="ps-row ps-layers-meta">
        <div className="ps-seg-mini" role="group" aria-label="Layer slide scope">
          <button
            type="button"
            aria-pressed={scope === "all"}
            onClick={() => setScope("all")}
          >
            All slides
          </button>
          <button
            type="button"
            aria-pressed={scope === "slide"}
            onClick={() => setScope("slide")}
          >
            This slide
          </button>
        </div>
        <button
          type="button"
          className="ps-chip"
          aria-pressed={selectMode}
          onClick={() => setSelectMode((v) => !v)}
        >
          {selectMode ? "Done" : "Select"}
        </button>
        <div className="ps-space" />
        <small>
          {filtered.length}/{layers.length}
        </small>
      </div>

      {!layers.length ? (
        <small>Add photos, text or stickers to get started.</small>
      ) : !rows.length ? (
        <div className="ps-tpl-empty">
          <small>No layers match your filters.</small>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setTypeFilter("all");
              setScope("all");
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="ps-layer-list" ref={listRef}>
          {rows.map((row) => {
            if (row.kind === "group") {
              const memberIds = row.members.map((m) => m.id);
              const allSelected =
                memberIds.length > 0 && memberIds.every((id) => multiIds.includes(id));
              return (
                <div
                  className={"ps-layer-group-row" + (allSelected ? " is-multi" : "")}
                  key={row.id}
                >
                  <button
                    type="button"
                    className="ps-mini-btn"
                    aria-label={row.collapsed ? "Expand group" : "Collapse group"}
                    aria-expanded={!row.collapsed}
                    onClick={() => toggleGroupCollapse(row.groupId)}
                  >
                    <Icon
                      name="chevronDown"
                      size={14}
                      className={row.collapsed ? "is-rotated-right" : ""}
                    />
                  </button>
                  <button
                    type="button"
                    className="ps-layer-pick"
                    aria-pressed={allSelected}
                    onClick={() => {
                      onSetMultiIds(memberIds);
                      onSelect(memberIds[0]);
                    }}
                  >
                    <span className="ps-layer-label">
                      <strong>Group ({row.members.length})</strong>
                      <small>Tap to select all</small>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="ps-mini-btn"
                    aria-label={row.allHidden ? "Show group" : "Hide group"}
                    aria-pressed={row.allHidden}
                    onClick={() => onBatchHidden(memberIds, !row.allHidden)}
                  >
                    <Icon name={row.allHidden ? "eyeOff" : "eye"} size={14} />
                  </button>
                  <button
                    type="button"
                    className="ps-mini-btn"
                    aria-label={row.allLocked ? "Unlock group" : "Lock group"}
                    aria-pressed={row.allLocked}
                    onClick={() => onBatchLocked(memberIds, !row.allLocked)}
                  >
                    <Icon name={row.allLocked ? "lock" : "unlock"} size={14} />
                  </button>
                </div>
              );
            }

            const l = row.layer;
            const idx = row.index;
            const slideNum = (l.page ?? pageOf(l.x, count)) + 1;
            const isActive = l.id === selected;
            const isMulti = multiIds.includes(l.id);
            const isDragging = dragState?.fromIdx === idx;
            const isDropTarget = dragState?.overIdx === idx && dragState.fromIdx !== idx;
            const title = layerDisplayName(l);

            return (
              <div
                key={l.id}
                data-layer-index={idx}
                className={
                  "ps-layer-row" +
                  (row.inGroup ? " is-grouped" : "") +
                  (isActive ? " is-active" : "") +
                  (isMulti ? " is-multi" : "") +
                  (l.hidden ? " is-hidden" : "") +
                  (isDragging ? " is-dragging" : "") +
                  (isDropTarget ? " ps-drag-over" : "")
                }
                onKeyDown={(e) => {
                  if (renamingId === l.id) return;
                  if (e.key === "F2") {
                    e.preventDefault();
                    startRename(l);
                  }
                }}
              >
                {renamingId === l.id ? (
                  <div className="ps-layer-rename-wrap">
                    <input
                      type="text"
                      autoFocus
                      maxLength={MAX_LAYER_NAME}
                      aria-label="Rename layer"
                      value={renameDraft}
                      placeholder={l.type}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onBlur={() => commitRename(l)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === "Enter") {
                          e.preventDefault();
                          commitRename(l);
                        } else if (e.key === "Escape") {
                          e.preventDefault();
                          setRenamingId(null);
                          setRenameDraft("");
                        }
                      }}
                    />
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      className="ps-layer-grip"
                      aria-label={`Reorder ${title}`}
                      title="Drag to reorder"
                      onPointerDown={(e) => handleGripDown(e, idx)}
                    >
                      <Icon name="grip" size={14} />
                    </button>
                    <button
                      type="button"
                      className="ps-layer-pick"
                      aria-pressed={isActive || isMulti}
                      onClick={(e) => handleRowClick(e, l, slideNum)}
                      onDoubleClick={() => startRename(l)}
                    >
                      <span className="ps-layer-thumb" aria-hidden="true">
                        {l.type === "photo" && l.src ? (
                          <img src={l.src} alt="" loading="lazy" decoding="async" />
                        ) : l.type === "text" ? (
                          "Aa"
                        ) : l.type === "scrap" ? (
                          "▱"
                        ) : l.type === "drawing" ? (
                          "✎"
                        ) : l.type === "cassette" ? (
                          "♫"
                        ) : l.type === "qr" ? (
                          "▦"
                        ) : (
                          "✦"
                        )}
                      </span>
                      <span className="ps-layer-label">
                        <strong>{title}</strong>
                        <small>
                          {idx + 1} · Slide {slideNum}
                          {l.locked ? " · Locked" : ""}
                        </small>
                      </span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  className="ps-mini-btn"
                  aria-label={l.hidden ? "Show layer" : "Hide layer"}
                  aria-pressed={!!l.hidden}
                  onClick={() => onToggleHidden(l)}
                >
                  <Icon name={l.hidden ? "eyeOff" : "eye"} size={14} />
                </button>
                <button
                  type="button"
                  className="ps-mini-btn"
                  aria-label={l.locked ? "Unlock layer" : "Lock layer"}
                  aria-pressed={!!l.locked}
                  onClick={() => onToggleLocked(l)}
                >
                  <Icon name={l.locked ? "lock" : "unlock"} size={14} />
                </button>
                <div className="ps-layer-menu-wrap">
                  <button
                    type="button"
                    className="ps-mini-btn"
                    aria-label={`More actions for ${title}`}
                    aria-expanded={menuId === l.id}
                    aria-haspopup="menu"
                    onClick={() => setMenuId(menuId === l.id ? null : l.id)}
                  >
                    <Icon name="more" size={14} />
                  </button>
                  {menuId === l.id && (
                    <div className="ps-layer-menu" role="menu">
                      <button type="button" role="menuitem" onClick={() => startRename(l)}>
                        Rename
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={idx >= layers.length - 1}
                        onClick={() => {
                          setMenuId(null);
                          onReorder(idx, idx + 1);
                        }}
                      >
                        Move up
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={idx <= 0}
                        onClick={() => {
                          setMenuId(null);
                          onReorder(idx, idx - 1);
                        }}
                      >
                        Move down
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuId(null);
                          onSetMultiIds(selectMatchingType(layers, l.type));
                        }}
                      >
                        Select all {l.type}s
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuId(null);
                          onDuplicate(l);
                        }}
                      >
                        Duplicate
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="is-danger"
                        onClick={() => {
                          setMenuId(null);
                          onDelete(l);
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
