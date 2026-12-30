import React from "react";
import ColorButton from "../ColorButton";
import { Choice, Slider } from "./StudioControls";

export function makeLayerControls(active, patch) {
  function slider(label, key, def, min, max, step = 1, unit = "") {
    return (
      <Slider
        label={label}
        value={active[key] ?? def}
        min={min}
        max={max}
        step={step}
        unit={unit}
        change={(val) => patch({ [key]: val }, key)}
      />
    );
  }

  function choice(label, key, values) {
    return (
      <Choice
        label={label}
        value={active[key] ?? values[0]}
        values={values}
        change={(val) => patch({ [key]: val })}
      />
    );
  }

  function color(label, key) {
    return (
      <div className="ps-choice">
        <span>{label}</span>
        <ColorButton
          label={label}
          value={active[key] || "#ffffff"}
          onChange={(value) => patch({ [key]: value })}
        />
      </div>
    );
  }

  return { slider, choice, color };
}
