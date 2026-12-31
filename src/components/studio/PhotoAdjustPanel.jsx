import React from "react";
import Icon from "../Icon";
import ColorButton from "../ColorButton";
import { Fold, Slider } from "./StudioControls";
import { makeLayerControls } from "./layerControls";
import { photoFilters } from "../../lib/postRender";
import { CROP_ROTATE_MAX, CROP_ROTATE_MIN, CROP_ZOOM_MAX } from "../../lib/studioPhoto.mjs";

export default function PhotoAdjustPanel({
  active,
  patch,
  project,
  layers,
  set,
  enterCropMode,
}) {
  const { slider } = makeLayerControls(active, patch);

  return (
    <>
      <div className="ps-row">
        <button
          className="ps-compare-btn"
          aria-pressed={!!active.compareOriginal}
          onClick={() =>
            set({
              ...project,
              layers: layers.map((o) =>
                o === active ? { ...o, compareOriginal: !o.compareOriginal } : o,
              ),
            })
          }
        >
          {active.compareOriginal ? "Show edited" : "Compare original"}
        </button>
        <button
          onClick={() =>
            patch({
              filter: "Original",
              filterIntensity: 100,
              brightness: 100,
              contrast: 100,
              saturation: 100,
              warmth: 0,
              hue: 0,
              blur: 0,
              sharpen: 0,
              tint: null,
              tintStrength: 0,
              duotoneA: null,
              duotoneB: null,
              duotoneStrength: 0,
              fade: 0,
              vignette: 0,
              grain: 0,
              compareOriginal: false,
            })
          }
        >
          Reset
        </button>
      </div>
      <div className="ps-filter-chips" role="group" aria-label="Photo filter">
        {Object.keys(photoFilters).map((name) => (
          <button
            key={name}
            aria-pressed={(active.filter || "Original") === name}
            onClick={() => patch({ filter: name })}
          >
            {name}
          </button>
        ))}
      </div>
      {active.filter && active.filter !== "Original" &&
        slider("Filter mix", "filterIntensity", 100, 0, 100, 1, "%")}
      {slider("Brightness", "brightness", 100, 10, 200, 1, "%")}
      {slider("Contrast", "contrast", 100, 0, 200, 1, "%")}
      {slider("Saturation", "saturation", 100, 0, 200, 1, "%")}
      {slider("Warmth", "warmth", 0, -100, 100, 1)}
      {slider("Hue", "hue", 0, -180, 180, 1, "°")}
      <Fold title="Tint, duotone & detail">
        <div className="ps-choice">
          <span>Tint</span>
          <ColorButton
            label="Photo tint colour"
            value={active.tint || "#f68449"}
            onChange={(tint) => patch({ tint, tintStrength: active.tintStrength ?? 35 })}
          />
        </div>
        {slider("Tint mix", "tintStrength", 0, 0, 100, 1, "%")}
        <div className="ps-row">
          <div className="ps-choice" style={{ flex: 1 }}>
            <span>Shadows</span>
            <ColorButton
              label="Duotone shadow colour"
              value={active.duotoneA || "#272049"}
              onChange={(duotoneA) =>
                patch({
                  duotoneA,
                  duotoneB: active.duotoneB || "#ffcb55",
                  duotoneStrength: active.duotoneStrength || 55,
                })
              }
            />
          </div>
          <div className="ps-choice" style={{ flex: 1 }}>
            <span>Highlights</span>
            <ColorButton
              label="Duotone highlight colour"
              value={active.duotoneB || "#ffcb55"}
              onChange={(duotoneB) =>
                patch({
                  duotoneB,
                  duotoneA: active.duotoneA || "#272049",
                  duotoneStrength: active.duotoneStrength || 55,
                })
              }
            />
          </div>
        </div>
        {slider("Duotone", "duotoneStrength", 0, 0, 100, 1, "%")}
        {slider("Blur", "blur", 0, 0, 24, 0.5, "px")}
        {slider("Sharpen", "sharpen", 0, 0, 100, 1, "%")}
      </Fold>
      <Fold title="Film look (fade, vignette, grain)">
        {slider("Fade", "fade", 0, 0, 100, 1, "%")}
        {slider("Vignette", "vignette", 0, 0, 100, 1, "%")}
        {slider("Grain", "grain", 0, 0, 100, 1, "%")}
      </Fold>
      <Fold title="Crop & zoom">
        <div className="ps-row">
          <button
            type="button"
            className="ps-cta"
            disabled={active.locked}
            onClick={enterCropMode}
          >
            <Icon name="crop" size={14} /> Crop in frame
          </button>
          <button
            type="button"
            onClick={() =>
              patch({
                zoom: 1,
                panX: 0,
                panY: 0,
                cropRotate: 0,
                fit: "cover",
              })
            }
          >
            Reset crop
          </button>
        </div>
        {slider("Width", "w", 800, 50, Math.max(2400, active.w), 1, "px")}
        {slider("Height", "h", 800, 50, Math.max(2400, active.h), 1, "px")}
        <Slider
          label="Zoom"
          min={100}
          max={CROP_ZOOM_MAX * 100}
          unit="%"
          value={(active.zoom ?? 1) * 100}
          change={(v) => patch({ zoom: v / 100 }, "zoom")}
        />
        <Slider
          label="Rotation"
          min={CROP_ROTATE_MIN}
          max={CROP_ROTATE_MAX}
          unit="°"
          value={active.cropRotate ?? 0}
          change={(v) => patch({ cropRotate: v }, "cropRotate")}
        />
        {slider("Pan X", "panX", 0, -100, 100, 1, "%")}
        {slider("Pan Y", "panY", 0, -100, 100, 1, "%")}
      </Fold>
    </>
  );
}
