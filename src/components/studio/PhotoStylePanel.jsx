import React, { useState } from "react";
import Icon from "../Icon";
import ColorButton from "../ColorButton";
import BorderDrawDialog from "./BorderDrawDialog";
import CustomMaskDialog from "./CustomMaskDialog";
import { Fold, Slider } from "./StudioControls";
import { makeLayerControls } from "./layerControls";
import { BORDER_STYLES, normalizeCornerRadii } from "../../lib/studioAppearance.mjs";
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
  const [drawOpen, setDrawOpen] = useState(false);
  const [maskOpen, setMaskOpen] = useState(false);
  const hasFrame = active.frame && active.frame !== "None";
  const maxR = Math.max(1, Math.round(maxCornerRadius(active.w, active.h)));
  const radii = normalizeCornerRadii(active.radii || active.radius || 0, active.w, active.h);
  const defaultFrameWidth = active.frame === "Film" ? 8 : 4.5;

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
      {hasFrame && (
        <Fold title="Frame border & drawing" defaultOpen>
          <div className="ps-choice">
            <span>Frame colour</span>
            <ColorButton
              label="Frame border colour"
              value={active.frameColor || (active.frame === "Film" ? "#181716" : "#fffdf6")}
              onChange={(frameColor) => patch({ frameColor })}
            />
          </div>
          {active.frame === "Film" && (
            <div className="ps-choice">
              <span>Film accent</span>
              <ColorButton
                label="Film hole accent colour"
                value={active.frameAccent || "#f3e8cd"}
                onChange={(frameAccent) => patch({ frameAccent })}
              />
            </div>
          )}
          <Slider
            label="Thickness"
            min={0.5}
            max={25}
            step={0.5}
            unit="%"
            value={active.frameWidth ?? defaultFrameWidth}
            change={(frameWidth) => patch({ frameWidth }, "frameWidth")}
          />
          <div className="ps-row ps-wrap" role="group" aria-label="Frame border style">
            {BORDER_STYLES.map((st) => (
              <button
                key={st}
                type="button"
                aria-pressed={(active.frameStyle || "solid") === st}
                onClick={() => patch({ frameStyle: st })}
              >
                {st[0].toUpperCase() + st.slice(1)}
              </button>
            ))}
          </div>
          <div className="ps-row ps-wrap">
            <button type="button" className="ps-cta" onClick={() => setDrawOpen(true)}>
              {active.frameDraw?.strokes?.length
                ? `Edit border drawing (${active.frameDraw.strokes.length})`
                : "Draw border"}
            </button>
            {active.frameDraw?.strokes?.length > 0 && (
              <button
                type="button"
                className="is-danger"
                onClick={() => patch({ frameDraw: null })}
              >
                Clear drawing
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                patch({
                  frameColor: null,
                  frameWidth: null,
                  frameStyle: "solid",
                  frameAccent: null,
                })
              }
            >
              Reset frame
            </button>
          </div>
        </Fold>
      )}
      {!hasFrame && (
        <button type="button" onClick={() => setDrawOpen(true)}>
          {active.frameDraw?.strokes?.length
            ? `Edit border drawing (${active.frameDraw.strokes.length})`
            : "Draw on photo"}
        </button>
      )}

      {choice("Shape", "mask", [
        "None",
        "Oval",
        "Pill",
        "Arch",
        "ArchTall",
        "Torn",
        "Heart",
        "Star",
        "Blob",
        "Diamond",
        "Hex",
        "Custom",
      ])}
      <button type="button" onClick={() => setMaskOpen(true)}>
        {active.customMask?.points?.length
          ? `Edit custom mask (${active.customMask.points.length} pts)`
          : "Custom polygon mask"}
      </button>

      <div className="ps-row ps-wrap" role="group" aria-label="Photo fit mode">
        {[
          ["cover", "Fill"],
          ["contain", "Fit"],
          ["stretch", "Stretch"],
          ["tile", "Tile"],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={(active.fit || "cover") === id}
            onClick={() => patch({ fit: id })}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="ps-row ps-wrap" role="group" aria-label="Corner presets">
        {CORNER_PRESETS.map((cp) => {
          const targetVal = resolveCornerPreset(cp.value, active.w, active.h);
          const isMatch =
            !active.radii &&
            Math.round(clampCornerRadius(active.radius || 0, active.w, active.h)) === targetVal;
          return (
            <button
              key={cp.id}
              type="button"
              aria-pressed={isMatch}
              onClick={() => patch({ radius: targetVal, radii: null })}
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
        max={maxR}
        step={1}
        unit="px"
        change={(v) => patch({ radius: clampCornerRadius(v, active.w, active.h), radii: null }, "radius")}
      />
      <Fold title="Per-corner radius">
        {[
          ["tl", "Top left"],
          ["tr", "Top right"],
          ["br", "Bottom right"],
          ["bl", "Bottom left"],
        ].map(([key, label]) => (
          <Slider
            key={key}
            label={label}
            min={0}
            max={maxR}
            unit="px"
            value={radii[key]}
            change={(v) =>
              patch({ radii: { ...radii, [key]: clampCornerRadius(v, active.w, active.h) } }, "radii")
            }
          />
        ))}
      </Fold>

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
              <div className="ps-row ps-wrap" role="group" aria-label="Palette target">
                {[
                  ["paper", "Paper"],
                  ["text", "Text"],
                  ["accent", "Accent"],
                  ["frame", "Frame"],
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
                      if (paletteTarget === "frame") {
                        patch({ frameColor: c, frame: hasFrame ? active.frame : "White" });
                        note(`Applied ${c} to frame.`);
                      } else {
                        edit(
                          applyPaletteTarget(project, c, {
                            target: paletteTarget,
                            slideIndex: page,
                          }),
                        );
                        note(`Applied ${c} to ${paletteTarget}.`);
                      }
                    }}
                  />
                ))}
              </div>
            </>
          )}
        </Fold>
      )}
      {drawOpen && (
        <BorderDrawDialog
          layer={active}
          title="Draw on photo border"
          onSave={(frameDraw) => patch({ frameDraw })}
          onClose={() => setDrawOpen(false)}
        />
      )}
      {maskOpen && (
        <CustomMaskDialog
          layer={active}
          onSave={(customMask) => patch({ mask: "Custom", customMask })}
          onClose={() => setMaskOpen(false)}
        />
      )}
    </>
  );
}
