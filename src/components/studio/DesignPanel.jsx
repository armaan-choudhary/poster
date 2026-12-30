import React from "react";
import ColorButton from "../ColorButton";
import PaperPicker from "../PaperPicker";
import TemplateBrowser from "./TemplateBrowser";
import Preview from "./StudioPreview";
import { Fold, Slider } from "./StudioControls";
import { uid } from "./studioHelpers";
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
                value={/^#/.test(effectiveBg) ? effectiveBg : "#f6ead6"}
                onChange={(colorVal) => edit({ bg: colorVal })}
              />
            </div>
            <button
              onClick={() => {
                const seed = extractedPalette[0] || null;
                const combo = shuffleLook(effectiveBg, seed);
                edit(applyVibePreset(project, combo));
                note("Shuffled look!");
              }}
            >
              Shuffle look
            </button>
          </div>
          <PaperPicker
            swatches
            bg={effectiveBg}
            texture={project.texture}
            strength={project.strength}
            change={(patchVal) => {
              if (patchVal.bg && hasPerSlideBg) {
                edit({ slideBg: { ...(project.slideBg || {}), [page]: patchVal.bg } });
              } else {
                edit(patchVal, patchVal.strength != null ? "paperStrength" : null);
              }
            }}
          />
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
            badge={Object.values(project.overlays || {}).filter(Boolean).length || ""}
          >
            <div className="ps-row" role="group" aria-label="Film overlays">
              {[
                ["leak", "Light leak"],
                ["dust", "Film dust"],
                ["halftone", "Halftone"],
              ].map(([key, lbl]) => (
                <button
                  key={key}
                  aria-pressed={!!project.overlays?.[key]}
                  onClick={() =>
                    edit({
                      overlays: {
                        ...(project.overlays || {}),
                        [key]: !project.overlays?.[key],
                      },
                    })
                  }
                >
                  {lbl}
                </button>
              ))}
            </div>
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
            .map(({ id, opacity, blur = 0, brightness = 100 }, i) => (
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
