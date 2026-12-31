import React from "react";
import Icon from "../Icon";
import { uid } from "./studioHelpers";
import {
  distributeLayersAdvanced,
  alignLayers,
} from "../../lib/studioAlign.mjs";
import {
  groupLayers,
  ungroupLayers,
} from "../../lib/postPhase3.mjs";
import { deleteLayersById } from "../../lib/studioLayers.mjs";
import { applyStyleToScope } from "../../lib/studioStyles.mjs";

export function MultiSelectBar({
  multiIds,
  layers,
  selected,
  alignRef,
  safeZone,
  height,
  count,
  edit,
  show,
  setEditTab,
  setMultiIds,
  select,
}) {
  return (
    <div className="ps-multi-bar" role="group" aria-label="Selected group actions">
      <small>{multiIds.length} selected</small>
      <button
        type="button"
        aria-label="Align selection left"
        title="Align left"
        onClick={() =>
          edit({
            layers: alignLayers(layers, multiIds, "left", {
              height,
              count,
              safeZone,
              reference: alignRef,
              keyId: selected,
            }),
          })
        }
      >
        ⇤
      </button>
      <button
        type="button"
        aria-label="Center selection horizontally"
        title="Center horizontally"
        onClick={() =>
          edit({
            layers: alignLayers(layers, multiIds, "centerX", {
              height,
              count,
              safeZone,
              reference: alignRef,
              keyId: selected,
            }),
          })
        }
      >
        ↔
      </button>
      <button
        type="button"
        aria-label="Align selection right"
        title="Align right"
        onClick={() =>
          edit({
            layers: alignLayers(layers, multiIds, "right", {
              height,
              count,
              safeZone,
              reference: alignRef,
              keyId: selected,
            }),
          })
        }
      >
        ⇥
      </button>
      {multiIds.length >= 3 && (
        <>
          <button
            type="button"
            onClick={() =>
              edit({ layers: distributeLayersAdvanced(layers, multiIds, "x", "gaps") })
            }
          >
            Gap H
          </button>
          <button
            type="button"
            onClick={() =>
              edit({ layers: distributeLayersAdvanced(layers, multiIds, "y", "gaps") })
            }
          >
            Gap V
          </button>
        </>
      )}
      <button
        type="button"
        onClick={() => {
          show("Edit");
          setEditTab("Arrange");
        }}
      >
        Arrange…
      </button>
      <button
        type="button"
        onClick={() => {
          const hasGroup = layers.some((l) => multiIds.includes(l.id) && l.groupId);
          edit({
            layers: hasGroup
              ? ungroupLayers(layers, multiIds)
              : groupLayers(layers, multiIds, uid()),
          });
        }}
      >
        {layers.some((l) => multiIds.includes(l.id) && l.groupId) ? "Ungroup" : "Group"}
      </button>
      <button
        type="button"
        className="is-danger"
        onClick={() => {
          edit({ layers: deleteLayersById(layers, multiIds) });
          setMultiIds([]);
          select(null);
        }}
      >
        Delete
      </button>
    </div>
  );
}

export function CopiedStyleBar({
  copiedStyle,
  styleScope,
  setStyleScope,
  multiIds,
  selected,
  layers,
  page,
  count,
  edit,
  note,
  setCopiedStyle,
}) {
  return (
    <div className="ps-style-clip-bar" role="group" aria-label="Apply copied style">
      <small>Style copied ({copiedStyle.type})</small>
      <select
        aria-label="Paste style scope"
        value={styleScope}
        onChange={(e) => setStyleScope(e.target.value)}
      >
        <option value="selected">Selected</option>
        <option value="type">Same type</option>
        <option value="slide">This slide</option>
        <option value="all">All slides</option>
      </select>
      <button
        type="button"
        className="ps-cta"
        onClick={() => {
          const ids = multiIds.length ? multiIds : selected ? [selected] : [];
          const res = applyStyleToScope(layers, copiedStyle, {
            scope: styleScope,
            selectedIds: ids,
            slideIndex: page,
            count,
          });
          if (res.applied > 0) {
            edit({ layers: res.layers });
          }
          note(
            res.skipped > 0
              ? `Styled ${res.applied} layer${res.applied === 1 ? "" : "s"} (${res.skipped} skipped).`
              : `Styled ${res.applied} layer${res.applied === 1 ? "" : "s"}.`,
          );
        }}
      >
        Paste style
      </button>
      <button
        type="button"
        className="ps-mini-btn"
        aria-label="Clear copied style"
        onClick={() => setCopiedStyle(null)}
      >
        <Icon name="close" size={13} />
      </button>
    </div>
  );
}
