import React from "react";
import { Fold, SwatchRow } from "./StudioControls";
import { makeLayerControls } from "./layerControls";
import { computeAutoFitSize } from "../../lib/studioText.mjs";

export default function TextStylePanel({
  active,
  patch,
  fontList,
  textAreaRef,
  fitTextLayerNow,
  measureLayerText,
}) {
  const { slider, choice, color } = makeLayerControls(active, patch);

  return (
    <>
      <textarea
        ref={textAreaRef}
        aria-label="Post text"
        rows={3}
        maxLength={300}
        value={active.text}
        onChange={(e) => patch({ text: e.target.value }, "text")}
      />
      {choice("Font", "font", fontList)}
      <div className="ps-row" role="group" aria-label="Text alignment and weight">
        {["left", "center", "right"].map((al) => (
          <button
            key={al}
            aria-pressed={(active.align || "center") === al}
            onClick={() => patch({ align: al })}
          >
            {al === "left" ? "L" : al === "right" ? "R" : "C"}
          </button>
        ))}
        <button
          aria-pressed={!!active.bold}
          onClick={() => patch({ bold: !active.bold })}
        >
          B
        </button>
        <button
          aria-pressed={!!active.italic}
          onClick={() => patch({ italic: !active.italic })}
        >
          I
        </button>
        <button
          aria-pressed={!!active.uppercase}
          onClick={() => patch({ uppercase: !active.uppercase })}
        >
          AA
        </button>
      </div>
      <div className="ps-row" role="group" aria-label="Text box style">
        {[
          ["none", "Plain"],
          ["solid", "Fill"],
          ["dark", "Pill"],
          ["outline", "Edge"],
        ].map(([mode, lbl]) => (
          <button
            key={mode}
            aria-pressed={(active.box || "none") === mode}
            onClick={() => patch({ box: mode })}
          >
            {lbl}
          </button>
        ))}
      </div>
      {color("Text colour", "color")}
      <SwatchRow
        label="Text colour"
        value={active.color}
        onChange={(c) => patch({ color: c })}
      />
      <div className="ps-row ps-wrap">
        <button
          type="button"
          aria-pressed={!!active.outline}
          onClick={() => patch({ outline: active.outline ? null : "#141521" })}
        >
          Outline
        </button>
        <button
          type="button"
          aria-pressed={!!active.shadow}
          onClick={() => patch({ shadow: !active.shadow })}
        >
          Shadow
        </button>
        <button type="button" onClick={() => fitTextLayerNow(active)}>
          Fit now
        </button>
        <button
          type="button"
          aria-pressed={!!active.autoFit}
          onClick={() => {
            const next = !active.autoFit;
            if (next) {
              const fitted = computeAutoFitSize(active, measureLayerText);
              patch({ autoFit: true, ...(fitted || {}) });
            } else {
              patch({ autoFit: false });
            }
          }}
        >
          Auto-fit
        </button>
      </div>
      <Fold title="Typography details">
        {active.outline && color("Edge", "outline")}
        {active.outline && slider("Edge width", "outlineWidth", 8.5, 2, 22, 0.5, "%")}
        {slider("Line gap", "lineHeight", 1, 0.8, 1.8, 0.05)}
        {slider("Spacing", "letterSpacing", 0, -4, 18, 1, "px")}
        {slider("Curve", "curve", 0, -100, 100, 1, "%")}
      </Fold>
    </>
  );
}
