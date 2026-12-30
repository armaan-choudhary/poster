import React, { useEffect, useRef } from "react";
import {
  finishes,
  materials,
  paintTexture,
  sheetURL,
} from "../lib/postTexture.mjs";
import { loadImage } from "../lib/art";

function Sample({ bg, texture }) {
  const ref = useRef();
  useEffect(() => {
    let alive = true;
    function draw(sheet) {
      if (!alive) return;
      const g = ref.current.getContext("2d");
      g.fillStyle = bg;
      g.fillRect(0, 0, 160, 80);
      paintTexture(
        g,
        { texture, bg, height: 540, strength: 85 },
        0,
        160,
        sheet,
      );
    }
    if (materials.includes(texture))
      loadImage(sheetURL)
        .then(draw)
        .catch(() => {});
    else draw();
    return () => {
      alive = false;
    };
  }, [bg, texture]);
  return <canvas width="160" height="80" ref={ref} />;
}

export default function PaperPicker({
  bg,
  texture = "Plain",
  strength = 55,
  change,
}) {
  return (
    <>
      <div className="ps-finishes" role="group" aria-label="Paper texture">
        {finishes.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={texture === name}
            onClick={() => change({ texture: name })}
          >
            <Sample bg={bg} texture={name} />
            {name}
          </button>
        ))}
      </div>
      {texture && texture !== "Plain" && (
        <label className="paper-strength">
          Strength
          <input
            type="range"
            min="0"
            max="100"
            value={strength}
            onChange={(e) => change({ strength: +e.target.value })}
          />
          <output>{strength}%</output>
        </label>
      )}
    </>
  );
}
