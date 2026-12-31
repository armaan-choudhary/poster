import React, { useState } from "react";
import Doodle from "../Doodle";
import BorderDrawDialog from "./BorderDrawDialog";
import { paintPrimaryColor } from "../../lib/studioAppearance.mjs";

export default function DrawPanel({
  project,
  drawing,
  setDrawing,
  effectiveBg,
  onAddDrawing,
  onAddVectorDrawing,
}) {
  const [vecOpen, setVecOpen] = useState(false);

  return (
    <>
      <div className="guest ps-guest">
        <Doodle
          key={project.id}
          media={drawing}
          set={setDrawing}
          paper={paintPrimaryColor(effectiveBg, "#f6ead6")}
        />
      </div>
      <small>
        Background matches your current slide for contrast. Vector drawings stay editable and razor sharp at 2× export.
      </small>
      <div className="ps-row ps-wrap">
        <button
          className="ps-cta"
          disabled={!drawing.src}
          onClick={onAddDrawing}
        >
          Add as sticker
        </button>
        {onAddVectorDrawing && (
          <button type="button" onClick={() => setVecOpen(true)}>
            + Editable drawing
          </button>
        )}
      </div>
      {vecOpen && (
        <BorderDrawDialog
          layer={{ type: "drawing", w: 680, h: 680 }}
          title="Create editable drawing layer"
          allowScopeToggle={false}
          initialStrokes={[]}
          initialScope="full"
          onSave={({ strokes }) => {
            if (strokes?.length) onAddVectorDrawing?.(strokes);
          }}
          onClose={() => setVecOpen(false)}
        />
      )}
    </>
  );
}
