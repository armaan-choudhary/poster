import React, { useState } from "react";
import ColorButton from "../ColorButton";
import GradientEditor from "./GradientEditor";
import { Fold, Slider, SwatchRow } from "./StudioControls";
import { makeLayerControls } from "./layerControls";
import { isGradientPaint } from "../../lib/studioAppearance.mjs";

export default function ScrapStylePanel({ active, patch }) {
  const { color, slider, choice } = makeLayerControls(active, patch);
  const [gradOpen, setGradOpen] = useState(() => isGradientPaint(active.color));

  return (
    <>
      <div className="ps-row">
        <div className="ps-choice" style={{ flex: 1 }}>
          <span>Colour</span>
          <ColorButton
            label="Scrap colour"
            value={isGradientPaint(active.color) ? "#f68449" : (active.color || "#f8ce69")}
            onChange={(c) => {
              setGradOpen(false);
              patch({ color: c });
            }}
          />
        </div>
        <button type="button" aria-pressed={gradOpen} onClick={() => setGradOpen((v) => !v)}>
          Gradient
        </button>
      </div>
      {gradOpen ? (
        <GradientEditor
          label="Scrap gradient"
          value={isGradientPaint(active.color) ? active.color : undefined}
          onChange={(css) => patch({ color: css })}
        />
      ) : (
        <SwatchRow
          label="Scrap colour"
          value={active.color}
          onChange={(c) => patch({ color: c })}
        />
      )}

      {active.scrap === "Tape" && (
        <Fold title="Tape pattern" defaultOpen>
          <div className="ps-row ps-wrap" role="group" aria-label="Washi tape pattern">
            {["stripes", "dots", "grid", "gingham", "hearts", "chevron", "waves"].map((pat) => (
              <button
                key={pat}
                type="button"
                aria-pressed={(active.pattern || "stripes") === pat}
                onClick={() => patch({ pattern: pat })}
              >
                {pat[0].toUpperCase() + pat.slice(1)}
              </button>
            ))}
          </div>
          {color("Pattern ink", "patternColor")}
          {slider("Pattern scale", "patternScale", 100, 40, 220, 5, "%")}
        </Fold>
      )}

      {(!active.scrap || active.scrap === "Paper") && (
        <div className="ps-row ps-wrap" role="group" aria-label="Paper edge style">
          {["torn", "straight", "deckle", "double"].map((edge) => (
            <button
              key={edge}
              type="button"
              aria-pressed={(active.edgeStyle || "torn") === edge}
              onClick={() => patch({ edgeStyle: edge })}
            >
              {edge[0].toUpperCase() + edge.slice(1)}
            </button>
          ))}
        </div>
      )}

      {active.scrap === "Ticket" && (
        <>
          <label className="ps-choice">
            <span>Ticket text</span>
            <input
              type="text"
              maxLength={24}
              value={active.ticketText ?? "ADMIT ONE"}
              onChange={(e) => patch({ ticketText: e.target.value }, "ticketText")}
            />
          </label>
          {choice("Font", "scrapFont", ["monospace", "Pixelify Sans", "Georgia", "Arial"])}
        </>
      )}

      {active.scrap === "Stamp" && (
        <>
          <label className="ps-choice">
            <span>Stamp text</span>
            <input
              type="text"
              maxLength={12}
              placeholder="e.g. 2026"
              value={active.stampText ?? ""}
              onChange={(e) => patch({ stampText: e.target.value }, "stampText")}
            />
          </label>
          {choice("Font", "scrapFont", ["monospace", "Pixelify Sans", "Georgia", "Arial"])}
        </>
      )}
    </>
  );
}
