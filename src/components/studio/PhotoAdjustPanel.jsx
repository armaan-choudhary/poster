import React from "react";
import Icon from "../Icon";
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
              brightness: 100,
              contrast: 100,
              saturation: 100,
              warmth: 0,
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
      {slider("Brightness", "brightness", 100, 10, 200, 1, "%")}
      {slider("Contrast", "contrast", 100, 0, 200, 1, "%")}
      {slider("Saturation", "saturation", 100, 0, 200, 1, "%")}
      {slider("Warmth", "warmth", 0, -100, 100, 1)}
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
