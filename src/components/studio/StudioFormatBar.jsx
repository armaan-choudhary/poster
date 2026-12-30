import React from "react";
import Icon from "../Icon";
import { ratios } from "../../lib/postProject.mjs";

export default function StudioFormatBar({
  count,
  height,
  independent,
  busy,
  safeZone,
  zoom,
  isYearlyDump,
  onResize,
  onModeChange,
  onToggleSafeZone,
  onRandomise,
  onZoom,
}) {
  const mode = count === 1 ? "Single" : independent ? "Independent" : "Seamless";

  return (
    <div className="ps-row ps-format">
      <div className="ps-ctrl-group" role="group" aria-label="Format and aspect ratio">
        <div className="ps-ratio-quick" role="group" aria-label="Quick format">
          {[
            ["Story", 1920],
            ["Post", 1350],
          ].map(([lbl, hVal]) => (
            <button
              key={lbl}
              type="button"
              aria-pressed={height === hVal}
              onClick={() => {
                if (busy || height === hVal) return;
                onResize(hVal, lbl);
              }}
            >
              {lbl}
            </button>
          ))}
        </div>
        <select
          aria-label="Post aspect ratio"
          value={height}
          onChange={(e) => onResize(+e.target.value)}
        >
          {Object.entries(ratios).map(([name, h]) => (
            <option key={h} value={h}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <div className="ps-ctrl-group" role="group" aria-label="Layout and guides">
        <select
          aria-label="Post mode"
          value={mode}
          onChange={(e) => onModeChange(e.target.value)}
        >
          <option>Single</option>
          <option>Seamless</option>
          <option>Independent</option>
        </select>
        <button
          type="button"
          className="ps-grid-toggle"
          aria-pressed={safeZone}
          aria-label="Toggle Instagram safe zone guides"
          title={safeZone ? "Hide safe-zone grid" : "Show safe-zone grid"}
          onClick={onToggleSafeZone}
        >
          <Icon name="grid" size={16} />
        </button>
      </div>
      {isYearlyDump && (
        <button
          type="button"
          className="ps-cta ps-randomise-btn"
          aria-label="Randomise yearly dump layouts"
          onClick={onRandomise}
        >
          <Icon name="shuffle" size={14} />
          <span>Randomise</span>
        </button>
      )}
      <div className="ps-zoom-stepper" role="group" aria-label="Zoom">
        <button
          type="button"
          aria-label="Zoom out post"
          title="Zoom out"
          disabled={zoom <= 0.4}
          onClick={() => onZoom(Math.max(0.4, +(zoom - 0.2).toFixed(1)))}
        >
          <Icon name="minus" size={15} />
        </button>
        <button
          type="button"
          className="ps-zoom-value"
          aria-label="Fit post"
          title="Reset zoom to 100%"
          onClick={() => onZoom(1)}
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          aria-label="Zoom in post"
          title="Zoom in"
          disabled={zoom >= 2}
          onClick={() => onZoom(Math.min(2, +(zoom + 0.2).toFixed(1)))}
        >
          <Icon name="plus" size={15} />
        </button>
      </div>
    </div>
  );
}
