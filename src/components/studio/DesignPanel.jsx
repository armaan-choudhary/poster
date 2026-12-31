import React, { useRef, useState } from "react";
import ColorButton from "../ColorButton";
import PaperPicker from "../PaperPicker";
import GradientEditor from "./GradientEditor";
import TemplateBrowser from "./TemplateBrowser";
import Preview from "./StudioPreview";
import { Fold, Slider } from "./StudioControls";
import { readPhoto, uid } from "./studioHelpers";
import {
  ALL_BLEND_MODES,
  BLEND_MODE_LABELS,
  isGradientPaint,
  normalizeOverlays,
  normalizeTextureConfig,
  paintPrimaryColor,
} from "../../lib/studioAppearance.mjs";
import { sceneUrls } from "../../lib/city";
import { tiles } from "../../lib/wallpaper";
import {
  applyThemeStyle,
  gradientPresets,
  toggleFavoriteTemplate,
} from "../../lib/postTemplates.mjs";
import { shuffleLook } from "../../lib/postPhase3.mjs";
import {
  applyVibePreset,
  autoSeamAccents,
  createVibePreset,
} from "../../lib/postStudioExtras.mjs";
import { saveVibes } from "../../lib/postExtras";
import {
  applyThemeStyleScoped,
  clearSlidePaperOverrides,
  usePaperOnAllSlides,
} from "../../lib/studioStyles.mjs";

export default function DesignPanel({
  project,
  page,
  effectiveBg,
  paperOverrideCount,
  hasPerSlideBg,
  previewPhotos,
  designTab,
  onDesignTabChange,
  pack,
  variant,
  vary,
  templatePrefs,
  setTemplatePrefs,
  vibes,
  setVibes,
  extractedPalette,
  stack,
  backdropFileRef,
  edit,
  note,
  select,
  openFile,
  tryTemplate,
  saveStack,
  toggleBackdrop,
  patchBackdrop,
  shiftBackdrop,
}) {
  const { height, count, layers, bg, independent } = project;
  const [gradOpen, setGradOpen] = useState(() => isGradientPaint(effectiveBg));
  const texFileRef = useRef(null);
  const texCfg = normalizeTextureConfig(project);
  const ov = normalizeOverlays(project.overlays);
  const patchOverlay = (key, delta) =>
    edit({
      overlays: {
        ...(project.overlays || {}),
        [key]: { ...ov[key], ...delta },
      },
    });
  const patchTex = (delta) =>
    edit({
      textureConfig: { ...texCfg, ...delta },
      ...(delta.kind ? { texture: delta.kind } : {}),
      ...(delta.strength != null ? { strength: delta.strength } : {}),
    });

  return (
    <>
      <button className="ps-cta" onClick={() => openFile("photos")}>
        + Add photos
      </button>
      <div className="ps-row" role="group" aria-label="Design options">
        {["Paper", "Backdrops", "Templates"].map((name) => (
          <button
            key={name}
            aria-pressed={designTab === name}
            onClick={() => onDesignTabChange(name)}
          >
            {name}
          </button>
        ))}
      </div>
      {designTab === "Paper" ? (
        <>
          <div className="ps-row">
            <div className="ps-choice" style={{ flex: 1 }}>
              <span>Paper</span>
              <ColorButton
                label="Paper colour"
                allowAlpha={false}
                value={paintPrimaryColor(effectiveBg, "#f6ead6")}
                onChange={(colorVal) =>
                  hasPerSlideBg
                    ? edit({ slideBg: { ...(project.slideBg || {}), [page]: colorVal } })
                    : edit({ bg: colorVal })
                }
              />
            </div>
            <button
              type="button"
              aria-pressed={gradOpen}
              onClick={() => setGradOpen((v) => !v)}
            >
              Gradient
            </button>
            <button
              onClick={() => {
                const seed = extractedPalette[0] || null;
                const combo = shuffleLook(effectiveBg, seed);
                edit(applyVibePreset(project, combo));
                note("Shuffled look!");
              }}
            >
              Shuffle
            </button>
          </div>
          {gradOpen && (
            <GradientEditor
              label="Paper gradient"
              value={isGradientPaint(effectiveBg) ? effectiveBg : undefined}
              onChange={(css) =>
                hasPerSlideBg
                  ? edit({ slideBg: { ...(project.slideBg || {}), [page]: css } })
                  : edit({ bg: css })
              }
            />
          )}
          <PaperPicker
            swatches
            bg={effectiveBg}
            texture={project.texture}
            strength={project.strength}
            textureConfig={texCfg}
            change={(patchVal) => {
              if (patchVal.bg && hasPerSlideBg) {
                edit({ slideBg: { ...(project.slideBg || {}), [page]: patchVal.bg } });
              } else if (patchVal.texture || patchVal.strength != null) {
                edit(
                  {
                    ...patchVal,
                    textureConfig: {
                      ...texCfg,
                      ...(patchVal.texture ? { kind: patchVal.texture } : {}),
                      ...(patchVal.strength != null ? { strength: patchVal.strength } : {}),
                    },
                  },
                  patchVal.strength != null ? "paperStrength" : null,
                );
              } else {
                edit(patchVal);
              }
            }}
          />
          {texCfg.kind && texCfg.kind !== "Plain" && (
            <Fold title="Texture details" defaultOpen={texCfg.kind === "Custom"}>
              <input
                ref={texFileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  try {
                    const src = await readPhoto(file);
                    patchTex({ kind: "Custom", customSrc: src, strength: texCfg.strength || 65 });
                    note?.("Custom texture image applied.");
                  } catch (err) {
                    note?.(err.message || "Could not load texture image.");
                  }
                }}
              />
              <div className="ps-row ps-wrap">
                <button type="button" onClick={() => texFileRef.current?.click()}>
                  {texCfg.customSrc ? "Replace texture image" : "Upload texture image"}
                </button>
                {texCfg.customSrc && (
                  <button
                    type="button"
                    className="is-danger"
                    onClick={() => patchTex({ kind: "Plain", customSrc: null })}
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="ps-choice">
                <span>Pattern ink</span>
                <ColorButton
                  label="Texture colour"
                  value={texCfg.color || "#25334e"}
                  onChange={(c) => patchTex({ color: c })}
                />
              </div>
              <Slider
                label="Scale"
                min={25}
                max={250}
                unit="%"
                value={texCfg.scale}
                change={(scale) => patchTex({ scale })}
              />
              {["Grid", "Dots", "Ruled"].includes(texCfg.kind) && (
                <>
                  <Slider
                    label="Spacing"
                    min={16}
                    max={140}
                    unit="px"
                    value={texCfg.spacing}
                    change={(spacing) => patchTex({ spacing })}
                  />
                  <Slider
                    label="Rotation"
                    min={-90}
                    max={90}
                    unit="°"
                    value={texCfg.rotation}
                    change={(rotation) => patchTex({ rotation })}
                  />
                </>
              )}
              <label className="ps-choice">
                <span>Blend</span>
                <select
                  aria-label="Texture blend mode"
                  value={texCfg.blend || "source-over"}
                  onChange={(e) => patchTex({ blend: e.target.value })}
                >
                  {ALL_BLEND_MODES.map((m) => (
                    <option key={m} value={m}>
                      {BLEND_MODE_LABELS[m] || m}
                    </option>
                  ))}
                </select>
              </label>
            </Fold>
          )}
          <Fold title="Gradients & slide color">
            {count > 1 && (
              <div className="ps-row ps-wrap">
                <button
                  type="button"
                  aria-pressed={hasPerSlideBg}
                  onClick={() => {
                    if (hasPerSlideBg) {
                      const next = { ...(project.slideBg || {}) };
                      delete next[page];
                      edit({ slideBg: Object.keys(next).length ? next : undefined });
                    } else {
                      edit({ slideBg: { ...(project.slideBg || {}), [page]: bg } });
                    }
                  }}
                >
                  {hasPerSlideBg ? `Slide ${page + 1} custom bg` : `Override slide ${page + 1} bg`}
                </button>
                {hasPerSlideBg && (
                  <ColorButton
                    label={`Slide ${page + 1} colour`}
                    value={/^#/.test(effectiveBg) ? effectiveBg : "#f6ead6"}
                    onChange={(c) =>
                      edit({ slideBg: { ...(project.slideBg || {}), [page]: c } })
                    }
                  />
                )}
                <button
                  type="button"
                  onClick={() => {
                    edit(usePaperOnAllSlides(project, page));
                    note("Used this paper on all slides.");
                  }}
                >
                  Use this paper on all slides
                </button>
                {paperOverrideCount > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      edit(clearSlidePaperOverrides(project));
                      note("Reset slide papers.");
                    }}
                  >
                    Reset slide papers
                  </button>
                )}
              </div>
            )}
            <div className="ps-gradients" role="group" aria-label="Gradient presets">
              {gradientPresets.map((g) => (
                <button
                  key={g.name}
                  type="button"
                  aria-pressed={effectiveBg === g.value}
                  style={{ background: g.value }}
                  onClick={() =>
                    hasPerSlideBg
                      ? edit({ slideBg: { ...(project.slideBg || {}), [page]: g.value } })
                      : edit({ bg: g.value })
                  }
                >
                  {g.name}
                </button>
              ))}
            </div>
          </Fold>
          <Fold
            title="Film overlays"
            badge={[ov.leak.enabled, ov.dust.enabled, ov.halftone.enabled].filter(Boolean).length || ""}
          >
            <div className="ps-row" role="group" aria-label="Film overlays">
              {[
                ["leak", "Light leak"],
                ["dust", "Film dust"],
                ["halftone", "Halftone"],
              ].map(([key, lbl]) => (
                <button
                  key={key}
                  aria-pressed={ov[key].enabled}
                  onClick={() => patchOverlay(key, { enabled: !ov[key].enabled })}
                >
                  {lbl}
                </button>
              ))}
            </div>
            {ov.leak.enabled && (
              <Fold title="Light leak settings">
                <div className="ps-row">
                  <ColorButton
                    label="Leak colour A"
                    value={ov.leak.colorA}
                    onChange={(colorA) => patchOverlay("leak", { colorA })}
                  />
                  <ColorButton
                    label="Leak colour B"
                    value={ov.leak.colorB}
                    onChange={(colorB) => patchOverlay("leak", { colorB })}
                  />
                </div>
                <Slider
                  label="Intensity"
                  min={10}
                  max={180}
                  unit="%"
                  value={ov.leak.intensity}
                  change={(intensity) => patchOverlay("leak", { intensity })}
                />
                <Slider
                  label="Position"
                  min={0}
                  max={100}
                  unit="%"
                  value={ov.leak.position}
                  change={(position) => patchOverlay("leak", { position })}
                />
                <Slider
                  label="Scale"
                  min={40}
                  max={180}
                  unit="%"
                  value={ov.leak.scale}
                  change={(scale) => patchOverlay("leak", { scale })}
                />
              </Fold>
            )}
            {ov.dust.enabled && (
              <Fold title="Film dust settings">
                <ColorButton
                  label="Dust colour"
                  value={ov.dust.color}
                  onChange={(color) => patchOverlay("dust", { color })}
                />
                <Slider
                  label="Density"
                  min={10}
                  max={160}
                  value={ov.dust.density}
                  change={(density) => patchOverlay("dust", { density })}
                />
                <Slider
                  label="Opacity"
                  min={5}
                  max={100}
                  unit="%"
                  value={ov.dust.opacity}
                  change={(opacity) => patchOverlay("dust", { opacity })}
                />
              </Fold>
            )}
            {ov.halftone.enabled && (
              <Fold title="Halftone settings">
                <ColorButton
                  label="Halftone colour"
                  value={ov.halftone.color}
                  onChange={(color) => patchOverlay("halftone", { color })}
                />
                <Slider
                  label="Dot spacing"
                  min={8}
                  max={48}
                  unit="px"
                  value={ov.halftone.size}
                  change={(size) => patchOverlay("halftone", { size })}
                />
                <Slider
                  label="Angle"
                  min={0}
                  max={90}
                  unit="°"
                  value={ov.halftone.angle}
                  change={(angle) => patchOverlay("halftone", { angle })}
                />
                <Slider
                  label="Opacity"
                  min={2}
                  max={50}
                  unit="%"
                  value={ov.halftone.opacity}
                  change={(opacity) => patchOverlay("halftone", { opacity })}
                />
              </Fold>
            )}
          </Fold>
          <Fold title="Saved vibes" badge={vibes.length || ""}>
            <button
              onClick={() => {
                const name = window.prompt("Name this vibe preset:", pack);
                if (!name) return;
                const next = [createVibePreset(project, name), ...vibes].slice(0, 20);
                setVibes(next);
                saveVibes(next);
                note(`Saved vibe "${name}".`);
              }}
            >
              + Save current look
            </button>
            {vibes.length > 0 && (
              <div className="ps-vibes">
                {vibes.map((v) => (
                  <div className="ps-vibe-item" key={v.id}>
                    <button
                      onClick={() => {
                        edit(applyVibePreset(project, v));
                        note(`Applied "${v.name}".`);
                      }}
                    >
                      <i style={{ background: v.bg }} aria-hidden="true" />
                      <span>{v.name}</span>
                    </button>
                    <button
                      className="ps-mini-btn is-danger"
                      aria-label={"Delete vibe " + v.name}
                      onClick={() => {
                        const next = vibes.filter((x) => x.id !== v.id);
                        setVibes(next);
                        saveVibes(next);
                      }}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Fold>
          <button
            className="is-danger"
            onClick={() => {
              if (
                layers.length > 0 &&
                !window.confirm("Clear all layers, backdrops, and textures?")
              )
                return;
              edit({
                layers: [],
                bg: "#fff8ed",
                slideBg: undefined,
                texture: "Plain",
                backdrop: null,
                backdrops: [],
                threads: [],
              });
              select(null);
            }}
          >
            Clear canvas
          </button>
        </>
      ) : designTab === "Backdrops" ? (
        <>
          <div className="ps-row">
            <button aria-pressed={!stack.length} onClick={() => saveStack([])}>
              Clear
            </button>
            <button onClick={() => backdropFileRef.current.click()}>
              + Image
            </button>
            {["Film", "Scrapbook"].map((name) => (
              <button
                key={name}
                aria-pressed={stack.some((b) => b.id === name)}
                onClick={() => toggleBackdrop(name)}
              >
                {name}
              </button>
            ))}
          </div>
          <small>Tap to stack or remove. Top layer first. Film connects cleanly across seamless carousels.</small>
          {[...stack]
            .map(({ id, opacity, blur = 0, brightness = 100, fit = "cover", scale = 100, posX = 50, posY = 50, flipX = false, flipY = false, rotation = 0, tint = "#f68449", tintOpacity = 0, blend = "source-over" }, i) => (
              <div className="ps-backdrop-layer" key={id}>
                <div className="ps-row">
                  <strong>{id.startsWith("Custom:") ? "Custom image" : id.replace(":", " · ")}</strong>
                  <button
                    aria-label={"Raise " + id}
                    disabled={i === stack.length - 1}
                    onClick={() => shiftBackdrop(i, 1)}
                  >
                    ↑
                  </button>
                  <button
                    aria-label={"Lower " + id}
                    disabled={!i}
                    onClick={() => shiftBackdrop(i, -1)}
                  >
                    ↓
                  </button>
                  <button
                    aria-label={"Remove " + id}
                    onClick={() => toggleBackdrop(id)}
                  >
                    ×
                  </button>
                </div>
                <Slider
                  label="Opacity"
                  value={opacity}
                  unit="%"
                  change={(value) => patchBackdrop(id, { opacity: value }, `bd-op-${id}`)}
                />
                <Slider
                  label="Blur"
                  min={0}
                  max={24}
                  unit="px"
                  value={blur}
                  change={(value) => patchBackdrop(id, { blur: value }, `bd-bl-${id}`)}
                />
                <Slider
                  label="Bright"
                  min={30}
                  max={170}
                  unit="%"
                  value={brightness}
                  change={(value) => patchBackdrop(id, { brightness: value }, `bd-br-${id}`)}
                />
                <Fold title="Transform & tint">
                  {id.startsWith("Custom:") && (
                    <div className="ps-row ps-wrap" role="group" aria-label="Backdrop fit">
                      {["cover", "contain", "stretch", "tile"].map((fm) => (
                        <button
                          key={fm}
                          type="button"
                          aria-pressed={fit === fm}
                          onClick={() => patchBackdrop(id, { fit: fm })}
                        >
                          {fm[0].toUpperCase() + fm.slice(1)}
                        </button>
                      ))}
                    </div>
                  )}
                  <Slider
                    label="Scale"
                    min={30}
                    max={250}
                    unit="%"
                    value={scale}
                    change={(value) => patchBackdrop(id, { scale: value }, `bd-sc-${id}`)}
                  />
                  <Slider
                    label="Rotate"
                    min={-180}
                    max={180}
                    unit="°"
                    value={rotation}
                    change={(value) => patchBackdrop(id, { rotation: value }, `bd-rt-${id}`)}
                  />
                  <div className="ps-row">
                    <button
                      type="button"
                      aria-pressed={!!flipX}
                      onClick={() => patchBackdrop(id, { flipX: !flipX })}
                    >
                      Flip H
                    </button>
                    <button
                      type="button"
                      aria-pressed={!!flipY}
                      onClick={() => patchBackdrop(id, { flipY: !flipY })}
                    >
                      Flip V
                    </button>
                  </div>
                  <div className="ps-choice">
                    <span>Tint</span>
                    <ColorButton
                      label="Backdrop tint"
                      value={tint || "#f68449"}
                      onChange={(c) => patchBackdrop(id, { tint: c, tintOpacity: tintOpacity || 25 })}
                    />
                  </div>
                  <Slider
                    label="Tint mix"
                    min={0}
                    max={100}
                    unit="%"
                    value={tintOpacity}
                    change={(value) => patchBackdrop(id, { tintOpacity: value }, `bd-tn-${id}`)}
                  />
                  <label className="ps-choice">
                    <span>Blend</span>
                    <select
                      aria-label="Backdrop blend mode"
                      value={blend}
                      onChange={(e) => patchBackdrop(id, { blend: e.target.value })}
                    >
                      {ALL_BLEND_MODES.map((m) => (
                        <option key={m} value={m}>
                          {BLEND_MODE_LABELS[m] || m}
                        </option>
                      ))}
                    </select>
                  </label>
                </Fold>
              </div>
            ))
            .reverse()}
          {[
            ["Wall", tiles],
            ["Scene", sceneUrls],
          ].map(([group, images]) => (
            <React.Fragment key={group}>
              <b>{group === "Wall" ? "Wall tiles" : "Pixel scenes"}</b>
              <div className="ps-scenes ps-backdrops">
                {Object.entries(images).map(([name, src]) => {
                  const id = group + ":" + name;
                  return (
                    <button
                      key={id}
                      aria-label={group + " " + name}
                      aria-pressed={stack.some((b) => b.id === id)}
                      onClick={() => toggleBackdrop(id)}
                    >
                      <img alt="" src={src} loading="lazy" />
                      {name}
                    </button>
                  );
                })}
              </div>
            </React.Fragment>
          ))}
        </>
      ) : (
        <TemplateBrowser
          pack={pack}
          variant={variant}
          count={count}
          height={height}
          independent={independent}
          photos={previewPhotos}
          layersLength={layers.length}
          prefs={templatePrefs}
          Preview={Preview}
          onVary={(v) => {
            vary(v);
            if (layers.length) {
              edit(applyThemeStyle(project, pack, v));
            }
          }}
          onApplyTemplate={(name) => tryTemplate(name)}
          onApplyStyleAll={() => {
            edit(applyThemeStyleScoped(project, pack, variant, { scope: "all" }));
            note(`Styled every slide with ${pack}.`);
          }}
          onApplyStyleSlide={() => {
            edit(
              applyThemeStyleScoped(project, pack, variant, {
                scope: "slide",
                slideIndex: page,
              }),
            );
            note(`Styled slide ${page + 1} with ${pack}.`);
          }}
          onAddSeamAccents={() => {
            edit(autoSeamAccents(project, "#f68449", uid));
            note("Added accents across slide seams.");
          }}
          onToggleFavorite={(id) =>
            setTemplatePrefs((prev) => toggleFavoriteTemplate(prev, id))
          }
        />
      )}
    </>
  );
}
