import React, { useState } from "react";
import ColorButton from "../ColorButton";
import GradientEditor from "./GradientEditor";
import { Fold, Slider, SwatchRow } from "./StudioControls";
import { makeLayerControls } from "./layerControls";
import {
  addTextRun,
  clearTextRunsInRange,
  computeAutoFitSize,
} from "../../lib/studioText.mjs";
import { BORDER_STYLES, isGradientPaint, normalizeBorder } from "../../lib/studioAppearance.mjs";
import { registerCustomFont } from "../../lib/postRender";

export default function TextStylePanel({
  active,
  patch,
  fontList,
  textAreaRef,
  fitTextLayerNow,
  measureLayerText,
  project,
  edit,
  note,
}) {
  const { slider, choice, color } = makeLayerControls(active, patch);
  const [gradOpen, setGradOpen] = useState(() => isGradientPaint(active.color));
  const [fontName, setFontName] = useState("");
  const [fontUrl, setFontUrl] = useState("");
  const [runColor, setRunColor] = useState("#f68449");

  function applyRunStyle(style) {
    const el = textAreaRef?.current;
    const textLen = (active.text || "").length;
    const start = el && el.selectionStart !== el.selectionEnd ? el.selectionStart : 0;
    const end = el && el.selectionStart !== el.selectionEnd ? el.selectionEnd : textLen;
    if (end <= start) return;
    const nextRuns = addTextRun(active.runs, start, end, style, textLen);
    patch({ runs: nextRuns });
    note?.(`Styled characters ${start + 1}–${end}.`);
  }

  const allFonts = [
    ...fontList,
    ...(project?.customFonts || []).map((f) => f.name).filter((n) => !fontList.includes(n)),
  ];
  const boxBorder = normalizeBorder(active.boxBorder);

  async function addCustomFont() {
    const cleanName = fontName.trim();
    const cleanUrl = fontUrl.trim();
    if (!cleanName || !cleanUrl) return;
    const ok = await registerCustomFont(cleanName, cleanUrl);
    if (!ok) {
      note?.("Could not load that font URL. Check CORS and format (.woff2/.ttf).");
      return;
    }
    const existing = Array.isArray(project?.customFonts) ? project.customFonts : [];
    const nextFonts = [...existing.filter((f) => f.name !== cleanName), { name: cleanName, url: cleanUrl }];
    edit?.({ customFonts: nextFonts });
    patch({ font: cleanName });
    setFontName("");
    setFontUrl("");
    note?.(`Loaded font "${cleanName}".`);
  }

  return (
    <>
      <textarea
        ref={textAreaRef}
        aria-label="Post text"
        rows={3}
        maxLength={300}
        value={active.text}
        onChange={(e) => patch({ text: e.target.value }, "text")}
      />
      {choice("Font", "font", allFonts)}
      <div className="ps-row ps-wrap" role="group" aria-label="Text alignment and weight">
        {["left", "center", "right"].map((al) => (
          <button
            key={al}
            aria-pressed={(active.align || "center") === al}
            onClick={() => patch({ align: al })}
          >
            {al === "left" ? "L" : al === "right" ? "R" : "C"}
          </button>
        ))}
        <button aria-pressed={!!active.bold} onClick={() => patch({ bold: !active.bold })}>
          B
        </button>
        <button aria-pressed={!!active.italic} onClick={() => patch({ italic: !active.italic })}>
          I
        </button>
        <button aria-pressed={!!active.uppercase} onClick={() => patch({ uppercase: !active.uppercase })}>
          AA
        </button>
        <button aria-pressed={!!active.underline} onClick={() => patch({ underline: !active.underline })}>
          U
        </button>
        <button
          aria-pressed={!!active.strikethrough}
          onClick={() => patch({ strikethrough: !active.strikethrough })}
        >
          S
        </button>
      </div>

      <div className="ps-row" role="group" aria-label="Text box style">
        {[
          ["none", "Plain"],
          ["solid", "Fill"],
          ["dark", "Pill"],
          ["outline", "Edge"],
        ].map(([mode, lbl]) => (
          <button
            key={mode}
            aria-pressed={(active.box || "none") === mode}
            onClick={() => patch({ box: mode })}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="ps-row">
        <div className="ps-choice" style={{ flex: 1 }}>
          <span>Text fill</span>
          <ColorButton
            label="Text colour"
            value={isGradientPaint(active.color) ? "#f68449" : (active.color || "#1c1824")}
            onChange={(c) => {
              setGradOpen(false);
              patch({ color: c });
            }}
          />
        </div>
        <button
          type="button"
          aria-pressed={gradOpen}
          onClick={() => setGradOpen((v) => !v)}
        >
          Gradient
        </button>
      </div>
      {gradOpen ? (
        <GradientEditor
          label="Text fill gradient"
          value={isGradientPaint(active.color) ? active.color : undefined}
          onChange={(css) => patch({ color: css })}
        />
      ) : (
        <SwatchRow
          label="Text colour"
          value={active.color}
          onChange={(c) => patch({ color: c })}
        />
      )}

      <div className="ps-row ps-wrap">
        <button
          type="button"
          aria-pressed={!!active.outline}
          onClick={() => patch({ outline: active.outline ? null : "#141521" })}
        >
          Outline
        </button>
        <button
          type="button"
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
        <button type="button" onClick={() => fitTextLayerNow(active)}>
          Fit now
        </button>
        <button
          type="button"
          aria-pressed={!!active.autoFit}
          onClick={() => {
            const next = !active.autoFit;
            if (next) {
              const fitted = computeAutoFitSize(active, measureLayerText);
              patch({ autoFit: true, ...(fitted || {}) });
            } else {
              patch({ autoFit: false });
            }
          }}
        >
          Auto-fit
        </button>
      </div>

      <Fold title="Selection styling (rich text)" badge={active.runs?.length || ""}>
        <small>Highlight text in the box above (or apply to all characters).</small>
        <div className="ps-row ps-wrap" role="group" aria-label="Selection formatting">
          <button type="button" onClick={() => applyRunStyle({ bold: true })}>B</button>
          <button type="button" onClick={() => applyRunStyle({ italic: true })}>I</button>
          <button type="button" onClick={() => applyRunStyle({ underline: true })}>U</button>
          <button type="button" onClick={() => applyRunStyle({ strikethrough: true })}>S</button>
          <ColorButton
            label="Selection colour"
            value={runColor}
            onChange={(c) => {
              setRunColor(c);
              applyRunStyle({ color: c });
            }}
          />
          <button
            type="button"
            disabled={!active.runs?.length}
            onClick={() => {
              const el = textAreaRef?.current;
              const start = el && el.selectionStart !== el.selectionEnd ? el.selectionStart : null;
              const end = el && el.selectionStart !== el.selectionEnd ? el.selectionEnd : null;
              patch({ runs: clearTextRunsInRange(active.runs, start, end) });
            }}
          >
            Clear
          </button>
        </div>
        {Array.isArray(active.runs) && active.runs.length > 0 && (
          <div className="ps-row ps-wrap">
            {active.runs.map((r, i) => (
              <button
                key={i}
                type="button"
                className="ps-chip"
                title="Remove run override"
                onClick={() => patch({ runs: active.runs.filter((_, idx) => idx !== i) })}
              >
                {r.start + 1}–{r.end} ×
              </button>
            ))}
          </div>
        )}
      </Fold>

      <Fold title="Box background & border">
        <div className="ps-choice">
          <span>Box fill</span>
          <ColorButton
            label="Text box background"
            value={active.boxBg || "#10121dee"}
            onChange={(boxBg) => patch({ boxBg })}
          />
        </div>
        <div className="ps-choice">
          <span>Box ink</span>
          <ColorButton
            label="Text box ink override"
            value={active.boxInk || active.color || "#faf3df"}
            onChange={(boxInk) => patch({ boxInk })}
          />
        </div>
        {slider("Pad X", "boxPadX", 22, 0, 120, 1, "px")}
        {slider("Pad Y", "boxPadY", 14, 0, 80, 1, "px")}
        {slider("Radius", "boxRadius", 16, 0, 120, 1, "px")}
        <div className="ps-row">
          <button
            type="button"
            aria-pressed={boxBorder.enabled}
            onClick={() => patch({ boxBorder: { ...boxBorder, enabled: !boxBorder.enabled } })}
          >
            {boxBorder.enabled ? "Box border on" : "Add box border"}
          </button>
          {active.boxBg && (
            <button type="button" onClick={() => patch({ boxBg: null, boxInk: null })}>
              Reset box
            </button>
          )}
        </div>
        {boxBorder.enabled && (
          <>
            <div className="ps-choice">
              <span>Border colour</span>
              <ColorButton
                label="Text box border colour"
                value={boxBorder.color}
                onChange={(colorVal) => patch({ boxBorder: { ...boxBorder, color: colorVal } })}
              />
            </div>
            <Slider
              label="Border width"
              min={1}
              max={24}
              unit="px"
              value={boxBorder.width}
              change={(width) => patch({ boxBorder: { ...boxBorder, width } })}
            />
            <div className="ps-row ps-wrap">
              {BORDER_STYLES.map((st) => (
                <button
                  key={st}
                  type="button"
                  aria-pressed={boxBorder.style === st}
                  onClick={() => patch({ boxBorder: { ...boxBorder, style: st } })}
                >
                  {st[0].toUpperCase() + st.slice(1)}
                </button>
              ))}
            </div>
          </>
        )}
      </Fold>

      <Fold title="Typography details">
        {active.outline && color("Edge", "outline")}
        {active.outline && (
          <div className="ps-row">
            {["solid", "dashed", "dotted"].map((st) => (
              <button
                key={st}
                type="button"
                aria-pressed={(active.outlineStyle || "solid") === st}
                onClick={() => patch({ outlineStyle: st })}
              >
                {st[0].toUpperCase() + st.slice(1)}
              </button>
            ))}
          </div>
        )}
        {active.outline && slider("Edge width", "outlineWidth", 8.5, 2, 22, 0.5, "%")}
        {slider("Line gap", "lineHeight", 1, 0.8, 1.8, 0.05)}
        {slider("Spacing", "letterSpacing", 0, -4, 18, 1, "px")}
        {slider("Curve", "curve", 0, -100, 100, 1, "%")}
        {slider("Width", "w", 740, 80, 2400, 1, "px")}
        {slider("Height", "h", 140, 44, 2400, 1, "px")}
      </Fold>

      {edit && (
        <Fold title="Custom font URL">
          <input
            type="text"
            placeholder="Font family name"
            aria-label="Custom font name"
            value={fontName}
            onChange={(e) => setFontName(e.target.value)}
          />
          <input
            type="url"
            placeholder="https://…/font.woff2"
            aria-label="Custom font URL"
            value={fontUrl}
            onChange={(e) => setFontUrl(e.target.value)}
          />
          <button
            type="button"
            disabled={!fontName.trim() || !fontUrl.trim()}
            onClick={addCustomFont}
          >
            Load &amp; add font
          </button>
        </Fold>
      )}
    </>
  );
}
