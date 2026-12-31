import React, { useEffect, useState } from "react";
import Icon from "../Icon";
import { ratios } from "../../lib/postProject.mjs";
import { MAX_CANVAS_HEIGHT, MIN_CANVAS_HEIGHT } from "../../lib/studioAppearance.mjs";

const presetHeights = Object.values(ratios);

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
  const isPreset = presetHeights.includes(height);
  const [customMode, setCustomMode] = useState(!isPreset);
  const [draftHeight, setDraftHeight] = useState(String(height));

  useEffect(() => {
    setDraftHeight(String(height));
    if (!presetHeights.includes(height)) setCustomMode(true);
  }, [height]);

  function commitCustomHeight() {
    const val = Number(draftHeight);
    if (!Number.isFinite(val)) {
      setDraftHeight(String(height));
      return;
    }
    const clamped = Math.max(MIN_CANVAS_HEIGHT, Math.min(MAX_CANVAS_HEIGHT, Math.round(val)));
    setDraftHeight(String(clamped));
    if (clamped !== height) onResize(clamped);
  }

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
              aria-pressed={!customMode && height === hVal}
              onClick={() => {
                if (busy) return;
                setCustomMode(false);
                if (height !== hVal) onResize(hVal, lbl);
              }}
            >
              {lbl}
            </button>
          ))}
        </div>
        <select
          aria-label="Post aspect ratio"
          value={customMode || !isPreset ? "custom" : height}
          onChange={(e) => {
            if (e.target.value === "custom") {
              setCustomMode(true);
              return;
            }
            setCustomMode(false);
            onResize(+e.target.value);
          }}
        >
          {Object.entries(ratios).map(([name, h]) => (
            <option key={h} value={h}>
              {name}
            </option>
          ))}
          <option value="custom">Custom</option>
        </select>
        {(customMode || !isPreset) && (
          <input
            type="number"
            className="ps-height-input"
            aria-label="Custom canvas height"
            title={`Custom height (${MIN_CANVAS_HEIGHT}–${MAX_CANVAS_HEIGHT}px, width fixed at 1080px)`}
            min={MIN_CANVAS_HEIGHT}
            max={MAX_CANVAS_HEIGHT}
            step={10}
            value={draftHeight}
            onChange={(e) => {
              const raw = e.target.value;
              setDraftHeight(raw);
              const val = Number(raw);
              if (raw !== "" && Number.isFinite(val) && val >= MIN_CANVAS_HEIGHT && val <= MAX_CANVAS_HEIGHT) {
                onResize(Math.round(val));
              }
            }}
            onBlur={commitCustomHeight}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.currentTarget.blur();
              } else if (e.key === "Escape") {
                setDraftHeight(String(height));
                e.currentTarget.blur();
              }
            }}
          />
        )}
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
