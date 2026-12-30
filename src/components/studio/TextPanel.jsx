import React, { useState } from "react";
import { textPresets } from "../../lib/postTemplates.mjs";
import { contrastInk, isDarkColor } from "../../lib/postProject.mjs";
import { MAX_SAVED_TEXT_PRESETS, captureTextStyle } from "../../lib/studioText.mjs";
import Icon from "../Icon";

export default function TextPanel({
  fontList,
  effectiveBg,
  activeTextLayer,
  savedStyles,
  onSaveStyle,
  onDeleteStyle,
  onApplyPreset,
  onInsertPreset,
  onInsertFont,
}) {
  const [naming, setNaming] = useState(false);
  const [styleName, setStyleName] = useState("");

  function commitSave(e) {
    e?.preventDefault();
    if (!activeTextLayer) return;
    const label = styleName.trim() || "Saved style";
    const captured = captureTextStyle(activeTextLayer, {
      includeLayout: true,
      name: label,
    });
    onSaveStyle(captured);
    setStyleName("");
    setNaming(false);
  }

  return (
    <>
      <div className="ps-row">
        <b>Built-in styles</b>
        <div className="ps-space" />
        {activeTextLayer && !naming && (
          <button
            type="button"
            disabled={savedStyles.length >= MAX_SAVED_TEXT_PRESETS}
            title={
              savedStyles.length >= MAX_SAVED_TEXT_PRESETS
                ? `Limit of ${MAX_SAVED_TEXT_PRESETS} saved styles reached`
                : "Save current text style"
            }
            onClick={() => {
              setStyleName(
                (activeTextLayer.text || "My style").replace(/\s+/g, " ").trim().slice(0, 20),
              );
              setNaming(true);
            }}
          >
            + Save style
          </button>
        )}
      </div>

      {naming && activeTextLayer && (
        <form className="ps-preset-save-row" onSubmit={commitSave}>
          <input
            type="text"
            autoFocus
            maxLength={32}
            placeholder="Style name"
            aria-label="New text style name"
            value={styleName}
            onChange={(e) => setStyleName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                setNaming(false);
              }
            }}
          />
          <button type="submit" className="ps-cta">
            Save
          </button>
          <button type="button" onClick={() => setNaming(false)}>
            Cancel
          </button>
        </form>
      )}

      <div className="ps-presets">
        {textPresets.map((preset) => (
          <div className="ps-preset-item" key={preset.name}>
            <button
              type="button"
              className="ps-type"
              title={
                activeTextLayer
                  ? `Apply ${preset.name} to selected text`
                  : `Add ${preset.name} text layer`
              }
              style={{
                fontFamily: preset.font,
                fontStyle: preset.italic ? "italic" : "normal",
                fontWeight: preset.bold ? 700 : 500,
              }}
              onClick={() => {
                const payload = {
                  ...preset,
                  color: preset.box === "dark" ? "#faf3df" : contrastInk(effectiveBg),
                };
                if (activeTextLayer) onApplyPreset(payload);
                else onInsertPreset(payload);
              }}
            >
              {preset.name}
            </button>
            <button
              type="button"
              className="ps-mini-btn ps-preset-add"
              title={`Insert new ${preset.name}`}
              aria-label={`Insert new ${preset.name} text layer`}
              onClick={() =>
                onInsertPreset({
                  ...preset,
                  color: preset.box === "dark" ? "#faf3df" : contrastInk(effectiveBg),
                })
              }
            >
              <Icon name="plus" size={14} />
            </button>
          </div>
        ))}
      </div>

      {savedStyles.length > 0 && (
        <>
          <div className="ps-row">
            <b>My styles</b>
            <div className="ps-space" />
            <small>
              {savedStyles.length}/{MAX_SAVED_TEXT_PRESETS}
            </small>
          </div>
          <div className="ps-presets">
            {savedStyles.map((preset) => (
              <div className="ps-preset-item" key={preset.id}>
                <button
                  type="button"
                  className="ps-type"
                  title={
                    activeTextLayer
                      ? `Apply ${preset.name} to selected text`
                      : `Insert ${preset.name}`
                  }
                  style={{
                    fontFamily: preset.font || "inherit",
                    fontStyle: preset.italic ? "italic" : "normal",
                    fontWeight: preset.bold ? 700 : 500,
                  }}
                  onClick={() => {
                    if (activeTextLayer) onApplyPreset(preset);
                    else onInsertPreset(preset);
                  }}
                >
                  {preset.name}
                </button>
                <button
                  type="button"
                  className="ps-mini-btn ps-preset-add"
                  title={`Insert new ${preset.name}`}
                  aria-label={`Insert new ${preset.name}`}
                  onClick={() => onInsertPreset(preset)}
                >
                  <Icon name="plus" size={14} />
                </button>
                <button
                  type="button"
                  className="ps-mini-btn is-danger"
                  title={`Delete ${preset.name}`}
                  aria-label={`Delete saved style ${preset.name}`}
                  onClick={() => onDeleteStyle(preset.id)}
                >
                  <Icon name="close" size={13} />
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      <b>Fonts</b>
      {fontList.map((font) => (
        <button
          type="button"
          className="ps-type"
          key={font}
          style={{ fontFamily: font }}
          onClick={() =>
            onInsertFont(font, {
              color: contrastInk(effectiveBg),
              shadow: isDarkColor(effectiveBg),
            })
          }
        >
          + {font}
        </button>
      ))}
    </>
  );
}
