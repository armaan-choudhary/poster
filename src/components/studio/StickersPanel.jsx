import React from "react";
import { StickerPicker } from "../Sticker";
import { ScrapIcon } from "./StudioControls";
import { scrapSizes } from "./studioHelpers";

export default function StickersPanel({
  customStickers,
  onMakeSticker,
  onUploadPng,
  onRandomStickers,
  onAddStickerImage,
  onRemoveCustom,
  onInsert,
}) {
  return (
    <>
      <div className="ps-row ps-wrap">
        <button className="ps-cta" onClick={onMakeSticker}>
          Make sticker
        </button>
        <button onClick={onUploadPng}>+ PNG</button>
        {onRandomStickers && (
          <button
            type="button"
            title="Scatter random tapes, scraps, and stickers on this slide"
            onClick={onRandomStickers}
          >
            Random tapes &amp; stickers
          </button>
        )}
      </div>
      {customStickers.length > 0 && (
        <>
          <b>My stickers</b>
          <div className="ps-scenes ps-custom-stickers">
            {customStickers.map((item, i) => (
              <div
                className="ps-custom-item"
                key={item.id || item.src.slice(0, 48) + i}
              >
                <button
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData(
                      "application/x-poster-asset",
                      JSON.stringify({ kind: "sticker", src: item.src }),
                    );
                    e.dataTransfer.effectAllowed = "copy";
                  }}
                  onClick={() => onAddStickerImage(item.src)}
                >
                  <img src={item.src} alt={"My sticker " + (i + 1)} />
                </button>
                <button
                  className="ps-custom-del"
                  aria-label="Remove custom sticker"
                  onClick={() => onRemoveCustom(item)}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </>
      )}
      <StickerPicker
        className="ps-stickers"
        onPick={(symbol) => onInsert({ type: "sticker", symbol, w: 240, h: 240 })}
      />
      <b>Scrapbook</b>
      <div className="ps-scraps">
        {Object.entries(scrapSizes).map(([scrap, [w, h]]) => {
          const col = scrap === "Tape" ? "#edd299" : "#ed7147";
          return (
            <button
              key={scrap}
              onClick={() =>
                onInsert({
                  type: "scrap",
                  scrap,
                  w,
                  h,
                  color: col,
                  angle: -8,
                })
              }
            >
              <ScrapIcon kind={scrap} color={col} />
              <span>{scrap}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
