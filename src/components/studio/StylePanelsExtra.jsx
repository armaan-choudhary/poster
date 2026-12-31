import React from "react";
import ColorButton from "../ColorButton";
import { Fold, Slider, SwatchRow } from "./StudioControls";
import { stickers } from "../../lib/stickerNames.mjs";

export function StickerStylePanel({ active, patch, onOpenDraw }) {
  return (
    <>
      <div className="ps-choice">
        <span>Tint colour</span>
        <ColorButton
          label="Sticker tint colour"
          value={active.tint || "#f68449"}
          onChange={(tint) => patch({ tint, tintOpacity: active.tintOpacity ?? 50 })}
        />
      </div>
      <Slider
        label="Tint strength"
        min={0}
        max={100}
        unit="%"
        value={active.tintOpacity ?? 0}
        change={(tintOpacity) => patch({ tintOpacity }, "tintOpacity")}
      />
      <div className="ps-choice">
        <span>Outline</span>
        <ColorButton
          label="Sticker outline colour"
          value={active.outlineColor || "#ffffff"}
          onChange={(outlineColor) =>
            patch({ outlineColor, outlineWidth: active.outlineWidth ?? 8 })
          }
        />
      </div>
      <Slider
        label="Outline width"
        min={0}
        max={30}
        unit="px"
        value={active.outlineWidth ?? 0}
        change={(outlineWidth) => patch({ outlineWidth }, "outlineWidth")}
      />
      {active.symbol && (
        <Fold title="Swap symbol">
          <div className="ps-row ps-wrap" role="group" aria-label="Sticker symbol">
            {stickers.map((sym) => (
              <button
                key={sym}
                type="button"
                aria-pressed={active.symbol === sym}
                onClick={() => patch({ symbol: sym })}
              >
                {sym}
              </button>
            ))}
          </div>
        </Fold>
      )}
      {onOpenDraw && (
        <button type="button" onClick={onOpenDraw}>
          {active.frameDraw?.strokes?.length
            ? `Edit border drawing (${active.frameDraw.strokes.length})`
            : "Draw on border"}
        </button>
      )}
    </>
  );
}

export function CassetteStylePanel({ active, patch }) {
  return (
    <>
      <label className="ps-choice">
        <span>Title</span>
        <input
          type="text"
          maxLength={38}
          value={active.title ?? "Voice memo"}
          onChange={(e) => patch({ title: e.target.value }, "title")}
        />
      </label>
      <label className="ps-choice">
        <span>Author</span>
        <input
          type="text"
          maxLength={24}
          value={active.author ?? "Anonymous"}
          onChange={(e) => patch({ author: e.target.value }, "author")}
        />
      </label>
      <Slider
        label="Duration"
        min={0}
        max={600}
        unit="s"
        value={active.seconds ?? 0}
        change={(seconds) => patch({ seconds }, "seconds")}
      />
      <div className="ps-choice">
        <span>Accent</span>
        <ColorButton
          label="Cassette accent colour"
          value={active.accent || "#f68449"}
          onChange={(accent) => patch({ accent })}
        />
      </div>
      <div className="ps-choice">
        <span>Body</span>
        <ColorButton
          label="Cassette body colour"
          value={active.bodyColor || "#191c2e"}
          onChange={(bodyColor) => patch({ bodyColor })}
        />
      </div>
      <div className="ps-choice">
        <span>Label</span>
        <ColorButton
          label="Cassette label colour"
          value={active.labelColor || "#faf3df"}
          onChange={(labelColor) => patch({ labelColor })}
        />
      </div>
      <div className="ps-choice">
        <span>Ink</span>
        <ColorButton
          label="Cassette ink colour"
          value={active.inkColor || "#1c1824"}
          onChange={(inkColor) => patch({ inkColor })}
        />
      </div>
    </>
  );
}

export function QrStylePanel({ active, patch }) {
  return (
    <>
      <label className="ps-choice">
        <span>URL</span>
        <input
          type="text"
          maxLength={200}
          value={active.url ?? ""}
          onChange={(e) => patch({ url: e.target.value }, "url")}
        />
      </label>
      <div className="ps-choice">
        <span>Modules</span>
        <ColorButton
          label="QR foreground colour"
          value={active.fg || "#101421"}
          onChange={(fg) => patch({ fg })}
        />
      </div>
      <SwatchRow
        label="QR foreground"
        value={active.fg || "#101421"}
        onChange={(fg) => patch({ fg })}
      />
      <div className="ps-choice">
        <span>Background</span>
        <ColorButton
          label="QR background colour"
          value={active.bg || "#ffe9cb"}
          onChange={(bg) => patch({ bg })}
        />
      </div>
      <Slider
        label="Quiet zone"
        min={0}
        max={6}
        unit=""
        value={active.margin ?? 1}
        change={(margin) => patch({ margin }, "margin")}
      />
      <Slider
        label="Corners"
        min={0}
        max={80}
        unit="px"
        value={active.radius ?? 24}
        change={(radius) => patch({ radius }, "radius")}
      />
      <div className="ps-row" role="group" aria-label="Error correction">
        {["L", "M", "Q", "H"].map((lvl) => (
          <button
            key={lvl}
            type="button"
            aria-pressed={(active.ecLevel || "M") === lvl}
            onClick={() => patch({ ecLevel: lvl })}
          >
            EC {lvl}
          </button>
        ))}
      </div>
    </>
  );
}
