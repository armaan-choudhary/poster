import React from "react";
import { SwatchRow } from "./StudioControls";
import { makeLayerControls } from "./layerControls";

export default function ScrapStylePanel({ active, patch }) {
  const { color } = makeLayerControls(active, patch);

  return (
    <>
      {color("Colour", "color")}
      <SwatchRow
        label="Scrap colour"
        value={active.color}
        onChange={(c) => patch({ color: c })}
      />
      {active.scrap === "Tape" && (
        <div className="ps-row ps-wrap" role="group" aria-label="Washi tape pattern">
          {["stripes", "dots", "grid", "gingham", "hearts"].map((pat) => (
            <button
              key={pat}
              aria-pressed={(active.pattern || "stripes") === pat}
              onClick={() => patch({ pattern: pat })}
            >
              {pat[0].toUpperCase() + pat.slice(1)}
            </button>
          ))}
        </div>
      )}
      {active.scrap === "Ticket" && (
        <label className="ps-choice">
          <span>Ticket text</span>
          <input
            type="text"
            maxLength={24}
            value={active.ticketText ?? "ADMIT ONE"}
            onChange={(e) => patch({ ticketText: e.target.value }, "ticketText")}
          />
        </label>
      )}
      {active.scrap === "Stamp" && (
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
      )}
    </>
  );
}
