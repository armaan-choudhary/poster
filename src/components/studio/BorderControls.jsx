import React from "react";
import ColorButton from "../ColorButton";
import { Fold, Slider } from "./StudioControls";
import {
  BORDER_STYLES,
  DEFAULT_SHADOW,
  normalizeBorder,
  resolveShadow,
} from "../../lib/studioAppearance.mjs";

export function ShadowControls({ active, patch }) {
  const sh = resolveShadow(active);
  return (
    <Fold title="Shadow" badge={sh.enabled ? "On" : ""}>
      <div className="ps-row">
        <button
          type="button"
          aria-pressed={sh.enabled}
          onClick={() =>
            patch({
              shadow: !sh.enabled,
              shadowEnabled: !sh.enabled,
            })
          }
        >
          {sh.enabled ? "Shadow enabled" : "Enable shadow"}
        </button>
        {sh.enabled && (
          <button
            type="button"
            onClick={() =>
              patch({
                shadowColor: DEFAULT_SHADOW.color,
                shadowBlur: DEFAULT_SHADOW.blur,
                shadowX: DEFAULT_SHADOW.x,
                shadowY: DEFAULT_SHADOW.y,
              })
            }
          >
            Reset
          </button>
        )}
      </div>
      {sh.enabled && (
        <>
          <div className="ps-choice">
            <span>Colour</span>
            <ColorButton
              label="Shadow colour"
              value={sh.color}
              onChange={(shadowColor) => patch({ shadowColor })}
            />
          </div>
          <Slider
            label="Blur"
            min={0}
            max={80}
            unit="px"
            value={sh.blur}
            change={(shadowBlur) => patch({ shadowBlur }, "shadowBlur")}
          />
          <Slider
            label="Offset X"
            min={-60}
            max={60}
            unit="px"
            value={sh.x}
            change={(shadowX) => patch({ shadowX }, "shadowX")}
          />
          <Slider
            label="Offset Y"
            min={-60}
            max={60}
            unit="px"
            value={sh.y}
            change={(shadowY) => patch({ shadowY }, "shadowY")}
          />
        </>
      )}
    </Fold>
  );
}

export function BorderControls({ active, patch, onOpenDraw }) {
  const b = normalizeBorder(active?.border);
  const update = (delta) => patch({ border: { ...b, ...delta } });

  return (
    <Fold title="Border & freehand" badge={b.enabled ? b.style : ""}>
      <div className="ps-row ps-wrap">
        <button
          type="button"
          aria-pressed={b.enabled}
          onClick={() => update({ enabled: !b.enabled })}
        >
          {b.enabled ? "Border on" : "Add border"}
        </button>
        {onOpenDraw && (
          <button type="button" onClick={onOpenDraw}>
            {active?.frameDraw?.strokes?.length
              ? `Edit drawing (${active.frameDraw.strokes.length})`
              : "Draw on border"}
          </button>
        )}
      </div>
      {b.enabled && (
        <>
          <div className="ps-choice">
            <span>Colour</span>
            <ColorButton
              label="Border colour"
              value={b.color}
              onChange={(color) => update({ color })}
            />
          </div>
          <Slider
            label="Thickness"
            min={1}
            max={40}
            unit="px"
            value={b.width}
            change={(width) => update({ width })}
          />
          <Slider
            label="Inset"
            min={-20}
            max={60}
            unit="px"
            value={b.inset}
            change={(inset) => update({ inset })}
          />
          <div className="ps-row ps-wrap" role="group" aria-label="Border style">
            {BORDER_STYLES.map((style) => (
              <button
                key={style}
                type="button"
                aria-pressed={b.style === style}
                onClick={() => update({ style })}
              >
                {style[0].toUpperCase() + style.slice(1)}
              </button>
            ))}
          </div>
        </>
      )}
    </Fold>
  );
}
