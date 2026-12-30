import React from "react";
import Doodle from "../Doodle";

export default function DrawPanel({
  project,
  drawing,
  setDrawing,
  effectiveBg,
  onAddDrawing,
}) {
  return (
    <>
      <div className="guest ps-guest">
        <Doodle
          key={project.id}
          media={drawing}
          set={setDrawing}
          paper={/^#/.test(effectiveBg) ? effectiveBg : "#f6ead6"}
        />
      </div>
      <small>
        Background matches your current slide for contrast. Exported stickers stay transparent.
      </small>
      <button
        className="ps-cta"
        disabled={!drawing.src}
        onClick={onAddDrawing}
      >
        Add drawing as sticker
      </button>
    </>
  );
}
