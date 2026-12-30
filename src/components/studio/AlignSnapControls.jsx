import React from "react";
import { GRID_SIZES } from "../../lib/studioAlign.mjs";

const EDGE_MODES = [
  ["left", "⇤", "Align left"],
  ["centerX", "↔", "Center horizontally"],
  ["right", "⇥", "Align right"],
  ["top", "⤒", "Align top"],
  ["centerY", "↕", "Center vertically"],
  ["bottom", "⤓", "Align bottom"],
];

const CORNER_MODES = [
  ["topLeft", "↖", "Top left corner"],
  ["topRight", "↗", "Top right corner"],
  ["center", "✛", "Center of slide"],
  ["bottomLeft", "↙", "Bottom left corner"],
  ["bottomRight", "↘", "Bottom right corner"],
];

export default function AlignSnapControls({
  selectionCount,
  safeZone,
  alignRef,
  snapSettings,
  onSetSafeZone,
  onSetAlignRef,
  onUpdateSnap,
  onAlign,
  onDistribute,
}) {
  const isMulti = selectionCount > 1;

  return (
    <>
      {isMulti && (
        <div className="ps-row" role="group" aria-label="Align reference">
          <small>Align to</small>
          <div className="ps-space" />
          {[
            ["bounds", "Selection"],
            ["key", "Active"],
            ["slide", "Slide"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={alignRef === id}
              onClick={() => onSetAlignRef(id)}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="ps-row" role="group" aria-label="Align edges and center">
        {EDGE_MODES.map(([mode, glyph, lbl]) => (
          <button
            key={mode}
            type="button"
            aria-label={lbl}
            title={safeZone ? `${lbl} (inside safe zone)` : lbl}
            onClick={() => onAlign(mode)}
          >
            {glyph}
          </button>
        ))}
      </div>

      <div className="ps-row" role="group" aria-label="Align to corners">
        {CORNER_MODES.map(([mode, glyph, lbl]) => (
          <button
            key={mode}
            type="button"
            aria-label={lbl}
            title={safeZone ? `${lbl} (inside safe zone)` : lbl}
            onClick={() => onAlign(mode)}
          >
            {glyph}
          </button>
        ))}
      </div>

      {selectionCount >= 3 && (
        <div className="ps-row ps-wrap" role="group" aria-label="Distribute layers">
          <button type="button" onClick={() => onDistribute("x", "centers")}>
            Centers H
          </button>
          <button type="button" onClick={() => onDistribute("y", "centers")}>
            Centers V
          </button>
          <button type="button" onClick={() => onDistribute("x", "gaps")}>
            Equal gap H
          </button>
          <button type="button" onClick={() => onDistribute("y", "gaps")}>
            Equal gap V
          </button>
        </div>
      )}

      <details className="ps-fold">
        <summary>
          <span>Snap &amp; guides</span>
          <small>
            {snapSettings.smartGuides ? "Smart" : ""}
            {snapSettings.smartGuides && snapSettings.gridSnap ? " · " : ""}
            {snapSettings.gridSnap ? `${snapSettings.gridSize}px` : ""}
          </small>
        </summary>
        <div className="ps-fold-body">
          <div className="ps-row ps-wrap">
            <button
              type="button"
              aria-pressed={snapSettings.smartGuides}
              onClick={() =>
                onUpdateSnap({ smartGuides: !snapSettings.smartGuides })
              }
            >
              Smart guides
            </button>
            <button
              type="button"
              aria-pressed={snapSettings.gridSnap}
              onClick={() => onUpdateSnap({ gridSnap: !snapSettings.gridSnap })}
            >
              Grid snap
            </button>
            <button
              type="button"
              aria-pressed={safeZone}
              onClick={() => onSetSafeZone(!safeZone)}
            >
              Safe zone
            </button>
          </div>
          {snapSettings.gridSnap && (
            <div className="ps-row" role="group" aria-label="Grid size">
              <small>Grid</small>
              <div className="ps-space" />
              {GRID_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  aria-pressed={snapSettings.gridSize === sz}
                  onClick={() => onUpdateSnap({ gridSize: sz })}
                >
                  {sz}
                </button>
              ))}
            </div>
          )}
          <div className="ps-row" role="group" aria-label="Snap strength">
            <small>Strength</small>
            <div className="ps-space" />
            {["small", "medium", "large"].map((st) => (
              <button
                key={st}
                type="button"
                aria-pressed={snapSettings.strength === st}
                onClick={() => onUpdateSnap({ strength: st })}
              >
                {st[0].toUpperCase() + st.slice(1)}
              </button>
            ))}
          </div>
          <small>Hold Cmd/Ctrl while dragging to bypass snapping.</small>
        </div>
      </details>
    </>
  );
}
