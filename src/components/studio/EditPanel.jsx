import React, { useState } from "react";
import Icon from "../Icon";
import TextStylePanel from "./TextStylePanel";
import PhotoStylePanel from "./PhotoStylePanel";
import ScrapStylePanel from "./ScrapStylePanel";
import PhotoAdjustPanel from "./PhotoAdjustPanel";
import ArrangePanel from "./ArrangePanel";
import BorderDrawDialog from "./BorderDrawDialog";
import { CassetteStylePanel, QrStylePanel, StickerStylePanel } from "./StylePanelsExtra";

export default function EditPanel({
  active,
  activeEditTab,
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
  fontList,
  textAreaRef,
  show,
  setEditTab,
  edit,
  set,
  patch,
  note,
  openFile,
  cutout,
  run,
  duplicateActive,
  deleteLayer,
  reorder,
  sendTo,
  navigate,
  select,
  enterCropMode,
  fitTextLayerNow,
  measureLayerText,
  extractedPalette,
  setExtractedPalette,
  paletteTarget,
  setPaletteTarget,
  paletteCacheRef,
  setSnapGuide,
  flashHud,
  onCopyStyle,
}) {
  const [drawOpen, setDrawOpen] = useState(false);
  return (
    <>
      <div className="ps-edit-bar">
        <button type="button" onClick={() => show("Layers")}>← Layers</button>
        <div className="ps-space" />
        <button
          type="button"
          title="Copy style"
          aria-label="Copy layer style"
          onClick={onCopyStyle}
        >
          Style
        </button>
        <button type="button" title="Duplicate" aria-label="Copy layer" onClick={duplicateActive}>
          <Icon name="duplicate" size={14} />
        </button>
        <button
          type="button"
          title={active.locked ? "Unlock" : "Lock"}
          aria-label={active.locked ? "Unlock layer" : "Lock layer"}
          aria-pressed={!!active.locked}
          onClick={() => patch({ locked: !active.locked })}
        >
          <Icon name={active.locked ? "lock" : "unlock"} size={14} />
        </button>
        <button
          type="button"
          title={active.hidden ? "Show" : "Hide"}
          aria-label={active.hidden ? "Show layer" : "Hide layer"}
          aria-pressed={!!active.hidden}
          onClick={() => patch({ hidden: !active.hidden })}
        >
          <Icon name={active.hidden ? "eyeOff" : "eye"} size={14} />
        </button>
        <button
          type="button"
          className="is-danger"
          title="Delete"
          aria-label="Delete layer"
          onClick={() => deleteLayer(active)}
        >
          <Icon name="trash" size={14} />
        </button>
      </div>

      <div className="ps-seg" role="tablist" aria-label="Layer options">
        {(active.type === "photo" ? ["Style", "Adjust", "Arrange"] : ["Style", "Arrange"]).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={activeEditTab === t}
            aria-pressed={activeEditTab === t}
            onClick={() => setEditTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {activeEditTab === "Style" && active.type === "text" && (
        <TextStylePanel
          active={active}
          patch={patch}
          fontList={fontList}
          textAreaRef={textAreaRef}
          fitTextLayerNow={fitTextLayerNow}
          measureLayerText={measureLayerText}
          project={project}
          edit={edit}
          note={note}
        />
      )}

      {activeEditTab === "Style" && active.type === "photo" && (
        <PhotoStylePanel
          active={active}
          patch={patch}
          openFile={openFile}
          enterCropMode={enterCropMode}
          cutout={cutout}
          project={project}
          page={page}
          edit={edit}
          note={note}
          run={run}
          extractedPalette={extractedPalette}
          setExtractedPalette={setExtractedPalette}
          paletteTarget={paletteTarget}
          setPaletteTarget={setPaletteTarget}
          paletteCacheRef={paletteCacheRef}
        />
      )}

      {activeEditTab === "Style" && active.type === "scrap" && (
        <ScrapStylePanel active={active} patch={patch} />
      )}

      {activeEditTab === "Style" && active.type === "sticker" && (
        <StickerStylePanel
          active={active}
          patch={patch}
          onOpenDraw={() => setDrawOpen(true)}
        />
      )}

      {activeEditTab === "Style" && active.type === "cassette" && (
        <CassetteStylePanel active={active} patch={patch} />
      )}

      {activeEditTab === "Style" && active.type === "qr" && (
        <QrStylePanel active={active} patch={patch} />
      )}

      {activeEditTab === "Style" && active.type === "drawing" && (
        <>
          <small>
            Editable vector drawing ({active.strokes?.length || 0} strokes). Crisp at any export resolution.
          </small>
          <button type="button" className="ps-cta" onClick={() => setDrawOpen(true)}>
            Edit drawing
          </button>
        </>
      )}

      {drawOpen && (
        <BorderDrawDialog
          layer={active}
          title={active.type === "drawing" ? "Edit drawing layer" : "Draw on border"}
          allowScopeToggle={active.type !== "drawing"}
          initialStrokes={active.type === "drawing" ? (active.strokes || []) : null}
          initialScope="full"
          onSave={(res) => {
            if (active.type === "drawing") patch({ strokes: res.strokes });
            else patch({ frameDraw: res });
          }}
          onClose={() => setDrawOpen(false)}
        />
      )}

      {activeEditTab === "Adjust" && active.type === "photo" && (
        <PhotoAdjustPanel
          active={active}
          patch={patch}
          project={project}
          layers={layers}
          set={set}
          enterCropMode={enterCropMode}
        />
      )}

      {activeEditTab === "Arrange" && (
        <ArrangePanel
          active={active}
          activeIdx={activeIdx}
          layers={layers}
          count={count}
          height={height}
          page={page}
          independent={independent}
          project={project}
          multiIds={multiIds}
          safeZone={safeZone}
          setSafeZone={setSafeZone}
          alignRef={alignRef}
          setAlignRef={setAlignRef}
          snapSettings={snapSettings}
          updateSnapSettings={updateSnapSettings}
          edit={edit}
          patch={patch}
          reorder={reorder}
          sendTo={sendTo}
          navigate={navigate}
          select={select}
          setSnapGuide={setSnapGuide}
          flashHud={flashHud}
        />
      )}
    </>
  );
}
