import React, { useState } from "react";
import AlignSnapControls from "./AlignSnapControls";
import { Slider } from "./StudioControls";
import { makeLayerControls } from "./layerControls";
import { BorderControls, ShadowControls } from "./BorderControls";
import BorderDrawDialog from "./BorderDrawDialog";
import { ALL_BLEND_MODES, BLEND_MODE_LABELS } from "../../lib/studioAppearance.mjs";
import { clamp, pageOf } from "../../lib/postProject.mjs";
import {
  alignLayers,
  distributeLayersAdvanced,
} from "../../lib/studioAlign.mjs";

export default function ArrangePanel({
  active,
  activeIdx,
  layers,
  count,
  height,
  page,
  independent,
  project,
  multiIds,
  safeZone,
  setSafeZone,
  alignRef,
  setAlignRef,
  snapSettings,
  updateSnapSettings,
  edit,
  patch,
  reorder,
  sendTo,
  navigate,
  select,
  setSnapGuide,
  flashHud,
}) {
  const { slider } = makeLayerControls(active, patch);
  const [drawOpen, setDrawOpen] = useState(false);

  return (
    <>
      <AlignSnapControls
        selectionCount={multiIds.length > 1 ? multiIds.length : 1}
        safeZone={safeZone}
        alignRef={alignRef}
        snapSettings={snapSettings}
        onSetSafeZone={setSafeZone}
        onSetAlignRef={setAlignRef}
        onUpdateSnap={updateSnapSettings}
        onAlign={(mode) => {
          const ids = multiIds.length > 1 ? multiIds : [active.id];
          const reference = multiIds.length > 1 ? alignRef : "slide";
          edit({
            layers: alignLayers(layers, ids, mode, {
              height,
              count,
              safeZone,
              reference,
              keyId: active.id,
            }),
          });
        }}
        onDistribute={(axis, mode) => {
          edit({
            layers: distributeLayersAdvanced(layers, multiIds, axis, mode),
          });
        }}
      />
      <div className="ps-row">
        <button disabled={activeIdx <= 0} onClick={() => sendTo("back")}>
          Back
        </button>
        <button disabled={activeIdx <= 0} onClick={() => reorder(-1)}>
          Lower
        </button>
        <button
          disabled={activeIdx >= layers.length - 1}
          onClick={() => reorder(1)}
        >
          Raise
        </button>
        <button
          disabled={activeIdx >= layers.length - 1}
          onClick={() => sendTo("front")}
        >
          Front
        </button>
      </div>
      <Slider
        label="Size"
        min={35}
        max={Math.max(2400, active.w)}
        unit="px"
        value={active.w}
        change={(w) => patch({ w, h: (w * active.h) / active.w }, "size")}
      />
      {slider("Rotate", "angle", 0, -180, 180, 1, "°")}
      <div className="ps-row" role="group" aria-label="Quick rotations">
        {[-90, -45, 0, 45, 90, 180].map((deg) => (
          <button
            key={deg}
            aria-pressed={Math.round(active.angle || 0) === deg}
            onClick={() => {
              patch({ angle: deg });
              setSnapGuide({ x: false, y: false, angle: deg });
              flashHud(`${deg}°`);
            }}
          >
            {deg}°
          </button>
        ))}
      </div>
      {slider("Opacity", "opacity", 100, 0, 100, 1, "%")}
      <label className="ps-choice">
        <span>Blend</span>
        <select
          aria-label="Blend mode"
          value={active.blend || "source-over"}
          onChange={(e) => patch({ blend: e.target.value })}
        >
          {ALL_BLEND_MODES.map((m) => (
            <option key={m} value={m}>
              {BLEND_MODE_LABELS[m] || m}
            </option>
          ))}
        </select>
      </label>
      <div className="ps-row">
        <button
          aria-pressed={!!active.flip}
          disabled={active.type === "text"}
          onClick={() => patch({ flip: !active.flip })}
        >
          Flip H
        </button>
        <button
          aria-pressed={!!active.flipY}
          disabled={active.type === "text"}
          onClick={() => patch({ flipY: !active.flipY })}
        >
          Flip V
        </button>
        <button
          aria-pressed={!!(active.shadowEnabled ?? active.shadow)}
          onClick={() =>
            patch({
              shadow: !(active.shadowEnabled ?? active.shadow),
              shadowEnabled: !(active.shadowEnabled ?? active.shadow),
            })
          }
        >
          Shadow
        </button>
      </div>
      <ShadowControls active={active} patch={patch} />
      <BorderControls
        active={active}
        patch={patch}
        onOpenDraw={() => setDrawOpen(true)}
      />
      {drawOpen && (
        <BorderDrawDialog
          layer={active}
          title={active.type === "photo" ? "Draw on photo border" : "Draw on layer border"}
          onSave={(frameDraw) => patch({ frameDraw })}
          onClose={() => setDrawOpen(false)}
        />
      )}
      {count > 1 && (
        <button
          onClick={() => {
            const curPage = active.page ?? pageOf(active.x, count);
            const dest = (curPage + 1) % count;
            const relX = active.x - curPage * 1080;
            const hasThreads = (project.threads || []).some(
              (t) => t.a === active.id || t.b === active.id,
            );
            if (
              independent &&
              hasThreads &&
              !window.confirm("Moving this layer to another slide will remove its threads. Continue?")
            )
              return;
            patch({
              x: dest * 1080 + clamp(relX, 1, 1079),
              page: independent ? dest : undefined,
            });
            navigate(dest);
            select(active.id);
          }}
        >
          Move to slide {(((active.page ?? pageOf(active.x, count)) + 1) % count) + 1} →
        </button>
      )}
    </>
  );
}
