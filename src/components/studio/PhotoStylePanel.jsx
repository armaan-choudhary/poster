import React from "react";
import Icon from "../Icon";
import { Fold, Slider } from "./StudioControls";
import { makeLayerControls } from "./layerControls";
import {
  CORNER_PRESETS,
  applyPaletteTarget,
  clampCornerRadius,
  maxCornerRadius,
  paletteRoles,
  resolveCornerPreset,
} from "../../lib/studioPhoto.mjs";
import { extractImagePalette } from "../../lib/postExtras";

export default function PhotoStylePanel({
  active,
  patch,
  openFile,
  enterCropMode,
  cutout,
  project,
  page,
  edit,
  note,
  run,
  extractedPalette,
  setExtractedPalette,
  paletteTarget,
  setPaletteTarget,
  paletteCacheRef,
}) {
  const { choice } = makeLayerControls(active, patch);

  return (
    <>
      <div className="ps-row ps-wrap ps-photo-actions">
        <button type="button" className="ps-cta" onClick={() => openFile("replace")}>
          Replace photo
        </button>
        <button type="button" disabled={active.locked} onClick={enterCropMode}>
          <Icon name="crop" size={14} /> Crop in frame
        </button>
        <button type="button" disabled={!active.src} onClick={() => cutout(active.src)}>
          Make sticker
        </button>
      </div>
      {choice("Frame", "frame", ["None", "White", "Polaroid", "Film"])}
      {choice("Shape", "mask", [
        "None",
        "Oval",
        "Pill",
        "Arch",
        "Torn",
        "Heart",
        "Star",
        "Blob",
      ])}
      <div className="ps-row">
        <button
          type="button"
          aria-pressed={(active.fit || "cover") === "cover"}
          onClick={() => patch({ fit: "cover" })}
        >
          Fill frame
        </button>
        <button
          type="button"
          aria-pressed={active.fit === "contain"}
          onClick={() => patch({ fit: "contain" })}
        >
          Fit inside
        </button>
      </div>
      <div className="ps-row ps-wrap" role="group" aria-label="Corner presets">
        {CORNER_PRESETS.map((cp) => {
          const targetVal = resolveCornerPreset(cp.value, active.w, active.h);
          const isMatch =
            Math.round(clampCornerRadius(active.radius || 0, active.w, active.h)) === targetVal;
          return (
            <button
              key={cp.id}
              type="button"
              aria-pressed={isMatch}
              onClick={() => patch({ radius: targetVal })}
            >
              {cp.label}
            </button>
          );
        })}
      </div>
      <Slider
        label="Corners"
        value={clampCornerRadius(active.radius || 0, active.w, active.h)}
        min={0}
        max={Math.max(1, Math.round(maxCornerRadius(active.w, active.h)))}
        step={1}
        unit="px"
        change={(v) => patch({ radius: clampCornerRadius(v, active.w, active.h) }, "radius")}
      />
      {active.src && (
        <Fold title="Extract colors">
          <div className="ps-row ps-wrap">
            <button
              type="button"
              onClick={() =>
                run(async () => {
                  let cols = paletteCacheRef.current.get(active.src);
                  if (!cols) {
                    cols = await extractImagePalette(active.src, 5);
                    paletteCacheRef.current.set(active.src, cols);
                  }
                  setExtractedPalette(cols);
                  note("Pick a target and tap any swatch.");
                })
              }
            >
              Palette from photo
            </button>
            {extractedPalette.length > 0 && (
              <button
                type="button"
                className="ps-cta"
                onClick={() => {
                  const roles = paletteRoles(extractedPalette);
                  edit(
                    applyPaletteTarget(project, roles, {
                      target: "match",
                      slideIndex: page,
                    }),
                  );
                  note(`Matched slide ${page + 1} to photo palette.`);
                }}
              >
                Match this slide
              </button>
            )}
          </div>
          {extractedPalette.length > 0 && (
            <>
              <div className="ps-row" role="group" aria-label="Palette target">
                {[
                  ["paper", "Paper"],
                  ["text", "Text"],
                  ["accent", "Accent"],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={paletteTarget === id}
                    onClick={() => setPaletteTarget(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="ps-swatches" role="group" aria-label="Extracted photo palette">
                {extractedPalette.map((c) => (
                  <button
                    key={c}
                    type="button"
                    title={`Apply ${c} to ${paletteTarget}`}
                    aria-label={`Apply ${c} to ${paletteTarget}`}
                    style={{ background: c }}
                    onClick={() => {
                      edit(
                        applyPaletteTarget(project, c, {
                          target: paletteTarget,
                          slideIndex: page,
                        }),
                      );
                      note(`Applied ${c} to ${paletteTarget}.`);
                    }}
                  />
                ))}
              </div>
            </>
          )}
        </Fold>
      )}
    </>
  );
}
